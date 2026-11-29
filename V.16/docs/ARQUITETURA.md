# Arquitetura

`src/main.mjs` compõe a moldura pelo mesmo renderizador de retrato completo e miniatura. As cópias em jogo usam o poder calculado por `unitCard`, incluindo os níveis. O catálogo contém as descrições e os identificadores que apoiam a simulação e os testes do motor.

`src/style.css` usa raios, retícula e moldura em quadrinhos com as 50 artes já disponíveis. `scripts/build.mjs` reúne o site estático para o domínio de produção do projeto `ducksnrobots`.
