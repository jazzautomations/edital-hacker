import type { Metadata } from "next";
import { og } from "@/lib/site";
import { PRICING, priceBRL, ANNUAL_MONTHLY_CENTS } from "@/lib/plans";

const description = `Radar grátis. Sabatina avulsa por ${priceBRL(PRICING.sabatinaCents)} por edital. Manager por ${priceBRL(PRICING.monthlyCents)}/mês ou ${priceBRL(PRICING.annualCents)}/ano (${priceBRL(ANNUAL_MONTHLY_CENTS)}/mês equivalente).`;

export const metadata: Metadata = {
  title: "Planos e preços",
  description,
  alternates: { canonical: "/assinatura" },
  openGraph: og("Planos e preços", description, "/assinatura"),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
