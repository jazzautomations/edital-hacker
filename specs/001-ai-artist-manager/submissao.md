# P003 — Textos de submissão — Hack Brasil 2026

Campos de `/painel/projeto` (fonte: FAQ oficial + formulário, lido 20/nov).
Envio até 30/nov 23h59 BRT; vale a última versão enviada — enviar cedo e refinar.

## NOME DO PROJETO

Manager

## RESUMO (1 frase)

O empresário de IA do trabalhador da arte: radar com ~300 oportunidades reais (editais + gigs), sabatina de banca simulada, prospecção de shows, agenda de cachês e alertas — preparar, não escrever. R$99/mês ou R$990/ano, menos que a comissão de um show.

## DESCRIÇÃO

Um terço dos artistas brasileiros diz que a maior dificuldade da carreira é encontrar um empresário. O que existe hoje: escritório que fica ~50% do cachê em contrato de 5–10 anos com multa milionária — ou nada. Enquanto isso, R$ 15 bi de fomento público se espalham por 5.570 municípios e o mercado de shows movimenta R$ 94 bi/ano — com a burocracia matando inscrições por formalidade (certidão vencida é a causa nº 1 de indeferimento).

O Manager é o empresário que o trabalhador da arte pode pagar: um coach de IA que organiza todas as fontes de renda — editais, gigs privados, prêmios — e prepara o artista em vez de escrever por ele.

O que faz hoje, ao vivo na demo:

1. **Radar federado** — ~300 oportunidades abertas agora, coletadas de 17 fontes Mapas Culturais (MinC, Funarte, estaduais e o long tail municipal do PNAB). Cada card mostra fonte, prazo, valor, elegibilidade ("aceita você/MEI") e limite de propostas. Ingestão com normalização de formatos heterogêneos, deduplicação e isolamento de falha por fonte; onde o portal tem firewall, agente Firecrawl cobre via monitoring.

2. **Sabatina de banca** — antes de se inscrever, o artista é entrevistado por um parecerista simulado contra a rubrica real do edital. Resposta vaga, ele aprofunda. O parecer sai com nota/100, nota por critério, gaps e documentos faltantes — e o aviso honesto de que a decisão final é da banca. Roda por texto e por voz (Agora Conversational AI; o cérebro — prompt e rubrica — fica no nosso servidor, num endpoint OpenAI-compatível).

3. **Pipeline de carreira** — cada oportunidade no estágio certo (descoberta → inscrito → ganho → prestação de contas), com o parecer anexado. Documentos com as validades canônicas reais (CRF-FGTS 30d, CND federal 180d, comprovante de endereço 90d): o vigia avisa por e-mail, WhatsApp e até ligação — uma vez, nunca duplicado.

4. **Prospecção privada** — edital é sazonal; renda contínua vem de gigs. O agente caça quem contrata na cidade do artista (casas de show, festivais, escolas, marcas) via Firecrawl Agent, com contato e dossiê. Lead fechado vira gig na agenda: marcado → feito → pago, cachê consolidado em reais.

5. **Coach executável** — o artista conversa em português normal ("anota que sexta toco no Bar do Zé por R$ 1.500") e o Manager executa na agenda, no funil, nos alertas.

**Stack**: Next.js 16 + Convex (banco, realtime, rotinas agendadas) · LLM com fallback entre provedores (Gemini → Groq → OpenAI) · Agora Conversational AI (voz) · Firecrawl (scrape + monitoring de editais e prospecção) · Resend (e-mail) · AbacatePay (Pix real — R$ 50 a sabatina avulsa e assinatura, webhook idempotente) · WorkOS AuthKit · Nvoip (SMS, torpedo de voz e WhatsApp).

**Negócio**: radar grátis, sabatina avulsa R$ 50 no Pix, assinatura R$ 99/mês ou R$ 990/ano — menos que a comissão de um único show. A lógica é a que qualquer mentor de carreira ensina (base organizada, audiência mapeada, venda no caixa, entrega orientada) — como software que o artista pode pagar. Escala de acesso ao que hoje custa metade do cachê.

Dados de demonstração sintéticos; só as oportunidades são reais. Repositório público criado em 05/nov/2026, após a abertura do evento — todo o código é novo.

## Campos fixos

- **TRILHA**: Cultura & economia criativa
- **REPOSITÓRIO PÚBLICO**: https://github.com/jazzautomations/edital-hacker
- **DEMO**: https://editalhacker.jazzautomations.com.br
- **VÍDEO (até 3 min)**: _pendente — link YouTube não-listado_

## Estado

- [x] Rascunho inicial salvo no painel (v1, 20/nov) — falta só video_url p/ VERIFICAR E ENVIAR (créditos)
- [x] Projeto salvo como rascunho no painel — revisão com title/tagline/description/track/repo/demo — falta só videoUrl
- [ ] ENVIAR SUBMISSÃO (quando vídeo final subir)

## E2E verificado em prod (20/nov — sessão Lia Moura, lia@demo.dev)

- ✅ Radar: 269 abertos, 37 com fit (musica·MG) — badges área/UF/MEI/contratação direta
- ✅ Coach: responde com dados reais ("4 shows, R$12.300, R$8.800 a receber") + fila "pra resolver agora"
- ✅ Sabatina: entrevista real → veredito **39/100 INABILITADA por formalidade** (residência Itatira) — cena honesta forte
- ✅ Paywall: FREE_LIMIT=1 usado → Pix R$50 sandbox → simular pagamento → unlock confirmado
- ✅ Pipeline: 4 cards, banca 74/100 no Itapipoca, "R$1.160.000 em disputa"
- ✅ Agenda: R$8.800 a receber · R$3.500 recebido · R$2.800 atrasado
- ✅ Prospecção: 25 leads seedMapa (agências+feiras com contato e rapport)
- ✅ EPK público: /epk?email=lia@demo.dev
- ⚠️ Voz (Agora): UI pronta, não testado ponta a ponta (precisa de mic/sessão real)
- ⚠️ Prospecção caçada ao vivo (Firecrawl agent): não testado (custa crédito; Lia tem 0/1 free)
