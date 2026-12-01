import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildCatalog } from '../data/balance.mjs';
import { MAPS } from '../data/maps.mjs';

const version = resolve(import.meta.dirname, '..');
const baseline = resolve(version, '../V.12');
const scenery = resolve(version, '../V.19');
const output = resolve(version, 'dist');
const artCatalog = JSON.parse(await readFile(resolve(baseline, 'data/cards.json'), 'utf-8'))
  .map(({ id, name, artAsset }) => ({ id, name, artAsset }));
const catalog = buildCatalog(artCatalog);
const assets = ['DM-Sans-400-800.woff2', 'DM-Sans-OFL.txt', 'Barlow-Condensed-800.woff2', 'Barlow-Condensed-OFL.txt'];
for (const dir of ['src', 'data', 'assets/cartas', 'assets/mapas']) await mkdir(resolve(output, dir), { recursive: true });

await Promise.all([
  ...['index.html', 'VERSION.json', 'src/style.css', 'src/impacto.css', 'src/main.mjs', 'src/impacto.mjs', 'src/engine.mjs', 'data/balance.mjs', 'data/maps.mjs']
    .map(path => copyFile(resolve(version, path), resolve(output, path))),
  copyFile(resolve(version, 'index.html'), resolve(output, 'colecao.html')),
  writeFile(resolve(output, 'data/catalog.json'), JSON.stringify(artCatalog)),
  ...assets.map(name => copyFile(resolve(baseline, 'assets', name), resolve(output, 'assets', name))),
  ...catalog.map(card => copyFile(resolve(baseline, card.art), resolve(output, card.art))),
  ...MAPS.map(map => copyFile(resolve(scenery, map.art), resolve(output, map.art))),
  cp(resolve(version, 'assets/impacto'), resolve(output, 'assets/impacto'), {recursive:true}),
]);
console.log(`V.21 preparada em ${output} com ${catalog.length} cartas e ${MAPS.length} mapas.`);
