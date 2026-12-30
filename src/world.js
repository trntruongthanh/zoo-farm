// Vẽ nông trại: nền đất, đường đá, hàng rào, công trình, cỏ. Chỉ dựng lại phần nào có thay đổi.
import { THREE, mergeGeometries, reseed, rnd, R, pick, lin, tex, many, noise, plantMat, V } from './util.js';
import * as B from './build.js';
import { tuft, wildGeo } from './plants.js';
import { model } from './models.js';
import { ITEMS, LAND, N, T, CROPS } from './data.js';
import { cx, key } from './game.js';
import { road, decor, hard, clear } from './road.js';

const W = 110, MASK = 880, PX = MASK / W;
const D = new THREE.Object3D();
function put(m, list, set) { m.count = list.length; list.forEach((o, i) => { set(o); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }

class Pool { // một loại hình, số bản sao thay đổi được
  constructor(scene, geo, mat, { cast = true, receive = true, colors = false } = {}) { Object.assign(this, { scene, geo, mat, cast, receive, colors, cap: 0, m: null }); }
  set(list, fn, color) {
    if (list.length > this.cap) { if (this.m) { this.scene.remove(this.m); this.m.dispose(); } this.cap = Math.max(8, Math.ceil(list.length * 1.5)); this.m = new THREE.InstancedMesh(this.geo, this.mat, this.cap); this.m.castShadow = this.cast; this.m.receiveShadow = this.receive; if (color) this.m.setColorAt(0, lin('#fff')); this.scene.add(this.m); }
    if (!this.m) return; put(this.m, list, fn); this.m.visible = list.length > 0; if (color) { list.forEach((o, i) => this.m.setColorAt(i, color(o))); this.m.instanceColor.needsUpdate = true; }
  }
}
export function stand(o, [x, z], r = 0, s = 1) { o.position.set(x, 0, z); o.rotation.set(0, -r * Math.PI / 2, 0); o.scale.setScalar(s); }

export class World {
  constructor(scene, game) {
    this.scene = scene; this.g = game; this.pools = {}; this.den = 1;
    // nền đất
    const c = this.c = document.createElement('canvas'); c.width = c.height = MASK; this.mask = new THREE.CanvasTexture(c); this.mask.flipY = false; B.ground(scene, { dry: [], path: [], mask: this.mask, W });
    // đá lát đường
    this.stones = new Pool(scene, B.soft(1, .12, 1, .035), B.M.stone); const post = new THREE.CylinderGeometry(.085, .1, 1.3, 9, 3).translate(0, .6, 0), rail = new THREE.CylinderGeometry(.048, .055, 1, 7).rotateZ(Math.PI / 2);
    this.posts = new Pool(scene, post, B.M.wood); this.rails = new Pool(scene, rail, B.M.wood);
    const door = B.oldDoor(null, 2); this.doors = new Pool(scene, door.geometry.translate(-1 + .16, 0, 0), B.M.beam);
    this.dung = new Pool(scene, new THREE.IcosahedronGeometry(.13, 1).scale(1, .5, 1), new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 1 }));
    const gl = document.createElement('canvas'); gl.width = gl.height = 64; { const x = gl.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,140,1)'); r.addColorStop(.4, 'rgba(255,196,110,.42)'); r.addColorStop(1, 'rgba(255,180,90,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); }
    this.glowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gl), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false }); this.glows = new Pool(scene, new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2).translate(0, .16, 0), this.glowMat, { cast: false, receive: false });
    this.hayMat = new THREE.MeshStandardMaterial({ map: tex.soil, color: new THREE.Color(2.4, 1.9, 1.0), roughness: 1 });
    this.scatter(); this.arm = road(scene).arm; this.gateGroup = null; this.sign();
  }
  sign() { if (this.gateGroup) this.scene.remove(this.gateGroup); reseed(3); this.gateGroup = B.gate(this.scene, 0, 24.3, 4.4, this.g.s.name); this.swing(this.ajar ?? 0); }
  swing(k) { this.ajar = k; const e = k * k * (3 - 2 * k) * 1.5; this.gateGroup.userData.doors.forEach((d, i) => d.rotation.y = i ? -e : e); }
  // cổng mở trong giờ đón khách, hoặc khi còn khách đi qua
  update(dt, open) { const g = this.g, want = open || (g.s.open && g.s.time >= 6.5 && g.s.time < 18.5) || g.guests.some(p => Math.abs(p.z - 24) < 5) ? 1 : 0; if (this.ajar !== want) this.swing(want > this.ajar ? Math.min(1, this.ajar + dt / 2.2) : Math.max(0, this.ajar - dt / 2.2)); }
  // cỏ và cây rừng được rải sẵn, chỗ nào xây thì ẩn đi
  scatter() {
    reseed(77); const h = N * T / 2 + 2, lawn = [], tall = [], wild = [], woods = [];
    for (let i = 0; i < 30000; i++) { const x = R(-h, h), z = R(-h, h); lawn.push([x, z, (.7 + .7 * noise(x * .4, z * .4)) * R(.75, 1.25), R(0, 6.28), rnd()]); }
    for (let i = 0; i < 60000 && tall.length < 4200; i++) { const x = R(-h, h), z = R(-h, h); if (rnd() < (noise(x * .3 + 5, z * .3) - .55) * 2.4) tall.push([x, z, (.5 + .6 * noise(x * .8, z * .8)) * R(.8, 1.2), R(0, 6.28), rnd()]); }
    for (let i = 0; i < 20000 && wild.length < 900; i++) { const x = R(-h, h), z = R(-h, h); if (noise(x * .28 + 70, z * .28) > .63) wild.push([x, z, R(.8, 1.2), R(0, 6.28), rnd()]); }
    const tries = []; for (let i = 0; i < 1500 && woods.length < 190; i++) { const x = R(-66, 66), z = R(-66, 62); if (Math.abs(x) < 5 && z > 20) continue; if (woods.every(w => Math.hypot(w[0] - x, w[1] - z) > 4.1)) woods.push([x, z, R(.95, 1.35), R(0, 4), pick(['mango', 'mango', 'almond', 'almond', 'redtree', 'palm', 'banana', 'fern', 'fern', 'rock'])]); }
    const soil = l => l.filter(o => !hard(o[0], o[1], .15)); this.src = { lawn: soil(lawn), tall: soil(tall), wild: soil(wild) }; this.woods = [...woods.filter(w => !clear(w[0], w[1])), ...decor()]; const g = plantMat({ roughness: .8 }, { sway: .22, glow: .45 }); reseed(5);
    this.tufts = { lawn: new Pool(this.scene, tuft(9, .2, .011, .22, '#3e7220', '#94c04a'), g, { cast: false }), tall: new Pool(this.scene, tuft(15, .62, .024, .2, '#3f7a20', '#9acb4c'), g, { cast: false }), wild: new Pool(this.scene, wildGeo(), g, { cast: false }), dry: new Pool(this.scene, tuft(15, .62, .017, .2, '#9a7a3c', '#ecd08a'), g, { cast: false }) };
  }
  density(k) { this.den = k; this.grass(); }
  refresh() { this.paintMask(); this.paths(); this.fences(); this.items(); this.grass(); this.dirt(); }
  paintMask() {
    const g = this.c.getContext('2d'), G = this.g, s = v => (v + W / 2) * PX; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, MASK, MASK); g.filter = 'blur(4px)'; g.globalCompositeOperation = 'lighter';
    g.fillStyle = '#f00'; for (const p of G.s.pens) if (p.floor !== 'grass') g.fillRect(s(cx(p.x0) - 1), s(cx(p.y0) - 1), (p.x1 - p.x0 + 1) * T * PX, (p.y1 - p.y0 + 1) * T * PX);
    g.fillStyle = '#0f0'; for (let k = 0; k < N * N; k++) if (G.paved[k]) g.fillRect(s(cx(k % N) - 1.05), s(cx((k / N) | 0) - 1.05), 2.1 * PX, 2.1 * PX); this.mask.needsUpdate = true;
  }
  paths() {
    const G = this.g, L = [], tone = ['#ffffff', '#f3e6d0', '#e2d3bd', '#d8cdbf', '#fff0d8', '#cdbfae'], P = (x, y) => x >= 0 && y >= 0 && x < N && y < N && G.paved[key(x, y)];
    for (let k = 0; k < N * N; k++) if (G.paved[k]) { const x = k % N, y = (k / N) | 0, X = cx(x) - 1, Z = cx(y) - 1; reseed(k + 11); const l = P(x - 1, y), r = P(x + 1, y), u = P(x, y - 1), d = P(x, y + 1), a0 = l ? 0 : .2, a1 = r ? 2 : 1.8, b0 = u ? 0 : .2, b1 = d ? 2 : 1.8;
      const rows = 5, hh = (b1 - b0) / rows; for (let i = 0; i < rows; i++) { const odd = (i + y * 5) % 2, s0 = a0 + (l && odd ? .33 : 0), s1 = a1 + (r && odd ? .33 : 0), n = 3, w = (s1 - s0) / n; let q = s0; for (let j = 0; j < n; j++) { const e = j === n - 1 ? s1 : s0 + w * (j + 1) + R(-.13, .13); L.push([X + (q + e) / 2, R(-.045, -.02), Z + b0 + hh * (i + .5), e - q - .035, hh - .035, lin(pick(tone)).multiplyScalar(R(.82, 1.05)), R(-.015, .015)]); q = e; } }
      const edge = (vert, at) => { for (let i = 0; i < 3; i++) { const c = i * .667 + .333; L.push([X + (vert ? at : c), -.01, Z + (vert ? c : at), vert ? .19 : .64, vert ? .64 : .19, lin('#efe2ca').multiplyScalar(R(.88, 1.05)), 0]); } }; if (!l) edge(1, .1); if (!r) edge(1, 1.9); if (!u) edge(0, .1); if (!d) edge(0, 1.9); }
    this.stones.set(L, o => { D.position.set(o[0], o[1], o[2]); D.rotation.set(0, o[6], 0); D.scale.set(o[3], 1, o[4]); }, o => o[5]);
  }
  fences() {
    const G = this.g, E = new Map(), doors = []; const h = (x, y) => E.set(`h${x},${y}`, [x, y, 1]), v = (x, y) => E.set(`v${x},${y}`, [x, y, 0]);
    const ring = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) { h(x, y0); h(x, y1 + 1); } for (let y = y0; y <= y1; y++) { v(x0, y); v(x1 + 1, y); } };
    G.s.pens.forEach(p => ring(p.x0, p.y0, p.x1, p.y1)); const [a, b, c, d] = LAND[G.s.land].r; ring(a, b, c, d); E.delete(`h21,${d + 1}`); E.delete(`h22,${d + 1}`);
    for (const p of G.s.pens) { const [x, y, dx, dy] = p.gate; E.delete(dy ? `h${x},${y + (dy > 0 ? 1 : 0)}` : `v${x + (dx > 0 ? 1 : 0)},${y}`); doors.push(p.gate); }
    const corner = new Map(), rails = [], O = v => (v - N / 2) * T; const post = (x, y) => corner.set(x + ',' + y, [O(x), O(y)]);
    for (const [x, y, hz] of E.values()) { post(x, y); hz ? post(x + 1, y) : post(x, y + 1); reseed(x * 97 + y * 31 + hz); for (const q of [.38, .72, 1.03]) rails.push([O(x) + (hz ? 1 : 0), q + R(-.02, .02), O(y) + (hz ? 0 : 1), hz ? 0 : Math.PI / 2, R(-.018, .018), lin(pick(['#ffffff', '#f0dcc6', '#ffe9d0'])).multiplyScalar(R(.85, 1.1))]); }
    for (const [x, y, dx, dy] of doors) { if (dy) { post(x, y + (dy > 0 ? 1 : 0)); post(x + 1, y + (dy > 0 ? 1 : 0)); } else { post(x + (dx > 0 ? 1 : 0), y); post(x + (dx > 0 ? 1 : 0), y + 1); } }
    this.posts.set([...corner.values()], ([x, z]) => { D.position.set(x, 0, z); D.rotation.set(0, x + z, 0); D.scale.setScalar(1); }, () => lin('#fff')); this.rails.set(rails, o => { D.position.set(o[0], o[1], o[2]); D.rotation.set(0, o[3], o[4]); D.scale.set(2.1, 1, 1); }, o => o[5]);
    this.doors.set(doors, ([x, y, dx, dy]) => { D.position.set(cx(x) + dx, 0, cx(y) + dy); D.rotation.set(0, dy ? (dy > 0 ? 0 : Math.PI) : dx * Math.PI / 2, 0); D.scale.setScalar(1); });
  }
  items() {
    const G = this.g, by = {}; for (const i of G.s.items) (by[i.t] ||= []).push(i); const [a, b, c, d] = LAND[G.s.land].r, x0 = cx(a) - 3, x1 = cx(c) + 3, z0 = cx(b) - 3, z1 = cx(d) + 3;
    for (const w of this.woods) if (w[0] < x0 || w[0] > x1 || w[1] < z0 || w[1] > z1) (by[w[4]] ||= []).push({ wild: w });
    for (const t of new Set([...Object.keys(by), ...Object.keys(this.pools)])) { if (t.startsWith('crop')) continue; const P = this.pools[t] ||= model(t).parts.map(p => new Pool(this.scene, p.geo, p.mat, p)); for (const p of P) p.set(by[t] || [], i => i.wild ? stand(D, i.wild, i.wild[3], i.wild[2]) : stand(D, G.center(i), i.r)); }
    this.glows.set(by.lamp || [], i => stand(D, i.wild || G.center(i))); this.crops(); this.fills();
  }
  crops() { const G = this.g; for (const c in CROPS) { const t = 'crop_' + c, l = G.s.items.filter(i => i.crop === c); if (!l.length && !this.pools[t]) continue; const P = this.pools[t] ||= model(t).parts.map(p => new Pool(this.scene, p.geo, p.mat, p)); for (const p of P) p.set(l, i => { stand(D, G.center(i), i.r); D.scale.set(1, .25 + .75 * i.g, 1); D.position.y = .2 * (1 - D.scale.y); }); } }
  fills() { const l = this.g.s.items.filter(i => i.t === 'feeder' && i.fill > 3); this.hay ||= new Pool(this.scene, new THREE.SphereGeometry(1, 14, 8, 0, 7, 0, 1.5).scale(.95, .34, .34), this.hayMat); this.hay.set(l, i => { stand(D, this.g.center(i), i.r); D.position.y = .5; D.scale.set(1, .25 + i.fill / 100, 1); }); }
  dirt() { const L = []; for (const p of this.g.s.pens) { reseed(p.id * 131); const n = Math.min(26, Math.floor(p.dirt / 5)); for (let i = 0; i < 26; i++) { const o = [R(cx(p.x0) - .5, cx(p.x1) + .5), R(cx(p.y0) - .5, cx(p.y1) + .5), R(.8, 1.4)]; if (i < n) L.push(o); } } this.dung.set(L, o => { D.position.set(o[0], .05, o[1]); D.rotation.set(0, o[2] * 9, 0); D.scale.setScalar(o[2]); }); }
  grass() {
    const G = this.g, id = v => Math.floor(v / T + N / 2), free = (x, z, wide) => { const i = id(x), j = id(z); if (i < 0 || j < 0 || i >= N || j >= N) return 1; const k = key(i, j); if (G.paved[k]) return 0; const p = G.penAt[k] && G.byId.get(G.penAt[k]); if (p) return p.floor === 'grass' ? 1 : 0; const it = G.byId.get(G.itemAt[k]); return it && ITEMS[it.t].cat === 'b' && !['bench', 'lamp'].includes(it.t) ? 0 : 1; };
    const tint = { lawn: ['#ffffff', '#fff3c8', '#e6ffd0'], tall: ['#ffffff', '#f6ffce', '#e2ffd2'], wild: ['#ffffff', '#ffd9ec', '#ffe27a', '#cfd8ff', '#ff9e8a'], dry: ['#ffffff', '#ffeecb', '#f0e0c0'] }; for (const k in tint) tint[k] = tint[k].map(lin);
    const set = (k, l) => this.tufts[k].set(l, o => { D.position.set(o[0], 0, o[1]); D.rotation.set(0, o[3], 0); D.scale.setScalar(o[2]); }, o => tint[k][Math.floor(o[4] * tint[k].length)]);
    for (const k of ['lawn', 'tall', 'wild']) { const s = this.src[k]; set(k, s.slice(0, s.length * this.den).filter(o => free(o[0], o[1]))); }
    const dry = []; for (const p of G.s.pens) if (p.floor !== 'grass') { reseed(p.id * 17 + 1); const n = (p.x1 - p.x0 + 1) * (p.y1 - p.y0 + 1) * 5; for (let i = 0; i < n; i++) { const x = R(cx(p.x0) - .7, cx(p.x1) + .7), z = R(cx(p.y0) - .7, cx(p.y1) + .7), e = Math.min(x - cx(p.x0), cx(p.x1) - x, z - cx(p.y0), cx(p.y1) - z) < 0, s = .5 + .6 * rnd(), r = R(0, 6), c = rnd(), q = rnd(); const it = G.byId.get(G.itemAt[key(id(x), id(z))]); if ((it && ITEMS[it.t].pen === 1) || (id(x) === p.gate[0] && id(z) === p.gate[1])) continue; if (q < (noise(x * .55, z * .55 + 40) - .55) * 1.6 + (e ? .3 : 0)) dry.push([x, z, s, r, c]); } } set('dry', dry.slice(0, dry.length * Math.min(1, this.den * 1.3)));
  }
}
