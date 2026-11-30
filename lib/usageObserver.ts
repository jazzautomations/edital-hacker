import "server-only";
import { api } from "@/convex/_generated/api";
import type { ConvexHttpClient } from "convex/browser";
import type { Id } from "@/convex/_generated/dataModel";
import type { UsageObserver } from "./aiCosts";
export function usageObserver(convex: ConvexHttpClient, profileId: Id<"profiles">, feature: string): UsageObserver {
  return async usage => {
    try {
      await convex.mutation(api.costs.record, { ...usage, profileId, feature, requestId: crypto.randomUUID(), secret: process.env.NOTIFY_SECRET ?? "" });
    } catch {
      console.warn("[usage] Não foi possível registrar consumo de IA.");
    }
  };
}
