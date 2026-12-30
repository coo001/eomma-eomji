// 미리보기: node tools/serve.mjs [포트]  -> http://127.0.0.1:8797/eomma-eomji/
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site');
const BASE = process.env.SITE_BASE || '/eomma-eomji/';
const PORT = Number(process.argv[2] || 8797);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.txt': 'text/plain', '.json': 'application/json' };
http.createServer(async (req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!u.startsWith(BASE)) { res.writeHead(302, { location: BASE }); return res.end(); }
  let f = path.join(ROOT, u.slice(BASE.length));
  if (!f.startsWith(ROOT)) { res.writeHead(400); return res.end(); }
  try { if ((await fs.stat(f)).isDirectory()) f = path.join(f, 'index.html'); const b = await fs.readFile(f); res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404, { 'content-type': TYPES['.html'] }); res.end(await fs.readFile(path.join(ROOT, '404.html')).catch(() => 'not found')); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}${BASE}`));
