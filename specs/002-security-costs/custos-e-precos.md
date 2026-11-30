# Manager — custos e proposta de preço (30/11/2026)

Proposta para decisão comercial. Nenhum preço nem franquia foi alterado por este documento.

## O que o sistema cobra hoje

- Sabatina avulsa: R$ 9,90; **não é o preço da assinatura**.
- Manager: R$ 49,90/mês ou R$ 479/ano. Franquia: 200 mensagens/dia, 30 minutos de voz/mês, 6 prospecções/mês.
- Pro: R$ 99,90/mês ou R$ 959/ano. Franquia: 500 mensagens/dia, 120 minutos de voz/mês, 20 prospecções/mês.
- Pacotes: +30 minutos por R$ 19,90; +5 prospecções por R$ 19,90.
- Fonte do preço efetivamente cobrado: produtos AbacatePay e variável ABACATE_UNLOCK_PRICE_CENTS. Mudar só textos não muda checkout.

## Coach por texto: estimativa por mensagem, não custo medido histórico

O loop pode fazer até quatro chamadas de IA por mensagem. Falhas e fallback podem adicionar trabalho pago.
Na Vercel, a primeira opção do código é o AI Gateway, por padrão openai/gpt-4.1-mini. Uma resposta bem-sucedida pode vir de outro provedor/modelo em fallback.
As variáveis de produção LLM_MODEL e LLM_BASE_URL estão protegidas; o pull não revelou seus valores. O ledger novo registra o provedor e o modelo efetivamente selecionados para cada resposta.

Tarifa usada neste cenário: GPT-4.1-mini no Gateway, US$ 0,40 por milhão de tokens de entrada e US$ 1,60 por milhão de saída. Sem desconto de cache no cenário.

| Cenário | Tokens somados | Custo de IA estimado |
|---|---|---:|
| Mensagem simples, uma chamada | 5.000 entrada + 500 saída | US$ 0,0028 |
| Mensagem com quatro rodadas | 20.000 entrada + 2.000 saída | US$ 0,0112 |
| Mensagem pesada com quatro rodadas | 32.000 entrada + 4.000 saída | US$ 0,0192 |

São hipóteses de tamanho, não amostras medidas. Busca Firecrawl, chamadas extras dentro de ferramentas, e-mails, armazenamento, hospedagem, taxas e impostos ficam fora desses valores.

Em 30 dias, usar toda a franquia atual de 200 mensagens/dia equivale a 6.000 mensagens: US$ 16,80 no cenário simples ou US$ 67,20 no de quatro rodadas. No Pro, 15.000 mensagens: US$ 42,00 ou US$ 168,00. Não se pode precificar assumindo que todo mundo usa só uma fração sem medir.

## Voz: tarifa pública atual

Agora Conversational AI: US$ 0,10/minuto. Inclui os modelos selecionados de ASR, LLM e TTS com chave gerenciada. Trazer chave própria não reduz essa tarifa. O LLM próprio do coach pode gerar cobrança adicional no nosso Gateway/provedor.
RTC do participante humano: US$ 0,00099/minuto, conforme exemplo oficial de uma pessoa e um agente. Descontos, free tier e contratos da conta não foram abatidos.

| Duração/franquia | Agora + RTC estimados, antes do LLM próprio e outros serviços |
|---|---:|
| 5 minutos | US$ 0,50495 |
| 10 minutos | US$ 1,00990 |
| 30 minutos | US$ 3,02970 |
| 60 minutos | US$ 6,05940 |
| 120 minutos | US$ 12,11880 |

Em câmbio **hipotético** de R$ 5,50/US$ (não é cotação), 10 minutos custariam R$ 5,55 e a franquia Pro de 120 minutos, R$ 66,65 só nesses dois componentes. Vender 30 minutos por R$ 19,90 deixaria aproximadamente R$ 3,24 para LLM próprio, tributos, pagamento e margem nesse câmbio.

## O que muda com a instrumentação

- Cada rodada do coach texto/voz, boas-vindas e sabatina texto registra tokens retornados pelo provedor, modelo e provedor. Não guarda prompts nem documentos nesse ledger.
- Custo calculado é **estimativa por tarifa pública**, não fatura. Modelo sem tarifa ou resposta sem usage ficam explicitamente sem preço, sem inventar custo zero.
- Consulta autenticada costs:mine mostra somatório mensal das chamadas instrumentadas.
- Ainda precisa conciliar fatura Agora e tempo das sessões, Firecrawl e demais ferramentas para obter custo total por cliente. Nada retroativo foi apresentado como medido.

## Proposta inicial para validar

Cobrar por preparo e organização da carreira; manter consumo caro delimitado. Os valores abaixo são uma hipótese de oferta e não evidência de disposição a pagar.

| Oferta proposta | Preço para testar | Franquia proposta, a validar com uso e custo |
|---|---:|---|
| Radar | Grátis | Navegação e perfil; amostra de preparo limitada |
| Preparar um edital | R$ 49 avulso | Até 3 sabatinas no mesmo edital, parecer e checklist; sem voz incluída |
| Manager | R$ 99/mês | 300 mensagens de texto/mês, 3 prospecções/mês; voz avulsa |
| Manager Pro | R$ 199/mês | 800 mensagens de texto/mês, 6 prospecções/mês e 20 minutos de voz/mês |
| Voz adicional | R$ 39 por 30 minutos | Rever conforme contrato/fatura Agora e câmbio efetivo |

No cenário de quatro rodadas, 300 mensagens = US$ 3,36 e 800 = US$ 8,96 só de LLM. Vinte minutos de voz = US$ 2,0198 mais eventual LLM próprio. Não são margens finais: falta medir pesquisas, infraestrutura, meios de pagamento e impostos. Restringir também orçamento de saída, quantidade de ferramentas e abuso para que as médias não escondam extremos.

Evitar plano anual até validar uso e preço. Preço premium exige fluxo completo confiável e suporte; não vender "documentos seguros", aprovação de edital ou renda garantida como promessa absoluta.

## Fontes oficiais consultadas

- https://vercel.com/ai-gateway/models/openai/gpt-4.1-mini
- https://console.groq.com/docs/models
- https://docs.agora.io/en/ai/reference/pricing
- https://www.agora.io/en/pricing/conversational-ai-engine/
- https://www.convex.dev/security
- https://docs.convex.dev/file-storage/serve-files
