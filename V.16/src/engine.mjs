import { ZONES } from '../data/balance.mjs';

export const MAX_PLAYED = 12;
const STARTING = ['01', '04', '08', '09', '12', '17', '26', '31', '38'];
const AREAS = Object.keys(ZONES);

export function emptyBoard() {
  return { A: [], V: [], AV: [] };
}

export function shuffled(items, rng = Math.random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(rng() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function offers(catalog, round, rng = Math.random, excluded = []) {
  const supply = round < 3 ? [['Comum', 3], ['Rara', 2]] : [['Comum', 2], ['Rara', 2], ['Épica', 1]];
  return shuffled(supply.flatMap(([rarity, count]) => shuffled(catalog.filter(card => card.rarity === rarity && !excluded.includes(card.id)), rng)
    .slice(0, count)), rng).map(card => card.id);
}

export function createGame(catalog, rng = Math.random) {
  let uid = 0;
  return {
    round: 1, phase: 'shop', offers: offers(catalog, 1, rng), purchases: [], refreshed: false, recycled: false,
    nextUid: STARTING.length * 2, board: emptyBoard(), result: null,
    players: [0, 1].map(() => ({ lives: 3, medals: 0, deck: STARTING.map(id => ({ id, uid: uid++ })) })),
  };
}

export function refresh(game, catalog, rng = Math.random) {
  if (game.phase !== 'shop' || game.refreshed || game.purchases.length) return false;
  game.offers = offers(catalog, game.round, rng, game.offers);
  game.refreshed = true;
  return true;
}

export function buysRemaining(game) {
  return (game.refreshed ? 1 : 2) - game.purchases.length;
}

function takeCard(game, side, id, target) {
  if (target) target.level = (target.level ?? 0) + 1;
  else game.players[side].deck.push({ id, uid: game.nextUid++ });
}

export function buy(game, id, targetUid = null) {
  if (game.phase !== 'shop' || buysRemaining(game) < 1 || !game.offers.includes(id) || game.purchases.some(bought => bought.id === id)) return false;
  const target = targetUid === null ? null : game.players[0].deck.find(unit => unit.uid === targetUid && unit.id === id);
  if (targetUid !== null && !target) return false;
  takeCard(game, 0, id, target);
  game.purchases.push({ id, evolved: Boolean(target) });
  return true;
}

export function recycle(game, uid) {
  if (!['shop', 'placement'].includes(game.phase) || game.recycled) return false;
  const index = game.players[0].deck.findIndex(card => card.uid === uid);
  if (index < 0) return false;
  game.players[0].deck.splice(index, 1);
  for (const area of AREAS) game.board[area] = game.board[area].filter(card => card.uid !== uid);
  game.recycled = true;
  return true;
}

export function startPlacement(game, catalog, cards, rng = Math.random) {
  if (game.phase !== 'shop') return false;
  const deck = game.players[1].deck;
  const candidates = offers(catalog, game.round, rng).map(id => {
    const card = cards.get(id);
    const copies = deck.filter(entry => entry.id === id).length;
    return { id, value: card.azul + card.vermelho + (card.effect ? 0.9 : 0) - copies * 0.6 + rng() * 2 };
  });
  candidates.sort((a, b) => b.value - a.value);
  for (const { id } of candidates.slice(0, 2)) {
    const copies = deck.filter(unit => unit.id === id).sort((left, right) => (right.level ?? 0) - (left.level ?? 0));
    takeCard(game, 1, id, deck.length >= MAX_PLAYED ? copies[0] : null);
  }
  game.phase = 'placement';
  return true;
}

export function countPlayed(board) {
  return Object.values(board).reduce((count, entries) => count + entries.length, 0);
}

export function place(game, uid, area) {
  if (game.phase !== 'placement' || (area !== null && !Object.hasOwn(ZONES, area))) return false;
  const instance = game.players[0].deck.find(card => card.uid === uid);
  if (!instance) return false;
  const source = AREAS.find(zone => game.board[zone].some(card => card.uid === uid));
  if (source === area || (!source && !area) || (!source && countPlayed(game.board) >= MAX_PLAYED)) return false;
  if (source) game.board[source] = game.board[source].filter(card => card.uid !== uid);
  if (area) game.board[area].push(instance);
  return true;
}

const resources = () => ({ azul: 0, vermelho: 0 });

export function unitCard(cards, unit) {
  const card = cards.get(unit.id);
  const level = unit.level ?? 0;
  return { ...card, uid: unit.uid, level, azul: card.azul + level, vermelho: card.vermelho + level };
}

function meetsCondition(condition, area, card, allies, opponents) {
  return (!condition.area || condition.area === area) &&
    (!condition.allies || allies.length >= condition.allies) &&
    (!condition.alliesAtMost || allies.length <= condition.alliesAtMost) &&
    (!condition.enemies || opponents.length >= condition.enemies) &&
    (!condition.alone || allies.length === 1) &&
    (!condition.outnumbered || opponents.length > allies.length) &&
    (!condition.strongerEnemy || opponents.some(enemy => enemy[condition.strongerEnemy] > card[condition.strongerEnemy])) &&
    (!condition.allyClass || allies.some(ally => ally !== card && ally.group === condition.allyClass)) &&
    (!condition.diverse || new Set(allies.map(ally => ally.group)).size >= 2);
}

const forArea = (area, value) => ZONES[area].color ? value[ZONES[area].color] : value.azul + value.vermelho;
const compare = ([left, right]) => left === right ? null : Number(right > left);

export function scoreRound(boards, cards, { log = true } = {}) {
  const lineups = boards.map(board => Object.fromEntries(AREAS.map(area => [area, board[area].map(unit => unitCard(cards, unit))])));
  const sums = lineups.map(lineup => Object.fromEntries(AREAS.map(area => [area, lineup[area].reduce((score, entry) => {
    score.azul += entry.azul;
    score.vermelho += entry.vermelho;
    return score;
  }, resources())])));
  const bonuses = boards.map(() => Object.fromEntries(AREAS.map(area => [area, resources()])));
  const events = [];
  for (const [side, lineup] of lineups.entries()) {
    for (const area of AREAS) {
      const allies = lineup[area];
      for (const card of allies) {
        const skill = card.effect;
        if (!skill || !meetsCondition(skill.condition, area, card, allies, lineups[1 - side][area])) continue;
        const targetArea = skill.target === 'ally' || skill.target === 'self' ? area : skill.target;
        if (!lineup[targetArea].length) continue;
        let target = card.name;
        if (skill.target === 'ally') {
          const color = skill.blue ? 'azul' : 'vermelho';
          const recipient = allies.reduce((best, ally) => ally !== card && (!best || ally[color] > best[color]) ? ally : best, null);
          if (!recipient) continue;
          target = recipient.name;
        } else if (targetArea !== area) target = `Placar de ${ZONES[targetArea].icon}`;
        bonuses[side][targetArea].azul += skill.blue;
        bonuses[side][targetArea].vermelho += skill.red;
        if (log) events.push({ side, area, targetArea, card: card.name, effect: skill.name, target, blue: skill.blue, red: skill.red });
      }
    }
  }

  const wins = [0, 0];
  const areas = Object.fromEntries(AREAS.map(area => {
    const base = sums.map(side => forArea(area, side[area]));
    const added = bonuses.map(side => forArea(area, side[area]));
    const scores = base.map((value, side) => value + added[side]);
    const winner = compare(scores);
    if (winner !== null) wins[winner]++;
    return [area, { base, added, scores, winner }];
  }));
  const majority = compare(wins);
  return { areas, wins, winner: majority ?? areas.AV.winner, tiebreak: majority === null && areas.AV.winner !== null, events };
}

const BOT_WEIGHTS = [[1.5, 1, 0.7], [1, 1.5, 0.7], [1.05, 0.8, 1.4], [0.8, 1.05, 1.4], [1, 1, 1]];

export function planBot(deck, cards, rng = Math.random) {
  // The estimates use its own available cards as a sample opponent.
  const sample = emptyBoard();
  shuffled(deck, rng).slice(0, MAX_PLAYED).forEach((card, i) => sample[AREAS[i % 3]].push(card));
  let chosen = emptyBoard();
  let best = -Infinity;
  for (let attempt = 0; attempt < 42; attempt++) {
    const board = emptyBoard();
    const pool = shuffled(deck, rng);
    if (attempt % 2 === 0) pool.sort((a, b) => {
      const left = unitCard(cards, a);
      const right = unitCard(cards, b);
      return right.azul + right.vermelho - left.azul - left.vermelho;
    });
    const weights = BOT_WEIGHTS[attempt % BOT_WEIGHTS.length];
    for (const unit of pool.slice(0, MAX_PLAYED)) {
      const card = unitCard(cards, unit);
      const picks = AREAS.map((area, i) => ({ area, value: (forArea(area, card) / (area === 'AV' ? 1.55 : 1)) * weights[i]
        + (card.effect?.condition.area === area ? 1.3 : 0) - board[area].length * 0.52 + rng() * 2.8 }));
      picks.sort((a, b) => b.value - a.value);
      board[picks[0].area].push(unit);
    }
    const result = scoreRound([board, sample], cards, { log: false });
    const margins = AREAS.map(area => (result.areas[area].scores[0] - result.areas[area].scores[1]) / (area === 'AV' ? 1.55 : 1)).sort((a, b) => a - b);
    const value = margins[0] * 0.3 + margins[1] * 1.5 + margins[2] * 0.45 + rng() * 2;
    if (value > best) {
      best = value;
      chosen = board;
    }
  }
  return chosen;
}

export function resolve(game, cards, rng = Math.random) {
  if (game.phase !== 'placement') return false;
  const bot = planBot(game.players[1].deck, cards, rng);
  game.result = { board: [game.board, bot], ...scoreRound([game.board, bot], cards) };
  const { winner } = game.result;
  if (winner !== null) {
    game.players[winner].medals++;
    game.players[1 - winner].lives--;
  }
  game.phase = winner !== null && (game.players[winner].medals >= 7 || game.players[1 - winner].lives <= 0) ? 'gameover' : 'result';
  return true;
}

export function nextRound(game, catalog, rng = Math.random) {
  if (game.phase !== 'result') return false;
  game.round++;
  game.phase = 'shop';
  game.offers = offers(catalog, game.round, rng);
  game.purchases = [];
  game.refreshed = false;
  game.recycled = false;
  game.board = emptyBoard();
  game.result = null;
  return true;
}
