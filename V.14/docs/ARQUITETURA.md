# Arquitetura

`src/engine.mjs` compra e descarta por ID de catálogo e identificador de cópia. Cada cópia evoluída carrega seu nível no estado da partida. A pontuação e as comparações de poder base incluem esse nível. A compra usada na evolução não cria uma nova cópia.

A rodada começa com cinco ofertas únicas. Uma renovação exclui as cinco ofertas anteriores. A partir da rodada 3, uma oferta é Épica. O bot recebe a mesma distribuição de raridades e duas compras por rodada. A oficina, a renovação e o descarte reiniciam na rodada seguinte.

`data/balance.mjs` separa as condições e o alvo de cada habilidade do formato visual. `src/main.mjs` combina símbolos com descrição acessível e pares numéricos. A regra de alvo preferencial e a leitura de poderes base são compartilhadas entre as cartas.
