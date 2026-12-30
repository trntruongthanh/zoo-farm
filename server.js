// Máy chủ nhỏ để chạy game trên máy mình: node server.js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bump } from './tools/version.js';
try { const v = bump(); console.log(`Nông Trại Nắng v${v.version}${v.changed ? ' (vừa tăng vì game có thay đổi)' : ''}`); } catch (e) { console.warn('Không cập nhật được version:', e.message); }
const root = path.dirname(fileURLToPath(import.meta.url)), port = Number(process.env.PORT) || 5180;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg' };
http.createServer((req, res) => {
  let file; try { file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400).end(); return; }
  if (file.endsWith(path.sep)) file += 'index.html';
  const inside = path.relative(root, file);
  if (inside.startsWith('..') || path.isAbsolute(inside) || !types[path.extname(file)] || !fs.existsSync(file)) { res.writeHead(404).end('Không tìm thấy'); return; }
  res.writeHead(200, { 'content-type': types[path.extname(file)], 'cache-control': 'no-cache' }); fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Mở trình duyệt tại http://localhost:${port}`));
