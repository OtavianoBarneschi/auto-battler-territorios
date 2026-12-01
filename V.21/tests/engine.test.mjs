import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatalog } from '../data/balance.mjs';
import { MAPS, mapFor } from '../data/maps.mjs';
import { buy, buysRemaining, countPlayed, createGame, emptyBoard, nextRound, offers, place, playRemainingBot, prepareDraws, readyToScore, discardDraw, recycle, refresh, resolve, scoreRound, startPlacement, unitCard } from '../src/engine.mjs';

const original = JSON.parse(await readFile(new URL('../../V.12/data/cards.json', import.meta.url)));
const catalog = buildCatalog(original);
const cards = new Map(catalog.map(card => [card.id, card]));
const fixed = () => 0.58;
const unit = (id, uid = 0) => ({ id, uid });

test('visita 15 mapas em sequência, repete depois do último e mantém o mapa entre rodadas', async () => {
  let game = createGame(catalog, fixed);
  const visited = [];
  for (let index = 0; index < MAPS.length; index++) {
    visited.push(game.mapId);
    const map = mapFor(game.mapId);
    const art = await readFile(new URL(`../../V.19/${map.art}`, import.meta.url));
    assert.equal(art.subarray(8, 12).toString(), 'WEBP');
    game.phase = 'result';
    assert.ok(nextRound(game, catalog, fixed));
    assert.equal(game.mapId, map.id);
    game = createGame(catalog, fixed, game.mapId);
  }
  assert.equal(visited.length, 15);
  assert.equal(new Set(visited).size, 15);
  assert.equal(game.mapId, visited[0]);
  assert.equal(mapFor('antigo').id, visited[0]);
});

test('50 cartas, 24/16/10, três bases sem efeito compensadas e todos os personagens da V.12', () => {
  assert.deepEqual(catalog.map(card => card.name), original.map(card => card.name));
  const count = group => ['Comum', 'Rara', 'Épica'].map(rarity => catalog.filter(card => card.group === group && card.rarity === rarity).length);
  assert.deepEqual(count('Pato'), [12, 8, 5]);
  assert.deepEqual(count('Robô'), [12, 8, 5]);
  for (const card of catalog) {
    assert.ok(Number.isInteger(card.azul) && Number.isInteger(card.vermelho));
    const budget = { Comum: 5, Rara: 6, Épica: 7 }[card.rarity];
    if (!card.effect) assert.equal(card.azul + card.vermelho, budget);
    else assert.ok(card.effect.text && card.effect.blue + card.effect.red <= 4);
  }
});

test('oficina oferece cinco IDs distintos, duas compras e o bot também recebe duas cartas', () => {
  for (const round of [1, 2, 3, 7, 8, 30]) {
    const offer = offers(catalog, round, fixed);
    assert.equal(new Set(offer).size, 5);
    assert.equal(offer.filter(id => cards.get(id).rarity === 'Épica').length, Number(round >= 3));
  }
  const game = createGame(catalog, fixed);
  assert.ok(buy(game, game.offers[0]));
  assert.equal(buy(game, game.offers[0]), false);
  assert.equal(refresh(game, catalog, fixed), false);
  assert.ok(buy(game, game.offers[1]));
  assert.equal(buy(game, game.offers[2]), false);
  assert.ok(startPlacement(game, catalog, cards, fixed));
  assert.equal(game.players[0].deck.length, 11);
  assert.equal(game.players[1].deck.length, 11);
});

test('renovar troca as cinco ofertas e usa uma das possibilidades de compra', () => {
  const game = createGame(catalog, fixed);
  const before = game.offers;
  assert.ok(refresh(game, catalog, fixed));
  assert.equal(game.offers.length, 5);
  assert.ok(game.offers.every(id => !before.includes(id)));
  assert.equal(buysRemaining(game), 1);
  assert.equal(refresh(game, catalog, fixed), false);
  assert.ok(buy(game, game.offers[0]));
  assert.equal(buy(game, game.offers[1]), false);
});

test('duplicata pode ficar separada ou evoluir uma cópia específica, persistindo no placar', () => {
  const game = createGame(catalog, fixed);
  const deck = game.players[0].deck;
  const first = deck[0];
  game.offers = [first.id, '06'];
  assert.ok(buy(game, first.id));
  const copy = deck.at(-1);
  assert.notEqual(copy.uid, first.uid);
  assert.equal(copy.id, first.id);
  assert.equal(buy(game, '06', copy.uid), false);
  game.purchases = [];
  assert.ok(buy(game, first.id, copy.uid));
  assert.equal(deck.length, 10);
  assert.equal(copy.level, 1);
  assert.equal(first.level, undefined);
  assert.equal(unitCard(cards, copy).azul, cards.get(copy.id).azul + 1);
  assert.equal(unitCard(cards, copy).vermelho, cards.get(copy.id).vermelho + 1);
  assert.deepEqual(scoreRound([{ A: [], V: [], AV: [copy] }, emptyBoard()], cards).areas.AV.scores, [6, 0]);
});

test('revela uma carta por jogador, descarta só a atual e consome a revelação', () => {
  const game = createGame(catalog, fixed);
  assert.ok(startPlacement(game, catalog, cards, fixed));
  const [first, second] = game.draws[0];
  assert.equal(recycle(game, second.uid), false);
  assert.equal(resolve(game, cards), false);
  assert.ok(discardDraw(game, cards, fixed));
  assert.equal(countPlayed(game.board), 0);
  assert.equal(countPlayed(game.botBoard), 1);
  assert.equal(game.draws[0][0].uid, second.uid);
  assert.equal(game.players[0].deck.some(unit => unit.uid === first.uid), false);
  assert.equal(discardDraw(game, cards, fixed), false);
  assert.ok(place(game, 'A', cards, fixed));
  assert.equal(game.board.A[0].uid, second.uid);
  assert.equal(countPlayed(game.botBoard), 2);
});

test('embaralha sem mudar o baralho e permite jogar as primeiras 12 só em Azul', () => {
  const game = createGame(catalog, fixed);
  game.phase = 'placement';
  for (let index = 0; index < 6; index++) game.players[0].deck.push(unit('01', 100 + index));
  const deckOrder = game.players[0].deck.map(card => card.uid);
  prepareDraws(game, fixed);
  const order = game.draws[0].map(card => card.uid);
  assert.notDeepEqual(order, deckOrder.slice(0, 12));
  for (let index = 0; index < 12; index++) assert.ok(place(game, 'A', cards, fixed));
  assert.deepEqual(game.board.A.map(card => card.uid), order);
  assert.deepEqual(game.players[0].deck.map(card => card.uid), deckOrder);
  assert.deepEqual([game.board.V.length, game.board.AV.length], [0, 0]);
  assert.equal(place(game, 'V', cards, fixed), false);
  assert.ok(readyToScore(game));
});

test('cada área usa a cor correta, AV desempata e empate completo fica empate', () => {
  const left = { A: [unit('07')], V: [], AV: [unit('01')] };
  const right = { A: [], V: [], AV: [unit('28')] };
  const score = scoreRound([left, right], cards);
  assert.deepEqual(score.areas.A.scores, [5, 0]);
  assert.deepEqual(score.areas.AV.scores, [4, 7]);
  assert.deepEqual(score.wins, [1, 1]);
  assert.equal(score.winner, 1);
  assert.equal(score.tiebreak, true);
  assert.equal(scoreRound([left, left], cards).winner, null);
});

test('suporte escolhe maior poder base, com ordem de colocação como último desempate', () => {
  const left = { A: [], V: [], AV: [unit('33', 1), unit('07', 3), unit('36', 2), unit('01', 4)] };
  const score = scoreRound([left, emptyBoard()], cards);
  const event = score.events.find(item => item.effect === 'Cópia de emergência');
  assert.equal(event.target, 'Cowboy');
  assert.equal(score.areas.AV.added[0], 2);
  assert.equal(score.areas.A.added[0], 0);
});

test('texto dos efeitos mostra condição, área, bônus e alvo a partir das regras', () => {
  const guard = cards.get('01').effect;
  assert.match(guard.conditionText, /● Azul.*2 cartas suas contando esta/);
  assert.match(guard.text, /\+1 \| \+0.*Para esta carta/);
  const support = cards.get('33').effect;
  assert.match(support.targetText, /outra aliada com maior ● Azul base/);
  const signal = cards.get('07').effect;
  assert.match(signal.conditionText, /■ Soma.*2 cartas suas/);
  assert.match(signal.targetText, /placar em ● Azul, se tiver uma carta sua lá/);
});

test('a pontuação usa base comum para condições e efeitos de áreas diferentes', () => {
  const left = { A: [unit('01')], V: [], AV: [unit('07', 7), unit('46', 46)] };
  const right = { A: [], V: [], AV: [unit('08', 8), unit('19', 19)] };
  const score = scoreRound([left, right], cards);
  assert.deepEqual(score.areas.A.scores, [6, 0]);
  assert.deepEqual(score.areas.AV.added, [4, 0]);
  assert.equal(score.events.length, 2);
  assert.equal(cards.get('01').azul, 3);
});

test('o bot termina quando o jogador esgota a fila, com limite próprio de 12', () => {
  const game = createGame(catalog, fixed);
  game.phase = 'placement';
  game.players[0].deck = [unit('01', 0)];
  game.players[1].deck = catalog.slice(0, 20).map(card => unit(card.id, 100 + Number(card.id)));
  prepareDraws(game, fixed);
  assert.equal(playRemainingBot(game, cards, fixed), false);
  assert.ok(place(game, 'A', cards, fixed));
  assert.equal(countPlayed(game.botBoard), 1);
  assert.equal(readyToScore(game), false);
  for (let i = 1; i < 12; i++) assert.ok(playRemainingBot(game, cards, fixed));
  assert.equal(countPlayed(game.botBoard), 12);
  assert.equal(playRemainingBot(game, cards, fixed), false);
  assert.ok(readyToScore(game));
});

test('pontua uma vez e a rodada seguinte abre uma nova oficina', () => {
  const game = createGame(catalog, fixed);
  game.phase = 'placement';
  game.round = 7;
  game.players[1].deck = [];
  prepareDraws(game, fixed);
  while (game.draws[0].length) assert.ok(place(game, 'A', cards, fixed));
  assert.ok(resolve(game, cards));
  assert.equal(resolve(game, cards), false);
  assert.equal(game.players[0].medals, 1);
  assert.ok(nextRound(game, catalog, fixed));
  assert.equal(game.phase, 'shop');
  assert.equal(game.round, 8);
  assert.equal(game.offers.length, 5);
  assert.equal(buysRemaining(game), 2);
  assert.equal(game.recycled, false);
  assert.equal(countPlayed(game.board), 0);
});
