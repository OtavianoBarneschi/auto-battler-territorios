import { buildCatalog, RARITIES, ZONES } from '../data/balance.mjs';
import { mapFor } from '../data/maps.mjs';
import { cancelImpact, captureImpact, placementImpact, primeAudio, purchaseImpact, reducedMotion, scoringImpact, setImpactPreference, soundEnabled } from './impacto.mjs';
import { buy, buysRemaining, countPlayed, createGame, currentDraw, discardDraw, MAX_PLAYED, nextRound, place, playRemainingBot, prepareDraws, readyToScore, recycle, refresh, resolve, scoreRound, startPlacement, unitCard } from './engine.mjs';

const app = document.querySelector('#app');
const dialog = document.querySelector('#detail');
// The shared storage key keeps compatible sessions on this origin resumable.
const storageKey = 'ducks-n-robots:game:v14';
const sides = ['Você', 'Bot'];
const esc = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const areas = Object.keys(ZONES);
let catalog, cards;
let game = null;
let page = /\/colecao(?:\.html)?\/?$/.test(location.pathname) ? 'collection' : 'home';
let botTimer;
let collectionGroup = '';
let collectionRarity = '';
let feedback = null;
let discardSelection = null;
let viewedDeckCard = null;
let inspectedArea = 'A';
let purchaseOffer = null;
const pages = { collection: 0, dock: 0, deck: 0, discard: 0, purchase: 0, effects: 0, rules: 0 };
const layouts = [
  { query: matchMedia('(max-width: 340px)'), collection: 6, dock: 4, deck: 6, discard: 4, purchase: 4, effects: 5, rules: 1 },
  { query: matchMedia('(max-width: 590px)'), collection: 9, dock: 6, deck: 6, discard: 6, purchase: 4, effects: 5, rules: 1 },
  { query: matchMedia('(max-width: 920px)'), collection: 12, dock: 12, deck: 12, discard: 12, purchase: 8, effects: 8, rules: 2 },
  { query: matchMedia('(max-width: 1499px)'), collection: 16, dock: 16, deck: 12, discard: 12, purchase: 8, effects: 8, rules: 4 },
  { collection: 24, dock: 24, deck: 12, discard: 12, purchase: 8, effects: 8, rules: 4 },
];

function paginate(items, key) {
  const size = pageSize(key);
  const total = Math.max(1, Math.ceil(items.length / size));
  const current = pages[key] = Math.max(0, Math.min(pages[key], total - 1));
  return {
    offset: current * size,
    items: items.slice(current * size, (current + 1) * size),
    controls: total === 1 ? '' : `<nav class="pager" id="pager-${key}" aria-label="Paginação" tabindex="-1">
      <button data-action="paginate" data-id="${key}" data-step="-1" aria-label="Página anterior" ${current === 0 ? 'disabled' : ''}>←</button>
      <span aria-live="polite">${current + 1} / ${total}</span>
      <button data-action="paginate" data-id="${key}" data-step="1" aria-label="Próxima página" ${current + 1 === total ? 'disabled' : ''}>→</button>
    </nav>`,
  };
}

function pageSize(key) {
  return layouts.find(layout => layout.query?.matches ?? true)[key];
}

function load() {
  try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; }
}

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(game)); } catch { /* The current match remains playable. */ }
}

const art = (card, className = '', eager = false) => `<img class="${className}" src="./${esc(card.art)}" alt="" width="440" height="440" decoding="async" ${eager || className === 'cover-art' ? '' : 'loading="lazy"'}>`;

function badge(card) {
  return `<span class="rarity" data-rarity="${card.rarity}">${card.rarity}</span>`;
}

function icon(area, labeled = false) {
  const { icon: shape, name } = ZONES[area];
  return `<span class="area-icon area-${area}" ${labeled ? `role="img" aria-label="${name}"` : 'aria-hidden="true"'}>${shape}</span>`;
}

function paint(text) {
  return esc(text).replace(/([●▲■])( Azul| Vermelho| Soma)?/g, (_, shape, label) =>
    `${icon(areas.find(area => ZONES[area].icon === shape), !label)}${label ?? ''}`);
}

function pair(blue, red, bonus = false) {
  const sign = bonus ? '+' : '';
  return `<span class="powers" role="img" aria-label="${sign}${blue} Azul, ${sign}${red} Vermelho"><span class="blue">${icon('A')} ${sign}${blue}</span><i aria-hidden="true">|</i><span class="red">${icon('V')} ${sign}${red}</span></span>`;
}

function effectView(effect) {
  if (!effect) return '<div class="skill">Sem efeito</div>';
  return `<div class="skill"><span class="skill-condition">${paint(effect.conditionText)}</span><span class="skill-bonus">${pair(effect.blue, effect.red, true)} <span>${paint(effect.targetText)}</span></span></div>`;
}

function portrait(card, compact = false, eager = false) {
  const stat = (area, color) => {
    const zone = ZONES[area];
    const value = card[zone.color];
    return `<span class="corner-stat ${color}" role="img" aria-label="${value} ${zone.name}">${icon(area)}${value}</span>`;
  };
  return `<div class="comic-art ${compact ? 'mini-art' : 'tile-art'}">${art(card, '', eager)}${stat('A', 'blue')}${stat('V', 'red')}</div>`;
}

function tile(card, description = false) {
  return `${portrait(card, false, description)}<div class="tile-copy"><strong>${esc(card.name)}</strong><div class="card-meta"><span>${card.group}</span>${badge(card)}${card.level ? `<span class="level">Nv. ${card.level + 1}</span>` : ''}</div>${description ? effectView(card.effect) : ''}</div>`;
}

function header() {
  return `<header class="topbar"><div class="wrap topline">
    <button type="button" data-action="home" class="brand" aria-label="Início de Ducks N Robots"><span class="mark" aria-hidden="true"></span> Ducks N Robots</button>
    <nav aria-label="Menu"><button type="button" data-action="collection">Coleção</button><button type="button" data-action="rules">Regras</button><button type="button" class="settings-button" data-action="impact-settings" aria-label="Configurações de efeitos" title="Configurações de efeitos" aria-haspopup="dialog">⚙</button></nav>
    <span class="version">V.21</span>
  </div></header>`;
}

function matchStatus() {
  const mapTag = game.phase === 'placement' ? '' : `<span class="map-tag">${esc(mapFor(game.mapId).name)}</span>`;
  return `<div class="match-status"><span class="phase-round">Rodada ${game.round}</span>${mapTag}${game.players.map((player, i) => `<div><strong>${sides[i]}</strong><span>♥ ${player.lives} <span aria-hidden="true">·</span> ✦ ${player.medals}</span></div>`).join('')}</div>`;
}

function home() {
  const canContinue = game && game.phase !== 'gameover';
  return `<main class="wrap home"><div class="hero">
    <div class="hero-copy"><h1>Ducks <em>N</em><br>Robots</h1><p>Monte seu baralho e dispute as três áreas contra o bot.</p>
      <button class="primary" data-action="${canContinue ? 'resume' : 'new'}">${canContinue ? 'Continuar partida' : 'Jogar contra o bot'} <span aria-hidden="true">→</span></button>
      ${canContinue ? '<button data-action="new" class="outline">Nova partida</button>' : ''}
    </div>
    <div class="hero-art" aria-hidden="true">${art(cards.get('01'), 'cover-art')}${art(cards.get('49'), 'cover-art')}</div>
    <div class="hero-areas">${areas.map(area => `<div>${icon(area)}${ZONES[area].name}</div>`).join('')}</div>
  </div></main>`;
}

function collection() {
  const visible = catalog.filter(card => (!collectionGroup || card.group === collectionGroup) && (!collectionRarity || card.rarity === collectionRarity));
  const list = paginate(visible, 'collection');
  return `<main class="wrap section collection"><div class="section-head"><div><h1>Coleção</h1><p>${visible.length} de 50 cartas · Abra uma carta para ler o efeito.</p></div>${game ? '<button data-action="resume">Voltar à partida</button>' : ''}</div>
    <div class="filters"><label>Classe<select id="filter-group">${[['', 'Todas'], ['Pato', 'Patos'], ['Robô', 'Robôs']].map(([key, title]) => `<option value="${key}" ${key === collectionGroup ? 'selected' : ''}>${title}</option>`).join('')}</select></label>
      <label>Raridade<select id="filter-rarity">${['', ...RARITIES].map(key => `<option value="${key}" ${key === collectionRarity ? 'selected' : ''}>${key || 'Todas'}</option>`).join('')}</select></label>${list.controls}</div>
    <div class="catalog">${list.items.map(card => `<button class="tile" data-action="detail" data-id="${card.id}">${tile(card)}</button>`).join('')}</div></main>`;
}

function handCard(unit, action = 'select', pressed = false) {
  const card = unitCard(cards, unit);
  const attributes = action === 'detail' ? `data-id="${card.id}" aria-haspopup="dialog"` : action === 'deck-card' ? 'aria-haspopup="dialog"' : `aria-pressed="${pressed}"`;
  return `<button class="unit" data-action="${action}" data-uid="${unit.uid}" ${attributes}>
    ${portrait(card, true)}<span><strong>${esc(card.name)}</strong>${card.level ? `<small class="level">Nv. ${card.level + 1}</small>` : ''}</span></button>`;
}

function shop() {
  const deck = game.players[0].deck;
  const remaining = buysRemaining(game);
  const last = game.purchases.at(-1);
  return `<main class="wrap section shop">${matchStatus()}<div class="section-head"><div><h1>Oficina</h1>
    <p>Compre até duas ou renove antes da primeira compra para comprar uma.</p></div>
    <div class="shop-actions"><button class="primary" data-action="placement">Ir para a arena →</button></div></div>
    <div class="shop-tools panel"><strong class="meter" aria-live="polite" tabindex="-1">${remaining} ${remaining === 1 ? 'compra restante' : 'compras restantes'}</strong>
      <button data-action="refresh" ${game.refreshed || game.purchases.length ? 'disabled' : ''}>↻ Renovar vitrine</button>
      <button data-action="discard" aria-haspopup="dialog" ${game.recycled || !deck.length ? 'disabled' : ''}>${game.recycled ? 'Descarte usado' : 'Descartar'}</button>
      ${statusNote(last)}</div>
    <div class="offers ${feedback?.type === 'refresh' ? 'offers-refreshed' : ''}">${game.offers.map(id => {
      const card = cards.get(id);
      const bought = game.purchases.find(entry => entry.id === id);
      const owned = deck.filter(unit => unit.id === id).length;
      const highlight = bought ? 'purchased' : owned ? 'offer-owned' : '';
      return `<article class="tile ${highlight}" data-offer="${id}">
        ${tile(card, true)}<button class="offer-detail" data-action="detail" data-id="${id}" aria-label="Ver ${esc(card.name)}" aria-haspopup="dialog">i</button>
        ${owned && !bought ? `<small class="owned"><span aria-hidden="true">✦</span> ${owned} no baralho</small>` : ''}<button class="offer-button" data-action="purchase" data-id="${id}" ${bought || !remaining ? 'disabled' : ''}>${bought ? (bought.evolved ? 'Evoluída ✓' : 'Comprada ✓') : 'Comprar'}</button></article>`;
    }).join('')}</div>${deckDock(deck)}</main>`;
}

function deckDock(deck) {
  const list = paginate(deck, 'dock');
  return `<section class="panel deck-dock" aria-labelledby="dock-title">
    <header><h2 id="dock-title">Seu baralho <span>· ${deck.length}</span></h2>${list.controls}<button data-action="deck" aria-haspopup="dialog">Abrir baralho</button></header>
    <div class="deck-strip">${list.items.map(unit => handCard(unit, 'detail')).join('') || '<p>Seu baralho está vazio.</p>'}</div>
  </section>`;
}

function statusNote(last = null) {
  if (feedback?.type === 'refresh') return '<p class="action-note" role="status">↻ Vitrine renovada · 1 compra disponível</p>';
  if (feedback?.type === 'discard') return `<p class="action-note discard-note" role="status">✓ ${esc(feedback.name)} saiu do baralho.</p>`;
  if (last) return `<p class="action-note" role="status">✓ ${esc(cards.get(last.id).name)} ${last.evolved ? `evoluiu ${pair(1, 1, true)}` : 'entrou no baralho.'}</p>`;
  return '';
}

function slot(unit) {
  const card = unitCard(cards, unit);
  return `<button data-action="detail" data-id="${card.id}" data-uid="${unit.uid}" class="slot" aria-label="Ver ${esc(card.name)}">${portrait(card, true)}<span class="slot-name">${esc(card.name)}${card.level ? ` · ${card.level + 1}` : ''}</span></button>`;
}

function battleTeam(side, board, outcome) {
  const you = side === 0;
  return `<div class="battle-team ${you ? 'you' : 'bot'}"><b>${sides[side]}</b><span><strong>${outcome.wins[side]} ${outcome.wins[side] === 1 ? 'área' : 'áreas'}</strong> · ${countPlayed(board)} / ${MAX_PLAYED} cartas</span></div>`;
}

function battleRow(board, area, side) {
  const units = board[area];
  const columns = Math.max(3, Math.min(units.length, 6));
  return `<div class="battle-row" data-row="${side}-${area}" style="--columns:${columns}" role="group" aria-label="${sides[side]} em ${ZONES[area].name}, ${units.length} cartas">${units.map(slot).join('') || '<span class="empty-zone">Vazia</span>'}</div>`;
}

function scoreBand(area, score) {
  const leading = score.winner === null ? 'Empate' : `${sides[score.winner]} ${game.phase === 'placement' ? 'lidera' : 'venceu'}`;
  const tally = side => `<span class="battle-tally ${side ? 'bot' : 'you'}"><b data-tally="${side}">${score.scores[side]}</b><small>${sides[side]}</small></span>`;
  return `<div class="battle-score" data-leader="${score.winner ?? 'tie'}">${tally(1)}
    <div><h2>${icon(area)} ${ZONES[area].name}</h2><span class="battle-leading">${leading}</span></div>${tally(0)}</div>`;
}

function battleBoard(board, outcome) {
  const map = mapFor(game.mapId);
  return `<section class="battle-stage" data-map="${map.id}" aria-label="Arena ${esc(map.name)}" style="background-image:url(./${map.art})">${battleTeam(1, board[1], outcome)}
    <div class="battle-tabs" aria-label="Consultar área">${areas.map(area => {
      const { scores, winner } = outcome.areas[area];
      return `<button class="area-${area}" data-action="inspect-area" data-id="${area}" data-leader="${winner ?? 'tie'}" aria-pressed="${inspectedArea === area}" aria-label="${ZONES[area].name}, Bot ${scores[1]}, Você ${scores[0]}">
        <b>${icon(area)} ${ZONES[area].name}</b><span><strong class="red" data-tally="1">${scores[1]}</strong> × <strong class="blue" data-tally="0">${scores[0]}</strong></span></button>`;
    }).join('')}</div>
    <div class="board battle-board">${areas.map(area => `<section class="battle-lane area-${area}" data-active="${inspectedArea === area}" aria-label="${ZONES[area].name}">
      ${battleRow(board[1], area, 1)}${scoreBand(area, outcome.areas[area])}${battleRow(board[0], area, 0)}</section>`).join('')}</div>${battleTeam(0, board[0], outcome)}</section>`;
}

function arena() {
  const unit = currentDraw(game);
  const card = unit && unitCard(cards, unit);
  const finished = readyToScore(game);
  const last = game.lastBot;
  const drawn = game.drawLimits[0] - game.draws[0].length;
  const boards = [game.board, game.botBoard];
  const outcome = scoreRound(boards, cards, { log: false });
  const leader = outcome.winner === null ? 'Empate' : outcome.winner === 0 ? 'Você à frente' : 'Bot à frente';
  const message = last ? `Última jogada do bot · ${esc(cards.get(last.id).name)} em ${icon(last.area)} ${ZONES[last.area].name}` : 'Você joga primeiro.';
  return `<main class="wrap section arena">${matchStatus()}<div class="section-head battle-head"><div><h1>${esc(mapFor(game.mapId).name)}</h1>
    <p aria-live="polite">${card ? message : finished ? 'As jogadas terminaram.' : 'O bot está jogando as cartas restantes.'}</p></div>
    <strong class="meter"><span class="score-prefix">Parcial com efeitos · </span>${leader}${outcome.tiebreak ? ' na Soma' : ''}</strong></div>
    ${statusNote()}${battleBoard(boards, outcome)}
    ${card ? `<section class="current-draw panel battle-controls" aria-label="Carta revelada"><div class="draw-label"><h2>Carta ${drawn + 1} de ${game.drawLimits[0]}</h2>
      ${!game.recycled ? `<button data-action="discard" data-uid="${unit.uid}" aria-haspopup="dialog">Descartar</button>` : ''}</div>
      <div class="tile drawn-card">${tile(card, true)}</div>
      <div class="battle-actions" aria-label="Escolher área">${areas.map(area => `<button class="area-${area}" data-action="place" data-id="${area}" aria-label="Jogar em ${ZONES[area].name}">${icon(area)} <span class="play-verb">Jogar em </span>${ZONES[area].name}</button>`).join('')}</div></section>` : ''}
    ${finished ? '<div class="result-actions"><button class="primary" data-action="resolve">Pontuar rodada →</button></div>' : ''}</main>`;
}

function result() {
  const round = game.result;
  const champion = game.phase === 'gameover';
  const title = round.winner === null ? 'Rodada empatada' : `${round.winner === 0 ? 'Você venceu' : 'O bot venceu'} ${champion ? 'a partida' : 'a rodada'}`;
  return `<main class="wrap section result">${matchStatus()}<div class="section-head"><div class="result-summary"><h1>${title}</h1><p>${round.tiebreak ? `${icon('AV', true)} Soma decidiu o desempate.` : `${round.wins[0]} ${round.wins[0] === 1 ? 'área' : 'áreas'} para você · ${round.wins[1]} para o bot`}</p></div>
    <div class="result-actions"><button data-action="effects" aria-haspopup="dialog">Efeitos · ${round.events.length}</button>
    <button class="primary" data-action="${champion ? 'new' : 'next'}">${champion ? 'Nova partida' : 'Próxima rodada'} →</button></div></div>
    ${battleBoard(round.board, round)}</main>`;
}

function showEffects() {
  const { events } = game.result;
  const list = paginate(events, 'effects');
  showDialog(`Efeitos ativados · ${events.length}`, `<div class="dialog-body effects">
    ${events.length ? `<ul>${list.items.map(event => `<li><b>${esc(event.card)}</b><span>${sides[event.side]} · ${paint(event.target)} · ${pair(event.blue, event.red, true)}</span></li>`).join('')}</ul>` : '<p>Nenhum efeito ativado nesta rodada.</p>'}
    ${list.controls}</div>`, 'effects');
}

function showDialog(title, body, view = 'info') {
  cancelImpact();
  dialog.dataset.view = view;
  dialog.innerHTML = `<div class="dialog-head"><h2 id="detail-title">${esc(title)}</h2><button data-action="close" aria-label="Fechar">×</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
}

function showImpactSettings() {
  showDialog('Efeitos do jogo', `<div class="dialog-body impact-settings">
    <label><input type="checkbox" name="sound" ${soundEnabled() ? 'checked' : ''}> Som dos efeitos</label>
    <label><input type="checkbox" name="motion" ${reducedMotion() ? 'checked' : ''}> Reduzir movimento</label>
    <p>Com movimento reduzido, as cartas aparecem direto no destino e o placar mostra o total.</p>
  </div>`, 'impact-settings');
}

function showRules() {
  const rules = [
    `<h3>Preparação</h3><p>A oficina traz cinco cartas a cada rodada. Compre até duas ou renove a vitrine antes de comprar para fazer uma compra. Você pode descartar uma carta até pontuar a rodada.</p>
    <p>Ao comprar uma duplicata, mantenha a cópia separada ou dê ${pair(1, 1, true)} permanentemente a uma cópia que você já tem.</p>`,
    `<h3>Áreas</h3><p>Compre uma carta embaralhada por vez e escolha onde jogar. O bot joga em seguida. Cada lado revela até 12 cartas e encerra ao esgotar seu baralho. ${icon('A')} conta Azul, ${icon('V')} conta Vermelho e ${icon('AV')} conta a soma. A reserva fica fora da pontuação.</p>`,
    `<h3>Efeitos e vitória</h3><p>Os bônus mostram Azul primeiro e Vermelho depois. Cada efeito consulta o poder base com a evolução incluída. As condições valem na área da carta, salvo quando outro símbolo indicar a área. A contagem de cartas suas inclui a própria carta e, em empate de alvo, a primeira jogada recebe o bônus.</p>
    <p>Vence quem ganhar mais áreas. Se a contagem empatar, ${icon('AV', true)} decide. Se a Soma também empatar, a rodada fica empatada.</p>`,
    '<h3>Partida</h3><p>O cenário muda a cada nova partida. Você e o bot começam com 3 vidas. A vitória dá 1 medalha e tira 1 vida do adversário. Sete medalhas ou zerar as vidas adversárias encerram a partida.</p>',
  ];
  const list = paginate(rules, 'rules');
  showDialog('Regras', `<div class="dialog-body rules">${list.items.join('')}${list.controls}</div>`, 'rules');
}

function showCard(id, uid) {
  const unit = uid === undefined ? null : game.players.flatMap(side => side.deck).find(item => item.uid === Number(uid));
  const card = unit ? unitCard(cards, unit) : cards.get(id);
  showCardDetails(card);
}

function showCardDetails(card, fromDeck = false) {
  showDialog(card.name, `<div class="tile dialog-card">${tile(card, true)}</div>
    ${fromDeck ? '<div class="dialog-body"><button data-action="deck">← Voltar ao baralho</button></div>' : ''}`);
  if (fromDeck) dialog.querySelector('[data-action="deck"]').focus();
}

function yourCopy(uid) {
  return game.players[0].deck.find(unit => unit.uid === uid);
}

function deckPreview(unit) {
  return unit ? `<div class="tile preview-tile">${tile(unitCard(cards, unit), true)}</div>` : '<p>Seu baralho está vazio.</p>';
}

function showDeck(focusCard = true) {
  const deck = game.players[0].deck;
  const list = paginate(deck, 'deck');
  const initial = list.items.find(unit => unit.uid === viewedDeckCard) ?? list.items[0];
  viewedDeckCard = initial?.uid ?? null;
  showDialog(`Baralho · ${deck.length}`, `<div class="dialog-body deck-dialog">
    <p class="deck-instructions">Abra uma carta para ler seu efeito.<span class="hover-hint"> Passe o mouse para uma prévia.</span></p>
    <div class="deck-layout"><div><div class="hand deck-hand">${list.items.map(unit => handCard(unit, 'deck-card')).join('') || '<p>Seu baralho está vazio.</p>'}</div>${list.controls}</div>
      <aside class="deck-preview" id="deck-preview">${deckPreview(initial)}</aside></div></div>`, 'deck');
  const current = dialog.querySelector(`[data-action="deck-card"][data-uid="${viewedDeckCard}"]`);
  current?.classList.add('previewed');
  if (focusCard) current?.focus({ preventScroll: true });
}

function inspectDeck(uid, open = false) {
  const unit = yourCopy(uid);
  if (!unit) return;
  if (open) {
    viewedDeckCard = uid;
    return showCardDetails(unitCard(cards, unit), true);
  }
  if (uid === viewedDeckCard) return;
  viewedDeckCard = uid;
  dialog.querySelector('#deck-preview').innerHTML = deckPreview(unit);
  for (const button of dialog.querySelectorAll('[data-action="deck-card"]')) button.classList.toggle('previewed', Number(button.dataset.uid) === uid);
}

function showDiscard(uid) {
  const deck = game.phase === 'placement' ? [currentDraw(game)].filter(Boolean) : game.players[0].deck;
  if (game.recycled || !deck.length) return;
  const list = paginate(deck, 'discard');
  showDialog('Descartar uma carta', `<div class="dialog-body deck-dialog">
    <p class="deck-instructions">Selecione uma cópia e confirme para removê-la do baralho.</p>
    <div class="deck-layout discard-layout"><div><div class="hand deck-hand">${list.items.map(unit => handCard(unit, 'pick-discard')).join('')}</div>${list.controls}</div>
      <div class="discard-choice"><div id="discard-preview"></div>
        <button class="danger" data-action="recycle" disabled>Confirmar descarte</button></div></div></div>`, 'discard');
  selectDiscard(list.items.some(unit => unit.uid === uid) ? uid : null);
}

function selectDiscard(uid) {
  const unit = yourCopy(uid);
  discardSelection = unit?.uid ?? null;
  for (const button of dialog.querySelectorAll('[data-action="pick-discard"]')) button.setAttribute('aria-pressed', String(Number(button.dataset.uid) === discardSelection));
  const preview = dialog.querySelector('#discard-preview');
  const confirmButton = dialog.querySelector('[data-action="recycle"]');
  preview.innerHTML = unit ? deckPreview(unit) : '<p>Nenhuma carta selecionada.</p>';
  confirmButton.disabled = !unit;
  confirmButton.textContent = unit ? `Descartar ${cards.get(unit.id).name}` : 'Confirmar descarte';
}

function showPurchase(id) {
  const card = cards.get(id);
  const copies = game.players[0].deck.filter(unit => unit.id === id);
  const list = paginate(copies, 'purchase');
  showDialog(card.name, `<div class="dialog-body purchase-choice">
    <p>Você já tem ${copies.length} ${copies.length === 1 ? 'cópia' : 'cópias'}. Escolha o destino desta compra.</p>
    <button class="primary" data-action="buy" data-id="${id}">Manter as cópias separadas</button>
    <h3>Evoluir uma cópia ${pair(1, 1, true)}</h3>
    <div class="upgrade-options">${list.items.map((unit, index) => {
      const current = unitCard(cards, unit);
      return `<button data-action="evolve" data-id="${id}" data-uid="${unit.uid}"><span>Cópia ${list.offset + index + 1} · Nv. ${current.level + 1}</span>${pair(current.azul, current.vermelho)}<span aria-hidden="true">→</span>${pair(current.azul + 1, current.vermelho + 1)}</button>`;
    }).join('')}</div>${list.controls}</div>`, 'purchase');
}

function continueBot() {
  clearTimeout(botTimer);
  if (page !== 'game' || game.phase !== 'placement' || currentDraw(game) || readyToScore(game) || dialog.open) return;
  botTimer = setTimeout(() => {
    if (dialog.open || !playRemainingBot(game, cards)) return;
    persist();
    render();
  }, 650);
}

function render({ resetScroll = false, focus = null } = {}) {
  cancelImpact();
  const screen = page === 'home' ? home : page === 'collection' ? collection : ({ shop, placement: arena, result, gameover: result })[game.phase];
  app.innerHTML = `${header()}${screen()}`;
  if (resetScroll) window.scrollTo(0, 0);
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true });
  continueBot();
}

function setPage(value) {
  page = value;
  render({ resetScroll: true });
}

function changeList(key, step) {
  pages[key] += step;
  if (key === 'deck') showDeck(false);
  else if (key === 'discard') showDiscard();
  else if (key === 'purchase') showPurchase(purchaseOffer);
  else if (key === 'effects') showEffects();
  else if (key === 'rules') showRules();
  else render();
  const pager = document.getElementById(`pager-${key}`);
  (pager?.querySelector(`[data-step="${step}"]:enabled`) ?? pager)?.focus({ preventScroll: true });
}

function actions(event) {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const { action, id, uid } = button.dataset;
  primeAudio();
  if (action === 'close') return dialog.close();
  if (action === 'impact-settings') return showImpactSettings();
  if (action === 'rules') {
    pages.rules = 0;
    return showRules();
  }
  if (action === 'paginate') return changeList(id, Number(button.dataset.step));
  if (action === 'inspect-area') {
    inspectedArea = id;
    return render({ focus: `[data-action="inspect-area"][data-id="${id}"]` });
  }
  if (action === 'effects') {
    pages.effects = 0;
    return showEffects();
  }
  if (action === 'detail') return showCard(id, uid);
  if (action === 'deck') {
    if (!dialog.open) pages.deck = 0;
    return showDeck();
  }
  if (action === 'deck-card') return inspectDeck(Number(uid), true);
  if (action === 'discard') {
    pages.discard = 0;
    return showDiscard(Number(uid));
  }
  if (action === 'pick-discard') return selectDiscard(Number(uid));
  if (action === 'home' || action === 'collection') return setPage(action);
  if (action === 'resume') return setPage('game');
  if (action === 'new') {
    if (game && game.phase !== 'gameover' && !confirm('Encerrar esta partida e começar outra?')) return;
    game = createGame(catalog, Math.random, game?.mapId);
    persist();
    feedback = null;
    viewedDeckCard = null;
    pages.dock = 0;
    inspectedArea = 'A';
    return setPage('game');
  }
  const number = Number(uid);
  if (action === 'purchase') {
    if (game.players[0].deck.some(unit => unit.id === id)) {
      pages.purchase = 0;
      purchaseOffer = id;
      return showPurchase(id);
    }
  }
  const discarded = action === 'recycle' && dialog.open && dialog.dataset.view === 'discard' ? yourCopy(discardSelection) : null;
  if (action === 'recycle' && !discarded) return;
  const commands = {
    refresh: () => refresh(game, catalog), purchase: () => buy(game, id), buy: () => buy(game, id), evolve: () => buy(game, id, number),
    recycle: () => game.phase === 'placement' ? discardDraw(game, cards) : recycle(game, discarded.uid), placement: () => startPlacement(game, catalog, cards),
    place: () => place(game, id, cards),
    resolve: () => resolve(game, cards), next: () => nextRound(game, catalog),
  };
  const phase = game.phase;
  const afterPurchase = ['purchase', 'buy', 'evolve'].includes(action);
  const source = afterPurchase ? captureImpact(app.querySelector(`[data-offer="${id}"] .comic-art`)) :
    action === 'place' ? captureImpact(app.querySelector('.drawn-card .comic-art')) : null;
  const copy = action === 'evolve' ? captureImpact(app.querySelector(`.deck-strip [data-uid="${number}"] .comic-art`)) ?? captureImpact(source?.portrait, button) : null;
  const playerDraw = action === 'place' ? currentDraw(game) : null;
  const botDraw = action === 'place' ? game.draws[1][0] : null;
  if (!commands[action]?.()) return;
  if (action === 'place') inspectedArea = id;
  if (action === 'placement') inspectedArea = 'A';
  if (dialog.open) dialog.close();
  let acquired;
  if (afterPurchase) {
    const deck = game.players[0].deck;
    const index = action === 'evolve' ? deck.findIndex(unit => unit.uid === number) : deck.length - 1;
    acquired = deck[index];
    pages.dock = Math.floor(index / pageSize('dock'));
  }
  if (phase !== game.phase) feedback = null;
  else if (discarded) feedback = { type: 'discard', name: cards.get(discarded.id).name };
  else if (action === 'refresh' || afterPurchase) feedback = { type: action, id };
  persist();
  const focus = action === 'place' ? `[data-action="place"][data-id="${id}"]:enabled, [data-action="resolve"]` : afterPurchase || action === 'refresh' ? '.shop-tools .meter' : discarded && game.phase === 'shop' ? '[data-action="deck"]' : null;
  render({ resetScroll: phase !== game.phase || afterPurchase, focus });
  if (acquired) {
    const target = app.querySelector(`.deck-strip [data-uid="${acquired.uid}"]`);
    const evolved = action === 'evolve';
    const card = unitCard(cards, acquired);
    const bonus = `<div class="impact-bonus">${pair(1, 1, true)}<b>Nv. ${card.level + 1}</b></div>`;
    purchaseImpact({source, copy, card: portrait(card, true, true), target, evolved, bonus});
  }
  if (playerDraw) {
    const target = app.querySelector(`.battle-row [data-uid="${playerDraw.uid}"]`);
    const opponent = botDraw && app.querySelector(`.battle-row [data-uid="${botDraw.uid}"]`);
    const score = app.querySelector('.battle-tabs').getClientRects().length
      ? app.querySelector(`.battle-tabs .area-${id}`)
      : app.querySelector(`.area-${id} > .battle-score`);
    placementImpact({source, target, opponent, score, area:id});
  }
  if (action === 'resolve') scoringImpact(game.result, app.querySelector('.battle-stage'), app.querySelector('.result-summary'));
}

try {
  const response = await fetch('./data/catalog.json');
  if (!response.ok) throw new Error('Catálogo indisponível');
  catalog = buildCatalog(await response.json());
  cards = new Map(catalog.map(card => [card.id, card]));
  game = load();
  if (game) {
    const restoredMap = mapFor(game.mapId).id;
    const needsDraws = game.phase === 'placement' && !game.draws;
    if (needsDraws) prepareDraws(game);
    if (game.mapId !== restoredMap || needsDraws) {
      game.mapId = restoredMap;
      persist();
    }
  }
  app.addEventListener('click', actions);
  dialog.addEventListener('click', actions);
  dialog.addEventListener('close', continueBot);
  dialog.addEventListener('change', event => {
    if (dialog.dataset.view !== 'impact-settings') return;
    setImpactPreference(event.target.name, event.target.checked);
    if (event.target.name === 'sound') primeAudio();
  });
  dialog.addEventListener('pointerover', event => {
    const button = event.target.closest('[data-action="deck-card"]');
    if (button && event.pointerType === 'mouse') inspectDeck(Number(button.dataset.uid));
  });
  dialog.addEventListener('focusin', event => {
    const button = event.target.closest('[data-action="deck-card"]');
    if (button) inspectDeck(Number(button.dataset.uid));
  });
  app.addEventListener('change', event => {
    if (event.target.id === 'filter-group') collectionGroup = event.target.value;
    else if (event.target.id === 'filter-rarity') collectionRarity = event.target.value;
    else return;
    pages.collection = 0;
    render({ focus: `#${event.target.id}` });
  });
  for (const { query } of layouts) query?.addEventListener('change', () => {
    if (dialog.open && Object.hasOwn(pages, dialog.dataset.view)) changeList(dialog.dataset.view, 0);
    render();
  });
  render();
} catch (error) {
  console.error(error);
  app.innerHTML = '<main class="wrap section"><h1>Não foi possível carregar a arena</h1><p>Recarregue a página para tentar novamente.</p></main>';
}
