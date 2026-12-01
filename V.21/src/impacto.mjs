const directory = new URL('../assets/impacto/', import.meta.url);
const preferenceKey = 'ducks-n-robots:impacto';
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const art = Object.fromEntries(['compra', 'evolucao', 'jogada', 'pontuacao'].map(name => {
  const image = new Image();
  image.src = new URL(name + '.webp', directory).href;
  return [name, image];
}));
const sounds = ['compra', 'evolucao', 'jogada', 'azul', 'vermelho', 'soma', 'desempate'];
const soundAssets = new Map();
const cleanups = new Set();
const ease = 'cubic-bezier(.18,.75,.27,1)';
const colors = { A: '#8ee3ff', V: '#ffabac', AV: '#f9d685' };
const layer = document.querySelector('#impact-layer');
let audio, gain, preferences = {};

try { preferences = JSON.parse(localStorage.getItem(preferenceKey)) ?? {}; } catch { /* Defaults remain available. */ }

export const soundEnabled = () => preferences.sound !== false;
export const reducedMotion = () => preferences.motion ?? systemMotion.matches;

export function setImpactPreference(key, enabled) {
  preferences[key] = enabled;
  if (gain) gain.gain.value = soundEnabled() ? .68 : 0;
  try { localStorage.setItem(preferenceKey, JSON.stringify(preferences)); } catch { /* Keep it for this session. */ }
}

export function primeAudio() {
  if (!soundEnabled() || !window.AudioContext) return;
  if (!audio) {
    try { audio = new AudioContext(); } catch { return; }
    gain = audio.createGain();
    gain.gain.value = .68;
    gain.connect(audio.destination);
    for (const name of sounds) {
      const buffer = fetch(new URL(name + '.mp3', directory))
        .then(response => response.ok ? response.arrayBuffer() : null)
        .then(data => data && audio.decodeAudioData(data)).catch(() => null);
      soundAssets.set(name, buffer);
    }
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}

let sequence = 0;
function sound(name) {
  const started = sequence;
  const requested = performance.now();
  soundAssets.get(name)?.then(buffer => {
    if (!buffer || !soundEnabled() || started !== sequence || performance.now() - requested > 200) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.start();
  });
}

export function cancelImpact() {
  sequence++;
  for (const cleanup of cleanups) cleanup();
  cleanups.clear();
}

function later(delay, callback) {
  const timer = setTimeout(() => {
    cleanups.delete(cancel);
    callback();
  }, delay);
  const cancel = () => clearTimeout(timer);
  cleanups.add(cancel);
}

function animate(node, frames, duration, remove = false, delay = 0) {
  const animation = node.animate(frames, {duration, delay, easing: ease, fill: 'both'});
  const dispose = () => {
    animation.cancel();
    if (remove) node.remove();
  };
  animation.onfinish = () => { dispose(); cleanups.delete(dispose); };
  cleanups.add(dispose);
}

function point(node) {
  if (!node?.getClientRects().length) return null;
  const {left, top, width, height} = node.getBoundingClientRect();
  return {x: left + width / 2, y: top + height / 2, width, height};
}

export function captureImpact(portrait, reference = portrait) {
  const position = point(reference);
  return position && portrait ? {position, portrait: portrait.cloneNode(true)} : null;
}

function attach(node, at, width, className) {
  node.className = className;
  Object.assign(node.style, {left: at.x + 'px', top: at.y + 'px', width: width + 'px'});
  layer.append(node);
  return node;
}

function fly(card, to, endWidth, duration, bend, angle) {
  if (!card || !to) return;
  const {portrait, position: from} = card;
  const width = Math.max(42, Math.min(146, from.width));
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const ghost = attach(document.createElement('div'), from, width, 'impact-card');
  ghost.append(portrait);
  animate(ghost, [
    {transform: 'translate(-50%, -50%) scale(.94)', opacity: .95},
    {transform: `translate(calc(-50% + ${dx * .55}px), calc(-50% + ${dy * .55 + bend}px)) rotate(${angle}deg) scale(1.09)`, offset: .55},
    {transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${endWidth / width})`, opacity: .86},
  ], duration, true);
}

function burst(name, at, width, duration, spread = 1) {
  if (!at) return;
  const image = attach(art[name].cloneNode(), at, width, 'impact-art');
  animate(image, [
    {transform: 'translate(-50%, -50%) scale(.64)', opacity: .06},
    {transform: 'translate(-50%, -50%) scale(1)', opacity: .95, offset: .26},
    {transform: `translate(-50%, -50%) scale(${spread})`, opacity: 0},
  ], duration, true);
}

function highlight(node, color, duration = 350) {
  if (!node) return;
  animate(node, [
    {outline: `2px solid ${color}`, outlineOffset: '1px'},
    {outline: '2px solid transparent', outlineOffset: '2px'},
  ], duration);
}

export function purchaseImpact({source, copy, card, target, evolved, bonus}) {
  const slot = point(target);
  if (reducedMotion()) {
    highlight(target, colors.AV, 520);
    sound(evolved ? 'evolucao' : 'compra');
    return;
  }
  if (evolved) {
    const focus = {x: innerWidth / 2, y: innerHeight * .38};
    const width = Math.min(145, innerWidth * .36);
    const shade = attach(document.createElement('div'), focus, Math.min(560, innerWidth), 'impact-vignette');
    animate(shade, [{opacity:0},{opacity:1,offset:.24},{opacity:1,offset:.82},{opacity:0}], 990, true);
    sound('evolucao');
    fly(source, focus, 83, 310, -26, -9);
    fly(copy, focus, 83, 310, -45, 11);
    later(210, () => burst('evolucao', focus, width * 1.83, 475, 1.17));
    later(310, () => {
      const visual = document.createElement('div');
      visual.innerHTML = card + bonus;
      attach(visual, focus, width, 'impact-upgrade');
      animate(visual, [{transform:'translate(-50%, -50%) scale(.84)', opacity:0}, {transform:'translate(-50%, -50%) scale(1.06)',opacity:1,offset:.22}, {transform:'translate(-50%, -50%) scale(1)',opacity:1,offset:.78}, {transform:'translate(-50%, -50%) scale(.96)',opacity:0}], 680, true);
      highlight(target, colors.AV, 620);
    });
  } else {
    fly(source, slot, slot ? Math.min(slot.width, 54) : 54, 285, -52, -9);
    if (target && source) animate(target, [{opacity:0},{opacity:0,offset:.8},{opacity:1}], 335);
    later(285, () => {
      sound('compra');
      burst('compra', slot, 101, 325, 1.4);
      highlight(target, colors.AV);
    });
  }
}

export function placementImpact({source, target, opponent, score, area}) {
  const at = point(target);
  if (reducedMotion()) {
    highlight(target, colors[area]);
    sound('jogada');
    return;
  }
  sound('jogada');
  fly(source, at, at?.width ?? 90, 215, -43, 8);
  if (target) animate(target, [{opacity:0},{opacity:0,offset:.72},{opacity:1,transform:'scale(1.06,.92)',offset:.84},{opacity:1,transform:'none'}], 295);
  if (opponent) animate(opponent, [{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],160,false,300);
  later(215, () => {
    burst('jogada', at && {...at, y: at.y + at.height * .38}, Math.min(265, (at?.width ?? 80) * 1.75), 340, 1.29);
    highlight(score, colors[area]);
  });
}

export function scoringImpact(result, stage, summary) {
  if (reducedMotion()) {
    if (result.tiebreak) {
      for (const band of stage.querySelectorAll('.area-AV > .battle-score, .battle-tabs .area-AV')) highlight(band, colors.AV, 500);
    }
    sound(result.tiebreak ? 'desempate' : 'soma');
    return;
  }
  animate(summary, [{opacity:0},{opacity:0,offset:.82},{opacity:1}], result.tiebreak ? 1060 : 820);
  const heading = point(summary);
  if (heading) {
    const label = document.createElement('b');
    label.textContent = 'Pontuando a rodada';
    const x = Math.min(innerWidth - 99, Math.max(99, heading.x));
    attach(label, {x,y:heading.y}, 190, 'impact-counting');
    animate(label, [{opacity:1},{opacity:1,offset:.82},{opacity:0}], 800, true);
  }
  for (const [index, area] of Object.keys(colors).entries()) {
    const {base, scores} = result.areas[area];
    const tallies = [...stage.querySelectorAll(`.area-${area} [data-tally]`)];
    const bands = [...stage.querySelectorAll(`.area-${area} > .battle-score, .battle-tabs .area-${area}`)];
    const leaders = bands.map(band => band.dataset.leader);
    const write = fraction => tallies.forEach(node => {
      const side = Number(node.dataset.tally);
      node.textContent = Math.round(base[side] + (scores[side] - base[side]) * fraction);
    });
    const restore = () => {
      write(1);
      bands.forEach((band, i) => { band.dataset.leader = leaders[i]; });
    };
    cleanups.add(restore);
    write(0);
    const start = index * 250;
    for (const band of bands) {
      band.dataset.leader = 'pending';
      const label = band.querySelector('.battle-leading');
      if (label) animate(label, [{opacity:0},{opacity:0,offset:.99},{opacity:1}], start + 250);
    }
    later(start, () => {
      sound(['azul','vermelho','soma'][index]);
      for (const band of bands) highlight(band, colors[area], 285);
    });
    for (let step = 1; step <= 5; step++) later(start + step * 50, () => {
      if (step < 5) write(step / 5);
      else { restore(); cleanups.delete(restore); }
    });
  }
  if (result.tiebreak) later(755, () => {
    const bands = [...stage.querySelectorAll('.area-AV > .battle-score, .battle-tabs .area-AV')];
    const band = bands.find(node => node.getClientRects().length && node.offsetHeight > 8);
    const at = point(band);
    if (at) burst('pontuacao', {...at, y: at.y - Math.min(42, at.height / 2)}, Math.min(at.width * .92, 420), 405, 1.11);
    highlight(band, colors.AV, 460);
    sound('desempate');
  });
}

systemMotion.addEventListener('change', cancelImpact);
