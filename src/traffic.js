// Xe chạy trên đường chính, xe vào gửi và ra khỏi bãi. Chỉ để ngắm: không đụng tới tiền hay luật chơi.
import { THREE, mergeGeometries, lin } from './util.js';
import { LOT } from './data.js';
import { ROAD, mid } from './road.js';
const { enter, exit, aisle, boom } = LOT, END = 122, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = THREE.MathUtils.clamp;
const PAINT = ['#f2f0ea', '#f2f0ea', '#b9bec2', '#33383d', '#a8322a', '#2f5d8c', '#7b8a5a', '#d9a441'], BIKE = ['#c0392b', '#2b4f81', '#e8e4da', '#2f3437', '#3a8f86', '#d8702a'], SHIRT = ['#e35d4f', '#f0a53a', '#3f8fc0', '#5aa65a', '#f3f0e6', '#8b6bb5'];

// ---------- mẫu xe: đầu xe hướng về +z ----------
const colored = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = lin(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; };
const plain = g => g.index ? g.toNonIndexed() : g;
const side = (pts, w, e = .06) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: w - e * 2, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 2 }).translate(0, 0, -w / 2 + e).rotateY(-Math.PI / 2); };
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), wheel = (r, w, x, z) => [colored(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(x, r, z), '#17181a'), colored(new THREE.CylinderGeometry(r * .58, r * .58, w + .02, 12).rotateZ(Math.PI / 2).translate(x, r, z), '#a9adb0')];
function car({ len, w, belt, top, hood, glass, wheelR }) { // hood: thân dưới, glass: khoang kính, tính theo [dọc xe, cao]
  const h = len / 2, body = [side(hood, w), box(w * .82, .07, (glass[1][0] - glass[2][0]) * .96, 0, top + .02, (glass[1][0] + glass[2][0]) / 2)], det = [colored(side(glass, w * .87, .05), '#1b262c')];
  for (const t of [0, .5, 1]) for (const s of [1, -1]) { const zt = glass[2][0] + (glass[1][0] - glass[2][0]) * t, zb = glass[3][0] + (glass[0][0] - glass[3][0]) * t, L = Math.hypot(top - belt, zt - zb); body.push(new THREE.BoxGeometry(.05, L, .1).rotateX(Math.atan2(zt - zb, top - belt)).translate(s * w * .425, (belt + top) / 2, (zt + zb) / 2)); }
  for (const s of [1, -1]) for (const e of [1, -1]) det.push(...wheel(wheelR, .22, s * (w / 2 - .09), e * h * .62)); det.push(colored(box(w * .5, .15, .05, 0, .5, h + .02), '#26292c'), colored(box(w * .3, .13, .04, 0, .52, -h - .03), '#ece9df'), colored(box(w * .96, .14, .08, 0, .3, h), '#33373a'), colored(box(w * .96, .14, .08, 0, .3, -h), '#33373a')); for (const s of [1, -1]) det.push(colored(box(.18, .11, .08, s * (w / 2 + .06), belt + .06, glass[0][0] - .35), '#2b2f33'));
  const lamp = []; for (const s of [1, -1]) lamp.push(colored(box(.34, .13, .06, s * w * .36, .64, h - .01), '#fff3cf'), colored(box(.26, .15, .06, s * w * .39, .68, -h + .01), '#c4261c')); return { body: mergeGeometries(body.map(plain)), det: mergeGeometries(det), lamp: mergeGeometries(lamp), len };
}
const KIND = {
  car: () => car({ len: 4.3, w: 1.76, belt: .92, top: 1.42, wheelR: .32, hood: [[2.09, .3], [2.09, .62], [1.95, .78], [.95, .92], [-1.55, .94], [-2.05, .88], [-2.09, .3]], glass: [[1.0, .9], [.25, 1.4], [-.95, 1.4], [-1.7, .9]] }),
  suv: () => car({ len: 4.6, w: 1.86, belt: 1.05, top: 1.72, wheelR: .37, hood: [[2.24, .34], [2.24, .8], [2.1, .98], [1.05, 1.08], [-2.2, 1.08], [-2.24, .34]], glass: [[1.15, 1.05], [.5, 1.7], [-1.85, 1.7], [-2.15, 1.05]] }),
  van: () => car({ len: 5.6, w: 1.98, belt: 1.2, top: 2.2, wheelR: .37, hood: [[2.74, .34], [2.74, .85], [2.3, 1.22], [-2.72, 1.22], [-2.74, .34]], glass: [[2.3, 1.2], [1.6, 2.16], [-2.6, 2.16], [-2.7, 1.2]] }),
  bike: () => { const cyl = (r, l, x, y, z, rx = 0) => new THREE.CylinderGeometry(r, r, l, 8).rotateX(rx).translate(x, y, z), body = [side([[-.72, .5], [-.62, .74], [-.05, .7], [.05, .42], [.32, .42], [.5, .95], [.6, .9], [.52, .3], [-.35, .28]], .26, .03), box(.3, .2, .16, 0, .93, .52)], det = [colored(box(.24, .1, .74, 0, .77, -.32), '#1d1d1f'), colored(cyl(.025, .66, 0, 1.04, .45, 0).rotateZ(0), '#2a2c2e'), colored(new THREE.CylinderGeometry(.022, .022, .66, 8).rotateZ(Math.PI / 2).translate(0, 1.06, .44), '#2a2c2e'), colored(cyl(.04, .62, .15, .36, -.45, Math.PI / 2 - .12), '#8d9194'), ...wheel(.27, .1, 0, .66), ...wheel(.27, .1, 0, -.6)]; for (const s of [1, -1]) det.push(colored(new THREE.CylinderGeometry(.06, .06, .015, 12).rotateX(Math.PI / 2).translate(s * .27, 1.22, .42), '#33373a'));
    return { body: mergeGeometries(body.map(plain)), det: mergeGeometries(det), lamp: mergeGeometries([colored(box(.16, .1, .05, 0, .93, .61), '#fff3cf'), colored(box(.16, .07, .05, 0, .66, -.73), '#c4261c')]), len: 1.9 }; },
};
function rider() { // người lái ngồi trên xe, đội mũ bảo hiểm
  const cap = (r, l, rx, x, y, z) => new THREE.CapsuleGeometry(r, l, 3, 8).rotateX(rx).translate(x, y, z), top = [cap(.16, .32, .1, 0, 1.12, -.2)], det = [colored(new THREE.SphereGeometry(.12, 12, 10).translate(0, 1.55, -.14), '#d9a578'), colored(new THREE.SphereGeometry(.16, 14, 8, 0, 7, 0, 1.7).translate(0, 1.58, -.15), '#e9e6dc')];
  for (const s of [1, -1]) { top.push(cap(.05, .2, -.7, s * .21, 1.2, -.08)); det.push(colored(cap(.042, .3, -1.35, s * .24, 1.09, .2), '#d9a578'), colored(cap(.08, .34, Math.PI / 2 - .1, s * .13, .84, .02), '#38465c'), colored(cap(.065, .32, .15, s * .15, .57, .22), '#38465c'), colored(box(.1, .08, .24, s * .15, .36, .28), '#1d1d1f')); }
  return { body: mergeGeometries(top.map(plain)), det: mergeGeometries(det) };
}

// ---------- đường chạy: chuỗi điểm [x, z, bán kính bo góc] ----------
function track(pts) {
  const p = []; pts.forEach(([x, z, r], i) => { const a = pts[i - 1], b = pts[i + 1]; if (!r || !a || !b) return p.push([x, z]); const la = Math.hypot(a[0] - x, a[1] - z), lb = Math.hypot(b[0] - x, b[1] - z), ra = Math.min(r, la * .98), rb = Math.min(r, lb * .98), A = [x + (a[0] - x) / la * ra, z + (a[1] - z) / la * ra], B = [x + (b[0] - x) / lb * rb, z + (b[1] - z) / lb * rb]; for (let k = 0; k <= 14; k++) { const t = k / 14, u = 1 - t; p.push([u * u * A[0] + 2 * u * t * x + t * t * B[0], u * u * A[1] + 2 * u * t * z + t * t * B[1]]); } });
  const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = s.at(-1);
  const find = d => { let a = 0, b = p.length - 2; while (a < b) { const m = (a + b + 1) >> 1; s[m] <= d ? a = m : b = m - 1; } return a; };
  return { L, at(d) { d = clamp(d, 0, L); const i = find(d), k = (d - s[i]) / (s[i + 1] - s[i] || 1), a = p[i], b = p[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])]; }, near(x, z) { let j = 0, m = 1e9; p.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - z); if (d < m) { m = d; j = i; } }); return s[j]; } };
}
const lane = (a, b, o) => { const l = [], n = Math.ceil(Math.abs(b - a) / 4); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; l.push([x, mid(x) + o]); } return l; };
const WEST = track(lane(END, -END, -2)), EAST = track(lane(-END, END, 2)), OUT = [[exit, aisle, 4], [exit, ROAD - 2, 4.5], ...lane(exit - 7, -END, -2)];

export class Traffic {
  constructor(scene, game, arm) {
    Object.assign(this, { g: game, arm, list: [], lock: null, up: 0, tW: 2, tE: 1, think: 1, D: new THREE.Object3D(), m: {} });
    const paintM = new THREE.MeshStandardMaterial({ roughness: .32, metalness: .15 }), detM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .1 }), cloth = new THREE.MeshStandardMaterial({ roughness: .85 }); this.lampM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3 });
    this.lampM.onBeforeCompile = s => { s.uniforms.uL = this.glow = { value: 0 }; s.fragmentShader = 'uniform float uL;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * uL;'); };
    const inst = (geo, mat, n, col) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = mat !== this.lampM; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; if (col) m.setColorAt(0, lin('#fff')); scene.add(m); return m; };
    this.len = {}; for (const k in KIND) { const o = KIND[k](), n = k === 'bike' ? 30 : 16; this.len[k] = o.len; this.m[k] = [inst(o.body, paintM, n, true), inst(o.det, detM, n), inst(o.lamp, this.lampM, n)]; } const r = rider(); this.m.rider = [inst(r.body, cloth, 20, true), inst(r.det, detM, 20)];
    for (const i of [0, 3]) this.park(this.make(pick(['car', 'suv'])), i); for (const i of [0, 1, 4]) this.park(this.make('bike'), i); // xe của người làm
    for (let x = 80; x > -100; x -= rand(26, 40)) this.pass(true, END - x); for (let x = -90; x < 90; x += rand(24, 38)) this.pass(false, x + END); this.spots();
  }
  make(k) { const v = { k, bike: k === 'bike', col: lin(pick(k === 'bike' ? BIKE : PAINT)), shirt: lin(pick(SHIRT)), len2: this.len[k] / 2, s: 0, v: 0, x: 999, z: 0, h: 0, st: 'pass', cruise: k === 'bike' ? rand(8, 10) : rand(10, 12.5) }; this.list.push(v); return v; }
  slotAt(v, i) { return v.bike ? [LOT.bikes[i], LOT.z0 + 1.6] : [LOT.cars[i], LOT.z0 + 2.75]; }
  park(v, i) { const [x, z] = this.slotAt(v, i); Object.assign(v, { st: 'park', slot: i, x, z, h: Math.PI, v: 0 }); }
  pass(west, s = 0) { const n = Math.random(), v = this.make(n < .55 ? 'bike' : n < .8 ? 'car' : n < .92 ? 'suv' : 'van'); Object.assign(v, { tr: west ? WEST : EAST, s, v: v.cruise, dir: west ? -1 : 1 }); this.put(v); v.h = v.tr.at(s)[2]; }
  come(bike, s = 0) { const used = this.list.filter(v => v.bike === bike && v.slot != null).map(v => v.slot), i = (bike ? LOT.bikes : LOT.cars).findIndex((_, i) => !used.includes(i)); if (i < 0) return; const v = this.make(bike ? 'bike' : pick(['car', 'car', 'suv', 'van'])), [x, z] = this.slotAt(v, i); v.slot = i; v.st = 'in'; v.dir = -1;
    v.tr = track([...lane(END, enter + 7, -2), [enter, ROAD - 2, 5], ...(bike ? [[enter, 35.5, 2.2], [x, 33.6, 1.6]] : [[enter, aisle, 4], [x, aisle, 3.6]]), [x, z]]); v.s = s; v.v = v.cruise; v.turn = v.tr.near(enter + 5, ROAD - 2); v.bar = v.tr.near(enter, boom); this.put(v); v.h = -Math.PI / 2; }
  leave(v) { this.lock = v; v.dir = -1; if (v.bike) { v.st = 'spin'; v.t = 0; } else { v.st = 'back'; const [x, z] = this.slotAt(v, v.slot); v.tr = track([[x + 7, aisle], [x, aisle, 3.6], [x, z]]); v.s = v.tr.L; v.stop = v.tr.near(x + 3.4, aisle); } }
  go(v) { v.st = 'out'; v.slot = null; v.tr = track([[v.x, v.z], ...(v.bike ? [[v.x, aisle, 2]] : []), ...OUT]); v.s = 0; v.merge = v.tr.near(exit, 43.2); }
  put(v) { const [x, z, h] = v.tr.at(v.s); v.x = x; v.z = z; return h; }
  spots() { this.g.spots = this.list.filter(v => v.st === 'park').map(v => v.bike ? [v.x, LOT.z0 + 3.3] : [v.x + 1.3, LOT.back + .4]); }
  onRoad(v) { return v.st !== 'park' && Math.abs(v.z - mid(v.x)) < 3.2; }
  step(dt) {
    const L = this.list, g = this.g, h = g.s.time, quiet = h > 21 || h < 5 ? 3 : 1, free = d => !L.some(u => u.dir === d && this.onRoad(u) && Math.abs(u.x + d * END) < 12);
    if ((this.tW -= dt) < 0) { this.tW = rand(3, 9) * quiet; if (free(-1)) this.pass(true); } if ((this.tE -= dt) < 0) { this.tE = rand(3, 9) * quiet; if (free(1)) this.pass(false); }
    if ((this.think -= dt) < 0) { this.think = 1.5; const n = g.guests.length, coming = L.some(v => v.st === 'in'); // số xe trong bãi đi theo số khách
      for (const [bike, want] of [[true, Math.min(LOT.bikes.length, 3 + Math.ceil(n * .2))], [false, Math.min(LOT.cars.length, 2 + Math.ceil(n * .22))]]) { const here = L.filter(v => v.bike === bike && v.slot != null); if (here.length < want && !coming && free(-1)) { this.come(bike); break; } if (here.length > want && !this.lock && !coming) { const p = here.filter(v => v.st === 'park' && v.slot > 0); if (p.length) { this.leave(pick(p)); this.spots(); break; } } } }
    let near = false;
    for (const v of L) { if (v.st === 'park') continue;
      if (v.st === 'spin') { v.t += dt; const k = clamp((v.t - 1.3) / 1.4, 0, 1); v.h = Math.PI * (1 - k); v.z = LOT.z0 + 1.6 + Math.min(1, v.t / 1.3) * 2; if (k >= 1) /* lùi ra rồi mới quay đầu */ this.go(v); continue; }
      if (v.st === 'back') { v.v = Math.min(2.2, v.v + dt * 2, .3 + (v.s - v.stop) * 1.2); v.s -= v.v * dt; v.h = this.put(v); if (v.s <= v.stop + .05) { v.v = 0; this.go(v); } continue; }
      let t = v.cruise; if (v.st === 'in') { const d = v.turn - v.s; if (d > 0) { t = Math.min(t, 3.6 + d * .45); if (d < 9 && !this.lock) this.lock = v; if (this.lock !== v) t = Math.min(t, Math.max(0, d - 3)); } else t = 3.6; const b = v.bar - v.s; if (b > -4 && b < 11) near = true; if (b > 0 && this.up < .85) t = Math.min(t, Math.max(0, b - v.len2 - .6)); t = Math.min(t, .25 + (v.tr.L - v.s) * .9); }
      else if (v.st === 'out') { const d = v.merge - v.s; if (v.s < v.merge + 9) t = 3.6; if (d > 0 && d < 6 && L.some(u => u !== v && u.dir === -1 && this.onRoad(u) && u.x > exit - 7 && u.x < exit + 24)) t = Math.min(t, Math.max(0, d - .3)); if (this.lock === v && v.x < exit + 6) this.lock = null; }
      if (this.onRoad(v)) for (const u of L) if (u !== v && u.dir === v.dir && this.onRoad(u)) { const d = v.dir * (u.x - v.x); if (d > 0 || (d === 0 && u.s > v.s)) t = Math.min(t, Math.max(0, d - u.len2 - v.len2 - 1.6) * 1.2); }
      v.v += clamp(t - v.v, -16 * dt, 4.5 * dt); if (v.v < .02 && t < .02) v.v = 0; v.s += v.v * dt; const w = this.put(v), a = Math.atan2(Math.sin(w - v.h), Math.cos(w - v.h)); v.h += a * Math.min(1, dt * 9); v.lean = v.bike ? clamp(-a * v.v * .12, -.35, .35) : 0;
      if (v.st === 'in' && v.s >= v.tr.L - .06) { this.park(v, v.slot); if (this.lock === v) this.lock = null; this.spots(); } else if (v.st !== 'in' && v.s >= v.tr.L) v.gone = true; }
    this.up = clamp(this.up + (near ? dt : -dt) / .9, 0, 1); this.list = L.filter(v => !v.gone);
  }
  update(dt, lampK) {
    for (let i = 0, n = Math.ceil(dt / .05); i < n; i++) this.step(dt / n);
    this.arm.rotation.z = this.up * this.up * (3 - 2 * this.up) * 1.35; if (this.glow) this.glow.value = clamp(lampK - .4, 0, 3) * .8; const D = this.D, n = { car: 0, suv: 0, van: 0, bike: 0, rider: 0 };
    for (const v of this.list) { const M = this.m[v.k], i = n[v.k]; if (i >= M[0].instanceMatrix.count) continue; n[v.k]++; const parked = v.st === 'park' && v.bike; D.position.set(v.x, .05, v.z); D.rotation.set(0, v.h, parked ? .14 : v.lean || 0, 'YXZ'); D.updateMatrix(); for (const m of M) m.setMatrixAt(i, D.matrix); M[0].setColorAt(i, v.col); if (v.bike && v.st !== 'park' && n.rider < 20) { for (const m of this.m.rider) m.setMatrixAt(n.rider, D.matrix); this.m.rider[0].setColorAt(n.rider++, v.shirt); } }
    for (const k in n) for (const m of this.m[k]) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}
