import { THREE, mergeGeometries, R, rnd, lin, V } from './util.js';
import { SPECIES, T } from './data.js';
import { cx, tile, key } from './game.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

// The free models are very simple (about 700 triangles). Rounding them (Loop subdivision) and
// painting the coat in the shader makes them sit better among photo textures.
function round(prims, times, recolor = {}) {
  let P = [], W = [], F = [], map = new Map();
  prims.forEach((m, mi) => { const g = m.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, id = [];
    for (let i = 0; i < p.count; i++) { const a = [p.getX(i), p.getY(i), p.getZ(i)], k = a.map(v => v.toFixed(5)).join(); if (!map.has(k)) { map.set(k, P.length); P.push(a); const w = new Map(); for (let j = 0; j < 4; j++) { const v = sw.getComponent(i, j); if (v > 0) w.set(si.getComponent(i, j), (w.get(si.getComponent(i, j)) || 0) + v); } W.push(w); } id.push(map.get(k)); }
    for (let i = 0; i < ix.count; i += 3) { const t = [id[ix.getX(i)], id[ix.getX(i + 1)], id[ix.getX(i + 2)], mi]; if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) F.push(t); } });
  const mixP = l => { const o = [0, 0, 0]; for (const [i, k] of l) for (let a = 0; a < 3; a++) o[a] += P[i][a] * k; return o; };
  const mixW = l => { const o = new Map(); for (const [i, k] of l) for (const [b, v] of W[i]) o.set(b, (o.get(b) || 0) + v * k); return o; };
  for (let s = 0; s < times; s++) {
    const E = new Map(), ek = (a, b) => a < b ? a + '_' + b : b + '_' + a, nb = P.map(() => new Set()), rim = P.map(() => []);
    for (const [a, b, c] of F) for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) { const k = ek(x, y); if (!E.has(k)) E.set(k, [x, y, []]); E.get(k)[2].push(z); nb[x].add(y); nb[y].add(x); }
    for (const [a, b, o] of E.values()) if (o.length !== 2) { rim[a].push(b); rim[b].push(a); }
    const NP = [], NW = []; P.forEach((_, i) => { const n = nb[i].size, keep = .35; let l; if (rim[i].length) l = rim[i].length === 2 ? [[i, .75], [rim[i][0], .125], [rim[i][1], .125]] : [[i, 1]]; else { const b = (n === 3 ? 3 / 16 : 3 / (8 * n)) * (1 - keep); l = [[i, 1 - n * b], ...[...nb[i]].map(j => [j, b])]; } NP.push(mixP(l)); NW.push(W[i]); });
    for (const e of E.values()) { const [a, b, o] = e, l = o.length === 2 ? [[a, .375], [b, .375], [o[0], .125], [o[1], .125]] : [[a, .5], [b, .5]]; e[3] = NP.length; NP.push(mixP(l)); NW.push(mixW([[a, .5], [b, .5]])); }
    const NF = []; for (const [a, b, c, m] of F) { const x = E.get(ek(a, b))[3], y = E.get(ek(b, c))[3], z = E.get(ek(c, a))[3]; NF.push([a, x, z, m], [x, b, y, m], [z, y, c, m], [x, y, z, m]); }
    P = NP; W = NW; F = NF;
  }
  const col = P.map(() => [0, 0, 0, 0]), pal = prims.map(m => recolor[m.material.name] ? new THREE.Color(recolor[m.material.name]) : m.material.color); for (const f of F) for (let i = 0; i < 3; i++) { const c = col[f[i]], q = pal[f[3]]; c[0] += q.r; c[1] += q.g; c[2] += q.b; c[3]++; }
  const g = new THREE.BufferGeometry(), SI = [], SW = []; W.forEach(w => { const t = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4); while (t.length < 4) t.push([0, 0]); const s = t.reduce((a, b) => a + b[1], 0) || 1; t.forEach(([b, v]) => { SI.push(b); SW.push(v / s); }); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col.flatMap(c => [c[0] / c[3], c[1] / c[3], c[2] / c[3]]), 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(F.flatMap(f => f.slice(0, 3))); g.computeVertexNormals(); return g;
}

const FUR = { cow: .1, horse: .14, llama: .3, pig: .1, sheep: .42, pug: .12, zebra: .1 };
export const modelNames = Object.keys(FUR);
const src = {};
export async function loadAnimals(step) {
  const l = new GLTFLoader();
  await Promise.all(modelNames.map(async n => { const r = await fetch(`./assets/models/${n}.json`); if (!r.ok) throw new Error(n + ' ' + r.status); const bin = Uint8Array.from(atob((await r.json()).glb), c => c.charCodeAt(0)); src[n] = await l.parseAsync(bin.buffer, ''); step(); }));
}

function coat(fur, seed) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 });
  m.onBeforeCompile = s => {
    s.uniforms.uSeed = { value: seed };
    s.vertexShader = 'varying vec3 vB;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position*COATSCALE;');
    s.fragmentShader = `varying vec3 vB; uniform float uSeed;
      float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1)),f.x),f.y),f.z);}
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float f1=n3(vB*26.), f2=n3(vB*70.), f3=n3(vB*4.+uSeed);
      diffuseColor.rgb *= 1. + ${fur.toFixed(2)}*2.*(f1*.5+f2*.5-.5) + .22*(f3-.5);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hgt=(f1*.7+f2*.3)*${(fur * .055).toFixed(4)}; vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(dFdx(hgt)*r1+dFdy(hgt)*r2); normal=normalize(abs(det)*normal-gr); }`);
  };
  return m;
}

// ---------- gà và vịt: nặn bằng code ----------
function bird(duck) {
  const parts = { body: [], neck: [], leg: [] }, add = (to, g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, q = lin(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts[to].push(g); };
  const S = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 20, 14).scale(sx, sy, sz).translate(x, y, z), main = duck ? '#f4f1e6' : '#b4612a', dark = duck ? '#e2dccb' : '#7c3b1b';
  const b = new THREE.SphereGeometry(1, 26, 18), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); p.setXYZ(i, p.getX(i) * (z < 0 ? .86 + z * .3 : 1) * .15, y * .15 + (z < 0 ? z * z * (duck ? .05 : .1) : z * .02), z * .24); } b.computeVertexNormals(); add('body', b.translate(0, .24, 0), main);
  for (const s of [1, -1]) add('body', S(.1, 0, 0, 0, .34, .72, 1.35).rotateX(.12).translate(s * .135, .26, -.03), dark);
  if (duck) add('body', new THREE.ConeGeometry(.05, .12, 10).rotateX(-1.1).translate(0, .33, -.23), main); else for (let i = -2; i <= 2; i++) add('body', S(.09, 0, 0, 0, .16, 1.25, .5).rotateX(-.75).rotateZ(i * .16).translate(i * .022, .4 - Math.abs(i) * .014, -.23), i % 2 ? '#3a2a22' : dark);
  add('neck', new THREE.CapsuleGeometry(.05, .13, 5, 14).rotateX(.25).translate(0, .06, .02), main); add('neck', S(.066, 0, .17, .05, 1, 1, 1.08), duck ? main : '#c06c30');
  if (duck) add('neck', S(.045, 0, .155, .135, 1, .36, 1.25), '#ec9a2c'); else { add('neck', new THREE.ConeGeometry(.02, .055, 8).rotateX(1.57).translate(0, .165, .135), '#e2a63a'); for (let i = 0; i < 4; i++) add('neck', S(.022, 0, .238 - Math.abs(i - 1.2) * .008, .1 - i * .028, .5, 1.1, 1), '#cf2c26'); add('neck', S(.018, 0, .118, .112, .6, 1.3, .7), '#cf2c26'); }
  for (const s of [1, -1]) add('neck', S(.0095, s * .056, .185, .082), '#120d0a');
  add('leg', new THREE.CylinderGeometry(.011, .011, .13, 6).translate(0, -.065, 0), '#dc9830'); add('leg', S(.036, 0, -.128, .02, duck ? 1.2 : .9, .16, 1.3), '#dc9830');
  return Object.fromEntries(Object.entries(parts).map(([k, l]) => [k, mergeGeometries(l)]));
}
const birds = {};
const quiet = Math.PI * 2;

export class Herd {
  constructor(scene, game) {
    Object.assign(this, { scene, g: game, list: new Map(), ray: new THREE.Raycaster(), geo: {} });
    game.listen('animal+', a => this.add(a)); game.listen('animal-', a => this.remove(a)); game.listen('animal~', a => { const v = this.list.get(a.id); if (v) { v.target = null; v.holder.position.set(a.x, 0, a.z); } });
    game.s.animals.forEach(a => this.add(a));
  }
  geos(k) { const S = SPECIES[k]; return this.geo[k] ||= (() => { const g = src[S.model], meshes = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => o.isSkinnedMesh && meshes.push(o)); const near = round(meshes, 2, S.pal), far = round(meshes, 1, S.pal), s = V(); near.computeBoundingBox(); near.boundingBox.getSize(s); return { near, far, unit: Math.max(s.x, s.y, s.z), meshes }; })(); }
  build(k) { // trả về { holder, ... } để dùng trong cảnh và để chụp ảnh thẻ
    const S = SPECIES[k], holder = new THREE.Group();
    if (S.model === 'chicken' || S.model === 'duck') { const G = birds[S.model] ||= bird(S.model === 'duck'), mat = birds.mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82 }), M = g => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }, body = new THREE.Group(), neck = M(G.neck), legs = [M(G.leg), M(G.leg)], root = new THREE.Group(); neck.position.set(0, .3, .15); body.add(M(G.body), neck); legs.forEach((l, i) => { l.position.set(i ? .055 : -.055, .13, 0); root.add(l); }); root.add(body); root.scale.setScalar(S.h / .54); holder.add(root); return { holder, bird: true, body, neck, legs, len: .55 * S.h / .54 }; }
    const g = src[S.model], G = this.geos(k), root = g.scene.clone(true), byName = {}; root.traverse(o => { byName[o.name] ||= o; }); const old = []; root.traverse(o => o.isSkinnedMesh && old.push(o));
    const bones = G.meshes[0].skeleton.bones.map(b => byName[b.name]), mat = coat(FUR[S.model], R(0, 90)), base = mat.onBeforeCompile; mat.onBeforeCompile = s => { base(s); s.vertexShader = s.vertexShader.replace('COATSCALE', (2 / G.unit).toExponential(4)); }; mat.customProgramCacheKey = () => 'coat' + S.model;
    const m = new THREE.SkinnedMesh(G.near, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const par = old[0].parent; m.position.copy(old[0].position); m.quaternion.copy(old[0].quaternion); m.scale.copy(old[0].scale); old.forEach(o => o.removeFromParent()); par.add(m); m.bind(new THREE.Skeleton(bones, G.meshes[0].skeleton.boneInverses), G.meshes[0].bindMatrix); holder.add(root);
    const mix = new THREE.AnimationMixer(root), act = {}; for (const c of g.animations) act[c.name] = mix.clipAction(c); act.Idle.play(); mix.update(.01); holder.updateMatrixWorld(true);
    const sz = G.size ||= (() => { const b = new THREE.Box3().setFromObject(m, true), s = V(); b.getSize(s); return { y: s.y, min: b.min.y, l: Math.max(s.x, s.z) }; })(), q = S.h / sz.y; root.scale.multiplyScalar(q); root.position.y -= sz.min * q; mix.update(rnd() * 5);
    return { holder, mix, act, cur: act.Idle, m, G, neck: byName.Neck, head: byName.Head, len: sz.l * q };
  }
  add(a) { const S = SPECIES[a.k], v = Object.assign(this.build(a.k), { a, S, h: S.h, wait: R(.5, 5), target: null, bend: 0, step: R(0, 6), t: R(0, 50) }); v.r = v.len * .4; v.holder.position.set(a.x, 0, a.z); v.holder.rotation.y = a.h ?? R(0, quiet); this.scene.add(v.holder); this.list.set(a.id, v); }
  remove(a) { const v = this.list.get(a.id); if (!v) return; this.scene.remove(v.holder); v.m?.skeleton.dispose(); v.m?.material.dispose(); this.list.delete(a.id); }
  free(v, x, z) {
    const p = this.g.byId.get(v.a.pen), r = Math.min(v.r, 1.2) + .15; if (!p || x < cx(p.x0) - 1 + r || x > cx(p.x1) + 1 - r || z < cx(p.y0) - 1 + r || z > cx(p.y1) + 1 - r) return false;
    const i = tile(x), j = tile(z); for (let y = j - 1; y <= j + 1; y++) for (let u = i - 1; u <= i + 1; u++) { const id = this.g.itemAt[key(u, y)]; if (!id) continue; const it = this.g.byId.get(id), [bx, bz] = this.g.center(it), [w, d] = this.g.dims(it); const hx = it.t === 'feeder' || it.t === 'trough' ? w * .8 : it.t === 'straw' ? 1.7 : .35, hz = it.t === 'feeder' || it.t === 'trough' ? d * .8 - (d === 1 ? .2 : 0) : it.t === 'straw' ? 1.7 : .35; if (Math.abs(x - bx) < hx + r * .45 && Math.abs(z - bz) < hz + r * .45) return false; }
    for (const o of this.list.values()) if (o !== v && o.a.pen === v.a.pen && Math.hypot(x - o.holder.position.x, z - o.holder.position.z) < (o.r + v.r) * .8) return false; return true;
  }
  go(v, n) { if (!v.act || v.cur === v.act[n]) return; v.act[n].reset().play(); v.cur.crossFadeTo(v.act[n], .3, false); v.cur = v.act[n]; }
  // chỗ đứng quanh máng gần nhất còn đồ ăn
  spot(v) { const t = v.a.goal === 'eat' ? 'feeder' : 'trough', p = v.holder.position; let best, bd = 1e9; for (const i of this.g.stocks(v.a.pen, t)) { if (!(i.fill > 0)) continue; const [x, z] = this.g.center(i), turn = i.r % 2; for (const [u, w] of [[-.7, 1], [.7, 1], [-.7, -1], [.7, -1], [0, 1], [0, -1]]) { const off = (.55 + v.len * .5) * w, sx = x + (turn ? off : u), sz = z + (turn ? u : off); if (!this.free(v, sx, sz)) continue; const d = Math.hypot(sx - p.x, sz - p.z); if (d < bd) { bd = d; best = { x: sx, z: sz, face: Math.atan2(turn ? x - sx : 0, turn ? 0 : z - sz), meal: true }; } } } return best; }
  update(dt, cam, sleepy) {
    for (const v of this.list.values()) {
      const a = v.a, p = v.holder.position; v.t += dt; const size = .5 + .5 * a.grow; v.holder.scale.setScalar(size); let bend = 0, moving = false;
      if (a.goal && !v.target?.meal && !v.meal && dt) { v.retry = (v.retry || 0) - dt; if (v.retry <= 0) { v.retry = 1.5; const s = this.spot(v); if (s) { v.target = s; v.near = 1e9; v.stuck = 0; } } }
      if (v.meal) { bend = 1; v.meal -= dt; const w = v.face - v.holder.rotation.y; v.holder.rotation.y += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 4); if (v.meal <= 0) { v.meal = 0; if (a.goal) this.g.consume(a); v.wait = R(1, 4); } }
      else if (!v.target) { v.wait -= dt * (sleepy ? .25 : 1); if (v.bird || v.t % 17 < 6) bend = v.bird ? (Math.sin(v.t * 1.3) > .2 ? 1 : 0) : 1; if (v.wait < 0) { for (let i = 0; i < 8; i++) { const t = R(0, quiet), d = R(1.2, 6), x = p.x + Math.cos(t) * d, z = p.z + Math.sin(t) * d; if (this.free(v, x, z)) { v.target = { x, z }; v.near = 1e9; v.stuck = 0; break; } } v.wait = R(1, 3); } }
      else { const dx = v.target.x - p.x, dz = v.target.z - p.z, d = Math.hypot(dx, dz); let w = Math.atan2(dx, dz) - v.holder.rotation.y; w = Math.atan2(Math.sin(w), Math.cos(w)); v.holder.rotation.y += THREE.MathUtils.clamp(w, -1.8 * dt, 1.8 * dt); const s = v.S.walk * size * (v.target.meal ? 1.35 : 1) * Math.max(0, Math.cos(w)) * dt, h = v.holder.rotation.y, nx = p.x + Math.sin(h) * s, nz = p.z + Math.cos(h) * s, ok = this.free(v, nx, nz) || !this.free(v, p.x, p.z); moving = true; if (ok) { p.x = nx; p.z = nz; v.step += s; } if (d < v.near - .02) { v.near = d; v.stuck = 0; } else v.stuck += dt; if (d < .22) { if (v.target.meal) { v.meal = 3.2; v.face = v.target.face; } v.target = null; v.wait = R(2, 9); } else if (!ok && !v.target.meal || v.stuck > 3) { v.target = null; v.wait = R(.5, 2); } }
      a.x = p.x; a.z = p.z; a.h = v.holder.rotation.y; v.bend += (bend - v.bend) * Math.min(1, dt * 3.5); const dist = p.distanceTo(cam.position);
      if (v.bird) { const s = Math.sin(v.step * 19), pk = v.bend * (.75 + .25 * Math.sin(v.t * 11)); v.legs[0].rotation.x = moving ? s * .7 : 0; v.legs[1].rotation.x = moving ? -s * .7 : 0; v.body.rotation.set(pk * .42, 0, moving ? s * .07 : 0); v.body.position.y = moving ? Math.abs(s) * .012 : 0; v.neck.rotation.x = pk * 1.25 + (moving ? Math.sin(v.step * 38) * .14 : 0); continue; }
      this.go(v, moving ? 'WalkSlow' : 'Idle'); v.m.geometry = dist < 24 ? v.G.near : v.G.far; v.skip = (v.skip || 0) + dt; if (dist < 45 || v.skip > .1) { v.mix.update(v.skip); v.skip = 0; if (v.bend > .01 && v.neck) { const q = v.bend * (1 + .06 * Math.sin(v.t * 5)); this.dip(v.neck, q * .95); this.dip(v.head, -q * .25); } }
    }
  }
  // cúi cổ quanh trục ngang của con vật, cộng thêm vào động tác có sẵn
  dip(b, ang) { b.parent.updateWorldMatrix(true, false); const v = this.q ||= { ax: V(), pq: new THREE.Quaternion(), r: new THREE.Quaternion() }; let h = b; while (h.parent !== this.scene && h.parent) h = h.parent; v.ax.set(1, 0, 0).applyQuaternion(h.quaternion); b.parent.getWorldQuaternion(v.pq).invert(); v.ax.applyQuaternion(v.pq).normalize(); v.r.setFromAxisAngle(v.ax, ang); b.quaternion.premultiply(v.r); }
  hit(ray) { let best, bd = 1e9; const s = new THREE.Sphere(), q = V(); for (const v of this.list.values()) { s.center.copy(v.holder.position).setY(v.h * .5); s.radius = Math.max(v.len * .45, v.h * .5, .35); if (ray.intersectSphere(s, q)) { const d = q.distanceTo(ray.origin); if (d < bd) { bd = d; best = v; } } } return best; }
}
