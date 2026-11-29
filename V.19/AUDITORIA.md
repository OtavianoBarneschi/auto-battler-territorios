# V.19 · Rotação de mapas

Base `v.18`. O build reutiliza as artes de cartas e fontes da V.12. Os 15 cenários WebP foram criados com ImageGen e estão em `assets/mapas`. Consulte `docs/ARTE.md` para os prompts. O ZIP inclui `DEPLOY.json` com o commit publicado e o deploy anterior.

## Changelog e arquitetura

- Cada nova partida avança um mapa. A sequência percorre os 15 cenários antes de voltar ao primeiro. O identificador é persistido junto ao estado da partida, aparecendo na preparação, na arena e no resultado.
- O tabuleiro compartilhado mostra o bot em cima e você embaixo. As três áreas têm placar central com o líder e números com efeitos aplicados. A faixa de cartas de cada lado desliza quando a área fica cheia.
- O tabuleiro final usa as mesmas posições, a mesma arte e a pontuação confirmada pelo motor. Os turnos alternados da V.18 continuam sendo resolvidos pelo motor.

## Testes

- `npm test --prefix V.19` valida o ciclo e a presença dos 15 WebP, os turnos, o limite, os efeitos e o resultado.
- `npm run balance --prefix V.19` percorre 1.600 rodadas para conferir ativações.
- No Chrome desktop e mobile, verificar rotação na interface, persistência após recarregar, placares, navegação, posicionamento e resultado.

## Limitações e próximos passos

- Uma partida anterior sem mapa registrado recebe Hangar. A rotação usa o último mapa salvo no navegador.
- Monitorar a legibilidade das cartas com o tabuleiro cheio e em orientação de tela reduzida.
