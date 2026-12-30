// Khung hình: bầu trời, nắng theo giờ, bóng đổ, hậu kỳ, camera và mức đồ họa.
import { THREE, V, uni } from './util.js';
import { M } from './build.js';
const C = h => new THREE.Color(h), lerp = (a, b, k) => a + (b - a) * k, clamp = THREE.MathUtils.clamp;
// giờ, độ sáng nắng, màu nắng, trời trên, chân trời, mặt đất, quầng, sương, ánh sáng nền, đèn, độ phơi sáng
const DAY = [
  [0, 1.9, 0x9db9ff, 0x0d1838, 0x2b426c, 0x141d16, 0x000000, 0x22334a, 2.3, 4, 1.55], [4.9, 1.7, 0x9db9ff, 0x142148, 0x3c5078, 0x182018, 0x000000, 0x2c3c52, 2.3, 4, 1.55],
  [5.6, .25, 0xffb27c, 0x4a6499, 0xe8a987, 0x4b4a35, 0x6b3a20, 0xb79a88, .85, 2.2, 1.12], [6.6, 2.7, 0xffcf96, 0x5b8cc6, 0xf3d3a6, 0x5f673e, 0x8a5a2c, 0xc9c29a, .95, .5, 1], [8.5, 3.7, 0xfff0d2, 0x4f8fd0, 0xbfe0f2, 0x6d7a45, 0x6b5a38, 0xb4cd9c, 1.05, .25, .98],
  [12, 3.9, 0xfff6e2, 0x4589d2, 0xc3e3f4, 0x6d7a45, 0x5a5038, 0xb6d09f, 1.08, .25, .96], [15.2, 3.9, 0xffe6bb, 0x4f8ccb, 0xd3e0e2, 0x6d7a45, 0x7a5a34, 0xc0cd9a, 1.02, .3, .98], [17.2, 4.2, 0xffb066, 0x5577ae, 0xffcf9e, 0x6b5a38, 0xb0602a, 0xe0b98a, .9, 1.6, .98],
  [18.4, 1.7, 0xffa676, 0x4d5f98, 0xf0b08c, 0x5a5244, 0x8a3c1c, 0xb0907e, 1.35, 3, 1.3], [19, .3, 0xc8b4e0, 0x33427a, 0x8f7898, 0x363c36, 0x000000, 0x4e4a62, 1.1, 4, 1.35], [20, 1.9, 0x9db9ff, 0x0d1838, 0x2b426c, 0x141d16, 0x000000, 0x22334a, 2.3, 4, 1.55], [24, 1.9, 0x9db9ff, 0x0d1838, 0x2b426c, 0x141d16, 0x000000, 0x22334a, 2.3, 4, 1.55],
].map(k => k.map((v, i) => i >= 2 && i <= 7 ? C(v) : v));
export const Q = [{ px: 1, sh: 1024, ao: false, g: .3 }, { px: 1.25, sh: 2048, ao: false, g: .6 }, { px: 1.75, sh: 4096, ao: true, g: 1 }];

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xb9cf9d, 60, 165); this.cam = new THREE.PerspectiveCamera(34, 1, 1, 260);
    const u = this.skyU = { top: { value: C(0) }, low: { value: C(0) }, gnd: { value: C(0) }, sun: { value: V(0, 1, 0) }, glow: { value: C(0) }, night: { value: 0 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 top,low,gnd,sun,glow; uniform float night;
      void main(){ vec3 n=normalize(d); vec3 c=n.y>0.?mix(low,top,pow(n.y,.55)):mix(low,gnd,min(1.,-n.y*5.)); c+=glow*pow(max(dot(n,sun),0.),24.); vec3 q=floor(n*140.); float s=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5); c+=night*step(.9975,s)*step(.05,n.y)*.8; gl_FragColor=vec4(c,1.); }` })); this.scene.add(this.sky);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .035; this.scene.add(this.sun, this.sun.target);
    this.pm = new THREE.PMREMGenerator(r); this.skyScene = new THREE.Scene(); this.envAt = -9; this.dir = V(-.6, .8, .4);
    this.at = V(0, 0, 10); this.dist = 46; this.yaw = 0; this.want = { x: 0, z: 10, d: 46, yaw: 0 }; this.q = 2; this.build();
  }
  build() { // hậu kỳ: bóng tiếp xúc mềm, chỉnh màu
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const vs = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', cam = this.cam;
    const pass = m => { const s = new THREE.Scene(), o = new THREE.Mesh(tri, m); o.frustumCulled = false; s.add(o); return s; };
    this.aoM = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { tD: { value: null }, pi: { value: cam.projectionMatrixInverse }, pj: { value: cam.projectionMatrix } }, fragmentShader: `varying vec2 vUv; uniform highp sampler2D tD; uniform mat4 pi,pj;
      vec3 P(vec2 u){ vec4 p=pi*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=P(vUv); if(-p.z>110.){ gl_FragColor=vec4(1.); return; } vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float r=.75, a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, o=0.; vec2 k=vec2(pj[0][0],pj[1][1])*r/(-p.z)*.5;
        for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., t=a+float(i)*2.4; vec3 v=P(vUv+vec2(cos(t),sin(t))*k*f)-p; float d=length(v); o+=max(dot(v/d,n)-.12,0.)*smoothstep(r*1.6,r*.3,d); }
        gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.6,0.,1.)),1.); }` });
    this.outM = new THREE.ShaderMaterial({ vertexShader: vs, depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tA: { value: null }, px: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 vUv; uniform sampler2D tC,tA; uniform vec2 px;
      void main(){ vec3 c=texture2D(tC,vUv).rgb; float a=0.; for(int x=0;x<4;x++) for(int y=0;y<4;y++) a+=texture2D(tA,vUv+(vec2(float(x),float(y))-1.5)*px).r; a/=16.;
        c*=mix(vec3(.30,.27,.34),vec3(1.),a); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        vec3 g=gl_FragColor.rgb; float l=dot(g,vec3(.25,.65,.1)); g=mix(vec3(l),g,1.1); g=mix(g*vec3(.97,.99,1.04),g*vec3(1.04,1.01,.95),smoothstep(0.,.6,l)); vec2 q=vUv-.5; g*=1.-dot(q,q)*.36; gl_FragColor.rgb=g;
        #include <colorspace_fragment>
      }` }); this.aoS = pass(this.aoM); this.outS = pass(this.outM);
  }
  setTime(h, force) {
    let i = 0; while (DAY[i + 1][0] <= h && i < DAY.length - 2) i++; const a = DAY[i], b = DAY[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), c = (j, to) => to.copy(a[j]).lerp(b[j], k), n = j => lerp(a[j], b[j], k), day = h > 5.6 && h < 19, u = this.skyU;
    if (day) { const t = clamp((h - 5.2) / 13.8, 0, 1) * Math.PI; this.dir.set(-Math.cos(t) * .95, .2 + Math.sin(t) * .8, .42).normalize(); } else this.dir.set(.42, .8, -.25).normalize();
    this.sun.intensity = n(1); c(2, this.sun.color); c(3, u.top.value); c(4, u.low.value); c(5, u.gnd.value); c(6, u.glow.value); c(7, this.scene.fog.color); this.scene.environmentIntensity = n(8); const l = n(9); this.lamp = l; M.glow.emissiveIntensity = l * .8; if (M.glow2) M.glow2.emissiveIntensity = l * .8; this.r.toneMappingExposure = n(10); u.sun.value.copy(this.dir); u.night.value = clamp((l - 3) * 1, 0, 1);
    if (force || Math.abs(h - this.envAt) > (this.q ? .3 : .8)) { this.envAt = h; this.skyScene.add(this.sky); const s = u.night.value, p = this.sky.position.clone(); u.night.value = 0; this.sky.position.set(0, 0, 0); const old = this.env; this.env = this.pm.fromScene(this.skyScene, 0, 1, 400); this.scene.environment = this.env.texture; old?.dispose(); u.night.value = s; this.sky.position.copy(p); this.scene.add(this.sky); }
  }
  size() { const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, Q[this.q].px); this.r.setPixelRatio(k); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 46 : 34; this.cam.updateProjectionMatrix(); this.rt?.dispose(); this.rt?.depthTexture?.dispose(); this.ao?.dispose(); this.rt = this.ao = null; if (Q[this.q].ao) { const W = Math.floor(w * k), H = Math.floor(h * k); this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.ao = new THREE.WebGLRenderTarget(W >> 1, H >> 1); this.outM.uniforms.px.value.set(2 / W, 2 / H); } }
  quality(q) { this.q = q; const s = this.sun.shadow; s.mapSize.set(Q[q].sh, Q[q].sh); s.map?.dispose(); s.map = null; this.size(); }
  // camera nghiêng dần xuống khi lại gần
  // cine: đoạn phim mở đầu. Các mốc [giây, vị trí máy, điểm nhìn], đi mượt qua từng mốc rồi dừng đúng góc chơi
  film(done) { Object.assign(this.want, { x: 0, z: 4, d: 42, yaw: 0 }); this.camera(0); const e = this.cam.position.toArray(), a = this.at.toArray(); this.cine = { t: 0, done, len: 9.5, keys: [[0, [17, 5.6, 65], [-3, 2, 27]], [2.4, [7.2, 4.4, 52], [-1, 2.4, 25]], [3.8, [1.6, 3.1, 44], [-.2, 2.5, 24]], [5.2, [.2, 2.6, 37.5], [0, 2.5, 22]], [6.6, [.2, 6.2, 34.6], [0, 1.6, 14]], [9.5, e, a]] }; this.camera(0); }
  cut() { const c = this.cine; if (!c) return; this.cine = null; this.camera(0); c.done(); }
  play(dt) {
    const c = this.cine, K = c.keys, cam = this.cam; c.t += dt; if (c.t >= c.len) { this.cut(); return true; } let i = 0; while (K[i + 1][0] <= c.t) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], s = (c.t - a[0]) / h, S = s * s, U = S * s;
    const slope = (n, j, q) => n === 0 || n === K.length - 1 ? 0 : (K[n + 1][j][q] - K[n - 1][j][q]) / (K[n + 1][0] - K[n - 1][0]), at = j => [0, 1, 2].map(q => (2 * U - 3 * S + 1) * a[j][q] + (U - 2 * S + s) * h * slope(i, j, q) + (3 * S - 2 * U) * b[j][q] + (U - S) * h * slope(i + 1, j, q));
    cam.position.set(...at(1)); this.at.set(...at(2)); cam.lookAt(this.at); cam.updateMatrixWorld(); this.sky.position.copy(cam.position); return true;
  }
  camera(dt) {
    if (this.cine && this.play(dt)) return this.shade();
    const w = this.want; w.d = clamp(w.d, 9, 92); w.x = clamp(w.x, -46, 46); w.z = clamp(w.z, -44, 46); const k = dt ? 1 - Math.exp(-dt * 11) : 1; this.at.x += (w.x - this.at.x) * k; this.at.z += (w.z - this.at.z) * k; this.dist += (w.d - this.dist) * k; this.yaw += (w.yaw - this.yaw) * k;
    const p = lerp(.4, .9, clamp((this.dist - 9) / 50, 0, 1) ** .7), c = this.cam, h = Math.cos(p) * this.dist; this.at.y = lerp(1, 0, clamp((this.dist - 9) / 30, 0, 1)); c.position.set(this.at.x + Math.sin(this.yaw) * h, this.at.y + Math.sin(p) * this.dist, this.at.z + Math.cos(this.yaw) * h); c.lookAt(this.at); c.updateMatrixWorld(); this.sky.position.copy(c.position); this.scene.fog.near = this.dist + 22; this.scene.fog.far = this.dist + 130; this.shade();
  }
  shade() {
    // vùng bóng đổ đi theo camera, nhảy theo từng điểm ảnh để bóng không rung
    const s = clamp(this.dist * .8, 16, 62), sc = this.sun.shadow.camera; if (Math.abs(sc.right - s) > .5) { Object.assign(sc, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 190 }); sc.updateProjectionMatrix(); } const q = this.sun.target.position, st = sc.right * 2 / this.sun.shadow.mapSize.x * 8; q.set(Math.round(this.at.x / st) * st, 0, Math.round((this.at.z - this.dist * .1) / st) * st); this.sun.position.copy(q).addScaledVector(this.dir, 90); this.sun.target.updateMatrixWorld();
  }
  draw() { const r = this.r; if (this.rt) { r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(this.ao); this.aoM.uniforms.tD.value = this.rt.depthTexture; r.render(this.aoS, this.quad); r.setRenderTarget(null); this.outM.uniforms.tC.value = this.rt.texture; this.outM.uniforms.tA.value = this.ao.texture; r.render(this.outS, this.quad); } else r.render(this.scene, this.cam); }
  // chụp ảnh nhỏ cho thẻ xây dựng
  thumbs(jobs) {
    const S = 168, r = this.r, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 200), sun = new THREE.DirectionalLight(0xfff0d8, 3.4), out = {}; sun.position.set(-3, 5, 4); sc.add(sun); sc.environment = this.env.texture; sc.environmentIntensity = 1.25; r.setPixelRatio(1); r.setSize(S, S, false); const col = C(0), al = r.getClearAlpha(); r.getClearColor(col); r.setClearColor(0xdfe8c4, 1);
    for (const [id, make] of jobs) { const o = make(); sc.add(o); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), c = b.getCenter(V()), s = b.getSize(V()), R = s.length() / 2; const d = R / Math.sin(cam.fov * Math.PI / 360) * .84; cam.position.copy(c).add(V(.62, .42, .82).normalize().multiplyScalar(d)); cam.near = d * .1; cam.far = d * 4; cam.updateProjectionMatrix(); cam.lookAt(c); r.render(sc, cam); const k = document.createElement('canvas'); k.width = k.height = S; k.getContext('2d').drawImage(r.domElement, 0, 0); out[id] = k.toDataURL('image/jpeg', .85); sc.remove(o); }
    r.setClearColor(col, al); return out;
  }
  ray(x, y) { const r = this.rc ||= new THREE.Raycaster(); r.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, this.cam); return r.ray; }
  ground(x, y) { const r = this.ray(x, y); if (r.direction.y > -.01) return null; const t = -r.origin.y / r.direction.y; return [r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t]; }
  screen(x, y, z) { const v = this.tmp ||= V(); v.set(x, y, z).project(this.cam); return v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.15 ? [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] : null; }
}
