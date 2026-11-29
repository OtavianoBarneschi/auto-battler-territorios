# Arquitetura

`data/balance.mjs` associa os perfis aos IDs de 01 a 50 do catálogo. Os efeitos declaram condições sobre área, presença, classe ou poderes base e indicam alvo e bônus. O texto em português deriva da mesma configuração usada pelo motor.

`src/engine.mjs` controla a oficina, o baralho, a colocação, a pontuação e a progressão. O limite é por jogador e a ordem em cada área é a ordem das jogadas naquele local. Os efeitos consultam a mesma fotografia dos poderes base, então a resolução é aditiva e cada efeito ativa no máximo uma vez por carta. No suporte a uma única aliada, o maior poder base na cor do bônus define o alvo e a primeira jogada desempata.

`src/main.mjs` apresenta preparação, arena, resultado e coleção. O estado da partida é salvo no navegador. O bot escolhe sua formação a partir do próprio baralho e avalia variantes com um adversário estimado. A tela de resultado mostra base e bônus em cada área, além das ativações.

`scripts/build.mjs` empacota os arquivos estáticos, as 50 artes WebP e duas fontes já presentes na V.12. O diretório gerado é `V.13/dist`, publicado no ramo de prévia `v13` do projeto `ducksnrobots`.
