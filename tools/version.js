// Tự tăng version mỗi khi nội dung game thay đổi. server.js gọi file này lúc khởi động,
// hoặc chạy tay: npm run version (thêm "-- minor" để tăng số giữa).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = 'src/version.js';

function files(dir) { return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]); }
function digest() {
  const h = createHash('sha256');
  for (const f of ['index.html', 'style.css', ...files('src'), ...files('assets'), ...files('vendor')].filter(f => f !== OUT && !/(^|\/)(\.DS_Store|Thumbs\.db)$/.test(f)).sort()) {
    const b = fs.readFileSync(path.join(root, f)); h.update(f + '\0');
    h.update(/\.(jpg|png)$/.test(f) ? b : b.toString('utf8').replace(/\r\n/g, '\n')); // git trên Windows có thể đổi kiểu xuống dòng
  }
  return h.digest('hex').slice(0, 16);
}
export function bump(part = 'patch') {
  const at = path.join(root, OUT), old = fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : '', get = k => old.match(new RegExp(`${k} = '([^']*)'`))?.[1];
  const now = get('VERSION') || '0.1.0', hash = digest(); if (get('HASH') === hash) return { version: now, changed: false };
  const [a, b, c] = now.split('.').map(Number), version = part === 'major' ? `${a + 1}.0.0` : part === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
  const d = new Date(), date = [d.getDate(), d.getMonth() + 1].map(n => String(n).padStart(2, '0')).join('/') + '/' + d.getFullYear();
  fs.writeFileSync(at, `// File này do tools/version.js tự ghi, không cần sửa tay.\nexport const VERSION = '${version}';\nexport const UPDATED = '${date}';\nexport const HASH = '${hash}';\n`);
  const pk = path.join(root, 'package.json'); fs.writeFileSync(pk, fs.readFileSync(pk, 'utf8').replace(/("version":\s*")[^"]*/, `$1${version}`));
  return { version, changed: true };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const r = bump(process.argv[2]); console.log(r.changed ? `Đã lên version ${r.version}` : `Không có gì thay đổi, vẫn là version ${r.version}`); }
