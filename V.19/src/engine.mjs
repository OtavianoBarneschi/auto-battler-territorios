import { ZONES } from '../data/balance.mjs';
import { nextMapId } from '../data/maps.mjs';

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

export function createGame(catalog, rng = Math.random, previousMapId = null) {
  let uid = 0;
  return {
    round: 1, phase: 'shop', mapId: nextMapId(previousMapId), offers: offers(catalog, 1, rng), purchases: [], refreshed: false, recycled: false,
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
  if (game.phase === 'placement' && currentDraw(game)?.uid !== uid) return false;
  const index = game.players[0].deck.findIndex(card => card.uid === uid);
  if (index < 0) return false;
  game.players[0].deck.splice(index, 1);
  if (game.phase === 'placement') game.draws[0].shift();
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
  prepareDraws(game, rng);
  return true;
}

export function prepareDraws(game, rng = Math.random) {
  game.board = emptyBoard();
  game.botBoard = emptyBoard();
  game.draws = game.players.map(player => shuffled(player.deck, rng).slice(0, MAX_PLAYED));
  game.drawLimits = game.draws.map(queue => queue.length);
  game.lastBot = null;
}

export function countPlayed(board) {
  return Object.values(board).reduce((count, entries) => count + entries.length, 0);
}

export const currentDraw = game => game.draws?.[0][0];
export const readyToScore = game => game.phase === 'placement' && game.draws?.every(queue => !queue.length) === true;

export function place(game, area, cards, rng = Math.random) {
  if (game.phase !== 'placement' || !Object.hasOwn(ZONES, area) || !currentDraw(game)) return false;
  game.board[area].push(game.draws[0].shift());
  playBot(game, cards, rng);
  return true;
}

export function discardDraw(game, cards, rng = Math.random) {
  const unit = currentDraw(game);
  if (game.phase !== 'placement' || !unit || !recycle(game, unit.uid)) return false;
  playBot(game, cards, rng);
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

function playBot(game, cards, rng) {
  const unit = game.draws[1].shift();
  if (!unit) return false;
  const picks = AREAS.map(area => {
    const candidate = { ...game.botBoard, [area]: [...game.botBoard[area], unit] };
    const result = scoreRound([game.board, candidate], cards, { log: false });
    const margins = AREAS.map(zone => {
      const [player, bot] = result.areas[zone].scores;
      return (bot - player) / (zone === 'AV' ? 1.6 : 1);
    }).sort((a, b) => a - b);
    return { area, value: margins[0] * .25 + margins[1] * 1.4 + margins[2] * .45 + rng() * 1.6 };
  }).sort((left, right) => right.value - left.value);
  const { area } = picks[0];
  game.botBoard[area].push(unit);
  game.lastBot = { id: unit.id, area };
  return true;
}

export function playRemainingBot(game, cards, rng = Math.random) {
  if (game.phase !== 'placement' || currentDraw(game)) return false;
  return playBot(game, cards, rng);
}

export function resolve(game, cards) {
  if (!readyToScore(game)) return false;
  game.result = { board: [game.board, game.botBoard], ...scoreRound([game.board, game.botBoard], cards) };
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
  delete game.draws;
  return true;
}
