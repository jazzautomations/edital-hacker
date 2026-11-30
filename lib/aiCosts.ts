/** Public list tariffs checked 2026-11-30. Estimates, not provider invoices. USD per 1M tokens. */
const RATES: Record<string, { input: number; output: number; cached: number }> = {
  "openai/gpt-4.1-mini": { input: .4, output: 1.6, cached: .1 },
  "gpt-4.1-mini": { input: .4, output: 1.6, cached: .1 },
  "gpt-4o-mini": { input: .15, output: .6, cached: .075 },
  "openai/gpt-4o-mini": { input: .15, output: .6, cached: .075 },
  "openai/gpt-oss-120b": { input: .15, output: .6, cached: .15 },
  "openai/gpt-oss-20b": { input: .075, output: .3, cached: .075 },
};
export type TokenUsage = { provider: string; model: string; inputTokens: number; outputTokens: number; cachedInputTokens: number; reported: boolean };
export type UsageObserver = (usage: TokenUsage) => Promise<void> | void;
export function tokenUsage(payload: any, provider: string, requestedModel: string): TokenUsage {
  const usage = payload?.usage;
  const input = usage?.prompt_tokens ?? usage?.input_tokens;
  const output = usage?.completion_tokens ?? usage?.output_tokens;
  const safe = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  return { provider, model: requestedModel, inputTokens: safe(input), outputTokens: safe(output),
    cachedInputTokens: Math.min(safe(input), safe(usage?.prompt_tokens_details?.cached_tokens ?? usage?.input_tokens_details?.cached_tokens)),
    reported: typeof input === "number" && typeof output === "number" && Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0 };
}
export function estimateTokenUsd(usage: TokenUsage): number | null {
  const rates = RATES[usage.model];
  if (!rates || !usage.reported) return null;
  return ((usage.inputTokens - usage.cachedInputTokens) * rates.input + usage.cachedInputTokens * rates.cached + usage.outputTokens * rates.output) / 1e6;
}
// No introductory credits deducted; a custom LLM is additional to Agora's price.
export const VOICE_AUDIO_USD_PER_MINUTE = .10;
export const VOICE_RTC_USD_PER_MINUTE = .00099;
