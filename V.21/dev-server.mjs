import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, 'dist');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const port = Number(process.env.PORT || 4183);

createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const route = pathname === '/' ? '/index.html' : /^\/colecao\/?$/.test(pathname) ? '/colecao.html' : pathname;
    const file = resolve(root, `.${route}`);
    if (!file.startsWith(root + sep)) throw new Error('Caminho incorreto');
    const contents = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' });
    response.end(contents);
  } catch {
    response.writeHead(404);
    response.end('Não encontrado');
  }
}).listen(port, '127.0.0.1', () => console.log(`Ducks N Robots V.21: http://127.0.0.1:${port}/`));
