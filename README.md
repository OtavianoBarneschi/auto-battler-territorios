# DUCKS N ROBOTS

A versão pública estável é a V.11, com Tech Industrial, cartas Impacto e Estação de Reciclagem. [Jogar em produção](https://auto-battler-territorios.pages.dev/)

A **V.12 — Mobile Experience** está disponível para teste em um projeto separado do Cloudflare Pages, publicado a partir da tag `v.12`. [Abrir preview](https://ducksnrobots.pages.dev/)

**V.13 — Azul e Vermelho.** A disputa usa pontos em A, V e AV, com até 12 cartas jogadas por jogador. A coleção tem novos poderes, raridades e efeitos. [Testar a V.13](https://v13.ducksnrobots.pages.dev/)

**V.14 — Oficina e evolução.** Cinco ofertas por rodada, duas compras ou uma renovação seguida de uma compra, evolução de duplicatas e efeitos com iconografia. [Testar a V.14](https://v14.ducksnrobots.pages.dev/)

Para jogar a V.14 localmente, rode `npm start --prefix V.14`. O comando `npm test --prefix V.14` verifica a oficina, o descarte, a evolução e a pontuação.

Para executar a V.13 localmente, use Node 22+ e rode `npm start --prefix V.13` na raiz. A compilação reutiliza as imagens da V.12. Os comandos `npm test --prefix V.13` e `npm run balance --prefix V.13` verificam as regras e a amostra de balanceamento.

Para executar localmente, abra `V.12` com Node 22+ e rode `npm start`. Use `npm test` para validar dentro do repositório. Auditoria, arquitetura e validação estão em `V.12/AUDITORIA.md` e `V.12/docs/`.
