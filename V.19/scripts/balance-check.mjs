import { readFile } from 'node:fs/promises';
import { buildCatalog, RARITIES } from '../data/balance.mjs';
import { emptyBoard, scoreRound, shuffled } from '../src/engine.mjs';

const original = JSON.parse(await readFile(new URL('../../V.12/data/cards.json', import.meta.url)));
const catalog = buildCatalog(original);
const cards = new Map(catalog.map(card => [card.id, card]));
const observed = new Map(catalog.map(card => [card.name, { plays: 0, hits: 0, extra: 0 }]));
const zones = ['A', 'V', 'AV'];
let seed = 0x0d13d00c;
function rng() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

const rounds = 1600;
const wins = [0, 0];
let draws = 0;
for (let index = 0; index < rounds; index++) {
  const boards = [0, 1].map(side => {
    const board = emptyBoard();
    const strategy = (index + side) % 5;
    for (const card of shuffled(catalog, rng).slice(0, 9 + (index % 4))) {
      const value = [card.azul, card.vermelho, (card.azul + card.vermelho) / 1.6];
      const best = zones.map((area, i) => ({ area, score: value[i] + (strategy === i ? 1.4 : 0) +
        (card.effect?.condition.area === area ? 1.2 : 0) - board[area].length * (strategy === 4 ? 0.1 : 0.7) + rng() * 4.5 }));
      best.sort((a, b) => b.score - a.score);
      board[best[0].area].push({ id: card.id, uid: Number(card.id) + 100 * side });
      observed.get(card.name).plays++;
    }
    return board;
  });
  const result = scoreRound(boards, cards);
  if (result.winner === null) draws++;
  else wins[result.winner]++;
  for (const event of result.events) {
    const observedCard = observed.get(event.card);
    observedCard.hits++;
    observedCard.extra += (event.targetArea === 'V' ? 0 : event.blue) + (event.targetArea === 'A' ? 0 : event.red);
  }
}

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
console.table(RARITIES.map(rarity => {
  const group = catalog.filter(card => card.rarity === rarity);
  return { raridade: rarity, cartas: group.length, semEfeito: group.filter(card => !card.effect).length,
    baseMédia: mean(group.map(card => card.azul + card.vermelho)).toFixed(2),
    bônusÚtilPorCarta: mean(group.map(card => observed.get(card.name).extra / observed.get(card.name).plays)).toFixed(2) };
}));
const effects = catalog.filter(card => card.effect).map(card => {
  const stats = observed.get(card.name);
  return { name: card.name, plays: stats.plays, rate: stats.hits / stats.plays, extra: stats.extra / stats.plays };
}).sort((a, b) => a.rate - b.rate);
console.table(effects.map(({ name, plays, rate, extra }) => ({ carta: name, amostras: plays,
  ativação: `${(rate * 100).toFixed(1)}%`, bônusÚtil: extra.toFixed(2) })));
console.log({ rounds, wins, draws });
if (effects.some(card => card.rate === 0)) throw new Error('Houve efeitos sem ativação na amostra.');
