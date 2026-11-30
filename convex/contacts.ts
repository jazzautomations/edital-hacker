import { assertOwned } from "./access";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const listForProfile = query({
  args: {
    token: v.optional(v.string()), secret: v.optional(v.string()), profileId: v.id("profiles") },
  handler: async (ctx, { token, secret, ...args }) =>
    {
    await assertOwned(ctx, { token, secret }, args);
    return await ctx.db
      .query("contacts")
      .withIndex("by_profile", (q) => q.eq("profileId", args.profileId))
      .collect();
  },
});

export const add = mutation({
  args: {
    token: v.optional(v.string()), secret: v.optional(v.string()),
    profileId: v.id("profiles"),
    name: v.string(),
    role: v.optional(v.string()),
    org: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, { token, secret, ...args }) => {
    await assertOwned(ctx, { token, secret }, args);
    return await ctx.db.insert("contacts", args);
  },
});

export const remove = mutation({
  args: {
    token: v.optional(v.string()), secret: v.optional(v.string()), id: v.id("contacts") },
  handler: async (ctx, { token, secret, ...args }) => {
    await assertOwned(ctx, { token, secret }, args);
    return await ctx.db.delete(args.id);
  },
});
