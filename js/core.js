'use strict';
/* ============================================================
 * core.js —— 渲染器 / 材质 / 方块建模器 / 音效 / 粒子 / 贴花
 * ============================================================ */
const TAU = Math.PI * 2;
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shade(c, f) {
  const r = clamp(((c >> 16) & 255) * f, 0, 255) | 0, g = clamp(((c >> 8) & 255) * f, 0, 255) | 0, b = clamp((c & 255) * f, 0, 255) | 0;
  return (r << 16) | (g << 8) | b;
}
function mixc(a, b, t) {
  const r = lerp((a >> 16) & 255, (b >> 16) & 255, t) | 0, g = lerp((a >> 8) & 255, (b >> 8) & 255, t) | 0, bl = lerp(a & 255, b & 255, t) | 0;
  return (r << 16) | (g << 8) | bl;
}

const ROOM = { x0: -20, x1: 20, z0: -14, z1: 14, h: 3.4 };
// 触屏手机/平板（主指针为粗指针）。网址加 ?mobile 可在电脑上强制启用移动端布局
const IS_MOBILE = /[?&]mobile/.test(location.search) ||
  (typeof navigator !== 'undefined' && (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

/* ---------------- 渲染器 ---------------- */
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, IS_MOBILE ? 1.25 : 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc9f5);
scene.fog = new THREE.Fog(0xb8dcf8, 70, 260);
const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.08, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xffffff, 0x9c958c, 0.64);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dd, 0.44);
sun.position.set(5, 22, 7);
sun.target.position.set(0, 0, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(IS_MOBILE ? 2048 : 4096, IS_MOBILE ? 2048 : 4096);
sun.shadow.camera.left = -25; sun.shadow.camera.right = 25;
sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
sun.shadow.camera.near = 2; sun.shadow.camera.far = 40;
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xdfe9ff, 0.18);
fill.position.set(-12, 5, -9);
scene.add(fill);

// 爆炸闪光用的点光源（常驻场景，避免重新编译着色器）
const flashLights = [];
for (let i = 0; i < 3; i++) {
  const pl = new THREE.PointLight(0xffb060, 0, 16, 1.6);
  pl.userData.t = 0;
  scene.add(pl); flashLights.push(pl);
}
function flashLight(x, y, z, color, intensity, dur) {
  let best = flashLights[0];
  for (const l of flashLights) if (l.userData.t < best.userData.t) best = l;
  best.position.set(x, y, z); best.color.setHex(color);
  best.userData.t = dur; best.userData.d = dur; best.userData.i = intensity; best.intensity = intensity;
}
function updateFlashLights(dt) {
  for (const l of flashLights) {
    if (l.userData.t > 0) { l.userData.t -= dt; l.intensity = l.userData.t > 0 ? l.userData.i * (l.userData.t / l.userData.d) : 0; }
  }
}

/* ---------------- 像素噪声材质 ---------------- */
function patchMaterial(mat) {
  mat.extensions = { derivatives: true }; // WebGL1 回退时 fwidth 需要
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aEmis;
varying float vEmis;
varying vec3 vTexP;
varying vec3 vTexN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vEmis = aEmis;
#ifdef USE_INSTANCING
  vec3 isc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vTexP = position * isc;
#else
  vTexP = position;
#endif
vTexN = normal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vEmis;
varying vec3 vTexP;
varying vec3 vTexN;
float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 tp = floor((vTexP - vTexN * 0.004) * 16.0 + 0.0005);
  float nz = hash3(tp);
  float fw = (fwidth(vTexP.x) + fwidth(vTexP.y) + fwidth(vTexP.z)) * 16.0;
  diffuseColor.rgb *= 1.0 + (0.18 * nz - 0.09) * clamp(1.5 - fw, 0.0, 1.0);
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vEmis;`);
  };
  return mat;
}
const MAT = {
  solid: patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true })),
  vm: patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true })), // 第一人称手持模型专用（独立灯光环境）
  glass: patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false })),
  instSolid: patchMaterial(new THREE.MeshLambertMaterial({ color: 0xffffff })),
  instGlass: patchMaterial(new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false })),
};

/* ---------------- 方块建模器 ---------------- */
class MB {
  constructor() { this.p = []; }
  // 以 (cx, cz) 为水平中心、y0 为底面，尺寸 w×h×d
  b(cx, y0, cz, w, h, d, c, o) {
    const p = { x: cx, y: y0 + h / 2, z: cz, w, h, d, c, e: 0, g: 0, deco: 0 };
    if (o) Object.assign(p, o);
    this.p.push(p);
    return p;
  }
  // 细节件（破坏时变成小碎屑）
  d(cx, y0, cz, w, h, d, c, e) { return this.b(cx, y0, cz, w, h, d, c, { deco: 1, e: e || 0 }); }
  // 玻璃件
  g(cx, y0, cz, w, h, d, c) { return this.b(cx, y0, cz, w, h, d, c, { g: 1, m: 'glass' }); }
}

const _FACES = [
  [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
  [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
  [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
];
const CHAR_COLOR = 0x191817;
// 把一组方块合并为一个几何体。alive: 可选的存活掩码；char: 烧焦程度 0..1
function buildGeo(parts, alive, char, wantGlass) {
  let n = 0;
  for (let i = 0; i < parts.length; i++) if ((!alive || alive[i]) && (!!parts[i].g === wantGlass)) n++;
  if (!n) return null;
  const pos = new Float32Array(n * 72), nor = new Float32Array(n * 72), col = new Float32Array(n * 72), emi = new Float32Array(n * 24);
  const idx = n * 24 > 65535 ? new Uint32Array(n * 36) : new Uint16Array(n * 36);
  let k = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if ((alive && !alive[i]) || (!!p.g !== wantGlass)) continue;
    let c = p.c;
    if (char > 0) c = mixc(c, CHAR_COLOR, char * 0.85);
    const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
    const hx = p.w / 2, hy = p.h / 2, hz = p.d / 2;
    const e = char > 0 ? p.e * (1 - char) : p.e;
    for (let f = 0; f < 6; f++) {
      const N = _FACES[f][0], V = _FACES[f][1];
      const vb = k * 24 + f * 4;
      for (let v = 0; v < 4; v++) {
        const o = (vb + v) * 3;
        pos[o] = p.x + V[v][0] * hx; pos[o + 1] = p.y + V[v][1] * hy; pos[o + 2] = p.z + V[v][2] * hz;
        nor[o] = N[0]; nor[o + 1] = N[1]; nor[o + 2] = N[2];
        col[o] = r; col[o + 1] = g; col[o + 2] = b;
        emi[vb + v] = e;
      }
      const io = k * 36 + f * 6;
      idx[io] = vb; idx[io + 1] = vb + 1; idx[io + 2] = vb + 2; idx[io + 3] = vb; idx[io + 4] = vb + 2; idx[io + 5] = vb + 3;
    }
    k++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aEmis', new THREE.BufferAttribute(emi, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}
// 由方块列表生成网格（含玻璃子网格）
function buildMesh(parts, alive, char) {
  const gs = buildGeo(parts, alive, char || 0, false), gg = buildGeo(parts, alive, char || 0, true);
  const mesh = new THREE.Mesh(gs || new THREE.BufferGeometry(), MAT.solid);
  mesh.castShadow = true; mesh.receiveShadow = true;
  if (gg) {
    const gm = new THREE.Mesh(gg, MAT.glass);
    gm.renderOrder = 2;
    mesh.add(gm); mesh.userData.glass = gm;
  }
  return mesh;
}
function disposeMesh(mesh) {
  if (!mesh) return;
  if (mesh.parent) mesh.parent.remove(mesh);
  if (mesh.userData.ownGeo !== false) {
    mesh.geometry.dispose();
    if (mesh.userData.glass) mesh.userData.glass.geometry.dispose();
  }
}

/* ---------------- 音效（WebAudio 合成） ---------------- */
const SFX = (() => {
  let ctx = null, master = null, noiseBuf = null, lastT = 0, burst = 0;
  const loops = {};
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function budget() {
    if (!ctx) return false;
    const t = ctx.currentTime;
    if (t - lastT > 0.06) { lastT = t; burst = 0; }
    return ++burst <= 7;
  }
  function noise(dur, freq, q, gain, type, f2) {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = rand(0.8, 1.25);
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 0.8;
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, rand(0, 0.4)); src.stop(t + dur + 0.02);
  }
  function tone(freq, dur, type, gain, f2) {
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  const S = {
    wood(v) { noise(0.16, 900, 1.2, 0.5 * v, 'bandpass', 300); tone(rand(150, 210), 0.09, 'triangle', 0.35 * v, 70); },
    metal(v) { tone(rand(700, 1300), 0.3, 'square', 0.07 * v, 500); tone(rand(1900, 2600), 0.22, 'sine', 0.1 * v); noise(0.07, 3200, 1, 0.3 * v, 'highpass'); },
    glass(v) { noise(0.32, 5200, 0.8, 0.45 * v, 'highpass'); tone(rand(2300, 3900), 0.16, 'sine', 0.12 * v); tone(rand(3200, 5200), 0.24, 'sine', 0.08 * v); },
    plastic(v) { noise(0.1, 1900, 2, 0.45 * v, 'bandpass', 700); tone(rand(300, 420), 0.05, 'square', 0.1 * v, 140); },
    fabric(v) { noise(0.14, 420, 0.7, 0.6 * v, 'lowpass'); },
    paper(v) { noise(0.12, 2600, 0.6, 0.3 * v, 'bandpass'); },
    plant(v) { noise(0.16, 1500, 0.6, 0.3 * v, 'bandpass', 500); },
    ceramic(v) { noise(0.18, 4200, 1.2, 0.4 * v, 'highpass'); tone(rand(1500, 2100), 0.12, 'triangle', 0.14 * v); },
    elec(v) { noise(0.12, 2400, 1.5, 0.4 * v, 'bandpass', 900); tone(rand(90, 130), 0.16, 'sawtooth', 0.14 * v, 50); },
    stone(v) { noise(0.12, 650, 1, 0.55 * v, 'lowpass', 180); },
    zap() { tone(rand(1300, 2100), 0.2, 'sawtooth', 0.11, 110); noise(0.16, 6200, 3, 0.22, 'bandpass'); },
    crash(v) { noise(0.42, 1500, 0.5, 0.6 * v, 'lowpass', 180); tone(95, 0.22, 'triangle', 0.3 * v, 38); },
    swing() { noise(0.2, 500, 1.4, 0.24, 'bandpass', 2000); },
    punch() { noise(0.09, 300, 1, 0.5, 'lowpass'); },
    pistol() { noise(0.14, 2600, 0.7, 0.75, 'lowpass', 280); tone(190, 0.1, 'square', 0.24, 55); },
    shotgun() { noise(0.34, 1900, 0.5, 1.0, 'lowpass', 140); tone(120, 0.24, 'sawtooth', 0.32, 38); },
    minigun() { noise(0.07, 3100, 0.8, 0.5, 'lowpass', 500); tone(240, 0.05, 'square', 0.15, 90); },
    rocket() { noise(0.55, 700, 0.7, 0.5, 'bandpass', 2400); tone(170, 0.3, 'sawtooth', 0.14, 60); },
    boom(v) { noise(1.1, 950, 0.4, 1.3 * v, 'lowpass', 45); tone(88, 0.75, 'sine', 0.85 * v, 24); noise(0.22, 4200, 0.5, 0.45 * v, 'highpass'); },
    throw_() { noise(0.2, 800, 1, 0.26, 'bandpass', 2300); },
    grab() { tone(420, 0.07, 'triangle', 0.13, 660); },
    click() { tone(880, 0.04, 'square', 0.05); },
    step() { noise(0.06, 260, 1, 0.13, 'lowpass'); },
    bounce() { tone(360, 0.05, 'triangle', 0.16, 190); },
    gas() { noise(0.9, 5200, 0.5, 0.5, 'highpass'); },
    water() { noise(0.45, 1300, 0.8, 0.4, 'bandpass', 380); },
    cash() { tone(1320, 0.08, 'square', 0.07); tone(1760, 0.16, 'square', 0.07); },
    hole() { tone(60, 2.8, 'sawtooth', 0.26, 240); noise(2.8, 200, 2, 0.4, 'bandpass', 2000); },
    cheer() { tone(523, 0.14, 'square', 0.08); setTimeout(() => ctx && tone(659, 0.14, 'square', 0.08), 130); setTimeout(() => ctx && tone(784, 0.3, 'square', 0.08), 260); },
  };
  function play(name, vol, dist) {
    if (!ctx || !S[name]) return;
    if (!budget()) return;
    let v = vol === undefined ? 1 : vol;
    if (dist !== undefined) v *= clamp(1.25 - dist / 30, 0.15, 1);
    try { S[name](v); } catch (e) { /* ignore */ }
  }
  // 持续音（电锯 / 喷火器 / 机枪转动）
  function loop(name, on) {
    if (!ctx) return;
    let L = loops[name];
    if (on && !L) {
      L = loops[name] = { g: ctx.createGain(), nodes: [] };
      L.g.gain.value = 0; L.g.connect(master);
      if (name === 'saw') {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 86;
        const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 131;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 27; const lg = ctx.createGain(); lg.gain.value = 22;
        lfo.connect(lg); lg.connect(o.frequency);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500;
        o.connect(f); o2.connect(f); f.connect(L.g);
        o.start(); o2.start(); lfo.start(); L.nodes.push(o, o2, lfo); L.vol = 0.22;
      } else if (name === 'flame') {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.4;
        s.connect(f); f.connect(L.g); s.start(); L.nodes.push(s); L.vol = 0.5;
      } else if (name === 'spin') {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 180;
        o.connect(L.g); o.start(); L.nodes.push(o); L.vol = 0.08;
      }
    }
    if (L) L.g.gain.setTargetAtTime(on ? L.vol : 0, ctx.currentTime, 0.05);
  }
  return { init, play, loop, get ready() { return !!ctx; } };
})();

/* ---------------- 体素粒子 ---------------- */
const PCAP = 3000;
const particles = {
  n: 0,
  x: new Float32Array(PCAP), y: new Float32Array(PCAP), z: new Float32Array(PCAP),
  vx: new Float32Array(PCAP), vy: new Float32Array(PCAP), vz: new Float32Array(PCAP),
  life: new Float32Array(PCAP), max: new Float32Array(PCAP), size: new Float32Array(PCAP), grow: new Float32Array(PCAP),
  grav: new Float32Array(PCAP), drag: new Float32Array(PCAP), mode: new Uint8Array(PCAP),
  r: new Float32Array(PCAP), g: new Float32Array(PCAP), b: new Float32Array(PCAP),
  mesh: null,
};
{
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), PCAP);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PCAP * 3), 3);
  m.count = 0; m.frustumCulled = false; m.renderOrder = 1;
  scene.add(m); particles.mesh = m;
}
// mode: 0 固定颜色  1 火焰渐变  2 烟(先大后小)
function addParticle(x, y, z, vx, vy, vz, life, size, color, grav, drag, mode, grow) {
  const P = particles;
  let i = P.n;
  if (i >= PCAP) i = (Math.random() * PCAP) | 0; else P.n++;
  P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
  P.life[i] = life; P.max[i] = life; P.size[i] = size; P.grow[i] = grow || 0;
  P.grav[i] = grav === undefined ? 9.8 : grav; P.drag[i] = drag || 0; P.mode[i] = mode || 0;
  P.r[i] = ((color >> 16) & 255) / 255; P.g[i] = ((color >> 8) & 255) / 255; P.b[i] = (color & 255) / 255;
}
function updateParticles(dt) {
  const P = particles, arr = P.mesh.instanceMatrix.array, col = P.mesh.instanceColor.array;
  for (let i = 0; i < P.n; i++) {
    P.life[i] -= dt;
    if (P.life[i] <= 0) {
      const l = --P.n;
      if (i !== l) {
        P.x[i] = P.x[l]; P.y[i] = P.y[l]; P.z[i] = P.z[l]; P.vx[i] = P.vx[l]; P.vy[i] = P.vy[l]; P.vz[i] = P.vz[l];
        P.life[i] = P.life[l]; P.max[i] = P.max[l]; P.size[i] = P.size[l]; P.grow[i] = P.grow[l];
        P.grav[i] = P.grav[l]; P.drag[i] = P.drag[l]; P.mode[i] = P.mode[l]; P.r[i] = P.r[l]; P.g[i] = P.g[l]; P.b[i] = P.b[l];
      }
      i--; continue;
    }
    const dr = Math.max(0, 1 - P.drag[i] * dt);
    P.vx[i] *= dr; P.vy[i] = P.vy[i] * dr - P.grav[i] * dt; P.vz[i] *= dr;
    P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
    if (P.y[i] < 0.02 && P.grav[i] > 0 && Math.abs(P.x[i]) < 20.3 && Math.abs(P.z[i]) < 14.3) { P.y[i] = 0.02; P.vy[i] *= -0.3; P.vx[i] *= 0.6; P.vz[i] *= 0.6; }
    const t = P.life[i] / P.max[i];
    let s = P.size[i];
    if (P.mode[i] === 2) { s = (P.size[i] + P.grow[i] * (1 - t)) * Math.min(1, t * 3.5); }
    else s = s * (0.25 + 0.75 * t) + P.grow[i] * (1 - t);
    const o = i * 16;
    arr[o] = s; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
    arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
    arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = s; arr[o + 11] = 0;
    arr[o + 12] = P.x[i]; arr[o + 13] = P.y[i]; arr[o + 14] = P.z[i]; arr[o + 15] = 1;
    const c = i * 3;
    if (P.mode[i] === 1) { // 白黄 -> 橙 -> 暗红
      col[c] = 1; col[c + 1] = clamp(t * 1.5 - 0.15, 0.08, 1); col[c + 2] = clamp(t * 2.4 - 1.5, 0, 1);
      if (t < 0.25) { col[c] = 0.3 + t * 2.8; }
    } else { col[c] = P.r[i]; col[c + 1] = P.g[i]; col[c + 2] = P.b[i]; }
  }
  P.mesh.count = P.n;
  P.mesh.instanceMatrix.needsUpdate = true;
  P.mesh.instanceColor.needsUpdate = true;
}
const FX = {
  sparks(x, y, z, n, spd) {
    for (let i = 0; i < n; i++) {
      const s = spd || 5;
      addParticle(x, y, z, rand(-s, s), rand(-s * 0.3, s), rand(-s, s), rand(0.2, 0.6), rand(0.02, 0.045), Math.random() < 0.5 ? 0xfff2a0 : 0xffb030, 12, 0.5);
    }
  },
  dust(x, y, z, n, color, spd) {
    for (let i = 0; i < n; i++) {
      const s = spd || 1.5;
      addParticle(x, y, z, rand(-s, s), rand(0, s), rand(-s, s), rand(0.4, 0.9), rand(0.05, 0.12), color, 1.5, 2.5);
    }
  },
  smoke(x, y, z, n, spread, dark) {
    for (let i = 0; i < n; i++) {
      const g = dark ? rand(0.12, 0.3) : rand(0.45, 0.7); const c = ((g * 255) << 16) | ((g * 255) << 8) | (g * 255);
      addParticle(x + rand(-spread, spread), y + rand(-spread, spread) * 0.5, z + rand(-spread, spread), rand(-0.6, 0.6), rand(0.6, 2.2), rand(-0.6, 0.6), rand(0.8, 1.9), rand(0.12, 0.22), c, -0.4, 0.9, 2, rand(0.2, 0.45));
    }
  },
  fire(x, y, z, n, spread, spd) {
    for (let i = 0; i < n; i++) {
      const s = spd || 1;
      addParticle(x + rand(-spread, spread), y + rand(-spread, spread) * 0.5, z + rand(-spread, spread), rand(-s, s), rand(0.5, 2.5) * s, rand(-s, s), rand(0.3, 0.75), rand(0.08, 0.2), 0xffa020, -3.5, 1.2, 1);
    }
  },
  water(x, y, z, n) {
    for (let i = 0; i < n; i++) addParticle(x + rand(-0.1, 0.1), y + rand(-0.1, 0.2), z + rand(-0.1, 0.1), rand(-3, 3), rand(1, 5.5), rand(-3, 3), rand(0.6, 1.3), rand(0.04, 0.09), Math.random() < 0.3 ? 0xbfe6ff : 0x4aa8f0, 11, 0.2);
  },
  gas(x, y, z, n) {
    for (let i = 0; i < n; i++) addParticle(x, y, z, rand(-6, 6), rand(-1, 5), rand(-6, 6), rand(0.7, 1.8), rand(0.14, 0.3), 0xf4f7fa, -0.2, 2.6, 2, rand(0.2, 0.5));
  },
  explosion(x, y, z, R) {
    addParticle(x, y, z, 0, 0, 0, 0.09, R * 0.9, 0xfff6d0, 0, 0, 0, 0);
    for (let i = 0; i < 46; i++) {
      const a = rand(TAU), e = rand(-0.4, 1.4), s = rand(2, 9) * (R / 4.5);
      addParticle(x, y, z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s, Math.sin(a) * Math.cos(e) * s, rand(0.35, 0.8), rand(0.2, 0.5), 0xffa020, -1.5, 2.2, 1);
    }
    FX.sparks(x, y, z, 30, 11);
    FX.smoke(x, y + 0.4, z, 24, R * 0.35, true);
  },
};

/* ---------------- 贴花（弹孔 / 焦痕） ---------------- */
const DCAP = 1400;
const decals = { i: 0, n: 0, mesh: null, m4: new THREE.Matrix4(), c: new THREE.Color() };
{
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), DCAP);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DCAP * 3), 3);
  m.count = 0; m.frustumCulled = false;
  scene.add(m); decals.mesh = m;
}
function addDecal(x, y, z, nx, ny, nz, size, color) {
  const D = decals, i = D.i; D.i = (D.i + 1) % DCAP; D.n = Math.min(DCAP, D.n + 1);
  const t = 0.012;
  const sx = Math.abs(nx) > 0.5 ? t : size, sy = Math.abs(ny) > 0.5 ? t : size, sz = Math.abs(nz) > 0.5 ? t : size;
  const e = D.m4.elements;
  e[0] = sx; e[1] = 0; e[2] = 0; e[3] = 0; e[4] = 0; e[5] = sy; e[6] = 0; e[7] = 0; e[8] = 0; e[9] = 0; e[10] = sz; e[11] = 0;
  e[12] = x + nx * 0.004; e[13] = y + ny * 0.004; e[14] = z + nz * 0.004; e[15] = 1;
  D.mesh.setMatrixAt(i, D.m4); D.mesh.setColorAt(i, D.c.setHex(color));
  D.mesh.count = D.n; D.mesh.instanceMatrix.needsUpdate = true; D.mesh.instanceColor.needsUpdate = true;
}
function scorch(x, z, R) {
  for (let i = 0; i < 36; i++) {
    const a = rand(TAU), d = Math.sqrt(Math.random()) * R * 0.75;
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (Math.abs(px) > 19.9 || Math.abs(pz) > 13.9) continue;
    const g = (rand(18, 46) | 0);
    addDecal(px, 0.002 + i * 0.0005, pz, 0, 1, 0, rand(0.2, 0.7) * (1.2 - d / R), (g << 16) | (g << 8) | g);
  }
}
function clearDecals() { decals.i = 0; decals.n = 0; decals.mesh.count = 0; }
