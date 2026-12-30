// Luật chơi: trạng thái nông trại, xây dựng, thú, khách, tiền, nhiệm vụ. File này không vẽ gì cả.
import * as D from './data.js';
const { N, T, SPECIES, ITEMS, CROPS } = D;
export const key = (x, y) => y * N + x;
export const cx = x => (x - N / 2) * T + T / 2;            // ô -> toạ độ mét
export const tile = v => Math.floor(v / T + N / 2);        // mét -> ô
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Game {
  constructor(save) {
    this.on = {}; this.undoStack = []; this.guests = []; this.staff = []; this.spawn = 0; this.t = 0;
    this.s = save ? this.migrate(save) : this.fresh();
    this.refresh(); this.syncStaff();
  }
  // ---------- sự kiện ----------
  listen(name, fn) { (this.on[name] ||= []).push(fn); }
  emit(name, ...a) { this.on[name]?.forEach(f => f(...a)); }
  toast(text, kind = '') { this.emit('toast', text, kind); }

  fresh() {
    const s = { v: 1, name: 'Nông Trại Nắng', money: 3500, xp: 0, day: 1, time: 7.5, land: 0, ticket: 25, open: true, rating: 45, workers: 0, nextId: 1, paths: [], pens: [], items: [], animals: [], quest: 0, count: {}, seen: {}, today: { ticket: 0, shop: 0, produce: 0, spend: 0, guests: 0, wage: 0 }, log: [] };
    for (let y = 24; y <= 33; y++) s.paths.push(key(21, y), key(22, y));
    const put = (t, x, y, r = 0) => s.items.push({ id: s.nextId++, t, x, y, r });
    put('barn', 12, 14); put('straw', 17, 14); put('bale', 16, 16); put('bale', 12, 18); put('palm', 11, 18); put('banana', 17, 17);
    put('lamp', 20, 32); put('lamp', 23, 28); put('bushblue', 20, 30); put('bushpink', 23, 31); put('bushcoral', 20, 27); put('bushblue', 23, 25); put('bench', 23, 27, 3);
    put('mango', 26, 31); put('redtree', 17, 31); put('almond', 30, 28); put('mango', 12, 26); put('almond', 31, 15); put('palm', 27, 14); put('rock', 28, 32); put('rock', 14, 29); put('banana', 32, 32); put('fern', 25, 32); put('fern', 18, 30);
    return s;
  }
  migrate(s) { const f = this.fresh(); for (const k in f) if (s[k] === undefined) s[k] = f[k]; s.items = s.items.filter(i => ITEMS[i.t]); s.animals = s.animals.filter(a => SPECIES[a.k] && s.pens.some(p => p.id === a.pen)); return s; }
  save() { return JSON.stringify(this.s); }

  // ---------- bản đồ ----------
  refresh() {
    const s = this.s; this.path = new Uint8Array(N * N); this.penAt = new Int32Array(N * N); this.itemAt = new Int32Array(N * N); this.byId = new Map();
    s.paths.forEach(k => this.path[k] = 1); const out = (x, y) => this.path[key(x, y)] = 2; for (let y = 34; y < N; y++) for (let x = 18; x <= 25; x++) if (x === 21 || x === 22 || (y >= 35 && (y < 39 || (x !== 20 && x !== 23)))) out(x, y); out(17, 37); // sân trước cổng và lối sang bãi xe
    this.paved = this.path.slice(); for (const x of [18, 19, 24, 25]) this.path[key(x, 36)] = 0; // hai quầy vé đứng trên sân nên khách đi vòng
    for (const p of s.pens) { this.byId.set(p.id, p); for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) this.penAt[key(x, y)] = p.id; }
    for (const i of s.items) { this.byId.set(i.id, i); for (const [x, y] of this.cells(i)) this.itemAt[key(x, y)] = i.id; }
    for (const a of s.animals) this.byId.set(a.id, a);
    for (const p of s.pens) this.findGate(p);
    // đường đi được tính từ cổng
    this.reach = new Uint8Array(N * N); const q = [key(21, N - 1), key(22, N - 1)]; q.forEach(k => this.reach[k] = 1);
    for (let i = 0; i < q.length; i++) { const x = q[i] % N, y = (q[i] / N) | 0; for (const [a, b] of DIR) { const u = x + a, v = y + b, k = key(u, v); if (u >= 0 && v >= 0 && u < N && v < N && this.path[k] && !this.reach[k]) { this.reach[k] = 1; q.push(k); } } }
    for (const p of s.pens) { p.view = []; for (const k of q) { const x = k % N, y = (k / N) | 0, d = Math.max(p.x0 - x, x - p.x1, p.y0 - y, y - p.y1); if (d >= 1 && d <= 2 && y <= 33) p.view.push(k); } }
    this.beauty = 0; for (const i of s.items) this.beauty += ITEMS[i.t].beauty || 0;
    this.shops = s.items.filter(i => ITEMS[i.t].sell || i.t === 'wc' || i.t === 'bench').map(i => ({ item: i, spot: this.nearPath(i) })).filter(o => o.spot != null);
    this.emit('map');
  }
  dims(i) { const d = ITEMS[i.t]; return i.r % 2 ? [d.d, d.w] : [d.w, d.d]; }
  cells(i) { const [w, d] = this.dims(i), o = []; for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) o.push([i.x + x, i.y + y]); return o; }
  center(i) { const [w, d] = this.dims(i); return [cx(i.x) + (w - 1) * T / 2, cx(i.y) + (d - 1) * T / 2]; }
  nearPath(i) { const [w, d] = this.dims(i); let best = null, bd = 9; for (let y = i.y - 2; y < i.y + d + 2; y++) for (let x = i.x - 2; x < i.x + w + 2; x++) { if (x < 0 || y < 0 || x >= N || y > 33 || !this.reach[key(x, y)]) continue; const e = Math.max(i.x - x, x - i.x - w + 1, 0) + Math.max(i.y - y, y - i.y - d + 1, 0); if (e < bd) { bd = e; best = key(x, y); } } return bd <= 2 ? best : null; }
  findGate(p) { // cửa chuồng quay về phía có đường đi
    const ed = []; for (let x = p.x0; x <= p.x1; x++) ed.push([x, p.y1, 0, 1], [x, p.y0, 0, -1]); for (let y = p.y0; y <= p.y1; y++) ed.push([p.x1, y, 1, 0], [p.x0, y, -1, 0]);
    const free = ([x, y, a, b]) => { const u = x + a, v = y + b; return u >= 0 && v >= 0 && u < N && v < N && !this.penAt[key(u, v)] && !this.solid(u, v); }, onPath = ([x, y, a, b]) => this.path[key(x + a, y + b)];
    const same = p.gate && ed.find(e => e.join() === p.gate.join()); if (same && free(same) && onPath(same)) return;
    const ok = ed.filter(free), mid = ([x, y]) => Math.abs(x - (p.x0 + p.x1) / 2) + Math.abs(y - (p.y0 + p.y1) / 2); ok.sort((a, b) => (onPath(b) ? 1 : 0) - (onPath(a) ? 1 : 0) || mid(a) - mid(b)); p.gate = ok[0] || [p.x0 + ((p.x1 - p.x0) >> 1), p.y1, 0, 1];
  }
  solid(x, y) { const i = this.byId.get(this.itemAt[key(x, y)]); return !!i; }
  inLand(x, y) { const [a, b, c, d] = D.LAND[this.s.land].r; return x >= a && x <= c && y >= b && y <= d; }
  // tìm đường ngắn nhất; free(x,y) nói ô nào đi được; qua hàng rào chỉ được đi ở cửa
  route(from, to, onlyPath) {
    if (from === to) return [to]; const prev = new Int32Array(N * N).fill(-1), q = [from]; prev[from] = from;
    for (let i = 0; i < q.length; i++) { const k = q[i], x = k % N, y = (k / N) | 0; for (const [a, b] of DIR) { const u = x + a, v = y + b, m = key(u, v); if (u < 0 || v < 0 || u >= N || v >= N || prev[m] >= 0) continue; if (onlyPath ? !this.path[m] : (m !== to && this.solid(u, v)) || !this.cross(x, y, u, v)) continue; prev[m] = k; if (m === to) { const o = [m]; let c = k; while (c !== from) { o.push(c); c = prev[c]; } return o.reverse(); } q.push(m); } } return null;
  }
  cross(x, y, u, v) { const a = this.penAt[key(x, y)], b = this.penAt[key(u, v)]; if (a === b) return true; const g = (id, x, y, u, v) => { if (!id) return true; const e = this.byId.get(id).gate; return e[0] === x && e[1] === y && e[0] + e[2] === u && e[1] + e[3] === v; }; return g(a, x, y, u, v) && g(b, u, v, x, y); }

  // ---------- tiền, kinh nghiệm ----------
  get level() { let l = 1; while (l < D.LEVELS.length && this.s.xp >= D.LEVELS[l]) l++; return l; }
  get stars() { return clamp(Math.round(this.s.rating / 10) / 2, .5, 5); }
  pay(n) { if (this.s.money < n) { this.toast(`Chưa đủ xu, còn thiếu ${fmt(n - this.s.money)}`, 'bad'); this.emit('sound', 'no'); return false; } this.s.money -= n; this.s.today.spend += n; this.emit('money', -n); return true; }
  earn(n, kind, at) { n = Math.round(n); this.s.money += n; if (kind) this.s.today[kind] += n; this.gainXp(n / 12); this.emit('money', n, at); }
  gainXp(n) { const l = this.level; this.s.xp += n; if (this.level > l) { this.emit('level', this.level); this.emit('sound', 'level'); } }
  tally(k, n = 1) { this.s.count[k] = (this.s.count[k] || 0) + n; this.checkQuest(); }
  questNow() { const q = D.QUESTS[this.s.quest]; if (!q) return null; let have; if (q.key === '#kinds') have = new Set(this.s.animals.map(a => a.k)).size; else if (q.key === '#stars') have = this.stars; else have = (this.s.count[q.key] || 0) - (q.key === 'guest' ? 0 : this.s.qbase || 0); return { ...q, have: Math.min(have, q.n), i: this.s.quest }; }
  checkQuest() { const q = this.questNow(); if (!q || q.have < q.n) { this.emit('quest'); return; } this.s.quest++; this.s.money += q.coin; const nx = D.QUESTS[this.s.quest]; this.s.qbase = nx && /^(path)$/.test(nx.key) ? this.s.count[nx.key] || 0 : 0; this.toast(`Xong nhiệm vụ: ${q.t}. Thưởng ${fmt(q.coin)} xu`, 'good'); this.emit('sound', 'quest'); this.emit('money', q.coin); this.gainXp(q.xp); this.checkQuest(); }

  // ---------- xây dựng: mỗi hàm trả về lý do nếu không làm được ----------
  why(tool, o) {
    if (tool === 'path') return !this.inLand(o.x, o.y) ? 'Ngoài đất của bạn' : this.path[key(o.x, o.y)] ? 'Đã có đường' : this.penAt[key(o.x, o.y)] ? 'Đang là chuồng' : this.solid(o.x, o.y) ? 'Đang có vật khác' : '';
    if (tool === 'pen') { const w = o.x1 - o.x0 + 1, h = o.y1 - o.y0 + 1; if (w < 3 || h < 3) return 'Chuồng nhỏ nhất là 3 x 3 ô'; if (w > 14 || h > 14) return 'Chuồng lớn nhất là 14 x 14 ô'; for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) { if (!this.inLand(x, y)) return 'Ngoài đất của bạn'; if (this.path[key(x, y)]) return 'Vướng đường đi'; if (this.penAt[key(x, y)]) return 'Vướng chuồng khác'; const i = this.byId.get(this.itemAt[key(x, y)]); if (i && ITEMS[i.t].pen < 0) return `Vướng ${ITEMS[i.t].name.toLowerCase()}`; } for (const i of this.s.items) { const c = this.cells(i), n = c.filter(([x, y]) => x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1).length; if (n && n < c.length) return `Hàng rào cắt ngang ${ITEMS[i.t].name.toLowerCase()}`; } return ''; }
    if (tool === 'item') { const d = ITEMS[o.t], c = this.cells(o), pens = new Set(); for (const [x, y] of c) { if (x < 0 || y < 0 || x >= N || y >= N || !this.inLand(x, y)) return 'Ngoài đất của bạn'; if (this.path[key(x, y)]) return 'Vướng đường đi'; const m = this.itemAt[key(x, y)]; if (m && m !== o.id) return 'Đang có vật khác'; pens.add(this.penAt[key(x, y)]); } if (pens.size > 1) return 'Vướng hàng rào'; const p = [...pens][0]; if (d.pen === 1 && !p) return 'Phải đặt trong chuồng'; if (d.pen === -1 && p) return 'Phải đặt ngoài chuồng'; if (p && c.some(([x, y]) => { const g = this.byId.get(p).gate; return g[0] === x && g[1] === y; })) return 'Chắn cửa chuồng'; if (o.id && d.pen === 1) { const b = this.byId.get(o.id); if (b && this.penAt[key(b.x, b.y)] !== p) return 'Chỉ dời trong cùng chuồng'; } return ''; }
    if (tool === 'animal') { const p = this.byId.get(this.penAt[key(o.x, o.y)]); if (!p) return 'Bấm vào trong chuồng để thả'; const r = this.room(p); return r.used + SPECIES[o.k].space > r.all ? 'Chuồng này hết chỗ' : this.s.animals.length >= 70 ? 'Nông trại chỉ nuôi được 70 con' : ''; }
  }
  locked(d) { return (d.level || 1) > this.level; }
  remember(op) { this.undoStack.push(op); if (this.undoStack.length > 40) this.undoStack.shift(); this.emit('undo'); }
  addPaths(list) { list = list.filter(o => !this.why('path', o)); if (!list.length) return false; if (!this.pay(list.length * D.PATH_PRICE)) return false; const ks = list.map(o => key(o.x, o.y)); this.s.paths.push(...ks); this.remember({ k: 'path', ks }); this.refresh(); this.emit('sound', 'stone'); this.tally('path', ks.length); return true; }
  penCost(o) { return ((o.x1 - o.x0 + 1) + (o.y1 - o.y0 + 1)) * 2 * D.FENCE_PRICE; }
  addPen(o, floor) { const w = this.why('pen', o); if (w) { this.toast(w, 'bad'); return null; } if (!this.pay(this.penCost(o))) return null; const p = { id: this.s.nextId++, x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1, floor, dirt: 0, name: `Chuồng ${this.s.penNo = (this.s.penNo || 0) + 1}` }; this.s.pens.push(p); this.remember({ k: 'pen', id: p.id, cost: this.penCost(o) }); this.refresh(); this.emit('sound', 'wood'); this.tally('pen'); return p; }
  addItem(o) { const d = ITEMS[o.t], w = this.locked(d) ? `Cần cấp ${d.level}` : this.why('item', o); if (w) { this.toast(w, 'bad'); this.emit('sound', 'no'); return null; } if (!this.pay(d.price)) return null; const i = { id: this.s.nextId++, t: o.t, x: o.x, y: o.y, r: o.r }; if (o.t === 'feeder' || o.t === 'trough') i.fill = 100; this.s.items.push(i); this.remember({ k: 'item', id: i.id, cost: d.price }); this.refresh(); this.emit('sound', d.cat === 'd' ? 'leaf' : 'wood'); this.tally(o.t); if (d.cat === 'd') this.tally('decor'); return i; }
  addAnimal(k, x, z, free) { const S = SPECIES[k], o = { k, x: tile(x), y: tile(z) }, w = this.locked(S) && !free ? `Cần cấp ${S.level}` : this.why('animal', o); if (w) { if (!free) { this.toast(w, 'bad'); this.emit('sound', 'no'); } return null; } if (!free && !this.pay(S.price)) return null; const used = new Set(this.s.animals.map(a => a.name)); const names = D.PET_NAMES.filter(n => !used.has(n)); const a = { id: this.s.nextId++, k, pen: this.penAt[key(o.x, o.y)], name: pick(names.length ? names : D.PET_NAMES), sex: this.sexFor(k, this.penAt[key(o.x, o.y)]), food: 80, water: 80, mood: 75, prod: 0, grow: free ? 0 : 1, x, z }; this.s.animals.push(a); this.byId.set(a.id, a); this.s.seen[k] = (this.s.seen[k] || 0) + 1; if (!free) this.remember({ k: 'animal', id: a.id, cost: S.price }); this.emit('animal+', a); this.tally(k); if (k === 'chicken' || k === 'duck') this.tally('poultry'); this.checkQuest(); return a; }
  sexFor(k, pen) { const l = this.s.animals.filter(a => a.k === k && a.pen === pen), m = l.filter(a => a.sex === 'm').length; return m * 2 < l.length ? 'm' : l.length ? 'f' : pick(['m', 'f']); }
  room(p) { let used = 0; for (const a of this.s.animals) if (a.pen === p.id) used += SPECIES[a.k].space; return { used, all: (p.x1 - p.x0 + 1) * (p.y1 - p.y0 + 1) }; }
  // phá dỡ trả lại một nửa giá
  removeAt(x, y) { const k = key(x, y), i = this.byId.get(this.itemAt[k]); if (i) return this.removeItem(i); const p = this.byId.get(this.penAt[k]); if (p) return this.removePen(p); if (this.path[k] === 1) { this.s.paths = this.s.paths.filter(q => q !== k); this.s.money += D.PATH_PRICE / 2; this.remember({ k: 'unpath', q: k, back: D.PATH_PRICE / 2 }); this.refresh(); this.emit('sound', 'stone'); this.emit('money', 0); return true; } return false; }
  removeItem(i) { const back = ITEMS[i.t].price / 2; this.s.items = this.s.items.filter(q => q !== i); this.s.money += back; this.remember({ k: 'unitem', i, back }); this.refresh(); this.emit('sound', 'wood'); this.emit('money', back); return true; }
  removePen(p) { if (this.s.animals.some(a => a.pen === p.id)) { this.toast('Trong chuồng còn thú. Bán hoặc chuyển thú trước nhé', 'bad'); return false; } const inside = this.s.items.filter(i => this.penAt[key(i.x, i.y)] === p.id && ITEMS[i.t].pen === 1), back = this.penCost(p) / 2 + inside.reduce((a, i) => a + ITEMS[i.t].price / 2, 0); this.s.items = this.s.items.filter(i => !inside.includes(i)); this.s.pens = this.s.pens.filter(q => q !== p); this.s.money += back; this.remember({ k: 'unpen', p, inside, back }); this.refresh(); this.emit('sound', 'wood'); this.emit('money', back); return true; }
  moveItem(i, x, y, r) { const w = this.why('item', { id: i.id, t: i.t, x, y, r }); if (w) { this.toast(w, 'bad'); return false; } this.remember({ k: 'move', i, old: [i.x, i.y, i.r] }); Object.assign(i, { x, y, r }); this.refresh(); this.emit('sound', 'wood'); return true; }
  moveAnimal(a, x, z) { const p = this.byId.get(this.penAt[key(tile(x), tile(z))]); if (!p) { this.toast('Bấm vào trong chuồng để thả', 'bad'); return false; } if (p.id !== a.pen && this.room(p).used + SPECIES[a.k].space > this.room(p).all) { this.toast('Chuồng này hết chỗ', 'bad'); return false; } a.pen = p.id; a.x = x; a.z = z; a.goal = null; this.emit('animal~', a); this.emit('sound', 'leaf'); return true; }
  animalValue(a) { return Math.round(SPECIES[a.k].price * (a.grow < 1 ? .3 : .6)); }
  sellAnimal(a) { this.s.animals = this.s.animals.filter(q => q !== a); this.byId.delete(a.id); this.s.money += this.animalValue(a); this.emit('animal-', a); this.emit('money', this.animalValue(a)); this.emit('sound', 'coin'); this.emit('quest'); }
  undo() {
    const o = this.undoStack.pop(); if (!o) return; const s = this.s, refund = c => { s.money += c; s.today.spend -= c; }; const bad = () => this.toast('Không hoàn tác được vì chỗ đó đã thay đổi', 'bad');
    if (o.k === 'path') { const n = o.ks.filter(k => this.path[k] === 1).length; s.paths = s.paths.filter(k => !o.ks.includes(k)); refund(n * D.PATH_PRICE); s.count.path = Math.max(0, (s.count.path || 0) - n); }
    else if (o.k === 'pen') { const p = this.byId.get(o.id); if (!p || s.animals.some(a => a.pen === o.id) || s.items.some(i => ITEMS[i.t].pen === 1 && this.penAt[key(i.x, i.y)] === o.id)) bad(); else { s.pens = s.pens.filter(q => q !== p); refund(o.cost); } }
    else if (o.k === 'item') { const i = this.byId.get(o.id); if (!i) bad(); else { s.items = s.items.filter(q => q !== i); refund(o.cost); } }
    else if (o.k === 'animal') { const a = this.byId.get(o.id); if (!a) bad(); else { s.animals = s.animals.filter(q => q !== a); this.byId.delete(a.id); refund(o.cost); this.emit('animal-', a); } }
    else if (o.k === 'move') { if (!s.items.includes(o.i) || this.why('item', { id: o.i.id, t: o.i.t, x: o.old[0], y: o.old[1], r: o.old[2] })) bad(); else [o.i.x, o.i.y, o.i.r] = o.old; }
    else if (o.k === 'unpath') { if (s.money < o.back || this.why('path', { x: o.q % N, y: (o.q / N) | 0 })) bad(); else { s.paths.push(o.q); s.money -= o.back; } }
    else if (o.k === 'unitem') { if (s.money < o.back || this.why('item', { ...o.i, id: 0 })) bad(); else { s.items.push(o.i); s.money -= o.back; } }
    else if (o.k === 'unpen') { if (s.money < o.back || this.why('pen', o.p)) bad(); else { s.pens.push(o.p); s.items.push(...o.inside); s.money -= o.back; } }
    this.refresh(); this.emit('undo'); this.emit('money', 0); this.emit('quest');
  }
  buyLand() { const n = D.LAND[this.s.land + 1]; if (!n) return; if (this.level < n.level) return this.toast(`Cần cấp ${n.level} để mở rộng đất`, 'bad'); if (!this.pay(n.price)) return; this.s.land++; this.refresh(); this.toast('Đất đã rộng hơn, xây thêm thôi!', 'good'); this.emit('sound', 'level'); this.tally('land'); }
  hire(n) { if (n > 0 && this.s.workers >= 6) return this.toast('Tối đa 6 người làm', 'bad'); if (n > 0 && !this.pay(D.WAGE)) return; this.s.workers = Math.max(0, this.s.workers + n); this.syncStaff(); if (n > 0) this.tally('hire'); this.emit('farm'); }
  syncStaff() { while (this.staff.length < this.s.workers) this.staff.push({ id: 'w' + this.staff.length, staff: true, x: cx(21), z: cx(26), h: 0, step: 0, look: { staff: 1, hat: 1, kid: 0, seed: this.staff.length + 3 }, wait: 1 }); this.staff.length = this.s.workers; }

  // ---------- chăm thú ----------
  stocks(pen, t) { return this.s.items.filter(i => i.t === t && this.penAt[key(i.x, i.y)] === pen); }
  refill(i, quiet) { const need = Math.ceil(100 - (i.fill ?? 0)); if (need < 1) return 0; const cost = i.t === 'trough' ? Math.ceil(need * .2) : need * D.REFILL, can = Math.min(cost, Math.floor(this.s.money)); if (can <= 0) { if (!quiet) this.toast('Hết xu để mua thức ăn', 'bad'); return 0; } i.fill = Math.min(100, (i.fill || 0) + need * can / cost); this.s.money -= can; this.s.today.spend += can; this.emit('fill', i); if (!quiet) { this.emit('money', -can); this.emit('sound', 'leaf'); } return can; }
  carePen(p, quiet) { for (const t of ['feeder', 'trough']) this.stocks(p.id, t).forEach(i => this.refill(i, quiet)); if (p.dirt > 3) { p.dirt = 0; this.emit('dirt'); } }
  get bonus() { return 1 + Math.min(2, this.s.items.filter(i => i.t === 'barn').length) * .15; }
  ready(a) { const S = SPECIES[a.k]; return S.prod && a.grow >= 1 && a.prod >= S.every; }
  collect(a, at) { if (!this.ready(a)) return 0; const S = SPECIES[a.k], v = S.prod[1] * this.bonus * (.7 + a.mood / 200); a.prod = 0; this.earn(v, 'produce', at || a); this.emit('sound', 'coin'); this.tally('collect'); return Math.round(v); }
  consume(a) { const S = SPECIES[a.k], t = a.goal === 'eat' ? 'feeder' : 'trough', i = this.stocks(a.pen, t).filter(i => i.fill > 0).sort((p, q) => q.fill - p.fill)[0]; if (i) { const n = S.feed * (a.grow < 1 ? .5 : 1), got = Math.min(i.fill, n); i.fill -= got; if (a.goal === 'eat') a.food = Math.min(100, a.food + 65 * got / n); else a.water = Math.min(100, a.water + 70 * got / n); this.emit('fill', i); } a.goal = null; a.goalT = 0; }
  penStatus(p) { const l = this.s.animals.filter(a => a.pen === p.id), avg = t => { const s = this.stocks(p.id, t); return s.length ? s.reduce((a, i) => a + i.fill, 0) / s.length : null; }; return { animals: l, food: avg('feeder'), water: avg('trough'), clean: 100 - p.dirt, mood: l.length ? l.reduce((a, b) => a + b.mood, 0) / l.length : null, appeal: l.reduce((a, b) => a + this.appeal(b), 0) }; }
  appeal(a) { return SPECIES[a.k].appeal * (.25 + a.mood / 110) * (a.grow < 1 ? 1.5 : 1); }
  sow(i, c) { const C = CROPS[c]; if (i.crop || this.locked(C) || !this.pay(C.seed)) return; i.crop = c; i.g = 0; this.emit('crop', i); this.emit('sound', 'leaf'); this.tally('sow'); }
  reap(i) { if (!i.crop || i.g < 1) return; const C = CROPS[i.crop]; i.crop = null; i.g = 0; this.earn(C.sell * this.bonus, 'produce', this.at(i)); this.emit('crop', i); this.emit('sound', 'coin'); this.tally('harvest'); }
  at(i) { const [x, z] = this.center(i); return { x, z }; }

  // ---------- thời gian ----------
  tick(dt) { // dt: giây thật nhân tốc độ
    const s = this.s, night = s.time >= 20.5 || s.time < 5.5, h = dt / D.HOUR * (night ? 4 : 1); this.t += dt; const before = s.time; s.time += h;
    if (before < D.CLOSE && s.time >= D.CLOSE) { this.toast('Hết giờ đón khách'); }
    if (s.time >= 24) { s.time -= 24; s.day++; }
    if (before < 6 && s.time >= 6) this.newDay();
    this.live(h); this.guestTick(dt, h); this.staffTick(dt);
  }
  live(h) {
    const s = this.s; for (const a of s.animals) { const S = SPECIES[a.k], sleep = s.time > 21 || s.time < 5 ? .4 : 1;
      a.food = Math.max(0, a.food - 4.2 * h * sleep); a.water = Math.max(0, a.water - 5.6 * h * sleep); if (a.grow < 1) a.grow = Math.min(1, a.grow + h / 48);
      if (!a.goal) { if (a.water < 55 && this.stocks(a.pen, 'trough').some(i => i.fill > 0)) a.goal = 'drink'; else if (a.food < 60 && this.stocks(a.pen, 'feeder').some(i => i.fill > 0)) a.goal = 'eat'; a.goalT = 0; } else if ((a.goalT += h) > 2.5) this.consume(a); // bị kẹt đường thì vẫn được ăn
      const p = this.byId.get(a.pen), r = this.room(p), mates = s.animals.reduce((n, b) => n + (b !== a && b.pen === a.pen && b.k === a.k), 0);
      const want = Math.min(a.food, 60) / 60 * 32 + Math.min(a.water, 60) / 60 * 28 + (100 - p.dirt) * .16 + (mates ? 8 : 2) + (r.used / r.all < .7 ? 8 : 3) + Math.min(8, this.penBeauty(p)); a.mood += (want - a.mood) * Math.min(1, h * .35);
      if (S.prod && a.grow >= 1 && a.mood > 35 && a.prod < S.every) { a.prod += h * (.6 + a.mood / 200); if (this.ready(a)) this.emit('ready', a); }
      p.dirt = Math.min(100, p.dirt + h * S.space * .85 / Math.sqrt(r.all)); }
    for (const i of s.items) if (i.crop && i.g < 1) { const b = i.g; i.g = Math.min(1, i.g + h / CROPS[i.crop].hours); if (i.g >= 1 || Math.floor(b * 12) !== Math.floor(i.g * 12)) this.emit('crop', i); }
    this.dirtT = (this.dirtT || 0) + h; if (this.dirtT > 1) { this.dirtT = 0; this.emit('dirt'); }
  }
  penBeauty(p) { let b = 0; for (const i of this.s.items) if (ITEMS[i.t].beauty && this.penAt[key(i.x, i.y)] === p.id) b += ITEMS[i.t].beauty * .4; return b; }
  newDay() {
    const s = this.s, wage = s.workers * D.WAGE; s.money = Math.max(0, s.money - wage); s.today.wage = wage; const t = { ...s.today, day: s.day - 1, rating: s.rating }; s.log.push(t); if (s.log.length > 30) s.log.shift();
    const born = []; for (const p of s.pens) for (const k in SPECIES) { const l = s.animals.filter(a => a.pen === p.id && a.k === k && a.grow >= 1 && a.mood > 68); if (l.some(a => a.sex === 'm') && l.some(a => a.sex === 'f') && Math.random() < .28) { const m = l.find(a => a.sex === 'f'), a = this.addAnimal(k, m.x, m.z, true); if (a) { born.push(a); this.tally('birth'); } } }
    s.today = { ticket: 0, shop: 0, produce: 0, spend: 0, guests: 0, wage: 0 }; this.emit('day', t, born);
  }

  // ---------- khách ----------
  get attraction() { return this.s.animals.reduce((n, a) => n + (this.byId.get(a.pen).view?.length ? this.appeal(a) : 0), 0) + Math.min(this.beauty, 400) * .15; }
  get fair() { return 12 + Math.sqrt(this.attraction) * 4; }
  get flow() { const s = this.s, a = this.attraction; if (!s.open || a < 8) return 0; return (1.5 + s.rating / 100 * 6) * (.35 + a / (a + 140) * 1.8) * clamp(1.65 - s.ticket / this.fair * .8, 0, 1.4); }
  guestTick(dt, h) {
    const s = this.s; if (s.time >= D.OPEN && s.time < D.CLOSE - 1.5) { this.spawn += this.flow * h; while (this.spawn > 1) { this.spawn--; if (this.guests.length < 80) this.arrive(); } }
    for (const g of this.guests) this.walk(g, dt); if (this.guests.some(g => g.gone)) this.guests = this.guests.filter(g => !g.gone);
  }
  arrive() { const side = Math.random() < .5 ? 21 : 22, car = this.spots?.length && Math.random() < .8 ? pick(this.spots) : null, from = car ? key(17, 37) : key(side, N - 1), kid = Math.random() < .25, g = { id: 'g' + Math.random(), x: car ? car[0] : cx(side) + rand(-.5, .5), z: car ? car[1] : cx(N - 1), car: !!car, off: [rand(-.55, .55), rand(-.55, .55)], h: Math.PI, step: rand(0, 6), look: { hat: Math.random() < .35 ? 1 : 0, kid, seed: Math.random() * 1000 }, speed: rand(1.4, 1.85) * (kid ? .92 : 1), at: from, seen: [], sat: 46, thirst: rand(20, 60), hunger: rand(10, 50), purse: rand(40, 140), state: 'in' }; this.guests.push(g); this.goTo(g, key(side, 33)); }
  goTo(g, k) { const r = this.route(g.at, k, true); g.route = r || null; return !!r; }
  walk(g, dt) {
    g.step += 0; g.moving = false; if (g.sayT > 0) g.sayT -= dt; if (g.wait > 0) { g.wait -= dt; return; }
    if (g.route?.length) { const k = g.route[0], P = Array.isArray(k), tx = P ? k[0] : cx(k % N) + g.off[0], tz = P ? k[1] : cx((k / N) | 0) + g.off[1], dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz), v = g.speed * dt * (g.z > 24 ? 1.5 : 1); g.moving = true; g.step += v; const w = Math.atan2(dx, dz); g.h += Math.atan2(Math.sin(w - g.h), Math.cos(w - g.h)) * Math.min(1, dt * 7); if (d <= v) { g.x = tx; g.z = tz; if (!P) g.at = k; g.route.shift(); } else { g.x += dx / d * v; g.z += dz / d * v; } return; }
    this.decide(g);
  }
  say(g, k) { if (this.guests.filter(q => q.sayT > 0).length > 2 && Math.random() < .7) return; g.say = pick(D.TALK[k]); g.sayT = 4.5; }
  decide(g) {
    const s = this.s; if (!this.path[g.at] && g.state !== 'bye') { g.state = 'bye'; g.gone = true; return; } // đường dưới chân bị phá
    if (g.state === 'in') { this.earn(s.ticket, 'ticket', g); s.today.guests++; g.sat += clamp((this.fair - s.ticket) / this.fair * 18, -22, 10); if (s.ticket > this.fair * 1.3) this.say(g, 'angry'); this.tally('guest'); g.state = 'roam'; }
    else if (g.state === 'view') { const p = this.byId.get(g.pen); if (p?.view) { const st = this.penStatus(p); if (st.animals.length) { const good = st.mood > 50; g.sat += good ? 3 + Math.min(11, Math.sqrt(st.appeal) * 1.3) : -4; if (st.clean < 45) g.sat -= 4; if (Math.random() < .45) this.say(g, good && st.clean >= 45 ? 'view' : 'sad'); } } g.state = 'roam'; }
    else if (g.state === 'shop') { const i = this.byId.get(g.shop); if (i) { const d = ITEMS[i.t]; if (d.sell && g.purse >= d.sell) { g.purse -= d.sell; this.earn(d.sell, 'shop', g); this.tally('sale'); if (Math.random() < .3) this.say(g, 'buy'); } g.sat += d.sell ? 6 : 4; if (i.t === 'drink') g.thirst = 0; if (i.t === 'corn') g.hunger = 0; } g.state = 'roam'; }
    else if (g.state === 'bye') { g.gone = true; if (g.paid !== false) { s.rating = clamp(s.rating + (clamp(g.sat, 0, 100) - s.rating) * .035, 3, 100); this.emit('quest'); if (this.questNow()?.key === '#stars') this.checkQuest(); } return; }
    g.thirst += rand(6, 16); g.hunger += rand(5, 13); g.trips = (g.trips || 0) + 1;
    const face = (x, z) => g.look2 = [x, z]; const go = (k, state, extra) => { if (!this.goTo(g, k)) return false; Object.assign(g, extra); g.state = state; g.after = state; return true; };
    const leave = () => { const b = this.beauty / 40; g.sat += Math.min(10, b); if (Math.random() < .3) this.say(g, g.sat > 58 ? (b > 5 && Math.random() < .5 ? 'pretty' : 'bye') : 'angry'); g.state = 'bye'; const car = g.car && this.spots?.length && pick(this.spots); if (!this.goTo(g, car ? key(17, 37) : key(Math.random() < .5 ? 21 : 22, N - 1))) g.gone = true; else if (car) g.route.push(car); };
    if (s.time >= D.CLOSE || g.trips > 9 || s.time < D.OPEN) return leave();
    const near = t => this.shops.filter(o => o.item.t === t && !g.seen.includes('s' + o.item.id));
    const shop = (g.thirst > 70 && near('drink')[0]) || (g.hunger > 70 && near('corn')[0]) || (g.sat > 62 && g.trips > 2 && near('gift')[0]) || (g.trips > 3 && Math.random() < .5 && (near('wc')[0] || near('bench')[0]));
    if (shop && go(shop.spot, 'shop', { shop: shop.item.id })) { g.seen.push('s' + shop.item.id); this.stay(g, rand(2, 4), this.center(shop.item)); return; }
    if ((g.thirst > 95 || g.hunger > 95) && !g.nag) { g.nag = 1; g.sat -= 8; this.say(g, 'noshop'); }
    const pens = s.pens.filter(p => p.view.length && !g.seen.includes(p.id) && s.animals.some(a => a.pen === p.id)); if (!pens.length) { if (!g.seen.length) { g.sat -= 18; this.say(g, 'none'); } return leave(); }
    pens.sort((a, b) => Math.hypot(cx(a.view[0] % N) - g.x, cx((a.view[0] / N) | 0) - g.z) - Math.hypot(cx(b.view[0] % N) - g.x, cx((b.view[0] / N) | 0) - g.z)); const p = Math.random() < .7 ? pens[0] : pick(pens); g.seen.push(p.id);
    const near1 = p.view.filter(k => { const x = k % N, y = (k / N) | 0; return Math.max(p.x0 - x, x - p.x1, p.y0 - y, y - p.y1) === 1; }), k = pick(near1.length ? near1 : p.view); if (go(k, 'view', { pen: p.id })) this.stay(g, rand(3, 7), [cx((p.x0 + p.x1) / 2), cx((p.y0 + p.y1) / 2)]);
  }
  // đứng lại khi tới nơi rồi quay mặt về phía cần xem
  stay(g, t, look) { const last = g.route[g.route.length - 1]; g.route.push(last); const w = g; w.hold = { t, look }; const old = w.route.shift; w.route.shift = function () { const r = old.call(this); if (!this.length) { w.wait = t; w.face = look; } return r; }; }

  // ---------- người làm ----------
  staffTick(dt) {
    const s = this.s, on = s.time > 5.5 && s.time < 20.5; for (const w of this.staff) { w.moving = false; if (w.wait > 0) { w.wait -= dt; if (w.wait <= 0 && w.job) { this.doJob(w.job); w.job = null; } continue; }
      if (w.route?.length) { const k = w.route[0], tx = cx(k % N), tz = cx((k / N) | 0), dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz), v = 1.9 * dt; w.moving = true; w.step += v; const a = Math.atan2(dx, dz); w.h += Math.atan2(Math.sin(a - w.h), Math.cos(a - w.h)) * Math.min(1, dt * 8); if (d <= v) { w.x = tx; w.z = tz; w.route.shift(); if (!w.route.length) w.wait = 1.3; } else { w.x += dx / d * v; w.z += dz / d * v; } continue; }
      w.job = null; if (!on) { w.wait = 2; continue; } const j = this.findJob(w); if (!j) { w.wait = 1.5; continue; } const from = key(clamp(tile(w.x), 0, N - 1), clamp(tile(w.z), 0, N - 1)), r = this.route(from, key(j.x, j.y)); w.job = j; if (r) w.route = r; else { w.x = cx(j.x); w.z = cx(j.y); w.wait = 1.5; } }
  }
  findJob(w) { const busy = new Set(this.staff.filter(o => o !== w && o.job).map(o => o.job.id)); let best, bs = 0; const add = (id, x, y, sc, f) => { if (!busy.has(id) && sc > bs) { bs = sc; best = { id, x, y, f }; } };
    for (const i of this.s.items) { if (i.fill != null && i.fill < 55 && this.s.money > 20) add(i.id, i.x, i.y, 100 - i.fill, () => this.refill(i, true)); if (i.crop && i.g >= 1) add(i.id, i.x, i.y, 40, () => this.reap(i)); }
    for (const a of this.s.animals) if (this.ready(a)) add(a.id, clamp(tile(a.x), 0, N - 1), clamp(tile(a.z), 0, N - 1), 42, () => this.collect(a));
    for (const p of this.s.pens) if (p.dirt > 30) add(p.id, p.gate[0], p.gate[1], p.dirt, () => { p.dirt = 0; this.emit('dirt'); }); return best; }
  doJob(j) { j.f(); }
}
export const fmt = n => Math.round(n).toLocaleString('vi-VN');
