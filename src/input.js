// Chuột, cảm ứng, bàn phím và công cụ xây dựng.
import { THREE, V } from './util.js';
import { N, T, ITEMS, SPECIES, LAND, PATH_PRICE } from './data.js';
import { cx, tile, key, fmt } from './game.js';
import { model } from './models.js';
import { stand } from './world.js';
const OK = new THREE.Color(0x6fe06a), BAD = new THREE.Color(0xff5a48), MARK = new THREE.Color(0xffd35a);

export class Input {
  constructor(view, game, herd, people, el) {
    Object.assign(this, { v: view, g: game, herd, el, tool: null, r: 0, keys: new Set(), pts: new Map(), hint: () => { }, pick: () => { }, change: () => { } });
    this.tiles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .42, depthWrite: false, fog: false, toneMapped: false }), 700); this.tiles.frustumCulled = false; this.tiles.count = 0; this.tiles.renderOrder = 5; this.tiles.setColorAt(0, OK); view.scene.add(this.tiles); this.D = new THREE.Object3D();
    this.ghostMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .72, side: THREE.DoubleSide }); this.ghosts = {}; this.grid = null; game.listen('map', () => this.drawGrid());
    el.addEventListener('pointerdown', e => this.down(e)); addEventListener('pointermove', e => this.move(e)); addEventListener('pointerup', e => this.up(e)); addEventListener('pointercancel', e => { this.pts.delete(e.pointerId); this.drag = null; this.show(); }); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * .0014), e.clientX, e.clientY); }, { passive: false }); el.addEventListener('pointerleave', () => { if (!this.drag) { this.at = null; this.show(); } });
    addEventListener('blur', () => this.keys.clear()); addEventListener('keyup', e => this.keys.delete(e.code));
  }
  set(tool) { this.drag = null; this.held = null; this.tool = tool; this.r = tool?.r || 0; this.drawGrid(); this.show(); this.change(tool); }
  rotate() { this.r = (this.r + 1) % 4; this.show(); }
  zoom(k, x, y) { const w = this.v.want, d = w.d, g = x != null && this.v.ground(x, y); w.d = Math.max(9, Math.min(92, d * k)); if (g) { const f = 1 - w.d / d; w.x += (g[0] - w.x) * f; w.z += (g[1] - w.z) * f; } }
  pan(dx, dy) { const w = this.v.want, k = w.d * 2 * Math.tan(this.v.cam.fov * Math.PI / 360) / innerHeight, s = Math.sin(this.v.yaw), c = Math.cos(this.v.yaw), y = dy * 1.25; w.x -= (dx * c + y * s) * k; w.z -= (-dx * s + y * c) * k; }
  update(dt) { const K = this.keys, on = (...a) => a.some(k => K.has(k)) ? 1 : 0, w = this.v.want, x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp'); if (x || y) this.pan(-x * dt * 620, -y * dt * 560); w.yaw += (on('KeyE') - on('KeyQ')) * dt * 1.6; if (on('Equal', 'NumpadAdd')) this.zoom(1 - dt * 1.4); if (on('Minus', 'NumpadSubtract')) this.zoom(1 + dt * 1.4); if ((x || y) && this.at) this.show(); }

  down(e) {
    this.el.focus({ preventScroll: true }); this.pts.set(e.pointerId, [e.clientX, e.clientY]); try { this.el.setPointerCapture(e.pointerId); } catch { } this.touch = e.pointerType === 'touch'; this.at = [e.clientX, e.clientY];
    if (this.pts.size === 2) { this.drag = { k: 'pinch' }; this.show(); return; } if (this.pts.size > 2) return;
    if (e.button === 2 || e.button === 1) { this.drag = { k: 'turn', x: e.clientX, y: e.clientY }; return; } const t = this.tool?.k, g = this.v.ground(e.clientX, e.clientY);
    this.drag = (t === 'path' || t === 'pen') && g ? { k: 'paint', x: e.clientX, y: e.clientY, from: [tile(g[0]), tile(g[1])], far: false } : { k: 'pan', x: e.clientX, y: e.clientY, far: false }; this.show();
  }
  move(e) {
    const p = this.pts.get(e.pointerId), x = e.clientX, y = e.clientY; if (!p) { if (e.target === this.el && e.pointerType !== 'touch') { this.at = [x, y]; this.show(); } return; }
    const d = this.drag, ox = p[0], oy = p[1];
    if (d?.k === 'pinch' && this.pts.size === 2) { const o = [...this.pts].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(ox - o[0], oy - o[1]), b = Math.hypot(x - o[0], y - o[1]); this.zoom(a / Math.max(20, b), (x + o[0]) / 2, (y + o[1]) / 2); let r = Math.atan2(y - o[1], x - o[0]) - Math.atan2(oy - o[1], ox - o[0]); r = Math.atan2(Math.sin(r), Math.cos(r)); this.v.want.yaw += r; this.pan((x - ox) / 2, (y - oy) / 2); }
    else if (d?.k === 'turn') { this.v.want.yaw -= (x - ox) * .006; this.zoom(1 + (y - oy) * .003); }
    else if (d?.k === 'pan') { if (!d.far && Math.hypot(x - d.x, y - d.y) > (this.touch ? 10 : 5)) d.far = true; if (d.far) this.pan(x - ox, y - oy); }
    else if (d?.k === 'paint') { if (Math.hypot(x - d.x, y - d.y) > 8) d.far = true; }
    this.pts.set(e.pointerId, [x, y]); this.at = [x, y]; if (d?.k !== 'turn') this.show();
  }
  up(e) {
    if (!this.pts.delete(e.pointerId)) return; const d = this.drag; if (d?.k === 'pinch') { if (!this.pts.size) this.drag = null; return; } this.at = [e.clientX, e.clientY];
    if (d?.k === 'paint') { const p = this.plan(); if (this.tool.k === 'path') this.g.addPaths(p.list) || this.no(p.why); else if (p.why) this.no(p.why); else { const n = this.g.addPen(p.rect, this.tool.floor); if (n) this.built?.(n); } }
    else if (d?.k === 'pan' && !d.far) this.click(e.clientX, e.clientY); this.drag = null; if (this.touch) this.at = null; this.show();
  }
  no(w) { if (w) this.g.toast(w, 'bad'); this.g.emit('sound', 'no'); }
  cell() { const g = this.at && this.v.ground(...this.at); return g ? [tile(g[0]), tile(g[1]), ...g] : null; }
  // món đồ, con thú hay khách nằm dưới con trỏ
  under(x, y, what = 'aig') {
    const ray = this.v.ray(x, y), hit = V(), b = new THREE.Box3(); let best = null, bd = 1e9; const near = (d, o) => { if (d < bd) { bd = d; best = o; } };
    if (what.includes('a')) { const a = this.herd.hit(ray); if (a) near(a.holder.position.distanceTo(ray.origin) - 1.5, { animal: a.a }); }
    if (what.includes('i')) for (const i of this.g.s.items) { const m = model(i.t).box, [X, Z] = this.g.center(i), t = i.r % 2, tree = ['mango', 'almond', 'redtree', 'palm'].includes(i.t), s = tree ? .4 : 1, hx = (t ? m.max.z - m.min.z : m.max.x - m.min.x) / 2 * s, hz = (t ? m.max.x - m.min.x : m.max.z - m.min.z) / 2 * s; b.min.set(X - hx, 0, Z - hz); b.max.set(X + hx, m.max.y, Z + hz); if (ray.intersectBox(b, hit)) near(hit.distanceTo(ray.origin), { item: i }); }
    if (what.includes('g')) { const s = new THREE.Sphere(V(), .7); for (const p of this.g.guests) { s.center.set(p.x, .9, p.z); if (ray.intersectSphere(s, hit)) near(hit.distanceTo(ray.origin), { guest: p }); } } return best;
  }
  click(x, y) {
    this.at = [x, y]; const t = this.tool, c = this.cell(), G = this.g; if (!t) { const o = this.under(x, y); if (o) return this.pick(o); if (c) { const p = G.byId.get(G.penAt[key(c[0], c[1])]); return this.pick(p && c[0] >= 0 && c[0] < N ? { pen: p } : null); } return this.pick(null); }
    if (t.k === 'remove') { const o = this.under(x, y, 'i'); if (o) return G.removeItem(o.item); if (c && G.inLand(c[0], c[1])) G.removeAt(c[0], c[1]) || G.toast('Chỗ này không có gì để phá'); return; }
    if (!c) return;
    if (t.k === 'item') { const [X, Y] = this.origin(t.t, c); G.addItem({ t: t.t, x: X, y: Y, r: this.r }); }
    else if (t.k === 'animal') G.addAnimal(t.t, c[2], c[3]);
    else if (t.k === 'move') { if (this.held) { const h = this.held; if (h.item) { const [X, Y] = this.origin(h.item.t, c); if (G.moveItem(h.item, X, Y, this.r)) this.held = null; } else if (G.moveAnimal(h.animal, c[2], c[3])) this.held = null; if (!this.held && t.once) this.set(null); } else { const o = this.under(x, y, 'ai'); if (o) { this.held = o; this.r = o.item?.r || 0; G.emit('sound', 'click'); } } }
  }
  origin(t, c) { const [w, d] = this.g.dims({ t, r: this.r }); return [Math.round(c[2] / T + N / 2 - w / 2), Math.round(c[3] / T + N / 2 - d / 2)]; }
  plan() {
    const t = this.tool, c = this.cell(), G = this.g; if (!c) return { list: [] }; const [a, b] = this.drag?.k === 'paint' ? this.drag.from : c;
    if (t.k === 'path') { const l = [], x1 = c[0], y1 = c[1], X = Math.abs(x1 - a) >= Math.abs(y1 - b); const line = (x, y, u, w) => { const n = Math.max(Math.abs(u - x), Math.abs(w - y)); for (let i = 0; i <= n; i++) l.push({ x: x + Math.sign(u - x) * i, y: y + Math.sign(w - y) * i }); }; X ? (line(a, b, x1, b), line(x1, b, x1, y1)) : (line(a, b, a, y1), line(a, y1, x1, y1)); const seen = new Set(), list = l.filter(o => { const k = o.x + ',' + o.y; return !seen.has(k) && seen.add(k); }).slice(0, 80), good = list.filter(o => !G.why('path', o)); return { list, cost: good.length * PATH_PRICE, why: good.length ? '' : G.why('path', list[0]) }; }
    const far = this.drag?.far, rect = far ? { x0: Math.min(a, c[0]), y0: Math.min(b, c[1]), x1: Math.max(a, c[0]), y1: Math.max(b, c[1]) } : { x0: c[0] - 2, y0: c[1] - 2, x1: c[0] + 2, y1: c[1] + 2 }; return { rect, cost: G.penCost(rect), why: G.why('pen', rect), list: [] };
  }
  mark(list) { const n = Math.min(list.length, 700); for (let i = 0; i < n; i++) { this.D.position.set(cx(list[i][0]), .16, cx(list[i][1])); this.D.updateMatrix(); this.tiles.setMatrixAt(i, this.D.matrix); this.tiles.setColorAt(i, list[i][2]); } this.tiles.count = n; this.tiles.instanceMatrix.needsUpdate = true; this.tiles.instanceColor.needsUpdate = true; }
  ghost(id) { if (this.now !== id && this.ghosts[this.now]) this.ghosts[this.now].visible = false; this.now = id; if (!id) return null; let g = this.ghosts[id]; if (!g) { if (SPECIES[id]) g = this.herd.build(id).holder; else { g = new THREE.Group(); model(id).parts.forEach(p => g.add(new THREE.Mesh(p.geo, this.ghostMat))); } this.ghosts[id] = g; this.v.scene.add(g); } g.visible = true; return g; }
  show() { // xem trước chỗ sắp đặt
    const t = this.tool, c = this.cell(), G = this.g; let marks = [], why = '', cost = 0, text = ''; const box = (x, y, w, d, col) => { for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) marks.push([x + i, y + j, col]); };
    if (!t || !c || this.drag?.k === 'pinch') { this.ghost(null); this.mark([]); this.hint(null); return; }
    if (t.k === 'path' || t.k === 'pen') { const p = this.plan(); cost = p.cost; why = p.why; if (p.rect) { const { x0, y0, x1, y1 } = p.rect; box(x0, y0, x1 - x0 + 1, y1 - y0 + 1, why ? BAD : OK); text = `${x1 - x0 + 1} x ${y1 - y0 + 1} ô`; } else { marks = p.list.map(o => [o.x, o.y, G.path[key(o.x, o.y)] ? MARK : G.why('path', o) ? BAD : OK]); text = `${p.cost / PATH_PRICE} ô`; } this.ghost(null); }
    else if (t.k === 'item' || (t.k === 'move' && this.held?.item)) { const id = t.t || this.held.item.t, [x, y] = this.origin(id, c), o = { t: id, x, y, r: this.r, id: this.held?.item.id }, [w, d] = G.dims(o); why = G.why('item', o); cost = t.t ? ITEMS[id].price : 0; box(x, y, w, d, why ? BAD : OK); const g = this.ghost(id); stand(g, G.center(o), this.r); this.ghostMat.color.set(why ? 0xff8a78 : 0xe4ffd8); }
    else if (t.k === 'animal' || (t.k === 'move' && this.held?.animal)) { const id = t.t || this.held.animal.k; why = t.t ? G.why('animal', { k: id, x: c[0], y: c[1] }) : ''; cost = t.t ? SPECIES[id].price : 0; marks = [[c[0], c[1], why ? BAD : OK]]; const p = G.byId.get(G.penAt[key(c[0], c[1])]); if (p) { const r = G.room(p); text = `Chỗ trong chuồng: ${r.used}/${r.all}`; } this.ghost(id).position.set(c[2], 0, c[3]); }
    else { this.ghost(null); const o = this.under(...this.at, t.k === 'move' ? 'ai' : 'i'); if (o?.item) { const [w, d] = G.dims(o.item); box(o.item.x, o.item.y, w, d, t.k === 'move' ? MARK : BAD); text = ITEMS[o.item.t].name; } else if (o?.animal) { marks = [[tile(o.animal.x), tile(o.animal.z), MARK]]; text = o.animal.name; } else if (t.k === 'remove') { const k = key(c[0], c[1]), p = G.byId.get(G.penAt[k]); if (p) { box(p.x0, p.y0, p.x1 - p.x0 + 1, p.y1 - p.y0 + 1, BAD); text = p.name; } else if (G.path[k] === 1) { marks = [[c[0], c[1], BAD]]; text = 'Đường đá'; } } }
    this.mark(marks); this.hint({ x: this.at[0], y: this.at[1], text, cost, why, poor: cost > G.s.money, fmt });
  }
  drawGrid() { if (this.grid) { this.v.scene.remove(this.grid); this.grid.geometry.dispose(); this.grid = null; } if (!this.tool) return; const [a, b, c, d] = LAND[this.g.s.land].r, p = [], O = v => (v - N / 2) * T; for (let x = a; x <= c + 1; x++) p.push(O(x), .14, O(b), O(x), .14, O(d + 1)); for (let y = b; y <= d + 1; y++) p.push(O(a), .14, O(y), O(c + 1), .14, O(y)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.grid = new THREE.LineSegments(g, this.gridMat ||= new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .26, depthWrite: false })); this.v.scene.add(this.grid); }
}
