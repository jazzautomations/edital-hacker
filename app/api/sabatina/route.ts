import { NextResponse } from "next/server";
import { llmConfigured, sabatinaTurn, type SabatinaContext, type ChatTurn } from "@/lib/llm";
import { ConvexHttpClient } from "@/lib/serverConvex";
import { api } from "@/convex/_generated/api";
import { usageObserver } from "@/lib/usageObserver";
import { readLimited } from "@/lib/filePolicy";

export async function POST(req: Request) {
  if (!llmConfigured()) {
    return NextResponse.json({ error: "LLM_API_KEY not configured" }, { status: 503 });
  }
  try {
    const body = JSON.parse(new TextDecoder().decode(await readLimited(req, 64 * 1024)));
    const { token, opportunityId, history } = body as {
      token: string;
      opportunityId: string;
      history: ChatTurn[];
    };
    if (typeof token !== "string" || !token) return NextResponse.json({ error: "Entre para iniciar a sabatina." }, { status: 401 });
    if (typeof opportunityId !== "string" || !opportunityId || !Array.isArray(history) || history.length > 12 || history.some(t => !t || !["user", "model"].includes(t.role) || typeof t.text !== "string" || t.text.length > 4000)) {
      return NextResponse.json({ error: "Conversa inválida ou muito longa." }, { status: 400 });
    }
    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
    const authorization = await convex.mutation(api.sabatina.authorizeTurn, { token, opportunityId: opportunityId as never });
    if (!authorization.ok) return NextResponse.json({ error: authorization.reason === "payment" ? "Destrave este edital ou escolha um plano." : "Entre novamente ou aguarde para continuar." }, { status: authorization.reason === "payment" ? 402 : authorization.reason === "rate" ? 429 : 401 });
    const opportunity = await convex.query(api.opportunities.get, { id: opportunityId as never });
    if (!opportunity) return NextResponse.json({ error: "Edital não encontrado." }, { status: 404 });
    const context: SabatinaContext = { opportunity, profile: authorization.profile };
    const result = await sabatinaTurn(context, history, usageObserver(convex, authorization.profile._id, "sabatina_text"));
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error && e.message === "TOO_LARGE" ? "Conversa muito grande." : "Não foi possível continuar agora." }, { status: e instanceof Error && e.message === "TOO_LARGE" ? 413 : 500 });
  }
}
