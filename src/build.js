import { THREE, mergeGeometries, rnd, R, pick, tex, paint, lin, many, worldUV, rockMat, plantMat, Builder, V, noise } from './util.js';

export const M = {};
function mats() {
  const S = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o });
  M.stone = worldUV(S({ map: tex.stone, normalMap: tex.stone_n, color: new THREE.Color(1.0, 1.2, 1.75) }), .45);
  M.wood = S({ map: tex.bark, normalMap: tex.bark_n, color: new THREE.Color(2.7, 2.0, 1.6) });
  M.beam = worldUV(S({ map: tex.planks, normalMap: tex.planks_n, color: new THREE.Color(1.5, 1.02, .68) }), .23);
  M.tile = worldUV(S({ map: tex.stone, normalMap: tex.stone_n, roughness: .85, color: new THREE.Color(1.15, 1.35, 1.8) }), .8);
  M.rock = rockMat(S({ map: tex.moss, roughness: .95, color: 0xf6f4e8 }), .5);
  M.straw = S({ map: tex.soil, normalMap: tex.soil_n, color: 0xffe0a0, roughness: 1 });
  M.iron = S({ color: 0x1f4a37, roughness: .45, metalness: .4 });
  M.water = S({ color: 0x4f97a8, roughness: .06, metalness: .1 });
  M.glow = S({ color: 0xfff2cf, emissive: 0xffd58a, emissiveIntensity: .5 });
}
// a box with soft edges
export function soft(w, h, d, e = .04) {
  const s = new THREE.Shape(), x = w / 2 - e, y = d / 2 - e, c = Math.min(x, y) * .35;
  s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.quadraticCurveTo(x, -y, x, -y + c); s.lineTo(x, y - c); s.quadraticCurveTo(x, y, x - c, y); s.lineTo(-x + c, y); s.quadraticCurveTo(-x, y, -x, y - c); s.lineTo(-x, -y + c); s.quadraticCurveTo(-x, -y, -x + c, -y);
  return new THREE.ExtrudeGeometry(s, { depth: h - e * 2, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 2, curveSegments: 2 }).rotateX(-Math.PI / 2).translate(0, e, 0);
}
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };

// ---------- ground: lawn, dry pen, soil under the path, blended with ragged edges ----------
export function ground(scene, zones) {
  const { mask, W } = zones;
  const m = new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tSoil: { value: tex.soil }, tMask: { value: mask } });
    s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = `varying vec2 vW; uniform sampler2D tSoil,tMask;
      float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
      ` + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 ga=texture2D(map,vW*.31).rgb, gb=texture2D(map,vW.yx*.083).rgb;
      float l=dot(ga,vec3(.35,.55,.1))/.16, l2=dot(gb,vec3(.35,.55,.1))/.16;
      float n1=nn(vW*.22), n2=nn(vW*1.7+9.), n3=nn(vW*9.);
      vec3 lawn=mix(vec3(.085,.185,.028),vec3(.235,.335,.062),clamp(n1*.75+n2*.35-.05,0.,1.));
      lawn=mix(lawn,vec3(.30,.31,.09),smoothstep(.62,.95,n1*n2*1.7)*.5);
      lawn*=mix(1.,l,.55)*mix(1.,l2,.35)*(.85+.3*n3);
      vec3 soil=texture2D(tSoil,vW*.27).rgb*mix(.8,1.25,texture2D(tSoil,vW.yx*.061).r*1.9);
      vec3 sand=soil*vec3(2.05,1.85,1.35);
      vec4 k=texture2D(tMask,vW/${W.toFixed(1)}+.5);
      float e=(n2-.5)*.55+(n3-.5)*.35;
      vec3 col=mix(lawn,sand,smoothstep(.38,.62,k.r+e));
      col=mix(col,mix(soil*.75,lawn,smoothstep(.55,.8,n2)*.6),smoothstep(.4,.6,k.g+e*.6));
      diffuseColor.rgb=col;`);
  };
  const o = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), m); o.receiveShadow = true; scene.add(o);
}

// ---------- stone paths: every stone is a real shape ----------
export function paths(scene, list) {
  const items = [], shapes = [soft(1, .12, 1, .03), soft(1, .12, 1, .045)], tone = ['#ffffff', '#f3e6d0', '#e2d3bd', '#d8cdbf', '#fff0d8', '#cdbfae'];
  for (const [x0, z0, x1, z1] of list) {
    const alongZ = z1 - z0 > x1 - x0, A = alongZ ? z0 : x0, B = alongZ ? z1 : x1, C = alongZ ? x0 : z0, D = alongZ ? x1 : z1;
    for (let r = A, row = 0; r < B; row++) { const h = Math.min(R(.36, .46), B - r + .05); let q = C + .24; const end = D - .24; 
      while (q < end - .05) { let w = R(.5, .98); if (end - q - w < .4) w = end - q; const a = q + w / 2, b = r + h / 2, p = alongZ ? [a, R(-.045, -.02), b] : [b, R(-.045, -.02), a];
        items.push({ p, s: alongZ ? [w - .035, 1, h - .035] : [h - .035, 1, w - .035], r: [R(-.008, .008), R(-.02, .02), R(-.008, .008)], c: lin(pick(tone)).multiplyScalar(R(.82, 1.05)) }); q += w; } 
      r += h; }
    for (const e of [C + .1, D - .1]) for (let r = A; r < B;) { const h = Math.min(R(.6, .95), B - r); if (h > .15 && !list.some(o => o[0] !== x0 && inside(o, alongZ ? e : r + h / 2, alongZ ? r + h / 2 : e))) items.push({ p: alongZ ? [e, -.01, r + h / 2] : [r + h / 2, -.01, e], s: alongZ ? [.2, 1.1, h - .03] : [h - .03, 1.1, .2], c: lin('#efe2ca').multiplyScalar(R(.88, 1.05)) }); r += h; }
  }
  shapes.forEach((g, k) => scene.add(many(g, M.stone, items.filter((_, i) => i % 2 === k))));
}
export const inside = ([x0, z0, x1, z1], x, z, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;

// ---------- wooden rail fence ----------
export function fence(scene, runs) {
  const post = new THREE.CylinderGeometry(.085, .1, 1.3, 9, 3).translate(0, .6, 0), rail = new THREE.CylinderGeometry(.048, .055, 1, 7).rotateZ(Math.PI / 2);
  { const p = post.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.2) { p.setX(i, p.getX(i) * .8); p.setZ(i, p.getZ(i) * .8); } post.computeVertexNormals(); }
  const P = [], L = [], brown = ['#ffffff', '#f0dcc6', '#ffe9d0'];
  for (const [x0, z0, x1, z1] of runs) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.75)), a = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; P.push({ p: [x, 0, z], r: [R(-.03, .03), R(0, 6), R(-.03, .03)], s: [1, R(.94, 1.06), 1], c: lin(pick(brown)) });
      if (i < n) for (const y of [.38, .72, 1.03]) { const m = (i + .5) / n; L.push({ p: [x0 + (x1 - x0) * m, y + R(-.02, .02), z0 + (z1 - z0) * m], r: [0, a, R(-.022, .022)], s: [len / n + .22, R(.9, 1.15), R(.9, 1.15)], c: lin(pick(brown)).multiplyScalar(R(.85, 1.1)) }); } }
  }
  scene.add(many(post, M.wood, P), many(rail, M.wood, L));
}

// ---------- tiled roofs ----------
const shingle = (() => { const s = new THREE.Shape(); s.moveTo(-.16, .3); s.lineTo(-.16, -.16); s.quadraticCurveTo(-.15, -.27, 0, -.29); s.quadraticCurveTo(.15, -.27, .16, -.16); s.lineTo(.16, .3); return new THREE.ExtrudeGeometry(s, { depth: .022, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 1, curveSegments: 4 }); })();
export function roof(w, slope, ang, k = 1, tones = ['#a5735a', '#94654e', '#b38a6e', '#86604f', '#a07c68']) { // both sides, ridge along x, centred at the ridge
  const items = [], rows = Math.ceil(slope / (.3 * k)), cols = Math.round(w / (.325 * k)), sx = w / cols / .33;
  for (const s of [1, -1]) for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) { const off = r % 2 ? .5 : 0; if (c === cols && !off) continue; const d = (r + .75) * slope / rows, x = -w / 2 + (c + (off ? 0 : .5)) * w / cols;
    items.push({ p: [x, -Math.sin(ang) * d + .06 + R(0, .012), s * Math.cos(ang) * d], r: [s > 0 ? -(Math.PI / 2 - ang) - .07 : -(Math.PI / 2 - ang) - .07, s > 0 ? 0 : Math.PI, R(-.03, .03)], s: [sx, k, 1], c: lin(pick(tones)).multiplyScalar(R(.85, 1.2)) }); }
  items.forEach(i => { i.r[1] && (i.r = [-(Math.PI / 2 - ang) - .07, Math.PI, i.r[2]]); });
  const m = many(shingle, M.tile, items), g = new THREE.Group(); 
  // turn order matters here: tilt first, then face the other way
  const O = new THREE.Object3D(); O.rotation.order = 'YXZ'; items.forEach((i, n) => { O.position.set(...i.p); O.rotation.set(...i.r); O.scale.set(...i.s); O.updateMatrix(); m.setMatrixAt(n, O.matrix); });
  g.add(m);
  const deck = slope * .98; for (const s of [1, -1]) { const d = mesh(new THREE.BoxGeometry(w * .985, .05, deck), M.beam, 0, -Math.sin(ang) * deck / 2 - .01, s * Math.cos(ang) * deck / 2); d.rotation.x = s * ang; g.add(d); }
  const cap = Math.round(w / .42); g.add(many(new THREE.CylinderGeometry(.11 * k, .13 * k, .46, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2 * 0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85, map: tex.stone, color: 0xffffff }), Array.from({ length: cap }, (_, i) => ({ p: [-w / 2 + (i + .5) * w / cap, .06, 0], r: [-Math.PI / 2 * 0, 0, 0], c: lin(pick(tones)) }))));
  return g;
}

// ---------- barn ----------
export function barn(scene, x, z, yaw) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
  const W = 7.6, D = 5.4, H = 3, ang = .62, rise = Math.tan(ang) * D / 2;
  const boards = (mat, items) => g.add(many(new THREE.BoxGeometry(1, 1, 1), mat, items));
  const wall = worldUV(new THREE.MeshStandardMaterial({ map: tex.planks, normalMap: tex.planks_n, roughness: .9, color: new THREE.Color(2.1, 2.1, 2.1) }), .26);
  const B = [], tone = ['#b5533c', '#a84a36', '#c0604a', '#9c4433'], b = () => lin(pick(tone)).multiplyScalar(R(.9, 1.15));
  for (let i = 0, n = 34; i < n; i++) { const px = -W / 2 + (i + .5) * W / n; for (const s of [1, -1]) { if (s > 0 && Math.abs(px) < 1.3) { B.push({ p: [px, H - .28, s * D / 2], s: [W / n - .012, .56, .07], c: b() }); continue; } B.push({ p: [px, H / 2 + .15, s * D / 2], s: [W / n - .012, H - .3, .07], c: b() }); } }
  for (let i = 0, n = 24; i < n; i++) { const pz = -D / 2 + (i + .5) * D / n, h = H + rise * (1 - Math.abs(pz) / (D / 2)); for (const s of [1, -1]) B.push({ p: [s * W / 2, h / 2 + .15, pz], s: [.07, h - .3, D / n - .012], c: b() }); }
  boards(wall, B);
  g.add(mesh(box(W - .1, .02, D - .1), new THREE.MeshStandardMaterial({ map: tex.soil, color: 0xffe2b0, roughness: 1 }), 0, .04, 0));
  g.add(many(soft(1, .36, 1, .05), M.stone, (() => { const o = []; for (const s of [1, -1]) { for (let q = -W / 2; q < W / 2; q += .62) if (!(s > 0 && Math.abs(q + .3) < 1.25)) o.push({ p: [q + .31, 0, s * D / 2], s: [.6, 1, .32], c: lin('#c9bfb0').multiplyScalar(R(.8, 1.1)) }); for (let q = -D / 2; q < D / 2; q += .6) o.push({ p: [s * W / 2, 0, q + .3], s: [.32, 1, .58], c: lin('#c9bfb0').multiplyScalar(R(.8, 1.1)) }); } return o; })()));
  const cream = worldUV(new THREE.MeshStandardMaterial({ map: tex.planks, color: new THREE.Color(2.3, 2.1, 1.75), roughness: .8 }), .3), T = [];
  for (const sx of [1, -1]) for (const sz of [1, -1]) T.push(box(.16, H - .2, .16, sx * W / 2, H / 2 + .2, sz * D / 2));
  T.push(box(.13, 2.5, .13, -1.33, 1.3, D / 2 + .04), box(.13, 2.5, .13, 1.33, 1.3, D / 2 + .04), box(2.8, .14, .14, 0, 2.52, D / 2 + .04), box(W + .1, .14, .1, 0, H - .02, D / 2 + .05), box(W + .1, .14, .1, 0, H - .02, -D / 2 - .05));
  // open doors with a cross brace
  for (const s of [1, -1]) { const p = [], w = 1.25, h = 2.3; for (let i = 0; i < 6; i++) p.push(box(w / 6 - .012, h, .05, s * (i + .5) * w / 6, h / 2 + .15, 0)); const door = mesh(mergeGeometries(p), wall); door.material = wall.clone(); worldUV(door.material, .26); door.material.color.setRGB(1.0, .27, .15);
    const br = [box(w, .13, .04, s * w / 2, .28, .045), box(w, .13, .04, s * w / 2, 2.3, .045), new THREE.BoxGeometry(2.3, .12, .04).rotateZ(s * 1.03).translate(s * w / 2, 1.3, .045)]; const d = new THREE.Group(); d.add(door, mesh(mergeGeometries(br), cream)); d.position.set(s * 1.3, 0, D / 2 + .08); d.rotation.y = s > 0 ? -.55 : .55 ; g.add(d); }
  // loft window
  for (const s of [1, -1]) { T.push(box(.05, 1.1, .1, s * (W / 2 + .05), H + .55, -.5), box(.05, 1.1, .1, s * (W / 2 + .05), H + .55, .5), box(.05, .1, 1.1, s * (W / 2 + .05), H + 1.08, 0), box(.05, .1, 1.1, s * (W / 2 + .05), H + .05, 0), box(.05, 1, .07, s * (W / 2 + .05), H + .55, 0)); g.add(mesh(box(.04, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1d2a30, roughness: .15 }), s * (W / 2 + .03), H + .55, 0)); }
  for (const s of [1, -1]) for (const e of [1, -1]) T.push(new THREE.BoxGeometry(.1, .2, D / 2 / Math.cos(ang) + .55).rotateX(e * ang).translate(s * (W / 2 + .42), H + rise / 2 - .2, e * D / 4 + e * .12));
  g.add(mesh(mergeGeometries(T), cream));
  const r = roof(W + .8, D / 2 / Math.cos(ang) + .5, ang, 1.15); r.position.y = H + rise + .08; g.add(r);
}

// ---------- hay feeder with a small roof ----------
export function feeder(scene, x, z, yaw, food) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
  const p = []; for (const a of [1, -1]) for (const b of [1, -1]) p.push(box(.09, 1.75, .09, a * 1.05, .87, b * .42)); p.push(box(2.3, .3, .06, 0, .5, .46), box(2.3, .3, .06, 0, .5, -.46), box(.06, .3, .9, 1.12, .5, 0), box(.06, .3, .9, -1.12, .5, 0), box(2.2, .05, .88, 0, .38, 0), box(2.3, .07, .07, 0, 1.72, .42), box(2.3, .07, .07, 0, 1.72, -.42));
  g.add(mesh(mergeGeometries(p), M.beam)); const r = roof(2.7, .84, .5, .82); r.position.y = 2.08; g.add(r);
  if (food === 'hay') g.add(hay(1.95, .6, 380, .32)); else g.add(many(new THREE.IcosahedronGeometry(.085, 1), new THREE.MeshStandardMaterial({ roughness: .55 }), Array.from({ length: 95 }, () => ({ p: [R(-.98, .98), .47 + rnd() * .13, R(-.36, .36)], s: [1, R(.85, 1.2), 1], c: lin(pick(['#d5622a', '#c8402c', '#e0912f', '#8fae3e'])) }))));
}
export function hay(w, d, n, h) {
  const b = new Builder(), col = new THREE.Color(); for (let i = 0; i < n; i++) { const p = V(R(-w / 2, w / 2), .5 + rnd() * h * .8, R(-d / 2, d / 2)), a = R(0, 6.28), q = V(Math.cos(a), R(-.3, .5), Math.sin(a)).multiplyScalar(R(.1, .22)), s = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.012); col.set(pick(['#d9b45c', '#c39a45', '#e8cc80', '#a9853c'])); const n = V(0, 1, 0); b.quad(b.v(p.clone().sub(q).sub(s), n, [0, 0], col), b.v(p.clone().sub(q).add(s), n, [0, 0], col), b.v(p.clone().add(q).add(s), n, [0, 0], col), b.v(p.clone().add(q).sub(s), n, [0, 0], col)); }
  const m = new THREE.Mesh(b.done(), plantMat({ roughness: 1 }, { sway: 0, glow: 0 })); m.receiveShadow = true; const g = new THREE.Group(); g.add(m, mesh(box(w, h * .7, d, 0, .4 + h * .35, 0), M.straw)); return g;
}

// ---------- Vietnamese straw stack around a pole ----------
export function strawStack(scene, x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  const prof = [[1.35, 0], [1.55, .5], [1.6, 1.1], [1.45, 1.8], [1.1, 2.5], [.62, 3.1], [.16, 3.55], [0, 3.6]].map(p => new THREE.Vector2(...p)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(24), 40), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .07 * Math.sin(a * 3 + p.getY(i) * 2) + .035 * Math.sin(a * 11 + p.getY(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals(); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 2);
  g.add(mesh(geo, M.straw), mesh(new THREE.CylinderGeometry(.05, .06, 1, 8), M.wood, 0, 3.9, 0));
  const b = new Builder(), col = new THREE.Color(), pts = new THREE.SplineCurve(prof); for (let i = 0; i < 2600; i++) { const t = rnd() ** .8, q = pts.getPoint(t), a = R(0, 6.28), k = 1 + .07 * Math.sin(a * 3 + q.y * 2) + .035 * Math.sin(a * 11 + q.y), d = V(Math.cos(a), 0, Math.sin(a)), o = d.clone().multiplyScalar(q.x * k + .02).add(V(0, q.y, 0)), n = d.clone().add(V(0, .5, 0)).normalize(), l = R(.22, .5), e = o.clone().addScaledVector(d, R(.05, .16)).add(V(R(-.08, .08), -l, R(-.08, .08))), s2 = V(-d.z, 0, d.x).multiplyScalar(.013); if (e.y < .02) e.y = .02; col.set(pick(['#d8b25a', '#c1974a', '#efd58c', '#a7823f'])).multiplyScalar(R(.8, 1.1)); b.tri(b.v(o.clone().sub(s2), n, [0, 0], col), b.v(o.clone().add(s2), n, [0, 0], col), b.v(e, n, [0, 0], col)); }
  const m = new THREE.Mesh(b.done(), plantMat({ roughness: 1 }, { sway: 0, glow: 0 })); m.receiveShadow = m.castShadow = true; g.add(m);
}

export function bales(scene, list) {
  const g = new THREE.CylinderGeometry(.62, .62, 1.1, 28, 1).rotateZ(Math.PI / 2).translate(0, .6, 0); scene.add(many(g, M.straw, list.map(([x, z, a]) => ({ p: [x, 0, z], r: [0, a, 0], c: lin('#ffffff') }))));
  const b = []; for (const x of [-.3, 0, .3]) b.push(new THREE.TorusGeometry(.625, .012, 5, 30).rotateY(Math.PI / 2).translate(x, .6, 0)); scene.add(many(mergeGeometries(b), new THREE.MeshStandardMaterial({ color: 0x8a6a35 }), list.map(([x, z, a]) => ({ p: [x, 0, z], r: [0, a, 0] }))));
}

export function trough(scene, x, z, yaw) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g); const o = [], L = 1.5, w = .5;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 26; i++) { const a = (i + r / 2) / 26 * 6.283, c = Math.cos(a), s = Math.sin(a), k = (v, e) => Math.sign(v) * Math.abs(v) ** e; o.push({ p: [k(c, .55) * L, r * .24, k(s, .75) * w], r: [0, -a + Math.PI / 2, 0], s: [.36, 1, .24], c: lin(pick(['#b9b0a2', '#9d978d', '#cfc4b2'])) }); }
  g.add(many(soft(1, .25, 1, .05), M.stone, o)); g.add(mesh(new THREE.CylinderGeometry(1, 1, .02, 40).scale(L - .02, 1, w), M.water, 0, .41, 0));
}

export function rocks(scene, list) {
  for (let v = 0; v < 3; v++) { let g = new THREE.IcosahedronGeometry(1, 5); const p = g.attributes.position, d = V(); const cuts = Array.from({ length: 9 }, () => [V(R(-1, 1), R(-.5, 1), R(-1, 1)).normalize(), R(.62, .88)]);
    for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i); for (const [n, k] of cuts) { const q = d.dot(n); if (q > k) d.addScaledVector(n, (k - q) * .85); } d.multiplyScalar(1 + .06 * Math.sin(d.x * 7 + v) * Math.sin(d.z * 6) + .025 * Math.sin(d.y * 19 + d.x * 13)); p.setXYZ(i, d.x, d.y * .75, d.z); }
    g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = weld(g); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const it = list.filter((_, i) => i % 3 === v); if (it.length) scene.add(many(g, M.rock, it.map(([x, z, s]) => ({ p: [x, s * .28, z], r: [R(-.2, .2), R(0, 6), R(-.2, .2)], s: [s, s * R(.8, 1.05), s * R(.8, 1.1)] })))); }
}
function weld(g) { const p = g.attributes.position, m = new Map(), P = [], I = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)).join(); if (!m.has(k)) { m.set(k, P.length / 3); P.push(p.getX(i), p.getY(i), p.getZ(i)); } I.push(m.get(k)); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); return o; }

export function lamps(scene, list) {
  const body = mergeGeometries([new THREE.CylinderGeometry(.16, .2, .3, 12).translate(0, .15, 0), new THREE.CylinderGeometry(.045, .065, 2.3, 10).translate(0, 1.4, 0), new THREE.SphereGeometry(.09, 12, 8).translate(0, .4, 0), new THREE.CylinderGeometry(.13, .06, .1, 6).translate(0, 2.58, 0), new THREE.ConeGeometry(.24, .2, 6).translate(0, 3.03, 0), new THREE.SphereGeometry(.05, 8, 6).translate(0, 3.15, 0)].map(g => g.toNonIndexed()));
  const it = list.map(([x, z]) => ({ p: [x, 0, z] })); scene.add(many(body, M.iron, it), many(new THREE.CylinderGeometry(.16, .11, .32, 6).translate(0, 2.78, 0), M.glow, it)); return M.glow;
}
export function bench(scene, x, z, yaw) {
  const w = [], i = []; for (let k = 0; k < 4; k++) w.push(box(1.7, .045, .1, 0, .45, -.17 + k * .125)); for (let k = 0; k < 3; k++) w.push(box(1.7, .1, .04, 0, .62 + k * .14, -.27 - k * .035)); for (const s of [1, -1]) i.push(box(.05, .45, .05, s * .72, .22, .2), box(.05, .98, .05, s * .72, .48, -.27), box(.05, .05, .5, s * .72, .42, -.03), box(.05, .04, .48, s * .72, .66, -.02));
  const g = new THREE.Group(); g.add(mesh(mergeGeometries(w), M.beam), mesh(mergeGeometries(i), M.iron)); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
}
export function beds(scene, x, z, n) {
  const spots = [], w = []; for (let k = 0; k < n; k++) { const cx = x, cz = z + k * 1.9; w.push(box(4.6, .3, .09, cx, .15, cz - .62), box(4.6, .3, .09, cx, .15, cz + .62), box(.09, .3, 1.32, cx - 2.3, .15, cz), box(.09, .3, 1.32, cx + 2.3, .15, cz)); scene.add(mesh(box(4.5, .24, 1.2, cx, .12, cz), new THREE.MeshStandardMaterial({ map: tex.soil, normalMap: tex.soil_n, color: 0x7a5a45, roughness: 1 }))); for (let i = 0; i < 9; i++) for (const e of [-.3, .3]) spots.push([cx - 2 + i * .5, .24, cz + e, k === 1]); }
  scene.add(mesh(mergeGeometries(w), M.beam)); return spots;
}
export function gate(scene, x, z, w, title = 'Nông Trại') { // cổng làng: trụ đá, mái ngói, hai cánh gỗ; lối đi theo trục z
  const g = new THREE.Group(), px = w / 2 + .5, st = [], cap = []; g.position.set(x, 0, z);
  for (const s of [1, -1]) { st.push(box(.86, 3.3, .86, s * px, 1.65, 0), box(1.06, .3, 1.06, s * px, .15, 0), box(2.7, .85, .34, s * (px + 1.75), .42, .05), box(.6, 1.15, .6, s * (px + 3.1), .57, .05)); cap.push(box(1.04, .14, 1.04, s * px, 3.36, 0), box(2.7, .09, .46, s * (px + 1.75), .89, .05), box(.74, .1, .74, s * (px + 3.1), 1.2, .05)); }
  g.add(mesh(mergeGeometries(st), M.tile), mesh(mergeGeometries(cap), new THREE.MeshStandardMaterial({ color: 0xcbbfa8, roughness: .9 })));
  g.add(mesh(mergeGeometries([box(w + 2.6, .2, .2, 0, 3.52, .3), box(w + 2.6, .2, .2, 0, 3.52, -.3), box(w, .16, .16, 0, 3.02, 0), ...[-1, 1].flatMap(s => [box(.14, .5, .14, s * px, 3.75, 0), box(.16, .16, 1.3, s * px, 3.6, 0)])]), M.beam));
  const r = roof(w + 3, 1.05, .52, .82); r.position.y = 4.12; g.add(r);
  const sign = paint(1024, 256, (c, W, H) => { c.drawImage(tex.planks.image, 0, 100, 1024, 256, 0, 0, W, H); c.fillStyle = 'rgba(110,62,28,.55)'; c.fillRect(0, 0, W, H); let fs = 150; do { c.font = `700 ${fs}px "Baloo 2", sans-serif`; fs -= 6; } while (c.measureText(title).width > W * .9 && fs > 30); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 14; c.strokeStyle = '#3b2412'; c.strokeText(title, W / 2, H / 2 + 10); c.fillStyle = '#ffeec9'; c.fillText(title, W / 2, H / 2 + 10); });
  const sm = new THREE.MeshStandardMaterial({ map: sign, roughness: .85 }); g.add(mesh(new THREE.BoxGeometry(3.2, .8, .09), [M.beam, M.beam, M.beam, M.beam, sm, sm], 0, 3.0, .46));
  for (const s of [1, -1]) g.add(mesh(new THREE.CylinderGeometry(.13, .1, .3, 6), M.glow, s * px, 2.35, .56), mesh(mergeGeometries([new THREE.ConeGeometry(.2, .16, 6).translate(0, .23, 0), new THREE.CylinderGeometry(.12, .07, .08, 6).translate(0, -.19, 0), box(.05, .05, .3, 0, .3, -.12)].map(o => o.toNonIndexed())), M.iron, s * px, 2.35, .56));
  g.userData.doors = [1, -1].map(s => { const L = w / 2 - .06, d = [], n = 9; for (let i = 0; i < n; i++) { const h = 1.45 + .4 * Math.sin((i + .5) / n * Math.PI / 2); d.push(box(L / n - .035, h, .05, s * (i + .5) * L / n, h / 2 + .14, 0)); } d.push(box(L, .13, .05, s * L / 2, .45, -.05), box(L, .13, .05, s * L / 2, 1.3, -.05), new THREE.BoxGeometry(Math.hypot(L, .85), .11, .04).rotateZ(s * Math.atan2(.85, L)).translate(s * L / 2, .88, -.05)); const o = mesh(mergeGeometries(d), M.beam, -s * w / 2, 0, -.1); g.add(o); return o; });
  scene.add(g); return g; }
export function oldDoor(g, w) { const d = []; const L = w - .35; for (let i = 0; i < 4; i++) d.push(box(L, .1, .05, L / 2, .3 + i * .28, 0)); d.push(box(.09, 1.1, .07, .05, .7, 0), box(.09, 1.1, .07, L - .05, .7, 0), new THREE.BoxGeometry(Math.hypot(L, .85), .09, .04).rotateZ(Math.atan2(.85, L)).translate(L / 2, .72, .04)); return mesh(mergeGeometries(d), M.beam, -w / 2 + .16, 0, 0);
}
export function setup() { mats(); return M; }
