# V.20 · Tela inteira

Base `v.19`. O build reutiliza cartas e fontes da V.12 e os 15 cenários WebP da V.19. O arquivo `DEPLOY.json` do ZIP registra o commit publicado e o deploy anterior.

## Changelog e arquitetura

- Todas as telas ocupam a largura disponível. A oficina mantém o baralho na parte inferior e mostra as ofertas acima.
- As três áreas da arena e do resultado ficam lado a lado em telas largas, com o placar alinhado. Uma área comporta até duas fileiras de seis cartas por lado, sem rolagem interna.
- Em telas estreitas, os três placares ficam lado a lado. Toque em um placar para consultar as cartas da área. As ofertas compactas abrem o efeito no botão de informações.
- Coleção, baralho, descarte, seleção de cópias e histórico de efeitos usam páginas quando a lista ultrapassa o espaço disponível. As regras e o salvamento da partida seguem compatíveis com a V.19.

## Testes

- Execute `npm test --prefix V.20`, `npm run balance --prefix V.20` e `npm run build --prefix V.20`.
- A validação no Chrome cobre 1920 × 1080, 1920 × 940, 1366 × 768, 360 × 800 e 390 × 700. Confere a ausência de rolagem na página e nos painéis, as 50 cartas da coleção, a paginação, os pop-ups e a arena com 12 cartas de cada lado na mesma área.

## Limitações e próximos passos

- Em janelas muito baixas ou com zoom elevado, o navegador pode oferecer rolagem para manter todos os controles acessíveis.
