// Khách và người làm: tất cả vẽ chung trong một lần, tay chân cử động ngay trên card đồ họa.
import { THREE, mergeGeometries, reseed, rnd, pick, lin, tex } from './util.js';
const SKIN = ['#f0c39a', '#e3ae82', '#d29a6c', '#c0875a'], HAIR = ['#1d1512', '#2b1d16', '#3b2618', '#6b4a2c'], TOP = ['#e35d4f', '#f0a53a', '#3f8fc0', '#5aa65a', '#f3f0e6', '#8b6bb5', '#e58fae', '#33566f', '#d8c08a', '#2f9c95'], LEG = ['#2f3f5c', '#4b4a48', '#7a5c40', '#23282f', '#8c8a80', '#556b45'];
const MAX = 90;
export class People {
  constructor(scene) {
    const parts = [], add = (g, part, limb = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1)); g.setAttribute('limb', new THREE.Float32BufferAttribute(new Float32Array(n).fill(limb), 1)); parts.push(g); };
    const cap = (r, l, x, y, z) => new THREE.CapsuleGeometry(r, l, 4, 10).translate(x, y, z);
    add(new THREE.SphereGeometry(.135, 18, 14).scale(.92, 1.08, .98).translate(0, 1.5, .01), 0); add(new THREE.SphereGeometry(.03, 8, 6).translate(0, 1.48, .145), 0); add(cap(.05, .08, 0, 1.36, 0), 0);
    for (const s of [1, -1]) add(new THREE.SphereGeometry(.017, 6, 5).translate(s * .05, 1.52, .13), 3);
    add(new THREE.SphereGeometry(.15, 18, 12, 0, 7, 0, 1.75).scale(.96, 1.05, 1.02).rotateX(-.42).translate(0, 1.52, -.012), 3);
    { const t = cap(.155, .3, 0, 1.1, 0).scale(1.05, 1, .72); add(t, 1); add(cap(.14, .06, 0, .84, 0).scale(1.02, 1, .76), 2); }
    for (const s of [1, -1]) { add(cap(.05, .16, s * .205, 1.2, 0).rotateZ(0), 1, s * 2); add(cap(.04, .3, s * .215, .98, .01), 0, s * 2); add(cap(.075, .58, s * .085, .46, 0), 2, s); add(new THREE.SphereGeometry(.07, 10, 8).scale(.85, .6, 1.5).translate(s * .085, .045, .035), 5, s); }
    { const h = new THREE.ConeGeometry(.31, .2, 26, 3, true); add(h.translate(0, 1.69, 0), 4); const u = new THREE.ConeGeometry(.305, .19, 26, 1, true).scale(-1, 1, 1); add(u.translate(0, 1.685, 0), 4); }
    const geo = mergeGeometries(parts); this.at = {}; for (const k of ['aA', 'cTop', 'cLeg', 'cSkin', 'cHair']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * (k === 'aA' ? 4 : 3)), k === 'aA' ? 4 : 3); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); this.at[k] = a; }
    const head = 'attribute float part,limb; attribute vec4 aA; attribute vec3 cTop,cLeg,cSkin,cHair; varying vec3 vC;\n', body = `
      { float sw = sin(aA.x*5.2)*aA.y; float a = abs(limb)<.5 ? 0. : (abs(limb)<1.5 ? limb*sw*.62 : -sign(limb)*sw*.5); float py = abs(limb)<1.5 ? .86 : 1.3; vec3 q=transformed; q.y-=py; transformed.yz = vec2(q.y*cos(a)-q.z*sin(a)+py, q.y*sin(a)+q.z*cos(a)); transformed.y += abs(cos(aA.x*5.2))*aA.y*.035;
        if(part>3.5&&part<4.5&&aA.z<.5) transformed=vec3(0.,1.5,0.); if(part>1.5&&part<2.5&&aA.w>.5&&position.y<.86){ transformed.x*=1.+(.86-position.y)*.5; } }`;
    const mat = new THREE.MeshStandardMaterial({ roughness: .78 });
    mat.onBeforeCompile = s => { s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + body + '\nvC = part<.5?cSkin:part<1.5?cTop:part<2.5?cLeg:part<3.5?cHair:part<4.5?vec3(.80,.62,.34)*(.82+.18*sin(position.y*220.)):vec3(.09,.07,.06);'); s.fragmentShader = 'varying vec3 vC;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb*=vC;'); };
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dep.onBeforeCompile = s => { s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + body); };
    this.m = new THREE.InstancedMesh(geo, mat, MAX); this.m.customDepthMaterial = dep; this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.count = 0; scene.add(this.m); this.looks = new Map(); this.D = new THREE.Object3D();
  }
  look(p) { let l = this.looks.get(p.id); if (!l) { reseed(p.look.seed * 97 + 5); l = { top: lin(p.look.staff ? '#3e8e4a' : pick(TOP)), leg: lin(p.look.staff ? '#3b3a33' : pick(LEG)), skin: lin(pick(SKIN)), hair: lin(pick(HAIR)), size: p.look.kid ? .66 : .96 + rnd() * .12, wide: rnd() < .35 ? 1 : 0 }; this.looks.set(p.id, l); } return l; }
  update(list) {
    const n = Math.min(list.length, MAX), D = this.D, A = this.at; if (this.looks.size > 400) this.looks.clear();
    for (let i = 0; i < n; i++) { const p = list[i], l = this.look(p); p.sw = (p.sw || 0) + ((p.moving ? 1 : 0) - (p.sw || 0)) * .15; D.position.set(p.x, .03, p.z); D.rotation.y = p.h; D.scale.setScalar(l.size); D.updateMatrix(); this.m.setMatrixAt(i, D.matrix); A.aA.setXYZW(i, p.step / l.size * .62, p.sw, p.look.hat, l.wide); A.cTop.setXYZ(i, l.top.r, l.top.g, l.top.b); A.cLeg.setXYZ(i, l.leg.r, l.leg.g, l.leg.b); A.cSkin.setXYZ(i, l.skin.r, l.skin.g, l.skin.b); A.cHair.setXYZ(i, l.hair.r, l.hair.g, l.hair.b); }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = true; for (const k in A) A[k].needsUpdate = true;
  }
}
