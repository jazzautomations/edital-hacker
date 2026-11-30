# Segurança de dados e custo do coach — 30/11/2026

Pedido: reforçar proteção de documentos/dados sensíveis e entender custo antes de rever preço.
Dono: Codex. Equipe e vídeo continuam Felipe + Bebé; geração sintética interrompida.

## Aceite

- Funções de dados privados conferem sessão e titularidade no backend; conhecer um ID não concede acesso.
- Verificar também IDs secundários para impedir referências cruzadas entre perfis.
- Backend autenticado mantém operações do coach e rotinas agendadas.
- Cofre não devolve URLs públicas nem IDs do armazenamento. Download autentica toda requisição e usa no-store/attachment/nosniff.
- Upload autentica antes de armazenar, impõe limite real e valida formato. Não aceitar storageId arbitrário do navegador.
- Não alegar criptografia ponta a ponta: o provedor usa AES-256 em repouso e TLS em trânsito, o servidor autorizado processa dados.
- Registrar consumo de tokens sem salvar prompts, respostas ou credenciais no ledger; distinguir custo estimado de fatura.
- Testes de acesso anônimo, sessão inválida, outro titular, referência cruzada e credenciais em payload persistido.
- TypeScript e build verdes. Preços comerciais não mudam até decisão explícita sobre valores; relatório usa cenários e tarifas citadas.

## Fontes

- https://www.convex.dev/security
- https://docs.convex.dev/file-storage/serve-files
- Tarifas de modelos/provedores verificadas em fontes oficiais na análise de custos.
