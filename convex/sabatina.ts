import { assertOwned } from "./access";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { emailOfSession } from "./auth";

/** Entitlement and abuse guard before paying for another model call. */
export const authorizeTurn = mutation({
  args: { token: v.string(), opportunityId: v.id("opportunities") },
  handler: async (ctx, { token, opportunityId }) => {
    const email = await emailOfSession(ctx, token);
    const profile = email ? await ctx.db.query("profiles").withIndex("by_email", q => q.eq("email", email)).unique() : null;
    if (!profile) return { ok: false as const, reason: "session" };
    if (profile.plan === "free") {
      const sessions = await ctx.db.query("sabatinaSessions").withIndex("by_profile", q => q.eq("profileId", profile._id)).collect();
      const unlock = await ctx.db.query("unlockedEdits").withIndex("by_profile_opp", q => q.eq("profileId", profile._id).eq("opportunityId", opportunityId)).first();
      if (sessions.some(s => s.verdict) && !unlock) return { ok: false as const, reason: "payment" };
    }
    const window = new Date().toISOString().slice(0, 13);
    const quota = await ctx.db.query("aiRateLimits").withIndex("by_profile_window", q => q.eq("profileId", profile._id).eq("window", window)).unique();
    if ((quota?.count ?? 0) >= 60) return { ok: false as const, reason: "rate" };
    if (quota) await ctx.db.patch(quota._id, { count: quota.count + 1 });
    else await ctx.db.insert("aiRateLimits", { profileId: profile._id, window, count: 1 });
    return { ok: true as const, profile };
  },
});

const TURN = v.object({ role: v.string(), text: v.string() });
const VERDICT = v.object({
  score: v.number(),
  summary: v.string(),
  gaps: v.array(v.string()),
  missingDocs: v.array(v.string()),
  warnings: v.optional(v.array(v.string())),
  injectionDetected: v.optional(v.boolean()),
  // precisa espelhar o schema: sem estes dois, TODO veredito com nota por
  // critério era rejeitado e nenhuma sabatina ficava salva
  documentalGate: v.optional(v.string()),
  criterionScores: v.optional(
    v.array(v.object({ criterion: v.string(), score: v.number(), note: v.optional(v.string()) }))
  ),
});

export const save = mutation({
  args: {
    token: v.optional(v.string()), secret: v.optional(v.string()),
    profileId: v.id("profiles"),
    opportunityId: v.id("opportunities"),
    turns: v.array(TURN),
    verdict: v.optional(VERDICT),
  },
  handler: async (ctx, { token, secret, ...args }) => {
    await assertOwned(ctx, { token, secret }, args);
    return await ctx.db.insert("sabatinaSessions", {
      profileId: args.profileId,
      opportunityId: args.opportunityId,
      turns: args.turns,
      verdict: args.verdict,
      createdAt: Date.now(),
      completedAt: args.verdict ? Date.now() : undefined,
    });
  },
});

export const countForProfile = query({
  args: {
    token: v.optional(v.string()), secret: v.optional(v.string()), profileId: v.id("profiles") },
  handler: async (ctx, { token, secret, ...args }) => {
    await assertOwned(ctx, { token, secret }, args);
    const sessions = await ctx.db
      .query("sabatinaSessions")
      .withIndex("by_profile", (q) => q.eq("profileId", args.profileId))
      .collect();
    return sessions.filter((s) => s.verdict).length;
  },
});
