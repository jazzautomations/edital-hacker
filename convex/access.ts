import { ConvexError, v } from "convex/values";
import { internalQuery, type QueryCtx, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { emailOfSession } from "./auth";

export type Credentials = { token?: string; secret?: string };
type Scope = { profileId?: string; id?: string; leadId?: string; docId?: string; pixId?: string; payload?: unknown; targetType?: string };

/** Check every supplied private reference, not just the declared profile. */
export async function assertOwned(ctx: QueryCtx | MutationCtx, credentials: Credentials, scope: Scope) {
  const server = Boolean(process.env.NOTIFY_SECRET && credentials.secret === process.env.NOTIFY_SECRET);
  const email = credentials.token ? await emailOfSession(ctx, credentials.token) : null;
  if (!server && !email) throw new ConvexError("Acesso negado. Entre novamente.");
  const profiles = new Set<string>();
  if (scope.profileId) profiles.add(scope.profileId);
  if (scope.pixId) {
    const charge = await ctx.db.query("pixCharges").withIndex("by_pix", q => q.eq("pixId", scope.pixId!)).unique();
    if (!charge) throw new ConvexError("Acesso negado.");
    profiles.add(charge.profileId);
  }
  for (const key of ["id", "leadId", "docId"] as const) {
    const value = scope[key];
    if (!value) continue;
    // A dossier may refer to a public opportunity, but must still name its owner profile.
    if (key === "id" && scope.targetType === "opportunity") {
      const id = ctx.db.normalizeId("opportunities", value);
      if (!id || !await ctx.db.get(id)) throw new ConvexError("Acesso negado.");
      continue;
    }
    const record = await ctx.db.get(value as Id<"documents">) as { profileId: Id<"profiles">; payload?: { leadId?: Id<"leads"> } } | null;
    if (!record?.profileId) throw new ConvexError("Acesso negado.");
    profiles.add(String(record.profileId));
    // Pending actions can contain a second private record in their payload.
    if ("payload" in record && record.payload?.leadId) {
      const lead = await ctx.db.get(record.payload.leadId as Id<"leads">);
      if (!lead || lead.profileId !== record.profileId) throw new ConvexError("Acesso negado.");
    }
  }
  if (!profiles.size || profiles.size !== 1) throw new ConvexError("Acesso negado.");
  const profileId = [...profiles][0] as Id<"profiles">;
  const profile = await ctx.db.get(profileId);
  if (!profile || (!server && profile.email !== email)) throw new ConvexError("Acesso negado.");
  const payload = scope.payload as { leadId?: string } | undefined;
  if (payload?.leadId) {
    const lead = await ctx.db.get(payload.leadId as Id<"leads">);
    if (!lead || lead.profileId !== profileId) throw new ConvexError("Acesso negado.");
  }
  return profile;
}

/** Actions have no database access; use the same checks through an internal query. */
export const authorize = internalQuery({
  args: { token: v.optional(v.string()), secret: v.optional(v.string()), scope: v.any() },
  handler: (ctx, { token, secret, scope }) => assertOwned(ctx, { token, secret }, scope),
});
