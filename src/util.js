import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
export { THREE, mergeGeometries };

let seed = 7;
export const reseed = n => { seed = (Math.floor(n) * 7919 + 13) % 2147483646 + 1; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const R = (a, b) => a + (b - a) * rnd();
export const pick = a => a[Math.floor(rnd() * a.length)];
export const uni = { time: { value: 0 }, wind: { value: 1 } };

// Load the photo textures (Poly Haven, CC0)
const loader = new THREE.TextureLoader();
export const tex = {};
export const loadTextures = (names, step) => Promise.all(names.map(async n => {
  const t = await loader.loadAsync(`./assets/tex/${n}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (!n.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace;
  tex[n] = t; step();
}));

// Paint a texture on a canvas
export function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export const lin = hex => new THREE.Color(hex);

// Many copies of one shape. items: [{p:[x,y,z], r:[x,y,z], s:number|[x,y,z], c:color}]
const D = new THREE.Object3D();
export function many(geo, mat, items, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    D.position.set(...it.p); D.rotation.set(...(it.r || [0, 0, 0]));
    Array.isArray(it.s) ? D.scale.set(...it.s) : D.scale.setScalar(it.s ?? 1);
    D.updateMatrix(); m.setMatrixAt(i, D.matrix);
    if (it.c) m.setColorAt(i, it.c);
  });
  m.castShadow = cast; m.receiveShadow = receive;
  m.computeBoundingSphere();
  return m;
}

// Take the texture coordinates from the world position, so copies do not all look the same
export function worldUV(mat, scale = 0.4) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      { vec4 wp = vec4(position,1.); vec3 wn = normal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix*wp; wn = mat3(instanceMatrix)*wn;
        #endif
        wp = modelMatrix*wp; wn = abs(mat3(modelMatrix)*wn);
        vec2 w = wn.y>max(wn.x,wn.z) ? wp.xz : (wn.x>wn.z ? wp.zy : wp.xy);
        w *= ${scale.toFixed(3)};
        #ifdef USE_MAP
          vMapUv = w;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = w;
        #endif
      }`);
  };
  mat.customProgramCacheKey = () => 'wuv' + scale;
  return mat;
}

// Rocks: blend the picture from three sides so it never stretches
export function rockMat(mat, scale = 0.5) {
  mat.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vP3,vN3;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\n#ifdef USE_INSTANCING\nvP3=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; vN3=mat3(instanceMatrix)*normal;\n#else\nvP3=(modelMatrix*vec4(position,1.)).xyz; vN3=normal;\n#endif\n');
    s.fragmentShader = 'varying vec3 vP3,vN3;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec3 bw=pow(abs(normalize(vN3)),vec3(4.)); bw/=bw.x+bw.y+bw.z; vec3 q3=vP3*${scale.toFixed(3)};
      diffuseColor.rgb*=texture2D(map,q3.zy).rgb*bw.x+texture2D(map,q3.xz).rgb*bw.y+texture2D(map,q3.xy).rgb*bw.z;`);
  };
  return mat;
}

// Plants: they sway, are lit softly on both sides, and glow a little against the sun.
export function plantMat(opts, { sway = 0.05, glow = 0.35 } = {}) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75, vertexColors: true, ...opts });
  m.onBeforeCompile = s => {
    s.uniforms.uT = uni.time; s.uniforms.uW = uni.wind;
    s.vertexShader = 'uniform float uT,uW;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o = vec3(0.);
        #ifdef USE_INSTANCING
          o = instanceMatrix[3].xyz;
        #endif
        float a = uT*1.7 + o.x*.35 + o.z*.27, b = uT*4.1 + position.x*2.3 + position.z*3.1 + o.x;
        float k = ${sway.toFixed(3)}*uW*max(position.y,0.);
        transformed.x += k*(sin(a)+.5+.35*sin(b));
        transformed.z += k*(cos(a*.8)*.6+.35*cos(b*1.1)); }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          { float th = pow(max(dot(-directionalLights[0].direction, normalize(vViewPosition)),0.),3.);
            reflectedLight.directDiffuse += diffuseColor.rgb*directLight.color*th*${glow.toFixed(2)}; }
        #endif`);
  };
  m.customProgramCacheKey = () => 'plant' + sway + '_' + glow;
  return m;
}

// A geometry built from quads or triangles
export class Builder {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(...u); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  tri(a, b, c) { this.i.push(a, b, c); }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
}
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Smooth noise used to spread plants in patches
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
}
