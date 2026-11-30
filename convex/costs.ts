import { v, ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import { emailOfSession } from "./auth";
import { estimateTokenUsd } from "../lib/aiCosts";

export const record = mutation({
  args: { secret: v.string(), profileId: v.id("profiles"), requestId: v.string(), feature: v.string(), provider: v.string(), model: v.string(), inputTokens: v.number(), outputTokens: v.number(), cachedInputTokens: v.number(), reported: v.boolean() },
  handler: async (ctx, { secret, ...data }) => {
    if (!process.env.NOTIFY_SECRET || secret !== process.env.NOTIFY_SECRET) throw new ConvexError("Acesso negado.");
    if (![data.inputTokens, data.outputTokens, data.cachedInputTokens].every(n => Number.isFinite(n) && n >= 0) || data.cachedInputTokens > data.inputTokens) throw new ConvexError("Consumo inválido.");
    const exists = await ctx.db.query("aiUsage").withIndex("by_request", q => q.eq("requestId", data.requestId)).unique();
    if (exists) return exists._id;
    const estimatedUsd = estimateTokenUsd(data);
    return await ctx.db.insert("aiUsage", { ...data, estimatedUsd: estimatedUsd ?? undefined, createdAt: Date.now() });
  },
});

export const mine = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const email = await emailOfSession(ctx, token);
    if (!email) throw new ConvexError("Acesso negado.");
    const profile = await ctx.db.query("profiles").withIndex("by_email", q => q.eq("email", email)).unique();
    if (!profile) return null;
    const month = new Date().toISOString().slice(0, 7);
    const rows = (await ctx.db.query("aiUsage").withIndex("by_profile", q => q.eq("profileId", profile._id)).collect()).filter(r => new Date(r.createdAt).toISOString().startsWith(month));
    return { period: month, calls: rows.length, inputTokens: rows.reduce((n,r) => n+r.inputTokens,0), outputTokens: rows.reduce((n,r) => n+r.outputTokens,0),
      estimatedLlmUsd: rows.reduce((n,r) => n+(r.estimatedUsd ?? 0),0), unpricedCalls: rows.filter(r => r.estimatedUsd === undefined).length,
      note: "Estimativa de IA por tokens. Não inclui voz, pesquisa, hospedagem, taxas ou impostos. Não é a fatura do provedor." };
  },
});
