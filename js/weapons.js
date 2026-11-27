'use strict';
/* ============================================================
 * weapons.js —— 武器模型 / 第一人称手臂 / 攻击逻辑 / 投射物
 * 武器模型约定：握把在原点，枪口/锤头朝 -z
 * ============================================================ */
const vmScene = new THREE.Scene();
const vmCam = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.01, 10);
vmScene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 0.85));
{ const l = new THREE.DirectionalLight(0xffffff, 0.55); l.position.set(-1, 2, 1.5); vmScene.add(l); }
const vmRoot = new THREE.Group(); vmScene.add(vmRoot);

function wm(fn) {
  const m = new MB();
  fn((x, y, z, w, h, d, col, e) => m.b(x, y - h / 2, z, w, h, d, col, e ? { e } : undefined));
  return buildGeo(m.p, null, 0, false);
}
const WOODC = 0xc9a070, STEEL = 0xb4bcc4, GUN = 0x2a2c31, GUN2 = 0x3c4047;
const GEO = {
  arm: wm((c) => { c(0, -0.01, 0.02, 0.075, 0.085, 0.1, C.skin); c(0, -0.012, 0.09, 0.098, 0.102, 0.04, 0xffffff); c(0, -0.012, 0.32, 0.092, 0.096, 0.44, 0xe9edf2); }),
  fistHand: wm((c) => { c(0, 0, -0.03, 0.085, 0.09, 0.09, C.skin); c(0, 0.012, -0.08, 0.08, 0.05, 0.02, shade(C.skin, 0.92)); }),
  leg: wm((c) => { c(0, 0, -0.2, 0.13, 0.14, 0.55, 0x2c3440); c(0, 0.03, -0.52, 0.14, 0.22, 0.12, 0x1a1a1c); c(0, -0.07, -0.585, 0.14, 0.03, 0.02, 0x555555); }),
  bat: wm((c) => { c(0, 0, 0.13, 0.05, 0.05, 0.03, WOODC); c(0, 0, 0, 0.036, 0.036, 0.24, 0x222222); c(0, 0, -0.27, 0.046, 0.046, 0.3, WOODC); c(0, 0, -0.6, 0.066, 0.066, 0.36, WOODC); c(0, 0, -0.83, 0.076, 0.076, 0.1, shade(WOODC, 1.08)); c(0, 0, -0.5, 0.068, 0.068, 0.03, C.red); }),
  axe: wm((c) => {
    c(0, 0, -0.26, 0.034, 0.046, 0.86, 0xe0b040); c(0, 0, 0.14, 0.04, 0.052, 0.08, C.black);
    c(0, -0.05, -0.64, 0.032, 0.2, 0.13, C.red); c(0, -0.16, -0.64, 0.02, 0.05, 0.17, STEEL); c(0, 0.07, -0.64, 0.026, 0.07, 0.05, C.red); c(0, 0.115, -0.64, 0.016, 0.03, 0.03, STEEL);
  }),
  sledge: wm((c) => { c(0, 0, -0.3, 0.04, 0.04, 0.92, 0x8a5c38); c(0, 0, 0.13, 0.046, 0.046, 0.1, C.black); c(0, 0, -0.8, 0.11, 0.26, 0.13, 0x6f767e); c(0, 0.135, -0.8, 0.12, 0.02, 0.14, 0x9aa1a8); c(0, -0.135, -0.8, 0.12, 0.02, 0.14, 0x9aa1a8); c(0, 0, -0.8, 0.115, 0.05, 0.135, 0x4b4e55); }),
  saw: wm((c) => {
    c(0, 0.02, -0.02, 0.14, 0.16, 0.26, 0xee7a1a); c(0, 0.02, 0.12, 0.1, 0.1, 0.06, GUN);
    c(0, 0.14, -0.04, 0.03, 0.03, 0.3, GUN); c(0, 0.115, -0.18, 0.03, 0.05, 0.03, GUN); c(0, 0.115, 0.1, 0.03, 0.05, 0.03, GUN);
    c(0.075, 0.03, -0.03, 0.012, 0.09, 0.12, 0xf7f7f0); c(0, 0.0, -0.46, 0.02, 0.075, 0.58, STEEL);
    for (let i = 0; i < 13; i++) { c(0, 0.043, -0.2 - i * 0.045, 0.026, 0.014, 0.026, 0x33363c); c(0, -0.043, -0.2 - i * 0.045, 0.026, 0.014, 0.026, 0x33363c); }
    c(0, 0, -0.76, 0.026, 0.06, 0.02, 0x33363c);
  }),
  pistol: wm((c) => { c(0, 0.045, -0.07, 0.034, 0.044, 0.21, GUN2); c(0, 0.045, -0.18, 0.02, 0.02, 0.012, 0x111111); c(0, -0.035, 0.015, 0.03, 0.12, 0.05, GUN); c(0, 0.012, -0.04, 0.02, 0.03, 0.06, GUN); c(0, 0.072, 0.02, 0.012, 0.012, 0.014, 0x111111); c(0, 0.072, -0.16, 0.008, 0.012, 0.01, 0xff4030, 1); c(0.018, 0.045, -0.05, 0.004, 0.02, 0.08, 0x55585e); }),
  shotgun: wm((c) => {
    c(0, 0.045, -0.4, 0.034, 0.034, 0.62, GUN2); c(0, 0.012, -0.34, 0.03, 0.03, 0.46, GUN); c(0, 0.012, -0.38, 0.05, 0.046, 0.17, 0x8a5c38);
    c(0, 0.03, -0.02, 0.046, 0.075, 0.24, GUN); c(0, 0.0, 0.24, 0.04, 0.07, 0.3, 0x8a5c38); c(0, -0.04, 0.37, 0.042, 0.11, 0.05, 0x6f4528); c(0, -0.04, 0.05, 0.028, 0.08, 0.04, 0x8a5c38);
    c(0, 0.066, -0.7, 0.01, 0.014, 0.012, 0xffb030, 1);
  }),
  minigun: wm((c) => {
    c(0, 0, 0.0, 0.15, 0.15, 0.26, GUN2); c(0, 0, -0.16, 0.12, 0.12, 0.06, 0x55585e); c(0, 0, -0.72, 0.125, 0.125, 0.03, 0x55585e); c(0, 0, -0.45, 0.115, 0.115, 0.025, 0x55585e);
    c(0, 0.11, -0.02, 0.03, 0.03, 0.2, GUN); c(0, 0.09, -0.11, 0.03, 0.04, 0.03, GUN); c(0, 0.09, 0.07, 0.03, 0.04, 0.03, GUN);
    c(-0.12, -0.04, 0.02, 0.1, 0.15, 0.2, 0x4a6a3a); c(-0.12, 0.04, 0.02, 0.08, 0.012, 0.16, 0xd0a030); c(0, -0.11, 0.06, 0.035, 0.09, 0.05, GUN);
  }),
  minigunSpin: wm((c) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c(Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.46, 0.022, 0.022, 0.58, i % 2 ? 0x8a9098 : 0x6a7078); } c(0, 0, -0.46, 0.03, 0.03, 0.56, 0x33363c); }),
  rocket: wm((c) => {
    c(0, 0.05, -0.12, 0.115, 0.115, 0.92, 0x5a6a3a); c(0, 0.05, -0.6, 0.135, 0.135, 0.06, 0x4a5830); c(0, 0.05, 0.36, 0.145, 0.145, 0.08, 0x4a5830);
    c(0, -0.04, -0.05, 0.03, 0.1, 0.045, GUN); c(0, -0.04, -0.3, 0.03, 0.09, 0.04, GUN); c(-0.07, 0.12, -0.2, 0.02, 0.06, 0.07, GUN); c(0, 0.05, -0.2, 0.118, 0.03, 0.14, 0xd0a030);
  }),
  rocketTip: wm((c) => { c(0, 0.05, -0.65, 0.075, 0.075, 0.1, 0xd13b30); c(0, 0.05, -0.71, 0.045, 0.045, 0.05, 0xf1f0ec); }),
  rocketProj: wm((c) => { c(0, 0, 0, 0.08, 0.08, 0.36, 0xe8e8e4); c(0, 0, -0.22, 0.06, 0.06, 0.1, 0xd13b30); c(0, 0, -0.29, 0.03, 0.03, 0.05, 0xd13b30); c(0, 0, 0.16, 0.18, 0.02, 0.08, 0x5a6a3a); c(0, 0, 0.16, 0.02, 0.18, 0.08, 0x5a6a3a); c(0, 0, 0.2, 0.05, 0.05, 0.03, 0xffb030, 1); }),
  grenade: wm((c) => {
    c(0, 0, 0, 0.085, 0.1, 0.085, 0x4a6a3a); c(0, 0, 0, 0.09, 0.02, 0.09, 0x3a5530); c(0, 0, 0, 0.09, 0.1, 0.02, 0x3a5530); c(0, 0, 0, 0.02, 0.1, 0.09, 0x3a5530);
    c(0, 0.065, 0, 0.04, 0.03, 0.04, 0x8a9098); c(0.03, 0.04, 0, 0.014, 0.08, 0.024, 0x8a9098); c(-0.035, 0.075, 0, 0.03, 0.03, 0.008, 0xd0a030);
  }),
  flame: wm((c) => {
    c(0, 0.03, -0.25, 0.05, 0.05, 0.62, 0x8a9098); c(0, 0.03, -0.58, 0.075, 0.075, 0.09, 0x4b4e55); c(0, 0.03, -0.635, 0.03, 0.03, 0.02, 0x60b8ff, 1);
    c(0, -0.065, -0.12, 0.1, 0.1, 0.26, 0xd13b30); c(0, -0.065, -0.265, 0.07, 0.07, 0.03, 0xd0a030); c(0, -0.04, 0.03, 0.03, 0.1, 0.045, GUN); c(0, -0.03, -0.36, 0.03, 0.08, 0.04, GUN);
    c(0, 0.03, 0.1, 0.06, 0.06, 0.08, GUN); c(0.035, -0.02, -0.02, 0.014, 0.014, 0.2, 0x222222);
  }),
  hole: wm((c) => {
    c(0, 0, 0, 0.11, 0.11, 0.11, 0x1a1028); c(0, 0, 0, 0.116, 0.028, 0.116, 0xd040ff, 1); c(0, 0, 0, 0.028, 0.116, 0.116, 0x40e0ff, 1); c(0, 0, 0, 0.116, 0.116, 0.028, 0xd040ff, 1);
    c(0, 0.07, 0, 0.03, 0.03, 0.03, 0x8a9098);
  }),
};

const WEAPONS = [
  { id: 'fist', name: '拳头', key: '1', type: 'melee', anim: 'punch', dmg: 20, reach: 2.3, rad: 0.35, force: 30, viol: 0.2, cd: 0.3, hitAt: 0.3, snd: 'punch', shake: 0.12, pose: { p: [0.24, -0.19, -0.46], r: [0.22, 0.25, 0] }, geo: GEO.fistHand, desc: '最原始的愤怒' },
  { id: 'bat', name: '棒球棍', key: '2', type: 'melee', anim: 'swing', dmg: 55, reach: 2.9, rad: 0.6, force: 85, viol: 0.38, cd: 0.46, hitAt: 0.42, snd: 'swing', shake: 0.22, pose: { p: [0.36, -0.3, -0.52], r: [0.9, -0.1, -0.2] }, geo: GEO.bat, desc: '挥就完事了' },
  { id: 'axe', name: '消防斧', key: '3', type: 'melee', anim: 'swing', dmg: 110, reach: 2.9, rad: 0.5, force: 70, viol: 0.55, cd: 0.6, hitAt: 0.42, snd: 'swing', shake: 0.28, pose: { p: [0.36, -0.33, -0.55], r: [0.8, -0.1, -0.2] }, geo: GEO.axe, desc: '劈开一切 KPI' },
  { id: 'sledge', name: '大锤', key: '4', type: 'melee', anim: 'swing', dmg: 230, reach: 3.1, rad: 1.25, force: 320, viol: 0.75, cd: 0.9, hitAt: 0.45, snd: 'swing', shake: 0.6, pose: { p: [0.36, -0.36, -0.58], r: [0.82, -0.1, -0.2] }, geo: GEO.sledge, desc: '八十！八十！' },
  { id: 'saw', name: '电锯', key: '5', type: 'saw', anim: 'saw', dmg: 26, reach: 2.5, force: 8, viol: 0.6, cd: 0, pose: { p: [0.2, -0.24, -0.42], r: [0.1, 0.12, 0] }, geo: GEO.saw, desc: '按住不放，持续切割' },
  { id: 'pistol', name: '手枪', key: '6', type: 'gun', anim: 'recoil', dmg: 38, pellets: 1, spread: 0.008, force: 16, viol: 0.3, cd: 0.2, kick: 1, snd: 'pistol', shake: 0.08, muzzle: [0, 0.045, -0.22], pose: { p: [0.19, -0.2, -0.46], r: [0, 0.03, 0] }, geo: GEO.pistol, desc: '点射' },
  { id: 'shotgun', name: '霰弹枪', key: '7', type: 'gun', anim: 'recoil', dmg: 20, pellets: 11, spread: 0.075, force: 18, viol: 0.5, cd: 0.75, kick: 2.2, snd: 'shotgun', shake: 0.3, muzzle: [0, 0.045, -0.74], pose: { p: [0.2, -0.21, -0.36], r: [0, 0.03, 0] }, geo: GEO.shotgun, desc: '一枪一片' },
  { id: 'minigun', name: '加特林', key: '8', type: 'minigun', anim: 'recoil', dmg: 17, pellets: 1, spread: 0.032, force: 10, viol: 0.35, cd: 0.045, kick: 0.35, snd: 'minigun', shake: 0.07, muzzle: [0, 0, -0.76], pose: { p: [0.2, -0.3, -0.34], r: [0, 0.04, 0] }, geo: GEO.minigun, spinGeo: GEO.minigunSpin, desc: '按住预热后倾泻火力' },
  { id: 'rocket', name: '火箭筒', key: '9', type: 'rocket', anim: 'recoil', cd: 1.0, kick: 3, shake: 0.3, muzzle: [0, 0.05, -0.7], pose: { p: [0.24, -0.2, -0.3], r: [0, 0.05, 0] }, geo: GEO.rocket, tipGeo: GEO.rocketTip, desc: '范围爆炸' },
  { id: 'grenade', name: '手雷', key: '0', type: 'throw', anim: 'throw', cd: 0.75, pose: { p: [0.24, -0.19, -0.44], r: [0.1, 0.2, 0] }, geo: GEO.grenade, withHand: true, desc: '2 秒后爆炸，会弹跳' },
  { id: 'flame', name: '喷火器', key: '-', type: 'flame', anim: 'saw', cd: 0, muzzle: [0, 0.03, -0.66], pose: { p: [0.2, -0.23, -0.4], r: [0.02, 0.06, 0] }, geo: GEO.flame, desc: '点燃可燃物，火势会蔓延' },
  { id: 'hole', name: '黑洞炸弹', key: '=', type: 'throw', anim: 'throw', cd: 2.2, pose: { p: [0.24, -0.19, -0.44], r: [0.1, 0.2, 0] }, geo: GEO.hole, withHand: true, desc: '吞噬周围一切，然后炸开' },
];
const wp = { cur: 1, cd: 0, anim: 1, animDur: 0.3, hitDone: true, recoil: 0, spin: 0, spinAng: 0, tick: 0, flash: 0, hide: 0, kick: 1, kickHit: true, raise: 0, sawOn: false, flameOn: false, hitMark: 0 };
const input = { fire: false, firePressed: false };
const aim = { o: new THREE.Vector3(), d: new THREE.Vector3(0, 0, -1), r: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 1, 0) };
let held = null, heldYaw = 0;
const projectiles = [], holes = [];
const _mz = new THREE.Vector3(), _d = new THREE.Vector3();

// 组装第一人称模型
const flashMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0 });
const flashGeo = new THREE.BoxGeometry(1, 1, 1);
for (const W of WEAPONS) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(W.geo, MAT.vm); g.add(mesh); W.mesh = mesh;
  if (W.spinGeo) { W.spinMesh = new THREE.Mesh(W.spinGeo, MAT.vm); g.add(W.spinMesh); }
  if (W.tipGeo) { W.tipMesh = new THREE.Mesh(W.tipGeo, MAT.vm); g.add(W.tipMesh); }
  // 握持点（武器局部坐标）：手臂每帧从这里指向屏幕右下方的“肩膀”
  W.hand = W.type === 'melee' ? [0, 0, 0.02] : W.withHand ? [0, -0.06, 0.02] : [0, -0.06, 0.03];
  if (W.muzzle) {
    const f = new THREE.Mesh(flashGeo, flashMat); f.position.set(W.muzzle[0], W.muzzle[1], W.muzzle[2] - 0.06); f.visible = false; g.add(f); W.flash = f;
  }
  g.visible = false; vmRoot.add(g); W.vm = g;
}
const vmArm = new THREE.Mesh(GEO.arm, MAT.vm); vmRoot.add(vmArm);
const legMesh = new THREE.Mesh(GEO.leg, MAT.vm); legMesh.visible = false; vmRoot.add(legMesh);

function muzzleWorld(out) {
  if (game.third) return out.set(player.x, player.y + 1.32, player.z).addScaledVector(aim.d, 0.7).addScaledVector(aim.r, 0.3);
  return out.copy(aim.o).addScaledVector(aim.d, 0.8).addScaledVector(aim.r, 0.2).addScaledVector(aim.u, -0.15);
}
function tracer(a, bx, by, bz) {
  const dx = bx - a.x, dy = by - a.y, dz = bz - a.z, L = Math.hypot(dx, dy, dz);
  for (let t = 0.8 + Math.random(); t < L; t += 1.7) addParticle(a.x + dx / L * t, a.y + dy / L * t, a.z + dz / L * t, 0, 0, 0, 0.055, 0.04, 0xffe9a0, 0, 0);
}
function shake(a) { player.trauma = Math.min(1, player.trauma + a); }

function selectWeapon(i) {
  i = ((i % WEAPONS.length) + WEAPONS.length) % WEAPONS.length;
  if (i === wp.cur) return;
  wp.cur = i; wp.raise = 0; wp.anim = 1; wp.hitDone = true; wp.spin = 0; wp.cd = Math.max(wp.cd, 0.15);
  SFX.play('click');
  if (UI) UI.weapon(i);
}

/* ---------------- 各类攻击 ---------------- */
function meleeHit(W) {
  const o = aim.o, d = aim.d;
  let h = raycast(o.x, o.y, o.z, d.x, d.y, d.z, W.reach), hd = d;
  if (!h) {
    for (const [sx, sy] of [[0.14, 0], [-0.14, 0], [0, -0.14], [0, 0.12], [0.25, -0.08], [-0.25, -0.08]]) {
      _d.copy(d).addScaledVector(aim.r, sx).addScaledVector(aim.u, sy).normalize();
      h = raycast(o.x, o.y, o.z, _d.x, _d.y, _d.z, W.reach);
      if (h) { hd = _d; break; }
    }
  }
  if (!h) return;
  shake(W.shake); wp.hitMark = 0.15;
  if (h.arch) {
    SFX.play('stone', 0.8); FX.dust(h.x, h.y, h.z, 6, 0xcfcac0, 2);
    if (W.dmg > 50) addDecal(h.x, h.y, h.z, h.nx, h.ny, h.nz, W.rad * 0.5, 0x2a2a2a);
  } else applyHit(h, W.dmg, hd.x, hd.y * 0.6, hd.z, W.force, W.viol);
  blast(h.x, h.y, h.z, W.rad, W.dmg * 0.55, W.force * 0.6, W.viol, { noFx: true, exclude: h.obj });
  if (W.id === 'sledge') { FX.dust(h.x, h.y, h.z, 16, 0xbdb8ae, 3.5); SFX.play('crash', 0.8); }
}
function fireGun(W) {
  wp.cd = W.cd; wp.recoil += W.kick; wp.flash = 0.05; SFX.play(W.snd); shake(W.shake);
  muzzleWorld(_mz); flashLight(_mz.x, _mz.y, _mz.z, 0xffd080, 1.2, 0.07);
  const o = aim.o;
  for (let i = 0; i < W.pellets; i++) {
    const sx = (Math.random() + Math.random() - 1) * W.spread, sy = (Math.random() + Math.random() - 1) * W.spread;
    _d.copy(aim.d).addScaledVector(aim.r, sx).addScaledVector(aim.u, sy).normalize();
    const h = raycast(o.x, o.y, o.z, _d.x, _d.y, _d.z, 160);
    if (!h) { tracer(_mz, o.x + _d.x * 70, o.y + _d.y * 70, o.z + _d.z * 70); continue; }
    tracer(_mz, h.x, h.y, h.z);
    if (h.arch) { addDecal(h.x, h.y, h.z, h.nx, h.ny, h.nz, rand(0.05, 0.09), 0x1c1c1c); FX.dust(h.x, h.y, h.z, 3, 0xcfcac0, 1.6); FX.sparks(h.x, h.y, h.z, 2, 3); }
    else { applyHit(h, W.dmg, _d.x, _d.y, _d.z, W.force, W.viol); wp.hitMark = 0.1; }
  }
  for (let i = 0; i < (W.id === 'shotgun' ? 2 : 1); i++) addParticle(_mz.x - aim.d.x * 0.5, _mz.y, _mz.z - aim.d.z * 0.5, aim.r.x * 2 + rand(-0.5, 0.5), 2.5, aim.r.z * 2 + rand(-0.5, 0.5), 0.9, 0.035, W.id === 'shotgun' ? 0xd13b30 : 0xd9b040, 12, 0.3);
}
function sawTick(W) {
  const o = aim.o, d = aim.d;
  const h = raycast(o.x, o.y, o.z, d.x, d.y, d.z, W.reach);
  if (!h) return;
  shake(0.05); wp.hitMark = 0.1;
  if (h.arch) { FX.sparks(h.x, h.y, h.z, 4, 5); if (Math.random() < 0.3) addDecal(h.x, h.y, h.z, h.nx, h.ny, h.nz, 0.08, 0x2a2a2a); return; }
  FX.sparks(h.x, h.y, h.z, 2, 4);
  applyHit(h, W.dmg, d.x, d.y, d.z, W.force, W.viol);
}
let _flameT = 0;
function flameTick(W, dt) {
  muzzleWorld(_mz);
  for (let i = 0; i < 4; i++) {
    const s = 13 + rand(-2, 2);
    addParticle(_mz.x, _mz.y, _mz.z, aim.d.x * s + rand(-1.3, 1.3), aim.d.y * s + rand(-1.3, 1.3), aim.d.z * s + rand(-1.3, 1.3), rand(0.3, 0.55), rand(0.07, 0.14), 0xffa020, -3, 1.4, 1, 0.3);
  }
  if (Math.random() < 0.3) flashLight(_mz.x + aim.d.x * 2, _mz.y + aim.d.y * 2, _mz.z + aim.d.z * 2, 0xff8030, 1.4, 0.15);
  _flameT -= dt;
  if (_flameT > 0) return;
  _flameT = 0.1;
  const o = aim.o, d = aim.d, RANGE = 7;
  for (let i = 0; i < objects.length; i++) {
    const q = objects[i];
    if (q.dead || q.state === 'held') continue;
    objCenter(q, _t3c);
    let cx = _t3c[0], cy = _t3c[1], cz = _t3c[2];
    if (q.state === 'static') { // 取视线上离碰撞盒最近的点
      const c = q.col, t = clamp((cx - o.x) * d.x + (cy - o.y) * d.y + (cz - o.z) * d.z, 0, RANGE);
      cx = clamp(o.x + d.x * t, c.minx, c.maxx); cy = clamp(o.y + d.y * t, c.miny, c.maxy); cz = clamp(o.z + d.z * t, c.minz, c.maxz);
    }
    const vx = cx - o.x, vy = cy - o.y, vz = cz - o.z, dist = Math.hypot(vx, vy, vz);
    if (dist > RANGE || dist < 0.01) continue;
    const cs = (vx * d.x + vy * d.y + vz * d.z) / dist;
    if (cs < 0.94 && dist > 1.2) continue;
    if (cs < 0.6) continue;
    const h = raycast(o.x, o.y, o.z, vx / dist, vy / dist, vz / dist, dist + 0.3, true);
    if (h && h.obj !== q && h.t < dist - 0.4) continue;
    ignite(q, 3.5);
    damageObject(q, 7, cx, cy, cz, d.x, 0.3, d.z, 0, 0.25, { quiet: true, noLoose: true });
  }
  for (const pool of pools) {
    const L = pool.list;
    for (let i = 0; i < L.length; i++) {
      const b = L[i], vx = b.x - o.x, vy = b.y - o.y, vz = b.z - o.z, dist = Math.hypot(vx, vy, vz);
      if (dist > RANGE || dist < 0.3 || (vx * d.x + vy * d.y + vz * d.z) / dist < 0.95) continue;
      if (!b.charred) { b.charred = 1; b.c = mixc(b.c, CHAR_COLOR, 0.6); writeColor(b, pool); }
      if (b.flutter) { removeBody(b); i--; FX.fire(b.x, b.y, b.z, 2, 0.05, 0.5); }
    }
  }
  const fh = raycast(o.x, o.y, o.z, d.x, d.y, d.z, RANGE, true);
  if (fh && fh.arch && Math.random() < 0.5) { const g = rand(20, 50) | 0; addDecal(fh.x + rand(-0.3, 0.3) * (1 - Math.abs(fh.nx)), fh.y + rand(-0.3, 0.3) * (1 - Math.abs(fh.ny)), fh.z + rand(-0.3, 0.3) * (1 - Math.abs(fh.nz)), fh.nx, fh.ny, fh.nz, rand(0.15, 0.4), (g << 16) | (g << 8) | g); }
}
function spawnProjectile(type, geo, speed, up) {
  muzzleWorld(_mz);
  // 防止从墙里发射
  const o = aim.o; _d.subVectors(_mz, o); const L = _d.length(); _d.multiplyScalar(1 / L);
  const blk = raycast(o.x, o.y, o.z, _d.x, _d.y, _d.z, L, true);
  if (blk) _mz.copy(o).addScaledVector(aim.d, 0.3);
  const mesh = new THREE.Mesh(geo, MAT.solid); mesh.castShadow = true; scene.add(mesh);
  const p = { type, mesh, x: _mz.x, y: _mz.y, z: _mz.z, vx: aim.d.x * speed, vy: aim.d.y * speed + up, vz: aim.d.z * speed, life: 6, fuse: 2, spin: rand(4, 9) };
  projectiles.push(p);
  return p;
}
function fireRocket(W) {
  wp.cd = W.cd; wp.recoil += W.kick; wp.flash = 0.08; wp.hide = 0.6; SFX.play('rocket'); shake(W.shake);
  const p = spawnProjectile('rocket', GEO.rocketProj, 36, 0);
  p.mesh.lookAt(p.x - aim.d.x, p.y - aim.d.y, p.z - aim.d.z);
  muzzleWorld(_mz); FX.smoke(_mz.x - aim.d.x * 1.4, _mz.y, _mz.z - aim.d.z * 1.4, 8, 0.2, false);
}
function throwBomb(W) {
  wp.cd = W.cd; wp.anim = 0; wp.animDur = 0.4; wp.hitDone = true; wp.hide = W.cd * 0.75; SFX.play('throw_');
  const p = spawnProjectile(W.id, W.geo, W.id === 'hole' ? 13 : 15, 3.2);
  p.fuse = W.id === 'hole' ? 1.5 : 2.0;
}
function explodeRocket(x, y, z) { blast(x, y, z, 5.0, 320, 540, 0.95); }

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    const sp = Math.hypot(p.vx, p.vy, p.vz);
    let done = false;
    if (p.type === 'rocket') {
      const dx = p.vx / sp, dy = p.vy / sp, dz = p.vz / sp;
      const h = raycast(p.x, p.y, p.z, dx, dy, dz, sp * dt + 0.25);
      if (h) { explodeRocket(h.x - dx * 0.2, h.y - dy * 0.2, h.z - dz * 0.2); done = true; }
      else if (p.life <= 0 || Math.abs(p.x) > 120 || Math.abs(p.z) > 120 || p.y < -50) { explodeRocket(p.x, p.y, p.z); done = true; }
      else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        FX.fire(p.x - dx * 0.3, p.y - dy * 0.3, p.z - dz * 0.3, 2, 0.04, 0.6);
        if (Math.random() < 0.7) FX.smoke(p.x - dx * 0.5, p.y - dy * 0.5, p.z - dz * 0.5, 1, 0.05, false);
      }
    } else {
      p.vy -= 17 * dt;
      if (sp > 0.05) {
        const dx = p.vx / sp, dy = p.vy / sp, dz = p.vz / sp;
        const h = raycast(p.x, p.y, p.z, dx, dy, dz, sp * dt + 0.07, true);
        if (h) {
          if (h.obj && sp > 5) damageObject(h.obj, 10, h.x, h.y, h.z, dx, dy, dz, 6, 0.2);
          const vn = p.vx * h.nx + p.vy * h.ny + p.vz * h.nz;
          if (vn < 0) { p.vx -= 1.45 * vn * h.nx; p.vy -= 1.45 * vn * h.ny; p.vz -= 1.45 * vn * h.nz; p.vx *= 0.72; p.vy *= 0.72; p.vz *= 0.72; }
          p.x = h.x + h.nx * 0.08; p.y = h.y + h.ny * 0.08; p.z = h.z + h.nz * 0.08;
          if (sp > 2) SFX.play('bounce', 0.7);
          p.spin *= 0.6;
          if (p.type === 'hole') p.fuse = Math.min(p.fuse, 0.3);
        } else { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      }
      if (p.y < 0.06 && inRoom(p.x, p.z)) { p.y = 0.06; if (p.vy < 0) p.vy *= -0.4; p.vx *= 0.9; p.vz *= 0.9; }
      p.mesh.rotation.x += p.spin * dt; p.mesh.rotation.z += p.spin * 0.7 * dt;
      p.fuse -= dt;
      if (p.type === 'grenade' && Math.random() < 0.3) addParticle(p.x, p.y + 0.06, p.z, rand(-0.3, 0.3), 1, rand(-0.3, 0.3), 0.3, 0.03, 0xff5030, -1, 1);
      if (p.fuse <= 0 || p.y < -40) {
        done = true;
        if (p.y > -40) { if (p.type === 'grenade') blast(p.x, p.y + 0.15, p.z, 4.8, 280, 480, 0.9); else startHole(p.x, Math.max(p.y, 1.15), p.z); }
      }
    }
    if (done) { scene.remove(p.mesh); projectiles.splice(i, 1); }
    else p.mesh.position.set(p.x, p.y, p.z);
  }
}

/* ---------------- 黑洞 ---------------- */
const holeGeo = new THREE.BoxGeometry(1, 1, 1), holeMat = new THREE.MeshBasicMaterial({ color: 0x05020a });
function startHole(x, y, z) {
  if (inRoom(x, z)) y = Math.min(y, ROOM.h - 1);
  const mesh = new THREE.Mesh(holeGeo, holeMat); mesh.position.set(x, y, z); scene.add(mesh);
  holes.push({ x, y, z, t: 0, dur: 3.6, mesh, lt: 0 });
  SFX.play('hole', 1);
}
function pull(b, H, dt) {
  let dx = H.x - b.x, dy = H.y - b.y, dz = H.z - b.z; const d = Math.hypot(dx, dy, dz) + 0.001;
  dx /= d; dy /= d; dz /= d;
  const a = Math.min(75, 110 / (0.5 + d)) * dt;
  b.vx += dx * a - dz * a * 0.45; b.vy += dy * a + GRAV * dt * 0.9; b.vz += dz * a + dx * a * 0.45;
  const k = 1 - 1.4 * dt; b.vx *= k; b.vy *= k; b.vz *= k;
  b.sleep = false; b.rest = 0;
  return d;
}
function updateHoles(dt) {
  for (let i = holes.length - 1; i >= 0; i--) {
    const H = holes[i], R = 8;
    H.t += dt;
    const k = Math.min(1, H.t / 0.5), s = 0.5 + 0.35 * k + Math.sin(H.t * 20) * 0.05;
    H.mesh.scale.setScalar(s); H.mesh.rotation.x += dt * 5; H.mesh.rotation.y += dt * 7;
    H.lt -= dt; if (H.lt <= 0) { H.lt = 0.12; flashLight(H.x, H.y, H.z, 0xb050ff, 2.4, 0.2); }
    for (let n = 0; n < 5; n++) {
      const a = rand(TAU), e = rand(-1, 1), r = rand(1.5, 3.5);
      const px = H.x + Math.cos(a) * Math.cos(e) * r, py = H.y + Math.sin(e) * r, pz = H.z + Math.sin(a) * Math.cos(e) * r;
      addParticle(px, py, pz, (H.x - px) * 2.4 - Math.sin(a) * 3, (H.y - py) * 2.4, (H.z - pz) * 2.4 + Math.cos(a) * 3, 0.4, 0.07, Math.random() < 0.5 ? 0xd040ff : 0x40e0ff, 0, 0);
    }
    for (let j = 0; j < objects.length; j++) {
      const o = objects[j];
      if (o.dead || o.state === 'held') continue;
      if (o.state === 'static') {
        const c = o.col, cx = clamp(H.x, c.minx, c.maxx), cy = clamp(H.y, c.miny, c.maxy), cz = clamp(H.z, c.minz, c.maxz);
        const d = Math.hypot(cx - H.x, cy - H.y, cz - H.z);
        if (d > R) continue;
        if (isFixed(o) || o.mass > 250) { if (d < R * 0.6) damageObject(o, o.maxHp * dt * 0.9, cx, cy, cz, (H.x - cx) / (d + 0.1), 0.2, (H.z - cz) / (d + 0.1), 0, 0.85, { quiet: true, noLoose: true }); }
        else if (Math.random() < dt * 4 * (1.3 - d / R)) makeLoose(o, 0, 2.5, 0, 3);
      } else {
        const d = pull(o.body, H, dt);
        if (d < 1.0) { const b = o.body; destroyObject(o, H.x, H.y, H.z, 0, 0, 0, 0, 0.9); }
      }
    }
    for (const pool of pools) {
      const L = pool.list;
      for (let j = L.length - 1; j >= 0; j--) {
        const b = L[j], dx = H.x - b.x, dy = H.y - b.y, dz = H.z - b.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R * R) continue;
        if (pull(b, H, dt) < 0.55 && H.t < H.dur - 0.5 && (b.kind === 0 || Math.random() < 0.5)) removeBody(b);
      }
    }
    if (HOOKS.playerPull) HOOKS.playerPull(H, dt);
    if (H.t >= H.dur) {
      scene.remove(H.mesh); holes.splice(i, 1);
      for (let n = 0; n < 50; n++) { const a = rand(TAU), e = rand(-1, 1), sp = rand(5, 16); addParticle(H.x, H.y, H.z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, rand(0.4, 0.9), rand(0.1, 0.25), Math.random() < 0.5 ? 0xd040ff : 0x40e0ff, 0, 1.5); }
      blast(H.x, H.y, H.z, 8, 260, 820, 0.95);
    }
  }
}

/* ---------------- 抓取 / 投掷 / 脚踢 ---------------- */
function tryGrab() {
  if (held) { dropHeld(); return; }
  const o = aim.o, d = aim.d;
  const h = raycast(o.x, o.y, o.z, d.x, d.y, d.z, 3.2, true);
  if (!h || !h.obj) return;
  const q = h.obj;
  if (isFixed(q) || q.mass > 60) { if (UI) UI.toast(q.mass > 60 ? '太重了，搬不动！' : '这个固定住了'); return; }
  unbatch(q);
  if (q.state === 'static') { const c = q.col; gridRemove(c); q.col = null; q.state = 'held'; supportCheck(c, q); }
  else if (q.state === 'loose') { const i = looseObjs.indexOf(q.body); if (i >= 0) looseObjs.splice(i, 1); q.body = null; q.state = 'held'; }
  held = q; heldYaw = q.rot - player.yaw; q.support = null;
  SFX.play('grab');
}
function updateHeld() {
  if (!held) return;
  if (held.dead) { held = null; return; }
  const q = held, r = Math.max(q.bh[0], q.bh[2]), o = aim.o, d = aim.d;
  const tx = o.x + d.x * (0.75 + r) + aim.r.x * 0.15, ty = o.y + d.y * (0.75 + r) - 0.28 - q.bh[1] * 0.4, tz = o.z + d.z * (0.75 + r) + aim.r.z * 0.15;
  const yaw = player.yaw + heldYaw;
  q.rot = yaw; q.qx = 0; q.qy = Math.sin(yaw / 2); q.qz = 0; q.qw = Math.cos(yaw / 2);
  rotV(q.qx, q.qy, q.qz, q.qw, q.bc[0], q.bc[1], q.bc[2], _t3);
  q.x = tx - _t3[0]; q.y = Math.max(0.02 - (q.bc[1] - q.bh[1]), ty - _t3[1]); q.z = tz - _t3[2];
  syncMesh(q);
}
function dropHeld() {
  if (!held) return;
  const q = held; held = null;
  if (!q.dead) makeLoose(q, aim.d.x * 1.5, 0.5, aim.d.z * 1.5, 1);
}
function throwHeld() {
  const q = held; held = null; wp.cd = 0.35; wp.anim = 0; wp.animDur = 0.3; wp.hitDone = true; wp.raise = 0.3;
  if (q.dead) return;
  const s = clamp(27 - q.mass * 0.45, 9, 25);
  const b = makeLoose(q, aim.d.x * s, aim.d.y * s + 2.2, aim.d.z * s, 5);
  if (b) b.thrown = true;
  SFX.play('throw_'); shake(0.1);
}
function startKick() {
  if (wp.kick < 1) return;
  wp.kick = 0; wp.kickHit = false; SFX.play('swing', 0.7);
}
function doKick() {
  const o = aim.o;
  _d.copy(aim.d); _d.y -= 0.25; _d.normalize();
  let h = raycast(o.x, o.y - 0.5, o.z, _d.x, _d.y, _d.z, 2.3);
  if (!h) h = raycast(o.x, o.y, o.z, aim.d.x, aim.d.y, aim.d.z, 2.3);
  if (!h) return;
  shake(0.2); wp.hitMark = 0.15; SFX.play('punch');
  const kx = aim.d.x, kz = aim.d.z, kl = Math.hypot(kx, kz) + 0.001;
  if (!h.arch) applyHit(h, 30, kx / kl, 0.35, kz / kl, 190, 0.3);
  blast(h.x, h.y, h.z, 0.9, 12, 130, 0.25, { noFx: true, exclude: h.obj });
}

/* ---------------- 每帧更新 ---------------- */
function updateWeapons(dt) {
  const W = WEAPONS[wp.cur];
  wp.cd -= dt; wp.recoil *= Math.exp(-dt * 13); wp.flash -= dt; wp.hide -= dt; wp.hitMark -= dt;
  wp.raise = Math.min(1, wp.raise + dt * 6);
  if (wp.anim < 1) {
    wp.anim += dt / wp.animDur;
    if (!wp.hitDone && wp.anim >= W.hitAt) { wp.hitDone = true; meleeHit(W); }
  }
  if (wp.kick < 1) { wp.kick += dt / 0.34; if (!wp.kickHit && wp.kick > 0.4) { wp.kickHit = true; doKick(); } }
  let sawOn = false, flameOn = false, spinOn = false;
  if (held) { if (input.firePressed && wp.cd <= 0) throwHeld(); }
  else if (input.fire && game.running) {
    switch (W.type) {
      case 'melee': if (wp.cd <= 0) { wp.cd = W.cd; wp.anim = 0; wp.animDur = W.cd * 0.92; wp.hitDone = false; SFX.play(W.id === 'fist' ? 'swing' : W.snd, W.id === 'fist' ? 0.5 : 1); } break;
      case 'gun': if (wp.cd <= 0) fireGun(W); break;
      case 'minigun': spinOn = true; wp.spin = Math.min(1, wp.spin + dt * 2.4); if (wp.spin >= 1 && wp.cd <= 0) fireGun(W); break;
      case 'saw': sawOn = true; wp.tick -= dt; if (wp.tick <= 0) { wp.tick = 0.07; sawTick(W); } break;
      case 'flame': flameOn = true; flameTick(W, dt); break;
      case 'rocket': if (wp.cd <= 0) fireRocket(W); break;
      case 'throw': if (wp.cd <= 0) throwBomb(W); break;
    }
  }
  if (!spinOn) wp.spin = Math.max(0, wp.spin - dt * 1.4);
  wp.spinAng += wp.spin * dt * 32;
  wp.sawOn = sawOn; wp.flameOn = flameOn;
  SFX.loop('saw', sawOn); SFX.loop('flame', flameOn); SFX.loop('spin', wp.spin > 0.05);
  input.firePressed = false;
  updateHeld(); updateProjectiles(dt); updateHoles(dt); updateViewmodel(dt);
}
function updateViewmodel(dt) {
  vmRoot.visible = !game.third;
  const W = WEAPONS[wp.cur];
  for (let i = 0; i < WEAPONS.length; i++) WEAPONS[i].vm.visible = i === wp.cur && !held;
  const g = W.vm, p = W.pose.p, r = W.pose.r;
  let px = p[0], py = p[1], pz = p[2], rx = r[0], ry = r[1], rz = r[2];
  px += Math.cos(player.bob) * 0.009 * player.moveAmt; py -= Math.abs(Math.sin(player.bob)) * 0.014 * player.moveAmt;
  py -= (1 - wp.raise) * 0.35; py += clamp(player.vy * 0.004, -0.03, 0.03);
  const t = wp.anim;
  if (t < 1) {
    if (W.anim === 'swing') {
      if (t < 0.25) { const k = t / 0.25; rx += 0.5 * k; rz -= 0.3 * k; px += 0.05 * k; }
      else if (t < 0.5) { const k = (t - 0.25) / 0.25; rx += 0.5 - 2.1 * k; ry += 0.9 * k; px += 0.05 - 0.4 * k; pz -= 0.15 * k; rz += -0.3 + 0.6 * k; }
      else { const k = 1 - (t - 0.5) / 0.5, e = k * k; rx += -1.6 * e; ry += 0.9 * e; px += -0.35 * e; pz -= 0.15 * e; rz += 0.3 * e; }
    } else if (W.anim === 'punch') { const k = t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7; pz -= 0.4 * k; px -= 0.12 * k; py += 0.07 * k; ry += 0.2 * k; }
    else { const k = t < 0.35 ? t / 0.35 : 1 - (t - 0.35) / 0.65; pz -= 0.3 * k; py += 0.12 * k; rx -= 0.5 * k; }
  }
  pz += wp.recoil * 0.06; rx += wp.recoil * 0.1; py += wp.recoil * 0.008;
  if (wp.sawOn || wp.flameOn) { px += rand(-0.004, 0.004); py += rand(-0.004, 0.004); }
  if (W.type === 'minigun' && wp.spin >= 1 && input.fire) { px += rand(-0.003, 0.003); py += rand(-0.003, 0.003); }
  g.position.set(px, py, pz); g.rotation.set(rx, ry, rz);
  vmArm.visible = !held;
  vmArm.position.set(W.hand[0], W.hand[1], W.hand[2]).applyEuler(g.rotation).add(g.position);
  vmArm.lookAt(0.5, -0.78, 0.25);
  if (W.spinMesh) W.spinMesh.rotation.z = wp.spinAng;
  if (W.tipMesh) W.tipMesh.visible = wp.hide <= 0;
  if (W.withHand) W.mesh.visible = wp.hide <= 0;
  if (W.flash) { const on = wp.flash > 0 && W.type !== 'rocket'; W.flash.visible = on; if (on) { const s = rand(0.07, 0.13) * (W.id === 'shotgun' ? 1.6 : 1); W.flash.scale.set(s, s, s * 1.6); W.flash.rotation.z = rand(TAU); } }
  if (wp.kick < 1) {
    const k = Math.sin(wp.kick * Math.PI);
    legMesh.visible = true; legMesh.position.set(0.1, -0.62 + 0.22 * k, -0.05 - 0.4 * k); legMesh.rotation.set(-0.5 + 0.75 * k, 0.1, 0);
  } else legMesh.visible = false;
}
function resetWeapons() {
  for (const p of projectiles) scene.remove(p.mesh);
  for (const H of holes) scene.remove(H.mesh);
  projectiles.length = 0; holes.length = 0; held = null;
  SFX.loop('saw', false); SFX.loop('flame', false); SFX.loop('spin', false);
}
