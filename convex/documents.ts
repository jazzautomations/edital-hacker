import { ConvexError, v } from "convex/values";
import { mutation, query, internalQuery, internalMutation, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { assertOwned } from "./access";
import type { Doc } from "./_generated/dataModel";
import { emailOfSession } from "./auth";

function metadata({ storageId, ...doc }: Doc<"documents">) {
  return { ...doc, hasFile: Boolean(storageId) };
}
const credentials = { token: v.optional(v.string()), secret: v.optional(v.string()) };

export const uploadProfile = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const email = await emailOfSession(ctx, token);
    if (!email) throw new ConvexError("Acesso negado.");
    const profile = await ctx.db.query("profiles").withIndex("by_email", q => q.eq("email", email)).unique();
    if (!profile) throw new ConvexError("Acesso negado.");
    return { _id: profile._id };
  },
});

export const listForProfile = query({
  args: { ...credentials, profileId: v.id("profiles") },
  handler: async (ctx, { token, secret, profileId }) => {
    await assertOwned(ctx, { token, secret }, { profileId });
    const docs = await ctx.db.query("documents").withIndex("by_profile", q => q.eq("profileId", profileId)).collect();
    return docs.map(metadata);
  },
});

export const expiringDocs = query({
  args: { ...credentials, profileId: v.id("profiles"), withinDays: v.optional(v.number()) },
  handler: async (ctx, { token, secret, profileId, withinDays }) => {
    await assertOwned(ctx, { token, secret }, { profileId });
    const limit = new Date(Date.now() + (withinDays ?? 30) * 86400000).toISOString();
    const docs = await ctx.db.query("documents").withIndex("by_profile", q => q.eq("profileId", profileId)).collect();
    return docs.filter(d => d.expiresAt && d.expiresAt <= limit).map(metadata);
  },
});

/** Legacy direct-upload endpoint is disabled; use authenticated HTTP upload. */
export const generateUploadUrl = mutation({
  args: { ...credentials, profileId: v.id("profiles") },
  handler: async (ctx, { token, secret, profileId }) => {
    await assertOwned(ctx, { token, secret }, { profileId });
    throw new ConvexError("Atualize a página para enviar pelo cofre protegido.");
  },
});

/** Metadata-only reminder. Browsers cannot attach an arbitrary storage ID. */
export const add = mutation({
  args: { ...credentials, profileId: v.id("profiles"), name: v.string(), kind: v.string(), expiresAt: v.optional(v.string()), notes: v.optional(v.string()) },
  handler: async (ctx, { token, secret, ...data }) => {
    await assertOwned(ctx, { token, secret }, data);
    const id = await ctx.db.insert("documents", { ...data, name: data.name.trim().slice(0, 200), notes: data.notes?.slice(0, 4000), createdAt: Date.now() });
    await ctx.db.insert("documentAudit", { profileId: data.profileId, documentId: id, operation: "create", createdAt: Date.now() });
    return id;
  },
});

export const update = mutation({
  args: { ...credentials, id: v.id("documents"), name: v.optional(v.string()), kind: v.optional(v.string()), expiresAt: v.optional(v.string()), notes: v.optional(v.string()) },
  handler: async (ctx, { token, secret, id, ...patch }) => {
    const profile = await assertOwned(ctx, { token, secret }, { id });
    await ctx.db.patch(id, patch);
    await ctx.db.insert("documentAudit", { profileId: profile._id, documentId: id, operation: "update", createdAt: Date.now() });
  },
});

export const remove = mutation({
  args: { ...credentials, id: v.id("documents") },
  handler: async (ctx, { token, secret, id }) => {
    const profile = await assertOwned(ctx, { token, secret }, { id });
    const doc = await ctx.db.get(id);
    if (doc?.storageId) await ctx.storage.delete(doc.storageId);
    await ctx.db.delete(id);
    await ctx.db.insert("documentAudit", { profileId: profile._id, documentId: id, operation: "delete", createdAt: Date.now() });
  },
});

export const readFile = internalQuery({
  args: { token: v.string(), id: v.id("documents") },
  handler: async (ctx, { token, id }) => {
    await assertOwned(ctx, { token }, { id });
    return await ctx.db.get(id);
  },
});

export const createWithFile = internalMutation({
  args: { token: v.string(), profileId: v.id("profiles"), storageId: v.id("_storage"), name: v.string(), kind: v.string(), expiresAt: v.optional(v.string()), fileName: v.string(), contentType: v.string(), size: v.number() },
  handler: async (ctx, { token, ...doc }) => {
    await assertOwned(ctx, { token }, doc);
    const id = await ctx.db.insert("documents", { ...doc, createdAt: Date.now() });
    await ctx.db.insert("documentAudit", { profileId: doc.profileId, documentId: id, operation: "upload", createdAt: Date.now() });
    return id;
  },
});

export const recordDownload = internalMutation({
  args: { token: v.string(), id: v.id("documents") },
  handler: async (ctx, { token, id }) => {
    const profile = await assertOwned(ctx, { token }, { id });
    await ctx.db.insert("documentAudit", { profileId: profile._id, documentId: id, operation: "download", createdAt: Date.now() });
  },
});

/** Internal migration: revoke historical public links while preserving file bytes. */
export const filesToRotate = internalQuery({
  args: {},
  handler: async ctx => (await ctx.db.query("documents").collect())
    .filter(d => d.storageId).map(d => ({ id: d._id, storageId: d.storageId! })),
});

export const replaceFile = internalMutation({
  args: { id: v.id("documents"), previous: v.id("_storage"), next: v.id("_storage") },
  handler: async (ctx, { id, previous, next }) => {
    const doc = await ctx.db.get(id);
    if (!doc || doc.storageId !== previous) return { replaced: false, retired: false };
    await ctx.db.patch(id, { storageId: next });
    await ctx.db.insert("documentAudit", { profileId: doc.profileId, documentId: id, operation: "rotate_download", createdAt: Date.now() });
    const stillUsed = (await ctx.db.query("documents").collect()).some(d => d.storageId === previous);
    if (!stillUsed) await ctx.storage.delete(previous);
    return { replaced: true, retired: !stillUsed };
  },
});

export const rotateFileUrls = internalAction({
  args: {},
  handler: async (ctx): Promise<{ rotated: number; retired: number; missing: number }> => {
    const files = await ctx.runQuery(internal.documents.filesToRotate, {});
    let rotated = 0, retired = 0, missing = 0;
    for (const doc of files) {
      const blob = await ctx.storage.get(doc.storageId);
      if (!blob) { missing++; continue; }
      const next = await ctx.storage.store(blob);
      const replaced = await ctx.runMutation(internal.documents.replaceFile, { id: doc.id, previous: doc.storageId, next });
      if (!replaced.replaced) { await ctx.storage.delete(next); continue; }
      rotated++;
      if (replaced.retired) retired++;
    }
    return { rotated, retired, missing };
  },
});
