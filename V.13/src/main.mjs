import { buildCatalog, RARITIES, ZONES } from '../data/balance.mjs';
import { buy, countPlayed, createGame, MAX_PLAYED, nextRound, openPack, PACKS, place, recycle, resolve, startPlacement } from './engine.mjs';

const app = document.querySelector('#app');
const dialog = document.querySelector('#detail');
const storageKey = 'ducks-n-robots:game:v13';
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

const art = (card, className = '') => `<img class="${className}" src="./${esc(card.art)}" alt="" width="440" height="440" decoding="async" ${className === 'cover-art' ? '' : 'loading="lazy"'}>`;

function badge(card) {
  return `<span class="rarity" data-rarity="${card.rarity}">${card.rarity}</span>`;
}

function powers(card) {
  return `<span class="powers"><span class="blue" aria-label="${card.azul} Azul"><i>A</i> ${card.azul}</span><span class="red" aria-label="${card.vermelho} Vermelho"><i>V</i> ${card.vermelho}</span></span>`;
}

function tile(card, description = false) {
  return `<div class="tile-art">${art(card)}${badge(card)}</div><div class="tile-copy"><strong>${esc(card.name)}</strong>${powers(card)}${description ? `<p><b>${esc(card.effect?.name ?? 'Sem efeito')}</b>${card.effect ? `<br>${esc(card.effect.text)}` : ''}</p>` : ''}</div>`;
}

function header() {
  return `<header class="topbar"><div class="wrap topline">
    <button type="button" data-action="home" class="brand" aria-label="Início de Ducks N Robots"><span class="mark" aria-hidden="true"></span> Ducks N Robots</button>
    <nav aria-label="Menu"><button type="button" data-action="collection">Coleção</button><button type="button" data-action="rules">Regras</button></nav>
    <span class="version">V.13</span>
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
    <div class="hero-areas">${areas.map(area => `<div class="area-${area}"><b>${area}</b>${ZONES[area].name}</div>`).join('')}</div>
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
  const card = cards.get(unit.id);
  return `<button class="unit" data-action="${action}" data-uid="${unit.uid}" ${disabled ? 'disabled' : ''} ${action === 'select' ? `aria-pressed="${selection === unit.uid}"` : ''}>
    ${art(card)}<span><strong>${esc(card.name)}</strong>${powers(card)}</span></button>`;
}

function shop() {
  const deck = game.players[0].deck;
  return `<main class="wrap section">${matchStatus()}<div class="section-head"><div><h1>Oficina</h1>
    <p>${game.purchase ? `${esc(cards.get(game.purchase).name)} entrou no seu baralho.` : game.pack ? 'Escolha uma das cinco cartas para adicionar ao baralho.' : 'Escolha um pacote. Você vai poder adicionar uma das cinco cartas.'}</p></div>
    <div class="shop-actions"><button data-action="workshop" aria-expanded="${workshop}">Baralho · ${deck.length} cartas</button>${game.purchase ? '<button class="primary" data-action="placement">Ir para a arena →</button>' : ''}</div></div>
    ${workshop ? `<section class="panel recycle"><h2>Reciclagem</h2><p>${game.recycled ? 'Reciclagem usada nesta visita.' : 'Você pode remover uma cópia do baralho nesta visita. Selecione a carta para confirmar.'}</p>
      <div class="hand">${deck.map(unit => handCard(unit, 'recycle', game.recycled || deck.length <= 1)).join('')}</div></section>` : ''}
    ${game.pack ? `<div class="offers">${game.offers.map(id => {
      const card = cards.get(id);
      return `<article class="tile ${game.purchase === id ? 'purchased' : ''}">${tile(card, true)}<button class="offer-button" data-action="buy" data-id="${id}" ${game.purchase ? 'disabled' : ''}>${game.purchase === id ? 'Adicionada ✓' : 'Escolher carta'}</button></article>`;
    }).join('')}</div>` : `<div class="packs">${Object.entries(PACKS).map(([key, pack], i) => `<button data-action="pack" data-id="${key}" class="pack pack-${key}"><span class="pack-symbol" aria-hidden="true">${['A', 'V', 'AV'][i]}</span><strong>${pack.name}</strong><small>${pack.text}</small><b>Abrir pacote →</b></button>`).join('')}</div>`}
    <div class="shop-footer">${game.round < 3 ? '3 Comuns · 2 Raras por pacote' : '2 Comuns · 2 Raras · 1 Épica por pacote'}</div></main>`;
}

function baseScore(units, area) {
  return units.reduce((value, unit) => {
    const card = cards.get(unit.id);
    return value + (ZONES[area].color ? card[ZONES[area].color] : card.azul + card.vermelho);
  }, 0);
}

function slot(unit) {
  const card = cards.get(unit.id);
  return `<button data-action="select" data-uid="${unit.uid}" aria-pressed="${selection === unit.uid}" class="slot" aria-label="Selecionar ${esc(card.name)}">${art(card)}<span>${esc(card.name)}</span></button>`;
}

function arena() {
  const deck = game.players[0].deck;
  const chosen = deck.find(unit => unit.uid === selection);
  const card = chosen && cards.get(chosen.id);
  const placed = Object.values(game.board).flat();
  const deployed = new Set(placed.map(unit => unit.uid));
  const available = deck.filter(unit => !deployed.has(unit.uid));
  const played = countPlayed(game.board);
  return `<main class="wrap section arena">${matchStatus()}<div class="section-head"><div><h1>Arena</h1><p>Selecione uma carta e escolha A, V ou AV.</p></div><strong class="meter">${played} / ${MAX_PLAYED} jogadas</strong></div>
    <div class="board">${areas.map(area => `<section class="panel area area-${area}"><header><div><b>${area}</b><h2>${ZONES[area].name}</h2></div><span aria-label="${baseScore(game.board[area], area)} pontos base">${baseScore(game.board[area], area)} <small>base</small></span></header>
      <div class="slots">${game.board[area].length ? game.board[area].map(slot).join('') : '<span class="empty-zone">Área vazia</span>'}</div>
      <button data-action="place" data-id="${area}" ${!chosen || (played >= MAX_PLAYED && !deployed.has(chosen.uid)) ? 'disabled' : ''}>Jogar em ${area}</button></section>`).join('')}</div>
    <div class="arena-controls panel"><div class="chosen" aria-live="polite">${card ? `<strong>${esc(card.name)}</strong> ${powers(card)}<span>${esc(card.effect?.name ?? 'Sem efeito')}</span><button data-action="detail" data-id="${card.id}">Ver carta</button>${deployed.has(selection) ? '<button data-action="unplace">Voltar à reserva</button>' : ''}` : '<span>As cartas da reserva ficam disponíveis na próxima rodada.</span>'}</div>
      <button class="primary" data-action="resolve">Pontuar rodada →</button></div>
    <section class="reserve"><h2>Reserva <span>${available.length}</span></h2><div class="hand">${available.map(unit => handCard(unit)).join('')}</div></section></main>`;
}

const bonusText = ({ blue, red }) => [blue && `+${blue} Azul`, red && `+${red} Vermelho`].filter(Boolean).join(' e ');

function result() {
  const round = game.result;
  const champion = game.phase === 'gameover';
  const title = round.winner === null ? 'Rodada empatada' : `${round.winner === 0 ? 'Você venceu' : 'O bot venceu'} ${champion ? 'a partida' : 'a rodada'}`;
  return `<main class="wrap section">${matchStatus()}<div class="section-head"><div><h1>${title}</h1><p>${round.tiebreak ? 'AV decidiu o empate em áreas vencidas.' : `${round.wins[0]} área${round.wins[0] === 1 ? '' : 's'} para você · ${round.wins[1]} para o bot`}</p></div>
    <button class="primary" data-action="${champion ? 'new' : 'next'}">${champion ? 'Nova partida' : 'Próxima rodada'} →</button></div>
    <div class="board">${areas.map(area => {
      const score = round.areas[area];
      return `<section class="panel area result-area area-${area}"><header><div><b>${area}</b><h2>${ZONES[area].name}</h2></div></header>
        <div class="result-score">${score.scores[0]} <span>×</span> ${score.scores[1]}</div>
        <p class="area-winner">${score.winner === null ? 'Empate' : `${sides[score.winner]} venceu`}</p>
        ${sides.map((side, i) => `<div class="result-side"><h3>${side} <small>${score.base[i]} base ${score.added[i] ? `+ ${score.added[i]} de efeitos` : ''}</small></h3>
          <div class="result-units">${round.board[i][area].map(unit => `<button data-action="detail" data-id="${unit.id}" title="${esc(cards.get(unit.id).name)}">${art(cards.get(unit.id))}<span class="sr-only">${esc(cards.get(unit.id).name)}</span></button>`).join('') || '<span>Área vazia</span>'}</div></div>`).join('')}</section>`;
    }).join('')}</div>
    <details class="panel effects"><summary>Efeitos ativados · ${round.events.length}</summary>${round.events.length ? `<ul>${round.events.map(event => `<li><b>${esc(event.card)} · ${esc(event.effect)}</b><span>${sides[event.side]} · ${esc(event.target)} · ${bonusText(event)}</span></li>`).join('')}</ul>` : '<p>Nenhum efeito atingiu suas condições nesta rodada.</p>'}</details></main>`;
}

function showDialog(title, body) {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="detail-title">${esc(title)}</h2><button data-action="close" aria-label="Fechar">×</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
}

function showRules() {
  showDialog('Regras', `<div class="dialog-body"><h3>Preparação</h3><p>Você começa com 9 cartas. Durante as primeiras sete rodadas, escolha um pacote e adicione uma carta ao baralho. Você pode reciclar uma cópia por visita à oficina.</p>
  <h3>Áreas</h3><p>Jogue até 12 cartas em qualquer combinação de áreas. Na A conta Azul. Na V conta Vermelho. Na AV conta a soma. A reserva fica fora da pontuação.</p>
  <h3>Pontuação</h3><p>Os efeitos verificam os poderes base e aplicam seus bônus na mesma etapa. Vence quem ganhar mais áreas. Se igualar, vence quem ganhou a AV. Se AV também empatar, a rodada fica empatada.</p>
  <h3>Partida</h3><p>Você e o bot começam com 3 vidas. A vitória dá 1 medalha e tira 1 vida do adversário. Sete medalhas ou zerar as vidas adversárias encerram a partida.</p></div>`);
}

function showCard(id) {
  const card = cards.get(id);
  showDialog(card.name, `<div class="dialog-card">${tile(card, true)}<p class="card-class">${card.group}</p></div>`);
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
  if (action === 'detail') return showCard(id);
  if (action === 'home' || action === 'collection') return setPage(action);
  if (action === 'resume') return setPage('game');
  if (action === 'new') {
    if (game && game.phase !== 'gameover' && !confirm('Encerrar esta partida e começar outra?')) return;
    game = createGame();
    persist();
    selection = null;
    workshop = false;
    return setPage('game');
  }
  const number = Number(uid);
  if (action === 'workshop') {
    workshop = !workshop;
    return render({ focus: '[data-action="workshop"]' });
  }
  if (action === 'select') {
    selection = number;
    return render({ focus: `[data-action="select"][data-uid="${number}"]` });
  }
  if (action === 'recycle') {
    if (game.recycled || game.players[0].deck.length <= 1) return;
    const unit = game.players[0].deck.find(item => item.uid === number);
    if (!unit || !confirm(`Reciclar uma cópia de ${cards.get(unit.id).name} nesta partida?`)) return;
  }
  if (action === 'resolve' && !countPlayed(game.board) && !confirm('Pontuar esta rodada sem jogar cartas?')) return;
  const commands = {
    pack: () => openPack(game, catalog, id), buy: () => buy(game, id),
    recycle: () => recycle(game, number), placement: () => startPlacement(game, catalog, cards),
    place: () => place(game, selection, id), unplace: () => place(game, selection, null),
    resolve: () => resolve(game, cards), next: () => nextRound(game),
  };
  const phase = game.phase;
  const moved = selection;
  if (!commands[action]?.()) return;
  if (['place', 'unplace'].includes(action) || phase !== game.phase) selection = null;
  if (phase !== game.phase) workshop = false;
  persist();
  const focus = ['place', 'unplace'].includes(action) ? `[data-action="select"][data-uid="${moved}"]` : action === 'buy' ? '[data-action="placement"]' : null;
  render({ resetScroll: phase !== game.phase || ['pack', 'buy'].includes(action), focus });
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
