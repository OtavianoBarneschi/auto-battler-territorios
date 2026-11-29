# V.18 · Batalha em turnos alternados

Base `v.17`. O build reutiliza o catálogo, as artes e as fontes da V.12. O ZIP leva `DEPLOY.json` com o commit, o link de produção e o deploy para rollback.

## Changelog e arquitetura

- Ao entrar na arena, `prepareDraws` embaralha cópias de cada baralho e separa até 12 por lado. A tela mostra só a carta atual do jogador, além das cartas já jogadas pelos dois lados.
- O jogador escolhe a área e o bot responde com uma única carta. O bot avalia suas opções usando a mesa visível e sua carta da vez. A colocação permanece na área escolhida.
- Se um lado esgotar a fila primeiro, o outro termina as suas cartas, uma de cada vez. Só depois as áreas ficam prontas para pontuar.
- O descarte na arena se aplica à carta atual e consome uma revelação. A oficina continua oferecendo o descarte de uma cópia específica antes da arena.

## Testes

- `npm test --prefix V.18` valida compras, alternância, descarte, teto de 12, esgotamento desigual, efeitos e progressão.
- `npm run balance --prefix V.18` valida ativações em 1.600 formações simuladas.
- No Chrome desktop e móvel, o fluxo cobre 12 cartas em Azul, retomada após recarregar, descarte e conclusão automática das cartas restantes do bot.

## Limitações e próximos passos

- Uma partida da V.17 salva na arena preserva baralhos, vidas e rodada. A colocação da rodada recomeça no formato alternado.
- Avaliar em jogo humano a força do bot ao decidir com apenas a carta atual e a mesa visível.
