import { NextResponse } from "next/server";
import { chat, llmConfigured } from "@/lib/llm";

// Revisor de contrato — cola o contrato que chegou e recebe parecer com as
// 8 red flags canônicas + âncora na Portaria MTP 671/2021 (modelos
// obrigatórios pra músicos/técnicos) e no que é referência sadia.

import { CONTRACT_REVIEW_SYSTEM } from "@/lib/contractReview";

export async function POST(req: Request) {
  if (!llmConfigured()) {
    return NextResponse.json({ error: "LLM_API_KEY not configured" }, { status: 503 });
  }
  const { text } = (await req.json()) as { text: string };
  if (!text || text.length < 200) {
    return NextResponse.json({ error: "cola o texto do contrato (min 200 chars)" }, { status: 400 });
  }
  try {
    const parecer = await chat([
      { role: "system", content: CONTRACT_REVIEW_SYSTEM },
      { role: "user", content: text.slice(0, 20000) },
    ]);
    return NextResponse.json({ parecer });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
