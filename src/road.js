// Phía trước nông trại: đường chính, vỉa hè, sân đón khách và bãi giữ xe. Toàn bộ là cảnh tĩnh, dựng một lần.
import { THREE, mergeGeometries, reseed, R, rnd, paint, worldUV, tex } from './util.js';
import { M, box, mesh } from './build.js';
import { LOT } from './data.js';

export const ROAD = 50, HALF = 4; // tim đường và nửa bề rộng (mét)
export const mid = x => ROAD + (x < -56 ? .0022 * (x + 56) ** 2 : x > 30 ? -.0012 * (x - 30) ** 2 : 0); // đường hơi cong ở hai đầu
const { x0, x1, z0, z1, enter, exit, dw } = LOT, inR = (x, z, a, b, c, d, m = 0) => x > a - m && x < c + m && z > b - m && z < d + m;
// chỗ trải nhựa hoặc lát gạch thì không mọc cỏ
export const hard = (x, z, m = 0) => Math.abs(z - mid(x) + .9) < HALF + 1 + m || inR(x, z, x0, z0, x1, z1, m) || inR(x, z, enter - dw, z1, enter + dw, ROAD, m) || inR(x, z, exit - dw, z1, exit + dw, ROAD, m);
// chỗ phải quang cây: sân trước, bãi xe, mặt đường và khoảng cỏ bên kia đường
export const clear = (x, z) => (x > x0 - 2 && x < 13 && z > 24.5 && z < ROAD) || hard(x, z, 2.5) || (z > mid(x) && Math.abs(x) < 34);

// cây và đồ trang trí cố định: [x, z, cỡ, hướng, loại]
export function decor() {
  reseed(41); const o = [], add = (t, x, z, s = 1, r = 0) => o.push([x, z, s, r, t]), hoa = ['bushblue', 'bushpink', 'bushcoral'];
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) add(hoa[(i + (s > 0 ? 1 : 0)) % 3], s * 3, 34.9 + i * 3.6, .85, R(0, 4)); add('lamp', s * 3, 36.7); add('palm', s * 9.6, 27.6, 1, R(0, 4)); add('lamp', s * 7.7, 26.7); add(hoa[s > 0 ? 0 : 2], s * 9.1, 34, .95); add('bench', s * 9.2, 36.8, 1, s > 0 ? 1 : 3); add('bushpink', s * 9.1, 39.4, .95); add('ticket', s * 6, 29); }
  add('almond', 10.5, 32.5, .9, 1); add('mango', 11.5, 41, .9, 2);
  for (let x = x0 + 1.2, i = 0; x < -9.6; x += 2.35, i++) add(hoa[(i >> 1) % 3], x, z0 - .95, R(.75, .9), R(0, 4)); // hàng hoa sau bãi xe
  for (let x = -41.5, i = 0; x < -19; x += 4.4, i++) add(['almond', 'mango', 'redtree'][i % 3], x, 41.4, R(.78, .92), R(0, 4)); for (let x = -39.3; x < -20; x += 4.4) add('fern', x, 41.4 + R(-.6, .6), 1.1, R(0, 4)); // dải cây giữa bãi xe và đường
  add('guard', enter - dw - 1.7, 41.2, 1, 0); for (const x of [-42.5, -31, -19.5]) add('lamp', x, 39.5); for (let x = -120; x < 120; x += 18) if (Math.abs(x - enter) > 5 && Math.abs(x - exit) > 5) add('lamp', x, mid(x) - HALF - 1.9);
  for (let i = 0; i < 26; i++) { const x = R(-60, 60), z = mid(x) + R(6, 14); add(rnd() < .75 ? 'fern' : 'rock', x, z, R(.7, 1.1), R(0, 4)); }
  return o;
}

export function road(scene) {
  reseed(19); const speck = paint(512, 512, (g, W) => { g.fillStyle = '#5c5955'; g.fillRect(0, 0, W, W); for (let i = 0; i < 26000; i++) { const l = R(60, 128) | 0; g.fillStyle = `rgba(${l + 3},${l},${l - 3},.55)`; g.fillRect(R(0, W), R(0, W), R(1, 2.6), R(1, 2.6)); } for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(40,40,44,${R(.05, .13)})`; g.beginPath(); g.ellipse(R(60, W - 60), R(60, W - 60), R(20, 58), R(14, 40), R(0, 3), 0, 7); g.fill(); } });
  speck.wrapS = speck.wrapT = THREE.RepeatWrapping; speck.anisotropy = 8;
  const tar = worldUV(new THREE.MeshStandardMaterial({ map: speck, roughness: .95 }), .17), white = new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: .8 }), kerbM = new THREE.MeshStandardMaterial({ color: 0xc9c4b8, roughness: .9 }), pave = worldUV(new THREE.MeshStandardMaterial({ map: tex.stone, normalMap: tex.stone_n, roughness: .9, color: new THREE.Color(1.15, 1.3, 1.75) }), .5);
  const flat = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o); return o; };
  // dải chạy dọc theo đường, từ mép a tới mép b so với tim đường
  const strip = (xa, xb, a, b, y, y2 = y) => { const n = Math.max(1, Math.ceil((xb - xa) / 3)), p = [], i = []; for (let k = 0; k <= n; k++) { const x = xa + (xb - xa) * k / n, z = mid(x); p.push(x, y, z + a, x, y2, z + b); if (k < n) { const q = k * 2; i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(i); g.computeVertexNormals(); return g; };
  const rect = (a, b, c, d, y) => new THREE.PlaneGeometry(c - a, d - b).rotateX(-Math.PI / 2).translate((a + c) / 2, y, (b + d) / 2);
  flat(mergeGeometries([strip(-130, 130, -HALF, HALF, .035)]), tar); flat(mergeGeometries([rect(x0, z0, x1, z1, .045), rect(enter - dw, z1, enter + dw, ROAD - HALF + .1, .045), rect(exit - dw, z1, exit + dw, ROAD - HALF + .1, .045)]), tar);
  // vỉa hè, chừa hai lối xe
  const gaps = [[-130, exit - dw], [exit + dw, enter - dw], [enter + dw, 130]]; flat(mergeGeometries(gaps.map(([a, b]) => strip(a, b, -HALF - 2.1, -HALF - .2, .1))), pave);
  const K = gaps.flatMap(([a, b]) => [strip(a, b, -HALF - .2, -HALF, .13), strip(a, b, -HALF, -HALF + .01, .13, 0)]); K.push(strip(-130, 130, HALF, HALF + .2, .1), strip(-130, 130, HALF + .2, HALF + .3, .1, 0)); flat(mergeGeometries(K), kerbM);
  // bó vỉa quanh bãi xe
  const ke = [], kb = (a, b, c, d) => ke.push(box(Math.max(.2, c - a), .16, Math.max(.2, d - b), (a + c) / 2, .06, (b + d) / 2).toNonIndexed()); kb(x0, z0, x1, z0); kb(x0, z0, x0, z1); kb(exit + dw, z1, enter - dw, z1); kb(x1, z0, x1, 29.9); kb(x1, 32.1, x1, z1); for (const e of [exit - dw, exit + dw, enter - dw, enter + dw]) kb(e, z1, e, ROAD - HALF - .2); scene.add(mesh(mergeGeometries(ke), kerbM));
  // vạch kẻ
  const L = [], line = (a, b, c, d) => L.push(rect(Math.min(a, c) - (a === c ? .06 : 0), Math.min(b, d) - (b === d ? .06 : 0), Math.max(a, c) + (a === c ? .06 : 0), Math.max(b, d) + (b === d ? .06 : 0), .062)); for (let x = -128; x < 128; x += 7) L.push(strip(x, x + 3, -.08, .08, .055)); for (const s of [-1, 1]) L.push(strip(-130, s < 0 ? exit - dw : 130, s * 3.6 - .06, s * 3.6 + .06, .055)); L.push(strip(exit + dw, enter - dw, -3.66, -3.54, .055), strip(enter + dw, 130, -3.66, -3.54, .055));
  LOT.cars.forEach((x, i) => { line(x + 1.35, z0 + .3, x + 1.35, LOT.back); if (i === LOT.cars.length - 1) line(x - 1.35, z0 + .3, x - 1.35, LOT.back); }); for (const x of [...LOT.bikes.map(x => x + .45), LOT.bikes.at(-1) - .45]) line(x, z0 + .3, x, z0 + 2.7);
  for (let x = enter - 2.6; x < x1 - .3; x += .75) L.push(rect(x, 30.1, x + .4, 31.9, .062)); // vạch sang đường cho người đi bộ
  const arrow = (x, z, a) => { const g = mergeGeometries([new THREE.PlaneGeometry(.18, 1.3).translate(0, -.3, 0), new THREE.CircleGeometry(.48, 3, Math.PI / 2).translate(0, .5, 0)]).rotateX(-Math.PI / 2).rotateY(a).translate(x, .062, z); L.push(g); }; for (const x of [-19.5, -28, -36.5]) arrow(x, LOT.aisle, Math.PI / 2); arrow(enter, 39.3, 0); arrow(exit, 40.3, Math.PI);
  flat(mergeGeometries(L), white);
  const word = (t, x, z, w) => { const m = new THREE.MeshStandardMaterial({ map: paint(512, 128, (g, W, H) => { g.fillStyle = '#efecdf'; g.font = '700 104px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W / 2, H / 2 + 8, W); }), transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }); flat(new THREE.PlaneGeometry(w, w / 4).rotateX(-Math.PI / 2).translate(x, .065, z), m); }; word('LỐI VÀO', enter, 44.6, 4); word('LỐI RA', exit, 44.6, 4); word('XE MÁY', (LOT.bikes[0] + LOT.bikes.at(-1)) / 2, z0 + 5.4, 3.4);
  // biển bãi giữ xe
  const sign = paint(512, 256, (g, W, H) => { g.fillStyle = '#1f63a8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 150px "Baloo 2", sans-serif'; g.fillText('P', 96, H / 2 + 12); g.font = '700 66px "Baloo 2", sans-serif'; g.fillText('Bãi giữ xe', 316, 100, 320); g.font = '600 46px "Baloo 2", sans-serif'; g.fillText('Miễn phí', 316, 172); });
  const sm = new THREE.MeshStandardMaterial({ map: sign, roughness: .6 }), dark = new THREE.MeshStandardMaterial({ color: 0x9aa09a, roughness: .5, metalness: .4 }); const post = mesh(mergeGeometries([box(.09, 3, .09, -.7, 1.5, 0), box(.09, 3, .09, .7, 1.5, 0)]), dark, enter + dw + 1.3, 0, 43); scene.add(post, mesh(new THREE.BoxGeometry(1.9, .95, .07), [dark, dark, dark, dark, sm, sm], enter + dw + 1.3, 2.7, 43.05));
  // thanh chắn ở lối vào
  const arm = new THREE.Group(), n = 8, red = [], wh = []; for (let i = 0; i < n; i++) (i % 2 ? wh : red).push(box(.7, .11, .06, .35 + i * .7, 0, 0)); arm.add(mesh(mergeGeometries(red), new THREE.MeshStandardMaterial({ color: 0xc8382c, roughness: .6 })), mesh(mergeGeometries(wh), white)); arm.position.set(enter - dw - .1, 1, LOT.boom); scene.add(arm, mesh(box(.34, 1.1, .34, enter - dw - .3, .55, LOT.boom), new THREE.MeshStandardMaterial({ color: 0xe0a33a, roughness: .6 })));
  return { arm };
}
