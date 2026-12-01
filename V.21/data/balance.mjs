export const ZONES = {
  A: { name: 'Azul', color: 'azul', icon: '●' },
  V: { name: 'Vermelho', color: 'vermelho', icon: '▲' },
  AV: { name: 'Soma', icon: '■' },
};

export const RARITIES = ['Comum', 'Rara', 'Épica'];

const effect = (name, blue, red, condition, target = 'self') => ({ name, blue, red, condition, target });

// Each row carries the balance proposal for one existing character, in catalog order.
const profiles = [
  ['Comum', 3, 1, effect('Guarda do castelo', 1, 0, { area: 'A', allies: 2 })],
  ['Rara', 4, 1, effect('Corte preciso', 0, 2, { area: 'AV' }, 'ally')],
  ['Rara', 1, 4, effect('Embarque surpresa', 0, 2, { area: 'V', strongerEnemy: 'vermelho' })],
  ['Comum', 2, 2, effect('Passos silenciosos', 2, 0, { alliesAtMost: 2 })],
  ['Épica', 1, 5, effect('Sinal do saque', 0, 3, { area: 'AV', allies: 2 }, 'V')],
  ['Rara', 3, 2, effect('Guarda fechada', 1, 1, { enemies: 2 })],
  ['Épica', 5, 1, effect('Tiro de sinal', 3, 0, { area: 'AV', allies: 2 }, 'A')],
  ['Comum', 2, 3],
  ['Comum', 2, 2, effect('Meditação', 0, 2, { alliesAtMost: 2 })],
  ['Épica', 3, 4],
  ['Rara', 4, 1, effect('Plano de expansão', 1, 1, { area: 'AV', diverse: true })],
  ['Comum', 2, 2, effect('Refeição de patrulha', 1, 0, { allyClass: 'Robô' }, 'ally')],
  ['Rara', 2, 4, effect('Teste de bancada', 2, 0, { area: 'AV', allyClass: 'Robô' }, 'ally')],
  ['Épica', 2, 3, effect('Link orbital', 3, 0, { area: 'V', allies: 2 }, 'A')],
  ['Rara', 2, 3, effect('Caça ao favorito', 2, 0, { area: 'A', strongerEnemy: 'azul' })],
  ['Comum', 3, 1, effect('Lençol invisível', 0, 1, { area: 'AV', outnumbered: true })],
  ['Comum', 1, 3, effect('Grito de protesto', 0, 1, { area: 'V', allies: 2 })],
  ['Rara', 3, 3],
  ['Comum', 3, 2],
  ['Comum', 2, 2, effect('Bis no palco', 0, 1, { allies: 3 }, 'ally')],
  ['Rara', 2, 3, effect('Resgate em dupla', 2, 0, { area: 'A', outnumbered: true }, 'ally')],
  ['Comum', 4, 0, effect('Pescaria cedo', 0, 1, { alone: true })],
  ['Comum', 1, 3, effect('Número improvisado', 2, 0, { outnumbered: true })],
  ['Comum', 2, 2, effect('Golpe na distração', 0, 1, { strongerEnemy: 'vermelho' })],
  ['Épica', 3, 3, effect('Círculo de convergência', 2, 2, { area: 'AV', allies: 3, enemies: 3 })],
  ['Comum', 2, 2, effect('Sucção de energia', 1, 0, { strongerEnemy: 'azul' })],
  ['Comum', 1, 3, effect('Tostagem em série', 0, 1, { area: 'V', allies: 2 })],
  ['Épica', 4, 3],
  ['Rara', 3, 3, effect('Frequência invertida', 0, 2, { area: 'AV', enemies: 2 }, 'ally')],
  ['Comum', 2, 2, effect('Dose extra', 0, 1, { allyClass: 'Pato' }, 'ally')],
  ['Comum', 3, 2],
  ['Comum', 1, 3, effect('Caçamba compacta', 1, 0, { area: 'AV', allies: 3 })],
  ['Rara', 3, 2, effect('Cópia de emergência', 2, 0, { area: 'AV' }, 'ally')],
  ['Rara', 1, 4, effect('Aquecimento de choque', 0, 2, { area: 'V', strongerEnemy: 'vermelho' })],
  ['Comum', 3, 1, effect('Corrente de ar', 1, 0, { area: 'A', allies: 2 })],
  ['Épica', 5, 1, effect('Telemetria de campo', 3, 0, { area: 'AV', allies: 2 }, 'A')],
  ['Rara', 3, 2, effect('Reserva técnica', 1, 1, { area: 'AV', diverse: true })],
  ['Comum', 2, 2, effect('Serviço discreto', 0, 1, { allyClass: 'Pato' })],
  ['Épica', 1, 5, effect('Concerto de cobertura', 0, 3, { area: 'AV', allies: 2 }, 'V')],
  ['Rara', 3, 2, effect('Cruzamento lotado', 1, 1, { enemies: 3 })],
  ['Comum', 2, 3],
  ['Comum', 0, 4, effect('Turno da madrugada', 1, 0, { alone: true })],
  ['Rara', 3, 3],
  ['Comum', 1, 3, effect('Rota estreita', 0, 1, { area: 'V', outnumbered: true })],
  ['Rara', 3, 2, effect('Pressão constante', 2, 0, { area: 'A', outnumbered: true })],
  ['Épica', 2, 3, effect('Circuito de oito braços', 2, 2, { area: 'AV', allies: 2, enemies: 2 })],
  ['Comum', 2, 2, effect('Abrigo portátil', 2, 0, { outnumbered: true })],
  ['Comum', 3, 1, effect('Abertura de trincheira', 0, 1, { area: 'AV', outnumbered: true })],
  ['Rara', 2, 3, effect('Válvula de retorno', 0, 2, { area: 'V', strongerEnemy: 'vermelho' })],
  ['Épica', 3, 2, effect('Decreto de fronteira', 0, 3, { area: 'A', allies: 2 }, 'V')],
];

function describeEffect({ blue, red, condition, target }) {
  const zoneLabel = key => `${ZONES[key].icon} ${ZONES[key].name}`;
  const requirements = [];
  if (condition.allies) requirements.push(`pelo menos ${condition.allies} cartas suas contando esta`);
  if (condition.alliesAtMost) requirements.push(`até ${condition.alliesAtMost} cartas suas contando esta`);
  if (condition.enemies) requirements.push(`pelo menos ${condition.enemies} cartas adversárias`);
  if (condition.alone) requirements.push('somente esta carta do seu lado');
  if (condition.outnumbered) requirements.push('mais cartas do adversário do que suas');
  if (condition.strongerEnemy) requirements.push(`uma carta adversária com ${zoneLabel(condition.strongerEnemy === 'azul' ? 'A' : 'V')} base maior que o desta carta`);
  if (condition.allyClass) requirements.push(`outro ${condition.allyClass.toLowerCase()} aliado`);
  if (condition.diverse) requirements.push('um pato e um robô do seu lado');
  let targetText = 'Para esta carta.';
  if (target === 'ally') targetText = `Para a outra aliada com maior ${zoneLabel(blue ? 'A' : 'V')} base nesta área.`;
  else if (target !== 'self') {
    targetText = `No seu placar em ${zoneLabel(target)}, se tiver uma carta sua lá.`;
  }
  const location = condition.area ? `Em ${zoneLabel(condition.area)}` : 'Nesta área';
  const conditionText = requirements.length ? `${location}, se houver ${requirements.join(' e ')}.` : `${location}, ao pontuar.`;
  return { conditionText, targetText, text: `${conditionText} +${blue} | +${red} · ${targetText}` };
}

export function buildCatalog(artCatalog) {
  if (artCatalog.length !== profiles.length) throw new Error('O catálogo de artes deve conter 50 personagens.');
  return artCatalog.map(({ id, name, artAsset }, index) => {
    if (Number(id) !== index + 1) throw new Error(`Personagem fora da ordem esperada: ${id}.`);
    const [rarity, azul, vermelho, skill] = profiles[index];
    return {
      id, name, art: artAsset.replace(/\.png$/i, '.webp'), group: index < 25 ? 'Pato' : 'Robô',
      rarity, azul, vermelho,
      effect: skill ? { ...skill, ...describeEffect(skill) } : null,
    };
  });
}
