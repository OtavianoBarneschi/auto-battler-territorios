import { buildCatalog, RARITIES, ZONES } from '../data/balance.mjs';
import { buy, buysRemaining, countPlayed, createGame, MAX_PLAYED, nextRound, place, recycle, refresh, resolve, startPlacement, unitCard } from './engine.mjs';

const app = document.querySelector('#app');
const dialog = document.querySelector('#detail');
const storageKey = 'ducks-n-robots:game:v14';
const sides = ['Você', 'Bot'];
const esc = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const areas = Object.keys(ZONES);
let catalog, cards;
let game = null;
let page = /\/colecao(?:\.html)?\/?$/.test(location.pathname) ? 'collection' : 'home';
let selection = null;
let collectionGroup = '';
let collectionRarity = '';
let workshop = false;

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
  return esc(text).replace(/[●▲■]/g, shape => icon(areas.find(area => ZONES[area].icon === shape), true));
}

function pair(blue, red, bonus = false) {
  const sign = bonus ? '+' : '';
  return `<span class="powers" role="img" aria-label="${sign}${blue} Azul, ${sign}${red} Vermelho"><span class="blue">${icon('A')} ${sign}${blue}</span><i aria-hidden="true">|</i><span class="red">${icon('V')} ${sign}${red}</span></span>`;
}

function powers(card) {
  return `${pair(card.azul, card.vermelho)}${card.level ? `<span class="level" title="Evolução ${card.level}">Nv. ${card.level + 1}</span>` : ''}`;
}

function effectView(effect) {
  if (!effect) return '<div class="skill"><b>Sem efeito</b></div>';
  return `<div class="skill"><b>${esc(effect.name)}</b><span class="skill-condition">${paint(effect.conditionText)}</span><span class="skill-bonus">${pair(effect.blue, effect.red, true)} <span>${paint(effect.targetText)}</span></span></div>`;
}

function tile(card, description = false) {
  return `<div class="tile-art">${art(card, '', description)}${badge(card)}</div><div class="tile-copy"><strong>${esc(card.name)}</strong>${powers(card)}${description ? effectView(card.effect) : ''}</div>`;
}

function header() {
  return `<header class="topbar"><div class="wrap topline">
    <button type="button" data-action="home" class="brand" aria-label="Início de Ducks N Robots"><span class="mark" aria-hidden="true"></span> Ducks N Robots</button>
    <nav aria-label="Menu"><button type="button" data-action="collection">Coleção</button><button type="button" data-action="rules">Regras</button></nav>
    <span class="version">V.14</span>
  </div></header>`;
}

function matchStatus() {
  return `<div class="match-status"><span class="phase-round">Rodada ${game.round}</span>${game.players.map((player, i) => `<div><strong>${sides[i]}</strong><span>♥ ${player.lives} <span aria-hidden="true">·</span> ✦ ${player.medals}</span></div>`).join('')}</div>`;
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
  return `<main class="wrap section"><div class="section-head"><div><h1>Coleção</h1><p>${visible.length} de 50 cartas · Toque em uma carta para ler o efeito.</p></div>${game ? '<button data-action="resume">Voltar à partida</button>' : ''}</div>
    <div class="filters"><label>Classe<select id="filter-group">${[['', 'Todas'], ['Pato', 'Patos'], ['Robô', 'Robôs']].map(([key, title]) => `<option value="${key}" ${key === collectionGroup ? 'selected' : ''}>${title}</option>`).join('')}</select></label>
      <label>Raridade<select id="filter-rarity">${['', ...RARITIES].map(key => `<option value="${key}" ${key === collectionRarity ? 'selected' : ''}>${key || 'Todas'}</option>`).join('')}</select></label></div>
    <div class="catalog">${visible.map(card => `<button class="tile" data-action="detail" data-id="${card.id}">${tile(card)}</button>`).join('')}</div></main>`;
}

function handCard(unit, action = 'select', disabled = false) {
  const card = unitCard(cards, unit);
  return `<button class="unit" data-action="${action}" data-uid="${unit.uid}" ${disabled ? 'disabled' : ''} ${action === 'select' ? `aria-pressed="${selection === unit.uid}"` : ''}>
    ${art(card)}<span><strong>${esc(card.name)}</strong>${powers(card)}</span></button>`;
}

function shop() {
  const deck = game.players[0].deck;
  const remaining = buysRemaining(game);
  const last = game.purchases.at(-1);
  return `<main class="wrap section">${matchStatus()}<div class="section-head"><div><h1>Oficina</h1>
    <p>Compre até duas ou renove antes da primeira compra para comprar uma.</p></div>
    <div class="shop-actions"><button class="primary" data-action="placement">Ir para a arena →</button></div></div>
    <div class="shop-tools panel"><strong class="meter" aria-live="polite" tabindex="-1">${remaining} ${remaining === 1 ? 'compra restante' : 'compras restantes'}</strong>
      <button data-action="refresh" ${game.refreshed || game.purchases.length ? 'disabled' : ''}>↻ Renovar vitrine</button>
      <button data-action="workshop" aria-expanded="${workshop}">${game.recycled ? 'Baralho' : 'Baralho e descarte'} · ${deck.length}</button>
      </div>
    ${last ? `<p class="purchase-note" role="status">${esc(cards.get(last.id).name)} ${last.evolved ? `evoluiu ${pair(1, 1, true)}` : 'entrou no baralho.'}</p>` : ''}
    ${workshop ? `<section class="panel recycle"><h2>Descarte</h2><p>${game.recycled ? 'Descarte usado nesta rodada.' : 'Selecione uma cópia para descartar do baralho.'}</p>
      <div class="hand">${deck.map(unit => handCard(unit, 'recycle', game.recycled)).join('')}</div></section>` : ''}
    <div class="offers">${game.offers.map(id => {
      const card = cards.get(id);
      const bought = game.purchases.find(entry => entry.id === id);
      const owned = deck.filter(unit => unit.id === id).length;
      return `<article class="tile ${bought ? 'purchased' : ''}">${tile(card, true)}${owned && !bought ? `<small class="owned">${owned} no baralho</small>` : ''}<button class="offer-button" data-action="purchase" data-id="${id}" ${bought || !remaining ? 'disabled' : ''}>${bought ? (bought.evolved ? 'Evoluída ✓' : 'Comprada ✓') : 'Comprar'}</button></article>`;
    }).join('')}</div></main>`;
}

function baseScore(units, area) {
  return units.reduce((value, unit) => {
    const card = unitCard(cards, unit);
    return value + (ZONES[area].color ? card[ZONES[area].color] : card.azul + card.vermelho);
  }, 0);
}

function slot(unit) {
  const card = unitCard(cards, unit);
  return `<button data-action="select" data-uid="${unit.uid}" aria-pressed="${selection === unit.uid}" class="slot" aria-label="Selecionar ${esc(card.name)}${card.level ? `, nível ${card.level + 1}` : ''}">${art(card)}<span>${esc(card.name)}${card.level ? ` · ${card.level + 1}` : ''}</span></button>`;
}

function arena() {
  const deck = game.players[0].deck;
  const chosen = deck.find(unit => unit.uid === selection);
  const card = chosen && unitCard(cards, chosen);
  const placed = Object.values(game.board).flat();
  const deployed = new Set(placed.map(unit => unit.uid));
  const available = deck.filter(unit => !deployed.has(unit.uid));
  const played = countPlayed(game.board);
  return `<main class="wrap section arena">${matchStatus()}<div class="section-head"><div><h1>Arena</h1><p>Selecione uma carta e escolha uma área.</p></div><strong class="meter">${played} / ${MAX_PLAYED} jogadas</strong></div>
    <div class="board">${areas.map(area => `<section class="panel area area-${area}"><header><div>${icon(area)}<h2>${ZONES[area].name}</h2></div><span aria-label="${baseScore(game.board[area], area)} pontos base">${baseScore(game.board[area], area)} <small>base</small></span></header>
      <div class="slots">${game.board[area].length ? game.board[area].map(slot).join('') : '<span class="empty-zone">Área vazia</span>'}</div>
      <button data-action="place" data-id="${area}" aria-label="Jogar em ${ZONES[area].name}" ${!chosen || (played >= MAX_PLAYED && !deployed.has(chosen.uid)) ? 'disabled' : ''}>${icon(area)} Jogar</button></section>`).join('')}</div>
    <div class="arena-controls panel"><div class="chosen" aria-live="polite">${card ? `<strong>${esc(card.name)}</strong> ${powers(card)}<button data-action="detail" data-id="${card.id}" data-uid="${selection}">Ver carta</button>${deployed.has(selection) ? '<button data-action="unplace">Voltar à reserva</button>' : ''}${!game.recycled ? `<button data-action="recycle" data-uid="${selection}">Descartar</button>` : '<small>Descarte usado</small>'}` : '<span>As cartas da reserva ficam disponíveis na próxima rodada.</span>'}</div>
      <button class="primary" data-action="resolve">Pontuar rodada →</button></div>
    <section class="reserve"><h2>Reserva <span>${available.length}</span></h2><div class="hand">${available.map(unit => handCard(unit)).join('')}</div></section></main>`;
}

function result() {
  const round = game.result;
  const champion = game.phase === 'gameover';
  const title = round.winner === null ? 'Rodada empatada' : `${round.winner === 0 ? 'Você venceu' : 'O bot venceu'} ${champion ? 'a partida' : 'a rodada'}`;
  return `<main class="wrap section">${matchStatus()}<div class="section-head"><div><h1>${title}</h1><p>${round.tiebreak ? `${icon('AV', true)} Soma decidiu o desempate.` : `${round.wins[0]} área${round.wins[0] === 1 ? '' : 's'} para você · ${round.wins[1]} para o bot`}</p></div>
    <button class="primary" data-action="${champion ? 'new' : 'next'}">${champion ? 'Nova partida' : 'Próxima rodada'} →</button></div>
    <div class="board">${areas.map(area => {
      const score = round.areas[area];
      return `<section class="panel area result-area area-${area}"><header><div>${icon(area)}<h2>${ZONES[area].name}</h2></div></header>
        <div class="result-score">${score.scores[0]} <span>×</span> ${score.scores[1]}</div>
        <p class="area-winner">${score.winner === null ? 'Empate' : `${sides[score.winner]} venceu`}</p>
        ${sides.map((side, i) => `<div class="result-side"><h3>${side} <small>${score.base[i]} base ${score.added[i] ? `+ ${score.added[i]} de efeitos` : ''}</small></h3>
          <div class="result-units">${round.board[i][area].map(unit => `<button data-action="detail" data-id="${unit.id}" data-uid="${unit.uid}" title="${esc(cards.get(unit.id).name)}">${art(cards.get(unit.id))}<span class="sr-only">${esc(cards.get(unit.id).name)}</span></button>`).join('') || '<span>Área vazia</span>'}</div></div>`).join('')}</section>`;
    }).join('')}</div>
    <details class="panel effects"><summary>Efeitos ativados · ${round.events.length}</summary>${round.events.length ? `<ul>${round.events.map(event => `<li><b>${esc(event.card)} · ${esc(event.effect)}</b><span>${sides[event.side]} · ${paint(event.target)} · ${pair(event.blue, event.red, true)}</span></li>`).join('')}</ul>` : '<p>Nenhum efeito ativado nesta rodada.</p>'}</details></main>`;
}

function showDialog(title, body) {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="detail-title">${esc(title)}</h2><button data-action="close" aria-label="Fechar">×</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
}

function showRules() {
  showDialog('Regras', `<div class="dialog-body"><h3>Preparação</h3><p>A oficina traz cinco cartas a cada rodada. Compre até duas ou renove a vitrine antes de comprar para fazer uma compra. Você pode descartar uma carta até pontuar a rodada.</p>
  <p>Ao comprar uma duplicata, mantenha a cópia separada ou dê ${pair(1, 1, true)} permanentemente a uma cópia que você já tem.</p>
  <h3>Áreas</h3><p>Jogue até 12 cartas onde quiser. ${icon('A')} conta Azul, ${icon('V')} conta Vermelho e ${icon('AV')} conta a soma. A reserva fica fora da pontuação.</p>
  <h3>Efeitos e vitória</h3><p>Os bônus mostram Azul primeiro e Vermelho depois. Cada efeito consulta o poder base com a evolução incluída. As condições valem na área da carta, salvo quando outro símbolo indicar a área. A contagem de cartas suas inclui a própria carta e, em empate de alvo, a primeira jogada recebe o bônus.</p>
  <p>Vence quem ganhar mais áreas. Se a contagem empatar, ${icon('AV', true)} decide. Se a Soma também empatar, a rodada fica empatada.</p>
  <h3>Partida</h3><p>Você e o bot começam com 3 vidas. A vitória dá 1 medalha e tira 1 vida do adversário. Sete medalhas ou zerar as vidas adversárias encerram a partida.</p></div>`);
}

function showCard(id, uid) {
  const unit = uid === undefined ? null : game.players.flatMap(side => side.deck).find(item => item.uid === Number(uid));
  const card = unit ? unitCard(cards, unit) : cards.get(id);
  showDialog(card.name, `<div class="dialog-card">${tile(card, true)}<p class="card-class">${card.group}</p></div>`);
}

function showPurchase(id, copies) {
  const card = cards.get(id);
  showDialog(card.name, `<div class="dialog-body purchase-choice">
    <p>Você já tem ${copies.length} ${copies.length === 1 ? 'cópia' : 'cópias'}. Escolha o destino desta compra.</p>
    <button class="primary" data-action="buy" data-id="${id}">Manter as cópias separadas</button>
    <h3>Evoluir uma cópia ${pair(1, 1, true)}</h3>
    <div class="upgrade-options">${copies.map((unit, index) => {
      const current = unitCard(cards, unit);
      return `<button data-action="evolve" data-id="${id}" data-uid="${unit.uid}"><span>Cópia ${index + 1} · Nv. ${current.level + 1}</span>${powers(current)}<span aria-hidden="true">→</span>${pair(current.azul + 1, current.vermelho + 1)}</button>`;
    }).join('')}</div></div>`);
}

function render({ resetScroll = false, focus = null } = {}) {
  const screen = page === 'home' ? home : page === 'collection' ? collection : ({ shop, placement: arena, result, gameover: result })[game.phase];
  app.innerHTML = `${header()}${screen()}`;
  if (resetScroll) window.scrollTo(0, 0);
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true });
}

function setPage(value) {
  page = value;
  render({ resetScroll: true });
}

function actions(event) {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const { action, id, uid } = button.dataset;
  if (action === 'close') return dialog.close();
  if (action === 'rules') return showRules();
  if (action === 'detail') return showCard(id, uid);
  if (action === 'home' || action === 'collection') return setPage(action);
  if (action === 'resume') return setPage('game');
  if (action === 'new') {
    if (game && game.phase !== 'gameover' && !confirm('Encerrar esta partida e começar outra?')) return;
    game = createGame(catalog);
    persist();
    selection = null;
    workshop = false;
    return setPage('game');
  }
  const number = Number(uid);
  if (action === 'purchase') {
    const copies = game.players[0].deck.filter(unit => unit.id === id);
    if (copies.length) return showPurchase(id, copies);
  }
  if (action === 'workshop') {
    workshop = !workshop;
    return render({ focus: '[data-action="workshop"]' });
  }
  if (action === 'select') {
    selection = number;
    return render({ focus: `[data-action="select"][data-uid="${number}"]` });
  }
  if (action === 'recycle') {
    if (game.recycled) return;
    const unit = game.players[0].deck.find(item => item.uid === number);
    if (!unit || !confirm(`Descartar ${cards.get(unit.id).name}${unit.level ? ` de nível ${unit.level + 1}` : ''} do baralho?`)) return;
  }
  if (action === 'resolve' && !countPlayed(game.board) && !confirm('Pontuar esta rodada sem jogar cartas?')) return;
  const commands = {
    refresh: () => refresh(game, catalog), purchase: () => buy(game, id), buy: () => buy(game, id), evolve: () => buy(game, id, number),
    recycle: () => recycle(game, number), placement: () => startPlacement(game, catalog, cards),
    place: () => place(game, selection, id), unplace: () => place(game, selection, null),
    resolve: () => resolve(game, cards), next: () => nextRound(game, catalog),
  };
  const phase = game.phase;
  const moved = selection;
  if (!commands[action]?.()) return;
  if (dialog.open) dialog.close();
  if (['place', 'unplace', 'recycle'].includes(action) || phase !== game.phase) selection = null;
  if (phase !== game.phase) workshop = false;
  persist();
  const afterPurchase = ['purchase', 'buy', 'evolve'].includes(action);
  const focus = ['place', 'unplace'].includes(action) ? `[data-action="select"][data-uid="${moved}"]` : afterPurchase ? '.shop-tools .meter' : null;
  render({ resetScroll: phase !== game.phase || afterPurchase, focus });
}

try {
  const response = await fetch('./data/catalog.json');
  if (!response.ok) throw new Error('Catálogo indisponível');
  catalog = buildCatalog(await response.json());
  cards = new Map(catalog.map(card => [card.id, card]));
  game = load();
  app.addEventListener('click', actions);
  dialog.addEventListener('click', actions);
  app.addEventListener('change', event => {
    if (event.target.id === 'filter-group') collectionGroup = event.target.value;
    else if (event.target.id === 'filter-rarity') collectionRarity = event.target.value;
    else return;
    render({ focus: `#${event.target.id}` });
  });
  render();
} catch (error) {
  console.error(error);
  app.innerHTML = '<main class="wrap section"><h1>Não foi possível carregar a arena</h1><p>Recarregue a página para tentar novamente.</p></main>';
}
