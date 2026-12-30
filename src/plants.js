import { THREE, mergeGeometries, rnd, R, pick, tex, paint, lin, many, plantMat, worldUV, Builder, V } from './util.js';

// ---------- painted leaf pictures ----------
function leaf(g, x, y, len, w, rot, c1, c2, vein) {
  g.save(); g.translate(x, y); g.rotate(rot);
  const gr = g.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, c1); gr.addColorStop(.48, c2); gr.addColorStop(.52, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(w, -len * .25, w * .9, -len * .7, 0, -len); g.bezierCurveTo(-w * .9, -len * .7, -w, -len * .25, 0, 0); g.fill();
  g.strokeStyle = vein; g.lineWidth = Math.max(1, w * .07); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * .95); g.stroke();
  g.globalAlpha = .35; for (let i = 1; i < 6; i++) { const t = -len * i / 6.5; g.beginPath(); g.moveTo(-w * .6, t - len * .1); g.lineTo(0, t); g.lineTo(w * .6, t - len * .1); g.stroke(); }
  g.restore();
}
const sprig = (greens, vein, n = 26) => paint(512, 512, (g, W) => {
  g.strokeStyle = '#4d3a22'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(W / 2, W - 6); g.quadraticCurveTo(W * .47, W * .6, W * .52, W * .3); g.stroke();
  for (let i = 0; i < n; i++) {
    const t = i / n, y = W * (.9 - t * .62), side = i % 2 ? 1 : -1;
    leaf(g, W * .5 + side * R(0, 40), y, R(120, 175), R(26, 38), side * R(.55, 1.5) * (1 - t * .55), pick(greens), pick(greens), vein);
  }
  leaf(g, W * .52, W * .34, 160, 36, .05, greens[0], greens[1], vein);
});

// ---------- broad-leaf trees ----------
function treeGeo(height, crown, cards, tint) {
  const bark = [], leaves = new Builder();
  const limb = (a, b, r1, r2, bend = .15) => {
    const m = a.clone().lerp(b, .5).add(V(R(-bend, bend), 0, R(-bend, bend)).multiplyScalar(a.distanceTo(b)));
    const curve = new THREE.CatmullRomCurve3([a, m, b]), g = new THREE.TubeGeometry(curve, 6, 1, 8, false), p = g.attributes.position;
    for (let i = 0; i <= 6; i++) { const c = curve.getPointAt(i / 6), r = r1 + (r2 - r1) * (i / 6) ** .7;
      for (let j = 0; j <= 8; j++) { const k = i * 9 + j; p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r); } }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * a.distanceTo(b) * .5);
    g.computeVertexNormals(); bark.push(g);
  };
  const top = V(R(-.3, .3), height * .5, R(-.3, .3));
  limb(V(0, -.1, 0), top, .3, .19, .08);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + R(0, .8); limb(V(0, .3, 0), V(Math.cos(a) * .55, -.12, Math.sin(a) * .55), .16, .03, 0); }
  const blobs = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283 * 1.6, d = i ? R(.4, .8) * crown : 0;
    const c = V(Math.cos(a) * d, height * R(.6, .95) + (i ? 0 : height * .12), Math.sin(a) * d);
    blobs.push([c, crown * R(.42, .6)]); limb(top, c, .13, .03);
  }
  const mid = V(0, height * .62, 0), up = V(0, 1, 0), col = new THREE.Color();
  for (let i = 0; i < cards; i++) {
    const [c, r] = blobs[i % blobs.length], d = V(R(-1, 1), R(-.65, 1), R(-1, 1)).normalize();
    const p = c.clone().add(d.clone().multiplyScalar(r * R(.72, 1.05)).multiply(V(1, .78, 1)));
    const n = p.clone().sub(mid).normalize().lerp(d, .45).add(V(0, .25, 0)).normalize();
    const face = d.clone().add(V(R(-.7, .7), R(-.3, .7), R(-.7, .7))).normalize();
    const x = V().crossVectors(up, face).normalize().applyAxisAngle(face, R(-1.2, 1.2)), y = V().crossVectors(face, x);
    const s = R(.42, .68), depth = THREE.MathUtils.clamp((p.y - height * .42) / (height * .62), 0, 1);
    col.set(pick(tint)).multiplyScalar((.62 + .85 * depth) * R(.85, 1.12));
    const q = (u, v) => leaves.v(p.clone().addScaledVector(x, (u - .5) * 2 * s).addScaledVector(y, (v - .35) * 2 * s), n, [u, v], col);
    leaves.quad(q(0, 0), q(1, 0), q(1, 1), q(0, 1));
  }
  return { bark: mergeGeometries(bark), leaves: leaves.done() };
}

export function trees(scene, spots) {
  const barkMat = new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.bark_n, roughness: .95, color: new THREE.Color(2.3, 1.9, 1.6) });
  const kinds = [
    { map: sprig(['#2f5a1c', '#4b7d26', '#3c6b20', '#5d8f2f'], '#93b257'), tint: ['#ffffff', '#f2ffd8', '#ffe9b8'], h: 5.6, r: 2.5, n: 1050 },
    { map: sprig(['#5a8a2a', '#77a838', '#6a9a30', '#8dba48'], '#c4db84'), tint: ['#ffffff', '#fbffd0'], h: 6.8, r: 2.6, n: 1100 },
    { map: sprig(['#2c4f1d', '#44701f', '#7d6a22', '#a5672a'], '#a9a65c'), tint: ['#ffffff', '#ffe0b0', '#ffd0a0'], h: 4.8, r: 2.3, n: 950 },
  ];
  for (let k = 0; k < 3; k++) for (let v = 0; v < 2; v++) {
    const here = spots.filter((s, i) => (s[3] ?? i % 3) === k && i % 2 === v); if (!here.length) continue;
    const K = kinds[k], g = treeGeo(K.h, K.r, K.n, K.tint);
    const items = here.map(([x, z, s]) => ({ p: [x, 0, z], r: [0, R(0, 6.28), 0], s: (s || 1) * R(.9, 1.1) }));
    scene.add(many(g.bark, barkMat, items));
    K.mat ||= plantMat({ map: K.map, alphaTest: .45, roughness: .62 }, { sway: .009, glow: .5 });
    scene.add(many(g.leaves, K.mat, items));
  }
}

// ---------- long fronds: coconut palm, banana, fern ----------
const palmLeaf = () => paint(256, 1024, (g, W, H) => {
  for (let i = 0; i < 74; i++) { const t = i / 74, y = H - 10 - t * (H - 50), l = W * .5 * Math.sin(Math.min(1, t * 2.4 + .3) * 1.57) * (1 - t ** 4 * .75);
    for (const s of [-1, 1]) { g.fillStyle = `hsl(${R(84, 100)},${R(48, 62)}%,${R(24, 38)}%)`; g.beginPath(); g.moveTo(W / 2, y + 8); g.quadraticCurveTo(W / 2 + s * l * .6, y - 26, W / 2 + s * l, y - 34 - 40 * t); g.quadraticCurveTo(W / 2 + s * l * .5, y - 8, W / 2, y - 8); g.fill(); } }
  g.strokeStyle = '#b7b04a'; g.lineWidth = 7; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 30); g.stroke();
});
const bananaLeaf = () => paint(256, 1024, (g, W, H) => {
  const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#4f8a24'); gr.addColorStop(.45, '#86b83e'); gr.addColorStop(.55, '#6ea432'); gr.addColorStop(1, '#457d20');
  g.fillStyle = gr; g.beginPath(); g.moveTo(W / 2, H * .96); g.bezierCurveTo(W * 1.05, H * .85, W * 1.02, H * .2, W / 2, 6); g.bezierCurveTo(-W * .02, H * .2, -W * .05, H * .85, W / 2, H * .96); g.fill();
  g.strokeStyle = 'rgba(40,80,15,.35)'; g.lineWidth = 2; for (let y = 20; y < H; y += 13) { g.beginPath(); g.moveTo(0, y - 26); g.lineTo(W / 2, y); g.lineTo(W, y - 26); g.stroke(); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 15; i++) { const y = R(H * .1, H * .88), s = pick([0, W]), d = R(.35, .85); g.beginPath(); g.moveTo(s, y - 34); g.lineTo(s + (W / 2 - s) * d, y); g.lineTo(s, y - 34 + R(8, 24)); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#d3d98a'; g.lineWidth = 9; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 30); g.stroke();
});
function frond(b, base, yaw, pitch, len, width, droop, fold, shade) {
  const N = 8, dir = V(Math.sin(yaw), 0, Math.cos(yaw)), side = V(dir.z, 0, -dir.x), p = base.clone(), col = new THREE.Color(); let a = pitch, prev;
  for (let i = 0; i <= N; i++) {
    const t = i / N, f = dir.clone().multiplyScalar(Math.cos(a)).add(V(0, Math.sin(a), 0)), n = V().crossVectors(f, side).normalize();
    if (n.y < 0 && a < 1.5) n.negate();
    col.setScalar(shade * (.62 + .5 * t));
    const L = p.clone().addScaledVector(side, -width / 2).addScaledVector(n, -fold * width), M = p, Q = p.clone().addScaledVector(side, width / 2).addScaledVector(n, -fold * width);
    const nn = n.clone().add(V(0, .6, 0)).normalize(), row = [b.v(L, nn.clone().addScaledVector(side, -.4).normalize(), [0, t], col), b.v(M, nn, [.5, t], col), b.v(Q, nn.clone().addScaledVector(side, .4).normalize(), [1, t], col)];
    if (prev) { b.quad(prev[0], prev[1], row[1], row[0]); b.quad(prev[1], prev[2], row[2], row[1]); }
    prev = row; p.addScaledVector(f, len / N); a -= droop / N;
  }
}
export function tropical(scene, { palms, bananas, ferns }) {
  const pm = plantMat({ map: palmLeaf(), alphaTest: .4, roughness: .55 }, { sway: .012, glow: .5 });
  const bm = plantMat({ map: bananaLeaf(), alphaTest: .4, roughness: .45 }, { sway: .02, glow: .6 });
  const inst = (l, s = 1) => l.map(([x, z, k]) => ({ p: [x, 0, z], r: [0, R(0, 6.28), 0], s: (k || 1) * s * R(.88, 1.12) }));
  // coconut palm
  let b = new Builder(); const H = 6.2, topP = V(.7, H, 0);
  for (let i = 0; i < 22; i++) frond(b, topP, i * 2.4, 1.15 - i / 22 * 1.35, R(2.7, 3.3), 1.05, 1.5, .16, R(.85, 1.1));
  const curve = new THREE.CatmullRomCurve3([V(0, -.1, 0), V(.12, H * .4, 0), topP]), tg = new THREE.TubeGeometry(curve, 24, .17, 10), tp = tg.attributes.position;
  for (let i = 0; i <= 24; i++) { const c = curve.getPointAt(i / 24), k = (i % 2 ? 1 : 1.13) * (1.35 - .5 * i / 24 + (i < 2 ? .4 : 0)); for (let j = 0; j <= 10; j++) { const q = i * 11 + j; tp.setXYZ(q, c.x + (tp.getX(q) - c.x) * k, tp.getY(q), c.z + (tp.getZ(q) - c.z) * k); } }
  const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 4); tg.computeVertexNormals();
  let it = inst(palms); scene.add(many(b.done(), pm, it), many(tg, new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.bark_n, color: new THREE.Color(2.6, 2.2, 1.7), roughness: .95 }), it));
  // coconuts
  const nut = new THREE.IcosahedronGeometry(.15, 2), ng = mergeGeometries([0, 1, 2, 3, 4].map(i => nut.clone().translate(.7 + Math.cos(i * 1.3) * .25, H - .2 - (i % 2) * .15, Math.sin(i * 1.3) * .25)));
  scene.add(many(ng, new THREE.MeshStandardMaterial({ color: 0x7d9a35, roughness: .6 }), it));
  // banana clump
  b = new Builder(); const stem = [];
  for (const [x, z, h] of [[0, 0, 2.3], [.75, .3, 1.7], [-.35, .7, 1.25]]) {
    stem.push(new THREE.CylinderGeometry(.09, .17, h, 10).translate(x, h / 2, z));
    for (let i = 0; i < 9; i++) frond(b, V(x, h - .1, z), i * 2.4 + x, 1.45 - i * .13, h * R(.75, .95), .62 * (h / 2 + .2), 1.4, .13, R(.85, 1.1));
  }
  it = inst(bananas); scene.add(many(b.done(), bm, it), many(mergeGeometries(stem), new THREE.MeshStandardMaterial({ color: new THREE.Color(2.3, 2.9, 1.1), roughness: .7, map: tex.bark }), it));
  // fern
  b = new Builder(); for (let i = 0; i < 13; i++) frond(b, V(0, .02, 0), i * 2.4, 1.25 - i * .055, R(.9, 1.25), .42, 1.35, .1, R(.9, 1.15));
  scene.add(many(b.done(), pm, inst(ferns)));
}

// ---------- flowering bushes ----------
export function bushes(scene, spots) {
  const leafMap = sprig(['#3c6d22', '#558b2c', '#4a7c27', '#6a9c38'], '#a3c266', 20);
  const head = (base, L) => paint(256, 256, (g, W) => {
    for (let i = 0; i < 230; i++) { const a = i * 2.4, r = Math.sqrt(i / 230) * W * .43, x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r;
      const l = L - (y / W - .4) * 26 + R(-7, 7), h = base + R(-14, 14); g.fillStyle = `hsl(${h},${R(50, 72)}%,${l}%)`;
      for (let p = 0; p < 4; p++) { const q = p * 1.57 + a; g.beginPath(); g.arc(x + Math.cos(q) * 6, y + Math.sin(q) * 6, 6.6, 0, 7); g.fill(); }
      g.fillStyle = `hsl(${h},40%,${l + 14}%)`; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
  });
  const mk = (flower) => {
    const b = new Builder(), col = new THREE.Color();
    for (let i = 0; i < (flower ? 26 : 170); i++) {
      const a = flower ? i * 2.4 : R(0, 6.28), t = flower ? Math.sqrt((i + .5) / 26) * 1.35 : Math.acos(R(-.1, 1));
      const d = V(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)), p = d.clone().multiply(V(.78, .72, .78)).multiplyScalar(flower ? R(1, 1.1) : R(.72, 1)).add(V(0, .18, 0));
      const f = flower ? d : d.clone().add(V(R(-.6, .6), R(-.1, .6), R(-.6, .6))).normalize(), x = V().crossVectors(V(.01, 1, .02), f).normalize(), y = V().crossVectors(f, x);
      if (!flower) { const q = R(-1, 1); x.applyAxisAngle(f, q); y.applyAxisAngle(f, q); }
      const s = flower ? R(.16, .23) : R(.2, .32); col.setScalar(flower ? R(.9, 1.1) : .4 + .7 * Math.max(0, d.y));
      const bend = flower ? .09 : 0, c = b.v(p.clone().addScaledVector(f, bend), d, [.5, .5], col);
      const q = (u, v) => b.v(p.clone().addScaledVector(x, (u - .5) * 2 * s).addScaledVector(y, (v - .5) * 2 * s), d.clone().addScaledVector(x, (u - .5) * bend * 12).addScaledVector(y, (v - .5) * bend * 12).normalize(), [u, v], col);
      const k = [q(0, 0), q(1, 0), q(1, 1), q(0, 1)]; for (let e = 0; e < 4; e++) b.tri(c, k[e], k[(e + 1) % 4]);
    }
    return b.done();
  };
  const L = mk(false), F = mk(true), items = spots.map(([x, z, s]) => ({ p: [x, 0, z], r: [0, R(0, 6), 0], s: (s || 1) * R(.85, 1.2) }));
  scene.add(many(L, plantMat({ map: leafMap, alphaTest: .4 }, { sway: .015 }), items));
  [[228, 72], [345, 74], [18, 70]].forEach(([h, l], k) => { const its = items.filter((_, i) => (spots[i][3] ?? i % 3) === k); if (its.length) scene.add(many(F, plantMat({ map: head(h, l), alphaTest: .5 }, { sway: .015, glow: .2 }), its)); });
}

// ---------- grass ----------
export function tuft(blades, h, w, spread, c0, c1) {
  const b = new Builder(), a0 = lin(c0), a1 = lin(c1), up = V(0, 1, 0);
  for (let i = 0; i < blades; i++) {
    const a = R(0, 6.28), r = Math.sqrt(rnd()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, yaw = a + R(-.8, .8), H = h * R(.55, 1.1), lean = R(.15, .6) * H, W = w * R(.7, 1.2);
    const d = V(Math.cos(yaw), 0, Math.sin(yaw)), s = V(-d.z, 0, d.x), n = up.clone().addScaledVector(d, .35).normalize(), rows = [];
    for (let k = 0; k < 3; k++) { const t = [0, .5, .85][k], c = a0.clone().lerp(a1, t), p = V(x, H * t, z).addScaledVector(d, lean * t * t), q = W * [.8, 1, .55][k];
      rows.push([b.v(p.clone().addScaledVector(s, -q), n, [0, t], c), b.v(p.clone().addScaledVector(s, q), n, [1, t], c)]); }
    const tip = b.v(V(x, H * .97, z).addScaledVector(d, lean * 1.15), n, [.5, 1], a1);
    b.quad(rows[0][0], rows[0][1], rows[1][1], rows[1][0]); b.quad(rows[1][0], rows[1][1], rows[2][1], rows[2][0]); b.tri(rows[2][0], rows[2][1], tip);
  }
  return b.done();
}
export function grass(scene, { lawn, tall, dry, wild }) {
  const mat = plantMat({ roughness: .8 }, { sway: .22, glow: .45 }), out = [];
  const add = (geo, l, s, tint) => {
    const m = many(geo, mat, l.map(([x, z, k]) => ({ p: [x, 0, z], r: [0, R(0, 6.28), 0], s: (k || 1) * R(.75, 1.25) * s, c: lin(pick(tint)).multiplyScalar(R(.85, 1.12)) })), { cast: false });
    m.userData.full = l.length; scene.add(m); out.push(m);
  };
  add(tuft(9, .2, .011, .22, '#3e7220', '#94c04a'), lawn, 1, ['#ffffff', '#fff3c8', '#e6ffd0']);
  add(tuft(15, .62, .024, .2, '#3f7a20', '#9acb4c'), tall, 1, ['#ffffff', '#f6ffce', '#e2ffd2']);
  add(tuft(15, .62, .017, .2, '#9a7a3c', '#ecd08a'), dry, 1, ['#ffffff', '#ffeecb', '#f0e0c0']);
  add(wildGeo(), wild, 1, ['#ffffff', '#ffd9ec', '#ffe27a', '#cfd8ff', '#ff9e8a']);
  return out;
}
export function wildGeo() {
  const b = new Builder(), stem = lin('#5d8f31'), petal = lin('#ffffff'), n = V(0, 1, 0);
  for (let i = 0; i < 6; i++) { const x = R(-.25, .25), z = R(-.25, .25), h = R(.24, .44);
    const s0 = b.v(V(x - .008, 0, z), n, [0, 0], stem), s1 = b.v(V(x + .008, 0, z), n, [0, 0], stem), s2 = b.v(V(x, h, z), n, [0, 0], stem); b.tri(s0, s1, s2);
    const c = b.v(V(x, h + .004, z), n, [0, 0], lin('#ffd24a')); for (let k = 0; k < 6; k++) { const a = k * 1.047; b.tri(c, b.v(V(x + Math.cos(a - .42) * .055, h + .025, z + Math.sin(a - .42) * .055), n, [0, 0], petal), b.v(V(x + Math.cos(a + .42) * .055, h + .025, z + Math.sin(a + .42) * .055), n, [0, 0], petal)); } }
  return b.done();
}

// ---------- vegetable beds ----------
export function cabbages(scene, spots) {
  const b = new Builder(), col = new THREE.Color();
  for (let i = 0; i < 17; i++) { const yaw = i * 2.4, k = i / 17, len = .16 + .2 * k, pitch = 1.45 - 1.25 * k, dir = V(Math.sin(yaw), 0, Math.cos(yaw)), s = V(dir.z, 0, -dir.x); let prev;
    for (let j = 0; j <= 4; j++) { const t = j / 4, a = pitch - .5 * t, p = dir.clone().multiplyScalar(Math.cos(a) * len * t + .02).add(V(0, Math.sin(a) * len * t + .04, 0)), w = len * .62 * Math.sin(.35 + t * 2.3), n = V(0, 1, 0).addScaledVector(dir, -.5 + t).normalize();
      col.set(['#8dbb52', '#6fa63f', '#5a9338'][Math.min(2, Math.floor(k * 3))]).multiplyScalar(.6 + .5 * t);
      const row = [-1, 0, 1].map(e => b.v(p.clone().addScaledVector(s, e * w).add(V(0, e ? w * .35 + Math.sin(t * 9 + e * i) * .012 : 0, 0)), n, [0, 0], col)); if (prev) { b.quad(prev[0], prev[1], row[1], row[0]); b.quad(prev[1], prev[2], row[2], row[1]); } prev = row; } }
  scene.add(many(b.done(), plantMat({ roughness: .55 }, { sway: .02, glow: .4 }), spots.map(([x, y, z, red]) => ({ p: [x, y, z], r: [0, R(0, 6), 0], s: R(.8, 1.1), c: red ? new THREE.Color(1.3, .22, 3.6) : lin('#ffffff') }))));
}
