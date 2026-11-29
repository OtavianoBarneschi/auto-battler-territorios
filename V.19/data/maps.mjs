export const MAPS = [
  ['A', 'Hangar'], ['B', 'Canal'], ['C', 'Terminal'], ['D', 'Estaleiro'], ['E', 'Pátio do Relógio'],
  ['F', 'Laboratório Glacial'], ['G', 'Estufa Mecânica'], ['H', 'Observatório Lunar'], ['I', 'Ferro-Velho'], ['J', 'Barragem de Vapor'],
  ['K', 'Templo Submerso'], ['L', 'Mercado do Deserto'], ['M', 'Ponte Celeste'], ['N', 'Fábrica de Brinquedos'], ['O', 'Usina Geotérmica'],
].map(([id, name]) => ({ id, name, art: `assets/mapas/${id.toLowerCase()}.webp` }));

export function mapFor(id) {
  return MAPS.find(map => map.id === id) ?? MAPS[0];
}

export function nextMapId(previousId) {
  const previous = MAPS.findIndex(map => map.id === previousId);
  return MAPS[(previous + 1) % MAPS.length].id;
}
