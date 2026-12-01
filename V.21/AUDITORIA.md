# V.21 · Feedback de partida

Base `v.20`. O build reutiliza cartas e fontes da V.12 e os cenários da V.19. As quatro ilustrações transparentes e os efeitos sonoros derivam dos vídeos aprovados. Consulte `ARTES.md` para os prompts e `DEPLOY.json` no ZIP para dados de publicação e rollback.

## Changelog e arquitetura

- Na oficina, a carta comprada viaja até sua posição no baralho. A evolução une as duas cartas, mostra a versão evoluída e indica o bônus de +1 em cada atributo.
- Na arena, a carta se encaixa com um pulso de contato. A entrada visual da carta do bot segue a do jogador.
- No resultado, Azul, Vermelho e Soma contam da base ao total com efeitos. A Soma recebe um destaque dourado quando decide o desempate.
- `src/impacto.mjs` recebe eventos confirmados da interface. A camada de efeitos usa animações locais, independe do motor e libera seus elementos quando a tela muda. Pontuação, turnos e salvamento continuam a cargo do motor.
- A engrenagem controla os sons e o movimento reduzido. A preferência do sistema define o movimento inicial. Com a redução ativa, a interface destaca os destinos e mostra os resultados imediatamente.

## Testes

- `npm test --prefix V.21`, `npm run balance --prefix V.21` e `npm run build --prefix V.21`.
- Fluxos em Chrome com compra, evolução, jogada, placar, desempate, interrupção de efeitos e preferências. Teste de ausência de rolagem durante essas ações.

## Limitações e próximos passos

- O navegador libera efeitos sonoros a partir da primeira interação. Quando um áudio ainda estiver carregando, o efeito visual aparece na hora.
- Ajuste volume e intensidade após partidas completas de teste.
