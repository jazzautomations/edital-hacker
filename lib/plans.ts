// Planos, limites e pacotes avulsos: fonte única (app, servidor e Convex).
// Mudar preço ou limite = mudar aqui.

export type PlanId = "free" | "manager";
export const PRICING = { sabatinaCents: 5000, monthlyCents: 9900, annualCents: 99000 } as const;
export const PRICE_VERSION = "2026-11-30-v2";
export const priceBRL = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
export const ANNUAL_MONTHLY_CENTS = PRICING.annualCents / 12;
export const ANNUAL_SAVINGS_CENTS = PRICING.monthlyCents * 12 - PRICING.annualCents;
export type UsageKind = "coach_msg" | "voice_min" | "prospect" | "agency_map" | "sign_doc";

export const PERIOD: Record<UsageKind, "dia" | "mes"> = {
  coach_msg: "mes",
  voice_min: "mes",
  prospect: "mes",
  agency_map: "mes",
  sign_doc: "mes",
};

export const LIMITS: Record<PlanId, Record<UsageKind, number> & { zap: boolean }> = {
  free: { coach_msg: 0, voice_min: 0, prospect: 0, agency_map: 0, sign_doc: 0, zap: false },
  manager: { coach_msg: 300, voice_min: 20, prospect: 3, agency_map: 1, sign_doc: 15, zap: true },
};

export const USAGE_LABEL: Record<UsageKind, { one: string; many: string; unit?: string }> = {
  coach_msg: { one: "mensagem ao coach", many: "mensagens ao coach" },
  voice_min: { one: "minuto de voz", many: "minutos de voz" },
  prospect: { one: "prospecção", many: "prospecções" },
  agency_map: { one: "mapeamento de agência", many: "mapeamentos de agência" },
  sign_doc: { one: "documento pra assinar", many: "documentos pra assinar" },
};

/** Pacotes avulsos pagos no Pix: somam crédito que não expira. */
export const PACKS = {
  voz30: { kind: "voice_min" as UsageKind, amount: 30, cents: 1990, title: "+30 minutos de voz" },
  prosp5: { kind: "prospect" as UsageKind, amount: 5, cents: 1990, title: "+5 prospecções" },
};
export type PackId = keyof typeof PACKS;

export const planOf = (p?: string | null): PlanId => (p === "manager" || p === "manager_pro" ? "manager" : "free");

/** Chave do período: 2026-11-13 (dia) ou 2026-11 (mês), no fuso de SP. */
export function periodKey(kind: UsageKind, now = Date.now()): string {
  const d = new Date(now - 3 * 3600_000).toISOString();
  return PERIOD[kind] === "dia" ? d.slice(0, 10) : d.slice(0, 7);
}
