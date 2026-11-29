# Validação

- `npm test --prefix V.13` verifica catálogo, ofertas, compra, reciclagem, limite, reserva, reposicionamento, placar, efeitos, desempate e progressão.
- `npm run build --prefix V.13` prepara a versão estática reutilizando as 50 artes existentes.
- `npm run balance --prefix V.13` simula 1.600 rodadas com semente fixa, formações de nove a doze cartas e escolhas de áreas variadas. Mede ativação, bônus útil por carta e distribuição por raridade. Todos os efeitos ativaram ao menos uma vez.
- No Chrome de desktop e com toque em 360 px, foram verificados coleção, oficina, reciclagem, escolha de oferta, 12 cartas em A, mudança de área, retomada após recarregar e placar.

| Raridade | Cartas | Sem efeito | Média de Azul + Vermelho base | Bônus útil médio por carta |
| --- | ---: | ---: | ---: | ---: |
| Comum | 24 | 4 | 4,17 | 0,37 |
| Rara | 16 | 2 | 5,25 | 0,76 |
| Épica | 10 | 2 | 5,90 | 1,42 |

O bônus útil é o que entra no placar com a formação simulada. Efeitos de carta única, como os de Pescador e Despertador, ativam pouco no ensaio de mesas cheias. Esses personagens têm 4 de base em sua cor principal para cumprir uma função mesmo quando a mesa está cheia.
