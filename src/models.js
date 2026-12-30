// Mẫu 3D cho từng món trong bảng xây dựng. Mỗi mẫu được gộp lại để vẽ nhiều bản sao cùng lúc cho nhẹ máy.
import { THREE, mergeGeometries, reseed, R, rnd, pick, lin, many, tex, paint, plantMat, worldUV, V } from './util.js';
import * as B from './build.js';
import * as P from './plants.js';
const { box, mesh, M } = B;

const std = o => new THREE.MeshStandardMaterial({ roughness: .8, ...o });
const awning = (a, b) => paint(256, 64, (g, W, H) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * W / 8, 0, W / 8, H); } });
const board = (text, bg) => paint(512, 128, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 6; g.strokeRect(9, 9, W - 18, H - 18); g.fillStyle = '#fff8e2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 72px "Baloo 2", sans-serif'; g.fillText(text, W / 2, H / 2 + 6); });
let straw; const conMat = () => straw ||= std({ map: tex.soil, color: 0xffe2a8, roughness: 1 });

function stall(g, { a, b, text, bg, goods }) {
  const wood = []; for (const x of [-1.25, 1.25]) for (const z of [-.75, .75]) wood.push(box(.1, 2.25, .1, x, 1.12, z)); wood.push(box(2.6, .08, 1.0, 0, .98, .45), box(2.5, .07, .5, 0, 1.25, -.55), box(2.6, .09, .09, 0, 2.2, .75), box(2.6, .09, .09, 0, 2.45, -.75));
  g.add(mesh(mergeGeometries(wood), M.beam)); g.add(mesh(box(2.5, .86, .9, 0, .5, .45), worldUV(std({ map: tex.planks, normalMap: tex.planks_n, color: new THREE.Color(2.1, 2.0, 1.7) }), .3)));
  const cloth = new THREE.PlaneGeometry(3, 2.35, 24, 6), p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, -Math.abs(Math.sin((p.getX(i) + 1.5) / 3 * Math.PI * 8)) * .03 - (y < -.9 ? (-.9 - y) * .9 : 0)); } cloth.rotateX(-Math.PI / 2 + .16).translate(0, 2.42, .18); cloth.computeVertexNormals();
  g.add(mesh(cloth, std({ map: awning(a, b), side: THREE.DoubleSide })));
  const sm = std({ map: board(text, bg) }); g.add(mesh(new THREE.PlaneGeometry(1.7, .43).translate(0, .52, .905), sm)); goods(g);
}
const sph = (r, x, y, z, c) => ({ p: [x, y, z], s: r, c: lin(c) }), ball = () => new THREE.IcosahedronGeometry(1, 2);

const MAKE = {
  feeder: g => B.feeder(g, 0, 0, 0, 'hay'), trough: g => B.trough(g, 0, 0, 0),
  bed: g => { const s = new THREE.Group(); const w = [box(3.8, .3, .09, 0, .15, -.72), box(3.8, .3, .09, 0, .15, .72), box(.09, .3, 1.5, -1.88, .15, 0), box(.09, .3, 1.5, 1.88, .15, 0)]; s.add(mesh(mergeGeometries(w), M.beam)); const top = new THREE.PlaneGeometry(3.7, 1.4, 38, 14).rotateX(-Math.PI / 2), p = top.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, .22 + .05 * Math.cos(p.getZ(i) * 9) + R(0, .02)); top.computeVertexNormals(); s.add(mesh(top, std({ map: tex.soil, color: 0x7a5a45, roughness: 1 }))); g.add(s); },
  drink: g => stall(g, { a: '#3d9a50', b: '#fff6e0', text: 'Nước mía', bg: '#2f7d42', goods: g => { const cane = new THREE.CylinderGeometry(.035, .035, 1.5, 7).translate(0, .75, 0); g.add(many(cane, std({ color: 0xffffff }), Array.from({ length: 9 }, (_, i) => ({ p: [-1 + i * .07, .9, -.35 + (i % 3) * .06], r: [R(-.08, .02), 0, R(-.07, .07)], c: lin(pick(['#7f9a3a', '#96803a', '#6f8c35'])) })))); g.add(many(new THREE.CylinderGeometry(.06, .045, .17, 10), std({ roughness: .25 }), Array.from({ length: 7 }, (_, i) => ({ p: [-.1 + i * .17, 1.11, .55 + (i % 2) * .14], c: lin('#d9e68a') })))); g.add(mesh(new THREE.CylinderGeometry(.16, .16, .42, 16).rotateZ(1.57).translate(.75, 1.32, .2), std({ color: 0xb9c0c4, metalness: .8, roughness: .3 }))); } }),
  corn: g => stall(g, { a: '#d9622b', b: '#fff1d0', text: 'Bắp nướng', bg: '#b9491d', goods: g => { g.add(mesh(box(1.3, .16, .5, -.3, 1.1, .5), std({ color: 0x3a3633, metalness: .4, roughness: .5 }))); g.add(many(new THREE.CapsuleGeometry(.055, .22, 4, 10).rotateX(1.57), std({}), Array.from({ length: 8 }, (_, i) => ({ p: [-.8 + i * .15, 1.23, .5], c: lin(pick(['#f0b92e', '#e0962a', '#c9751f'])) })))); g.add(many(new THREE.CapsuleGeometry(.055, .24, 4, 10), std({}), Array.from({ length: 6 }, (_, i) => ({ p: [.62 + (i % 3) * .14, 1.16, .35 + (i > 2 ? .16 : 0)], r: [.2, 0, R(-.2, .2)], c: lin('#8fb344') })))); } }),
  gift: g => stall(g, { a: '#2d7f9e', b: '#fff6e0', text: 'Quà quê', bg: '#22647e', goods: g => { g.add(many(new THREE.ConeGeometry(.24, .16, 20), conMat(), [0, 1, 2].map(i => ({ p: [-.85 + i * .5, 1.1, .6], c: lin('#fff') })))); g.add(many(ball(), std({ roughness: .5 }), Array.from({ length: 12 }, (_, i) => sph(.085, -1 + i * .18, 1.38, -.5, pick(['#e4574c', '#f3b83f', '#4d9fc4', '#e88db0', '#79b454']))))); g.add(many(new THREE.BoxGeometry(.2, .2, .2), std({}), Array.from({ length: 5 }, (_, i) => ({ p: [.55 + (i % 3) * .24, 1.12 + (i > 2 ? .2 : 0), .45], r: [0, R(-.3, .3), 0], c: lin(pick(['#e4574c', '#f3b83f', '#4d9fc4'])) })))); } }),
  wc: g => { const s = new THREE.Group(), wall = worldUV(std({ map: tex.planks, normalMap: tex.planks_n, color: new THREE.Color(2.2, 2.1, 1.8) }), .3), blue = worldUV(std({ map: tex.planks, normalMap: tex.planks_n, color: new THREE.Color(.5, 1.05, 1.5) }), .3); s.add(mesh(box(2.5, 2.2, 1.9, 0, 1.1, 0), wall)); for (const x of [-.6, .6]) s.add(mesh(box(.85, 1.8, .06, x, .98, .97), blue), mesh(new THREE.SphereGeometry(.05, 10, 8).translate(x + .3, 1, 1.03), std({ color: 0xd8b45a, metalness: .7, roughness: .3 }))); s.add(mesh(new THREE.PlaneGeometry(1.2, .3).translate(0, 2.05, .96), std({ map: board('Nhà vệ sinh', '#2b6f8c') }))); const r = B.roof(3, 1.35, .5, .82); r.position.y = 2.86; s.add(r); g.add(s); },
  barn: g => B.barn(g, 0, 0, 0), bench: g => B.bench(g, 0, -.1, 0), lamp: g => B.lamps(g, [[0, 0]]),
  fountain: g => { const L = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), st = worldUV(std({ map: tex.stone, normalMap: tex.stone_n, color: new THREE.Color(1.15, 1.4, 2.0) }), .5); g.add(mesh(L([[1.45, 0], [1.6, .05], [1.55, .45], [1.68, .5], [1.68, .6], [1.45, .62], [1.4, .2], [0, .2]]), st), mesh(L([[.34, .2], [.2, .45], [.16, .9], [.3, 1.02], [.85, 1.16], [.9, 1.26], [.78, 1.24], [.16, 1.12], [.11, 1.4], [.13, 1.6], [.42, 1.68], [.45, 1.75], [.1, 1.72], [.06, 1.95], [0, 1.97]]), st)); g.add(mesh(new THREE.CircleGeometry(1.44, 40).rotateX(-Math.PI / 2).translate(0, .5, 0), M.water), mesh(new THREE.CircleGeometry(.8, 32).rotateX(-Math.PI / 2).translate(0, 1.22, 0), M.water)); const dr = []; for (let i = 0; i < 90; i++) { const t = (i % 9) / 9, a = Math.floor(i / 9) * .628, r = .82 + t * .3; dr.push({ p: [Math.cos(a) * r, 1.24 - t * t * .72, Math.sin(a) * r], s: R(.022, .04), c: lin('#dff4fb') }); } for (let i = 0; i < 50; i++) { const t = (i % 10) / 10, a = Math.floor(i / 10) * 1.256; dr.push({ p: [Math.cos(a) * t * .42, 1.97 + .22 * Math.sin(t * 3.14) - t * .22, Math.sin(a) * t * .42], s: R(.018, .035), c: lin('#dff4fb') }); } g.add(many(new THREE.IcosahedronGeometry(1, 1), std({ roughness: .1, transparent: true, opacity: .8 }), dr, { cast: false })); },
  mango: g => P.trees(g, [[0, 0, .92, 0]]), almond: g => P.trees(g, [[0, 0, .88, 1]]), redtree: g => P.trees(g, [[0, 0, .95, 2]]),
  palm: g => P.tropical(g, { palms: [[0, 0, 1]], bananas: [], ferns: [] }), banana: g => P.tropical(g, { palms: [], bananas: [[-.2, -.2, 1]], ferns: [] }), fern: g => P.tropical(g, { palms: [], bananas: [], ferns: [[0, 0, 1.15]] }),
  bushblue: g => P.bushes(g, [[0, 0, 1, 0]]), bushpink: g => P.bushes(g, [[0, 0, 1, 1]]), bushcoral: g => P.bushes(g, [[0, 0, 1, 2]]),
  rock: g => B.rocks(g, [[0, 0, .8]]), straw: g => B.strawStack(g, 0, 0, 1.05), bale: g => B.bales(g, [[0, 0, .3]]),
  // quầy vé và chòi bảo vệ trước cổng, không có trong bảng xây dựng
  ticket: g => stall(g, { a: '#c8453a', b: '#fff6e0', text: 'Bán vé', bg: '#a3352b', goods: g => { g.add(mesh(box(.34, .3, .24, -.7, 1.17, .5), std({ color: 0x2f3b40, roughness: .4 })), mesh(new THREE.PlaneGeometry(.3, .22).translate(-.7, 1.18, .625), std({ color: 0xf4f0df }))); g.add(many(new THREE.BoxGeometry(.2, .05, .12), std({}), Array.from({ length: 6 }, (_, i) => ({ p: [.2 + (i % 3) * .28, 1.05 + (i > 2 ? .05 : 0), .55], r: [0, R(-.2, .2), 0], c: lin(['#f3c04a', '#e4574c', '#5fa8c8'][i % 3]) })))); } }),
  guard: g => { const s = new THREE.Group(), wall = std({ color: 0xf0e2c0 }), glass = std({ color: 0x35525c, roughness: .12 }), trim = worldUV(std({ map: tex.planks, normalMap: tex.planks_n, color: new THREE.Color(.5, 1.05, 1.5) }), .3); s.add(mesh(box(1.7, 1, 1.7, 0, .55, 0), wall), mesh(box(1.6, 1.05, 1.6, 0, 1.55, 0), glass), mesh(mergeGeometries([box(1.8, .14, 1.8, 0, .1, 0), box(1.8, .1, 1.8, 0, 1.06, 0), box(1.8, .16, 1.8, 0, 2.12, 0), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(.12, 2.1, .12, a * .82, 1.1, b * .82)))]), trim)); const r = B.roof(2.5, 1.35, .5, .82); r.position.y = 2.86; s.add(r); g.add(s); },
  // hoa quả trên luống rau
  crop_cabbage: g => P.cabbages(g, spots().map(p => [...p, false])), crop_purple: g => P.cabbages(g, spots().map(p => [...p, true])),
  crop_pumpkin: g => { const pk = new THREE.SphereGeometry(.2, 24, 12), p = pk.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .09 * Math.abs(Math.sin(a * 4)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * .72, p.getZ(i) * k); } pk.computeVertexNormals(); const s = spots().filter((_, i) => i % 2 === 0); g.add(many(pk, std({ roughness: .55 }), s.map(([x, y, z]) => ({ p: [x, y + .13, z], r: [0, R(0, 6), R(-.15, .15)], s: R(.85, 1.25), c: lin(pick(['#e8842a', '#d9701f', '#ee9a3c'])) })))); P.cabbages(g, s.map(([x, y, z]) => [x + .2, y - .05, z + .1, false])); },
};
const spots = () => { const o = []; for (let i = 0; i < 7; i++) for (const z of [-.34, .34]) o.push([-1.5 + i * .5, .25, z]); return o; };

// gộp mọi mảnh cùng chất liệu thành một hình
export function bake(group) {
  group.updateMatrixWorld(true); const by = new Map(), m4 = new THREE.Matrix4(), c0 = new THREE.Color();
  const take = (o, mat, matrix, tint) => {
    const g = o.geometry.clone(), n = g.attributes.position.count; g.applyMatrix4(matrix); if (matrix.determinant() < 0 && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; }
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    const src = g.attributes.color, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = (src ? src.getX(i) : 1) * tint.r; col[i * 3 + 1] = (src ? src.getY(i) : 1) * tint.g; col[i * 3 + 2] = (src ? src.getZ(i) : 1) * tint.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.clearGroups(); g.morphAttributes = {};
    const id = mat.uuid + o.castShadow; if (!by.has(id)) by.set(id, { mat, cast: o.castShadow, list: [] }); by.get(id).list.push(g);
  };
  group.traverse(o => { if (!o.isMesh) return; const mat = Array.isArray(o.material) ? o.material[0] : o.material; if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); if (o.instanceColor) o.getColorAt(i, c0); else c0.set(1, 1, 1); take(o, mat, m4.clone(), c0.clone()); } else take(o, mat, o.matrixWorld, c0.set(1, 1, 1).clone()); });
  return [...by.values()].map(({ mat, cast, list }) => ({ geo: mergeGeometries(list), mat: tinted(mat), cast }));
}
const copies = new Map();
function tinted(m) { // bản sao có nhận màu theo đỉnh (bản sao của three.js không giữ phần shader riêng)
  if (m.vertexColors) return m; if (!copies.has(m)) { const c = m.clone(); c.vertexColors = true; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; copies.set(m, c); if (m === M.glow) M.glow2 = c; } return copies.get(m);
}
const cache = {};
export function model(t) {
  if (cache[t]) return cache[t]; const g = new THREE.Group(); let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 99991; reseed(h); MAKE[t](g); const parts = bake(g); 
  const bb = new THREE.Box3(); parts.forEach(p => { p.geo.computeBoundingBox(); p.geo.computeBoundingSphere(); bb.union(p.geo.boundingBox); }); return cache[t] = { parts, box: bb };
}
