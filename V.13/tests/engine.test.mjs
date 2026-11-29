import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCatalog } from '../data/balance.mjs';
import { buy, countPlayed, createGame, emptyBoard, nextRound, offers, openPack, place, planBot, recycle, resolve, scoreRound, startPlacement } from '../src/engine.mjs';

const original = JSON.parse(await readFile(new URL('../../V.12/data/cards.json', import.meta.url)));
const catalog = buildCatalog(original);
const cards = new Map(catalog.map(card => [card.id, card]));
const fixed = () => 0.58;
const unit = (id, uid = 0) => ({ id, uid });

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

test('oficina oferece cinco IDs distintos, uma compra, reciclagem de uma cópia e bot abastecido', () => {
  for (const pack of ['azul', 'vermelho', 'flex']) for (const round of [1, 2, 3, 7]) {
    const offer = offers(catalog, pack, round, fixed);
    assert.equal(new Set(offer).size, 5);
    assert.equal(offer.filter(id => cards.get(id).rarity === 'Épica').length, Number(round >= 3));
  }
  const game = createGame();
  const first = game.players[0].deck[0];
  assert.ok(recycle(game, first.uid));
  assert.equal(recycle(game, game.players[0].deck[0].uid), false);
  assert.ok(openPack(game, catalog, 'azul', fixed));
  assert.equal(openPack(game, catalog, 'vermelho', fixed), false);
  assert.equal(startPlacement(game, catalog, cards, fixed), false);
  assert.ok(buy(game, game.offers[0]));
  assert.equal(buy(game, game.offers[1]), false);
  assert.ok(startPlacement(game, catalog, cards, fixed));
  assert.equal(game.players[0].deck.length, 9);
  assert.equal(game.players[1].deck.length, 10);
});

test('todas as 12 na A, reserva maior que 12, reposicionar e liberar vagas', () => {
  const game = createGame();
  game.phase = 'placement';
  for (let i = 0; i < 6; i++) game.players[0].deck.push(unit('01', 100 + i));
  const deck = game.players[0].deck;
  for (const entry of deck.slice(0, 12)) assert.ok(place(game, entry.uid, 'A'));
  assert.equal(game.board.A.length, 12);
  assert.deepEqual([game.board.V.length, game.board.AV.length], [0, 0]);
  assert.equal(place(game, deck[12].uid, 'V'), false);
  assert.ok(place(game, deck[0].uid, 'AV'));
  assert.ok(place(game, deck[1].uid, null));
  assert.ok(place(game, deck[12].uid, 'V'));
  assert.equal(countPlayed(game.board), 12);
  assert.equal(deck.length, 15);
  assert.equal(place(game, 999, 'AV'), false);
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

test('a pontuação usa base comum para condições e efeitos de áreas diferentes', () => {
  const left = { A: [unit('01')], V: [], AV: [unit('07', 7), unit('46', 46)] };
  const right = { A: [], V: [], AV: [unit('08', 8), unit('19', 19)] };
  const score = scoreRound([left, right], cards);
  assert.deepEqual(score.areas.A.scores, [6, 0]);
  assert.deepEqual(score.areas.AV.added, [4, 0]);
  assert.equal(score.events.length, 2);
  assert.equal(cards.get('01').azul, 3);
});

test('a reserva do bot também pode superar 12 e o resultado só concede uma medalha', () => {
  const deck = catalog.slice(0, 20).map(card => unit(card.id, Number(card.id)));
  assert.equal(countPlayed(planBot(deck, cards, fixed)), 12);
  const game = createGame();
  game.phase = 'placement';
  game.round = 7;
  game.players[1].deck = [];
  assert.ok(place(game, game.players[0].deck[0].uid, 'A'));
  assert.ok(resolve(game, cards, fixed));
  assert.equal(resolve(game, cards, fixed), false);
  assert.equal(game.players[0].medals, 1);
  assert.ok(nextRound(game));
  assert.equal(game.phase, 'placement');
  assert.equal(game.round, 8);
  assert.equal(countPlayed(game.board), 0);
});
