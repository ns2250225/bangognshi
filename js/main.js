'use strict';
/* ============================================================
 * main.js —— 玩家控制 / 镜头 / 人物模型 / HUD / 主循环
 * ============================================================ */
const game = { running: false, started: false, third: false, slow: false, time: 0, seed: 996, debug: /[?&]debug/.test(location.search), mobile: IS_MOBILE, rot: false };
const player = { x: 0, y: 0, z: 12.4, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onGround: true, bob: 0, moveAmt: 0, trauma: 0, w: 0.3, h: 1.75, eye: 1.62, stepT: 0, camDist: 3.2 };
const keys = {};
const touch = { mx: 0, my: 0, sprint: false }; // 虚拟摇杆的模拟量输入
const $ = (id) => document.getElementById(id);
if (game.mobile) document.body.classList.add('mobile');

/* ---------------- HUD ---------------- */
const MILESTONES = [[10, '热身完毕，手感不错！'], [25, '老板的血压开始升高……'], [50, '行政已经在打 110 了（并没有）'], [75, '这班，是一天也上不下去了！'], [90, '就剩一点了，别留活口！'], [100, '办公室已夷为平地！按 R 重新装修再砸一遍']];
const SPECIAL = { camera: '监控已下线，放心砸！', safe: '保险箱爆了！老板的小金库归你了', serverRack: '删库成功，建议跑路', logoWall: '996 福报，没了', execDesk: '老板桌，碎了', copier: '再也不会卡纸了', vending: '饮料自由！', arcade: 'GAME OVER', receptionDesk: '前台已下班', waterCooler: '水漫金山', extinguisher: '噗——————' };
const UI = {
  shownMoney: 0, mile: 0, toastT: 0, nameT: 0, feed: [],
  init() {
    const bar = $('hotbar');
    WEAPONS.forEach((W, i) => {
      const s = document.createElement('div'); s.className = 'slot'; s.dataset.i = i;
      s.innerHTML = `<img src="${W.icon || ''}" alt=""><b>${W.key}</b>`;
      const pick = (e) => { e.preventDefault(); e.stopPropagation(); if (game.running) selectWeapon(i); };
      s.addEventListener('touchstart', pick, { passive: false });
      s.addEventListener('mousedown', pick);
      bar.appendChild(s);
    });
    this.weapon(wp.cur);
  },
  weapon(i) {
    document.querySelectorAll('.slot').forEach((s, k) => s.classList.toggle('on', k === i));
    const W = WEAPONS[i];
    $('wname').innerHTML = `${W.name}<small>${W.desc}</small>`;
    $('wname').classList.add('show'); this.nameT = 1.8;
  },
  toast(msg, big) {
    const t = $('toast'); t.textContent = msg; t.className = 'show' + (big ? ' big' : ''); this.toastT = big ? 4 : 2.2;
  },
  destroyed(o, silent) {
    const name = o.M.name, f = this.feed[0];
    if (f && f.name === name && f.t > 1.6) { f.n++; f.v += o.M.value; f.t = 3; }
    else { this.feed.unshift({ name, n: 1, v: o.M.value, t: 3 }); if (this.feed.length > 6) this.feed.pop(); }
    this.feedDirty = true;
    if (SPECIAL[o.id] && !(o.id === 'extinguisher' && Math.random() < 0.5)) this.toast(silent ? `${name} 飞出了窗外！` : SPECIAL[o.id]);
    else if (silent) this.toast(`${name} 飞出了窗外！`);
    const pct = stats.total ? Math.floor(stats.destroyed / stats.total * 100) : 0;
    while (this.mile < MILESTONES.length && pct >= MILESTONES[this.mile][0]) { this.toast(MILESTONES[this.mile][1], true); SFX.play('cheer'); this.mile++; }
    $('money').classList.remove('bump'); void $('money').offsetWidth; $('money').classList.add('bump');
  },
  update(dt) {
    this.shownMoney += (stats.money - this.shownMoney) * Math.min(1, dt * 8);
    if (Math.abs(stats.money - this.shownMoney) < 1) this.shownMoney = stats.money;
    $('money').textContent = '¥' + Math.round(this.shownMoney).toLocaleString('en-US');
    const pct = stats.total ? stats.destroyed / stats.total * 100 : 0;
    $('pct').textContent = pct.toFixed(pct < 10 ? 1 : 0) + '%';
    $('bar').style.width = pct + '%';
    $('count').textContent = `${stats.destroyed} / ${stats.total} 件`;
    if (stats.comboT > 0) { stats.comboT -= dt; if (stats.comboT <= 0) stats.combo = 0; }
    const cb = $('combo');
    if (stats.combo >= 3) { cb.style.opacity = 1; cb.firstChild.textContent = '连击 ×' + stats.combo; $('combot').style.width = clamp(stats.comboT / 2.6 * 100, 0, 100) + '%'; cb.style.transform = `scale(${1 + Math.min(0.5, stats.combo * 0.012)})`; }
    else cb.style.opacity = 0;
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) $('toast').className = ''; }
    if (this.nameT > 0) { this.nameT -= dt; if (this.nameT <= 0) $('wname').classList.remove('show'); }
    let ch = this.feedDirty; this.feedDirty = false;
    for (let i = this.feed.length - 1; i >= 0; i--) { this.feed[i].t -= dt; if (this.feed[i].t <= 0) { this.feed.splice(i, 1); ch = true; } }
    if (ch) $('feed').innerHTML = this.feed.map((f) => `<div><span>${f.name}${f.n > 1 ? ' ×' + f.n : ''}</span><i>+¥${f.v.toLocaleString('en-US')}</i></div>`).join('');
    $('cross').classList.toggle('hit', wp.hitMark > 0);
    $('held').style.display = held ? 'block' : 'none';
    if (held) $('held').textContent = game.mobile ? `举着：${held.M.name}　点「砸」扔出去 / 点「举」放下` : `举着：${held.M.name}　左键投掷 / E 放下`;
    $('slow').style.display = game.slow ? 'block' : 'none';
  },
};

/* ---------------- 武器图标 ---------------- */
function makeIcons() {
  let r2;
  try { r2 = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  r2.setSize(96, 96, false); r2.setClearColor(0x000000, 0);
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.0));
  const dl = new THREE.DirectionalLight(0xffffff, 0.5); dl.position.set(1, 2, 3); sc.add(dl);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20); cam.position.set(0, 0, 8);
  const outer = new THREE.Group(), inner = new THREE.Group(); outer.add(inner); sc.add(outer);
  inner.rotation.y = -Math.PI / 2; outer.rotation.set(0.25, -0.5, 0.65);
  const box = new THREE.Box3(), ctr = new THREE.Vector3(), size = new THREE.Vector3();
  for (const W of WEAPONS) {
    const ms = [new THREE.Mesh(W.geo, MAT.solid)];
    if (W.spinGeo) ms.push(new THREE.Mesh(W.spinGeo, MAT.solid));
    if (W.tipGeo) ms.push(new THREE.Mesh(W.tipGeo, MAT.solid));
    if (W.id === 'fist') { const a = new THREE.Mesh(GEO.arm, MAT.solid); ms.push(a); }
    ms.forEach((m) => inner.add(m));
    outer.updateMatrixWorld(true);
    box.setFromObject(outer); box.getCenter(ctr); box.getSize(size);
    const s = Math.max(size.x, size.y) * 0.56;
    cam.left = ctr.x - s; cam.right = ctr.x + s; cam.top = ctr.y + s; cam.bottom = ctr.y - s; cam.updateProjectionMatrix();
    r2.render(sc, cam);
    W.icon = r2.domElement.toDataURL('image/png');
    ms.forEach((m) => inner.remove(m));
  }
  r2.dispose(); if (r2.forceContextLoss) r2.forceContextLoss();
}

/* ---------------- 第三人称人物 ---------------- */
const avatar = new THREE.Group();
{
  const mk = (fn, px, py, pz) => { const m = new THREE.Mesh(wm(fn), MAT.solid); m.position.set(px, py, pz); m.castShadow = true; avatar.add(m); return m; };
  const SH = 0xeef1f5, TR = 0x2c3440, HAIR = 0x2a2018;
  avatar.torso = mk((c) => { c(0, 0, 0, 0.44, 0.62, 0.24, SH); c(0, 0.06, -0.122, 0.06, 0.4, 0.012, C.red); c(0, 0.27, -0.122, 0.09, 0.06, 0.014, C.red); c(0, -0.29, 0, 0.45, 0.05, 0.25, 0x1d1d21); c(0.12, 0.12, -0.122, 0.09, 0.1, 0.01, 0xd8dde4); c(0.12, 0.09, -0.126, 0.06, 0.04, 0.01, 0x4a90e2); }, 0, 1.06, 0);
  avatar.head = mk((c) => {
    c(0, 0.2, 0, 0.38, 0.38, 0.38, C.skin); c(0, 0.37, 0.01, 0.4, 0.09, 0.4, HAIR); c(0, 0.24, 0.17, 0.4, 0.26, 0.06, HAIR); c(-0.19, 0.3, 0.04, 0.03, 0.14, 0.3, HAIR); c(0.19, 0.3, 0.04, 0.03, 0.14, 0.3, HAIR);
    c(-0.09, 0.22, -0.192, 0.07, 0.06, 0.01, 0xffffff); c(0.09, 0.22, -0.192, 0.07, 0.06, 0.01, 0xffffff); c(-0.08, 0.215, -0.196, 0.035, 0.045, 0.01, 0x1d1d21); c(0.1, 0.215, -0.196, 0.035, 0.045, 0.01, 0x1d1d21);
    c(-0.09, 0.275, -0.194, 0.1, 0.02, 0.012, HAIR); c(0.09, 0.275, -0.194, 0.1, 0.02, 0.012, HAIR); c(0, 0.09, -0.192, 0.12, 0.03, 0.01, 0x8a4a3a); c(0, 0.16, -0.2, 0.04, 0.05, 0.02, shade(C.skin, 0.9));
    c(0, 0.22, -0.2, 0.36, 0.012, 0.012, 0x33363c);
  }, 0, 1.37, 0);
  const armF = (c) => { c(0, -0.2, 0, 0.13, 0.42, 0.14, SH); c(0, -0.43, 0, 0.135, 0.05, 0.145, 0xffffff); c(0, -0.53, 0, 0.11, 0.16, 0.12, C.skin); };
  avatar.armR = mk(armF, 0.29, 1.33, 0); avatar.armL = mk(armF, -0.29, 1.33, 0);
  const legF = (c) => { c(0, -0.33, 0, 0.17, 0.66, 0.19, TR); c(0, -0.71, -0.03, 0.18, 0.1, 0.26, 0x1a1a1c); };
  avatar.legR = mk(legF, 0.11, 0.76, 0); avatar.legL = mk(legF, -0.11, 0.76, 0);
  avatar.wpn = new THREE.Mesh(WEAPONS[wp.cur].geo, MAT.solid); avatar.wpn.position.set(0, -0.55, -0.02); avatar.wpn.castShadow = true;
  avatar.wpn2 = new THREE.Mesh(GEO.minigunSpin, MAT.solid); avatar.wpn.add(avatar.wpn2);
  avatar.armR.add(avatar.wpn);
  avatar.visible = false; scene.add(avatar);
}
function updateAvatar() {
  avatar.visible = game.third;
  if (!game.third) return;
  const W = WEAPONS[wp.cur];
  avatar.position.set(player.x, player.y, player.z); avatar.rotation.y = player.yaw;
  const s = Math.sin(player.bob) * 0.75 * player.moveAmt;
  avatar.legR.rotation.x = s; avatar.legL.rotation.x = -s; avatar.armL.rotation.x = s * 0.8;
  avatar.head.rotation.x = player.pitch * 0.8;
  avatar.wpn.geometry = W.geo; avatar.wpn.visible = !held && !(W.withHand && wp.hide > 0); avatar.wpn2.visible = W.id === 'minigun'; avatar.wpn2.rotation.z = wp.spinAng;
  const melee = W.type === 'melee', t = wp.anim;
  let ax;
  if (held) { ax = 1.9 + player.pitch; avatar.armL.rotation.x = 1.9 + player.pitch; }
  else if (melee || W.type === 'throw') {
    ax = 0.9 + player.pitch * 0.5;
    if (t < 1) { if (t < 0.25) ax += (t / 0.25) * 1.5; else if (t < 0.5) ax += 1.5 - ((t - 0.25) / 0.25) * 2.2; else ax += -0.7 * (1 - (t - 0.5) / 0.5); }
    if (W.id === 'fist' && t < 1) ax = 1.5 + player.pitch;
  } else ax = Math.PI / 2 + player.pitch - wp.recoil * 0.06;
  avatar.armR.rotation.x = ax;
  avatar.wpn.rotation.x = melee ? (W.id === 'fist' ? -Math.PI / 2 : -0.15) : -Math.PI / 2;
  avatar.wpn.position.set(0, -0.55, melee ? -0.02 : 0);
}

/* ---------------- 玩家移动与碰撞 ---------------- */
const _push = [];
function resolvePlayer(ax) {
  const P = player, st = ++_stamp;
  gridEach(P.x - P.w, P.z - P.w, P.x + P.w, P.z + P.w, (cell) => {
    for (let i = 0; i < cell.length; i++) {
      const c = cell[i];
      if (c.stamp === st) continue; c.stamp = st;
      if (P.x + P.w <= c.minx || P.x - P.w >= c.maxx || P.z + P.w <= c.minz || P.z - P.w >= c.maxz || P.y + P.h <= c.miny || P.y >= c.maxy) continue;
      const o = c.obj;
      if (ax === 1) {
        if (P.y > c.maxy - 0.6 && P.vy <= 0) { P.y = c.maxy; P.vy = 0; P.onGround = true; }
        else if (P.vy > 0 && P.y + P.h < c.miny + 0.5) { P.y = c.miny - P.h; P.vy = 0; }
        continue;
      }
      if (o && !isFixed(o) && o.mass <= 26 && (Math.abs(P.vx) + Math.abs(P.vz) > 0.5)) { _push.push(o); continue; }
      const step = c.maxy - P.y;
      if (step <= 0.02) continue;
      if (step <= 0.52 && (P.onGround || P.vy <= 0.5)) { P.y = c.maxy + 0.001; P.vy = Math.max(P.vy, 0); continue; }
      if (ax === 0) { P.x = P.x > (c.minx + c.maxx) / 2 ? c.maxx + P.w + 0.001 : c.minx - P.w - 0.001; P.vx = 0; }
      else { P.z = P.z > (c.minz + c.maxz) / 2 ? c.maxz + P.w + 0.001 : c.minz - P.w - 0.001; P.vz = 0; }
    }
  });
}
function updatePlayer(dt) {
  const P = player;
  let fx = 0, fz = 0;
  if (keys.KeyW || keys.ArrowUp) fz -= 1; if (keys.KeyS || keys.ArrowDown) fz += 1;
  if (keys.KeyA || keys.ArrowLeft) fx -= 1; if (keys.KeyD || keys.ArrowRight) fx += 1;
  fx += touch.mx; fz += touch.my; // 摇杆是模拟量：轻推慢走
  const l = Math.hypot(fx, fz); if (l > 1) { fx /= l; fz /= l; }
  const sp = (keys.ShiftLeft || keys.ShiftRight || touch.sprint) ? 8.2 : 5.2;
  const cy = Math.cos(P.yaw), sy = Math.sin(P.yaw);
  const wx = (fx * cy + fz * sy) * sp, wz = (-fx * sy + fz * cy) * sp;
  const k = 1 - Math.exp(-dt * (P.onGround ? 12 : 2.2));
  P.vx += (wx - P.vx) * k; P.vz += (wz - P.vz) * k;
  if (keys.Space && P.onGround) { P.vy = 7.4; P.onGround = false; }
  P.x += P.vx * dt; resolvePlayer(0);
  P.z += P.vz * dt; resolvePlayer(2);
  P.vy -= 22 * dt; P.y += P.vy * dt; P.onGround = false;
  if (P.y <= 0) { P.y = 0; P.vy = 0; P.onGround = true; }
  resolvePlayer(1);
  if (P.y + P.h > ROOM.h) { P.y = ROOM.h - P.h; P.vy = Math.min(P.vy, 0); }
  P.x = clamp(P.x, -19.65, 19.65); P.z = clamp(P.z, -13.65, 13.65);
  // 撞开轻的物件
  if (_push.length) {
    for (const o of _push) {
      if (o.dead || o.state !== 'static') continue;
      objCenter(o, _t3);
      let dx = _t3[0] - P.x, dz = _t3[2] - P.z; const d = Math.hypot(dx, dz) + 0.01; dx /= d; dz /= d;
      const s = Math.hypot(P.vx, P.vz);
      makeLoose(o, P.vx * 0.5 + dx * (0.8 + s * 0.12), 0.5 + s * 0.06, P.vz * 0.5 + dz * (0.8 + s * 0.12), 1.2);
      SFX.play(o.M.mat, 0.25);
    }
    _push.length = 0;
  }
  const hs = Math.hypot(P.vx, P.vz);
  P.moveAmt += ((P.onGround ? clamp(hs / 5, 0, 1.4) : 0) - P.moveAmt) * Math.min(1, dt * 10);
  if (P.onGround && hs > 0.5) {
    P.bob += dt * hs * 1.9;
    P.stepT -= dt * hs; if (P.stepT <= 0) { P.stepT = 2.6; SFX.play('step', 0.8); }
    // 踢开脚边的碎块
    for (const pool of pools) {
      const L = pool.list;
      for (let i = 0; i < L.length; i++) {
        const b = L[i], dx = b.x - P.x, dz = b.z - P.z;
        if (dx * dx + dz * dz > 0.2 || b.y < P.y - 0.1 || b.y > P.y + 0.55) continue;
        if (!b.sleep && b.vx * b.vx + b.vz * b.vz > 2) continue;
        b.vx += dx * 5 + P.vx * 0.6; b.vz += dz * 5 + P.vz * 0.6; b.vy += rand(0.8, 2); b.wx += rand(-4, 4); b.wz += rand(-4, 4); b.sleep = false; b.rest = 0;
      }
    }
  }
  P.trauma = Math.max(0, P.trauma - dt * 1.7);
}
const _cv = new THREE.Vector3();
function updateCamera(dt) {
  const P = player, sh = P.trauma * P.trauma;
  camera.rotation.set(P.pitch + rand(-1, 1) * sh * 0.045, P.yaw + rand(-1, 1) * sh * 0.045, rand(-1, 1) * sh * 0.05);
  const bobY = Math.abs(Math.sin(P.bob)) * 0.035 * P.moveAmt;
  const hx = P.x, hy = P.y + P.eye + bobY, hz = P.z;
  camera.position.set(hx, hy, hz);
  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements;
  aim.r.set(e[0], e[1], e[2]); aim.u.set(e[4], e[5], e[6]); aim.d.set(-e[8], -e[9], -e[10]);
  if (game.third) {
    _cv.copy(aim.d).multiplyScalar(-1).addScaledVector(aim.r, 0.2).addScaledVector(aim.u, 0.12).normalize();
    let dist = 3.3;
    const h = raycast(hx, hy, hz, _cv.x, _cv.y, _cv.z, dist + 0.3, true);
    if (h) dist = Math.max(0.5, h.t - 0.3);
    P.camDist += (dist - P.camDist) * Math.min(1, dt * (dist < P.camDist ? 30 : 6));
    camera.position.set(hx + _cv.x * P.camDist, hy + _cv.y * P.camDist, hz + _cv.z * P.camDist);
    camera.updateMatrixWorld();
    aim.o.copy(camera.position).addScaledVector(aim.d, P.camDist * 0.95);
  } else aim.o.set(hx, hy, hz);
  const tf = 78 + ((keys.ShiftLeft || keys.ShiftRight || touch.sprint) && P.moveAmt > 0.8 ? 6 : 0);
  if (Math.abs(camera.fov - tf) > 0.1) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
}

/* ---------------- 钩子 ---------------- */
HOOKS.dist = (x, y, z) => Math.hypot(x - player.x, y - player.y - 1, z - player.z);
HOOKS.shake = (x, y, z, p) => { player.trauma = Math.min(1, player.trauma + p * clamp(1.25 - HOOKS.dist(x, y, z) / 20, 0, 1)); };
HOOKS.playerPush = (x, y, z, R, force) => {
  const dx = player.x - x, dy = player.y + 0.9 - y, dz = player.z - z, d = Math.hypot(dx, dy, dz) + 0.01;
  if (d > R) return;
  const f = (1 - d / R) * Math.min(14, force / 45);
  player.vx += dx / d * f; player.vz += dz / d * f; player.vy += Math.max(0.3, dy / d) * f * 0.8; player.onGround = false;
};
HOOKS.playerPull = (H, dt) => {
  const dx = H.x - player.x, dz = H.z - player.z, d = Math.hypot(dx, dz) + 0.01;
  if (d < 9) { const a = 30 / (1 + d) * dt; player.vx += dx / d * a; player.vz += dz / d * a; player.trauma = Math.min(0.5, player.trauma + dt * 1.2); }
};
HOOKS.onDestroy = (o, silent) => UI.destroyed(o, silent);

/* ---------------- 输入 ---------------- */
const overlay = $('overlay');
function setRunning(on) {
  game.running = on;
  overlay.style.display = on ? 'none' : 'flex';
  $('hud').style.display = on ? 'block' : 'none';
  if (on) { game.started = true; $('startBtn').textContent = '继续砸'; $('title2').textContent = '—— 暂停中，先喘口气 ——'; $('resetBtn').style.display = 'block'; }
  else { input.fire = false; for (const k in keys) keys[k] = false; releaseTouches(); SFX.loop('saw', false); SFX.loop('flame', false); SFX.loop('spin', false); }
}
// 移动端：尽量进全屏并锁定横屏（安卓可用；iPhone 不支持时由 layout() 的旋转兜底）
function goFullLandscape() {
  const lock = () => { try { const q = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (q && q.catch) q.catch(() => {}); } catch (e) { /* 不支持 */ } };
  try {
    const el = document.documentElement, rf = el.requestFullscreen || el.webkitRequestFullscreen;
    if (document.fullscreenElement || document.webkitFullscreenElement || !rf) { lock(); return; }
    const p = rf.call(el);
    if (p && p.then) p.then(lock).catch(() => {}); else lock();
  } catch (e) { /* 不支持 */ }
}
function start() {
  SFX.init();
  if (game.mobile) { goFullLandscape(); setRunning(true); return; }
  if (game.debug) { setRunning(true); return; }
  const p = canvas.requestPointerLock && canvas.requestPointerLock();
  if (p && p.catch) p.catch(() => {});
}
$('startBtn').addEventListener('click', start);
$('resetBtn').addEventListener('click', () => { resetGame(); });
document.addEventListener('pointerlockchange', () => { if (!game.debug && !game.mobile) setRunning(document.pointerLockElement === canvas); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.mobile && game.running) setRunning(false); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('mousemove', (e) => {
  if (!game.running || game.mobile) return;
  player.yaw -= e.movementX * 0.0022; player.pitch = clamp(player.pitch - e.movementY * 0.0022, -1.5, 1.5);
});
canvas.addEventListener('mousedown', (e) => {
  if (!game.running) return;
  if (e.button === 0) { input.fire = true; input.firePressed = true; }
  else if (e.button === 2) tryGrab();
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) input.fire = false; });
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('wheel', (e) => { if (game.running) selectWeapon(wp.cur + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
const KEYMAP = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9, Minus: 10, Equal: 11 };
window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
  if (!game.running) { if (e.code === 'Enter') start(); return; }
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code in KEYMAP) selectWeapon(KEYMAP[e.code]);
  else if (e.code === 'KeyQ') selectWeapon(wp.cur - 1);
  else if (e.code === 'KeyE') tryGrab();
  else if (e.code === 'KeyF') startKick();
  else if (e.code === 'KeyV') { game.third = !game.third; UI.toast(game.third ? '第三人称视角' : '第一人称视角'); }
  else if (e.code === 'KeyT') { game.slow = !game.slow; UI.toast(game.slow ? '子弹时间：开' : '子弹时间：关'); }
  else if (e.code === 'KeyR') resetGame();
  else if (e.code === 'KeyH') $('help').classList.toggle('hide');
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; input.fire = false; });
/* ---------------- 布局：移动端竖屏时把整个游戏旋转 90° 强制横屏 ---------------- */
function layout() {
  const w = window.innerWidth, h = window.innerHeight, app = $('app');
  game.rot = game.mobile && h > w;
  const vw = game.rot ? h : w, vh = game.rot ? w : h; // 游戏内的“逻辑”宽高，始终是横屏
  app.style.width = vw + 'px'; app.style.height = vh + 'px';
  app.style.left = game.rot ? w + 'px' : '0px';
  app.style.transform = game.rot ? 'rotate(90deg)' : 'none';
  app.classList.toggle('rot', game.rot);
  app.style.setProperty('--vw', vw + 'px');
  renderer.setSize(vw, vh);
  camera.aspect = vmCam.aspect = vw / vh;
  camera.updateProjectionMatrix(); vmCam.updateProjectionMatrix();
}
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => { setTimeout(layout, 60); setTimeout(layout, 400); });

/* ---------------- 触屏操作 ---------------- */
// 屏幕坐标 -> 游戏逻辑坐标（旋转 90° 后：逻辑 x = 屏幕 y，逻辑 y = 屏幕宽 - 屏幕 x）
function tpos(t) { return game.rot ? [t.clientY, window.innerWidth - t.clientX] : [t.clientX, t.clientY]; }
const _touchResets = [];
// 给一个元素绑定“单指跟踪”：down(x,y) / move(dx,dy,x,y) / up()，坐标均为逻辑坐标
function bindTouch(el, h) {
  let id = null, lx = 0, ly = 0;
  const down = (pid, t) => { if (id !== null || !game.running) return; id = pid; [lx, ly] = tpos(t); el.classList.add('act'); if (h.down) h.down(lx, ly); };
  const move = (t) => { const [x, y] = tpos(t); if (h.move) h.move(x - lx, y - ly, x, y); lx = x; ly = y; };
  const up = () => { if (id === null) return; id = null; el.classList.remove('act'); if (h.up) h.up(); };
  el.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; down(t.identifier, t); }, { passive: false });
  el.addEventListener('touchmove', (e) => { e.preventDefault(); for (let i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === id) move(e.changedTouches[i]); }, { passive: false });
  const end = (e) => { e.preventDefault(); for (let i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === id) up(); };
  el.addEventListener('touchend', end, { passive: false }); el.addEventListener('touchcancel', end, { passive: false });
  // 鼠标兜底：电脑上用 ?mobile 调试时也能点
  el.addEventListener('mousedown', (e) => { if (e.button === 0) { e.preventDefault(); down('mouse', e); } });
  window.addEventListener('mousemove', (e) => { if (id === 'mouse') move(e); });
  window.addEventListener('mouseup', () => { if (id === 'mouse') up(); });
  _touchResets.push(up);
}
function releaseTouches() { for (const f of _touchResets) f(); touch.mx = touch.my = 0; touch.sprint = false; }
function lookBy(dx, dy) {
  player.yaw -= dx * 0.0055; player.pitch = clamp(player.pitch - dy * 0.0055, -1.5, 1.5);
}
if (game.mobile) {
  const stick = $('stick'), knob = stick.firstElementChild, SR = 56;
  let sox = 0, soy = 0;
  // 左半屏：按下处出现摇杆
  bindTouch($('tzL'), {
    down(x, y) { sox = x; soy = y; stick.classList.remove('idle'); stick.style.left = x + 'px'; stick.style.top = y + 'px'; knob.style.transform = ''; },
    move(dx, dy, x, y) {
      let vx = x - sox, vy = y - soy; const d = Math.hypot(vx, vy);
      touch.sprint = d > SR * 1.3;
      if (d > SR) { vx *= SR / d; vy *= SR / d; }
      knob.style.transform = `translate(${vx}px, ${vy}px)`;
      const m = Math.min(1, d / SR);
      if (m < 0.14) { touch.mx = touch.my = 0; } else { touch.mx = vx / SR; touch.my = vy / SR; }
    },
    up() { touch.mx = touch.my = 0; touch.sprint = false; stick.classList.add('idle'); stick.style.left = ''; stick.style.top = ''; knob.style.transform = ''; },
  });
  // 右半屏：滑动转视角
  bindTouch($('tzR'), { move: lookBy });
  // 动作键
  bindTouch($('bFire'), { down() { input.fire = true; input.firePressed = true; }, move: lookBy, up() { input.fire = false; } });
  bindTouch($('bJump'), { down() { keys.Space = true; }, move: lookBy, up() { keys.Space = false; } });
  bindTouch($('bKick'), { down() { startKick(); } });
  bindTouch($('bGrab'), { down() { tryGrab(); } });
  bindTouch($('bView'), { down() { game.third = !game.third; UI.toast(game.third ? '第三人称视角' : '第一人称视角'); } });
  bindTouch($('bSlow'), { down() { game.slow = !game.slow; UI.toast(game.slow ? '子弹时间：开' : '子弹时间：关'); } });
  bindTouch($('bPause'), { up() { setRunning(false); } });
}

function resetGame() {
  resetWeapons(); resetPhysics();
  if (archMesh) { scene.remove(archMesh, ceilMesh); archMesh.geometry.dispose(); ceilMesh.geometry.dispose(); }
  buildOffice(game.seed);
  Object.assign(player, { x: 0, y: 0, z: 12.4, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, trauma: 0 });
  UI.mile = 0; UI.feed.length = 0; UI.feedDirty = true; UI.shownMoney = 0;
  if (game.started) UI.toast('办公室已重新装修，请继续', true);
}

/* ---------------- 主循环 ---------------- */
let _last = performance.now(), _fpsT = 0, _fpsN = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (now - _last) / 1000); _last = now;
  game.time += rdt;
  if (game.running) {
    const dt = rdt * (game.slow ? 0.22 : 1);
    updatePlayer(game.slow ? rdt * 0.55 : rdt);
    updateCamera(rdt);
    updateWeapons(dt);
    stepBodies(dt); updateBurning(dt); updateTimers(dt);
    updateParticles(dt); updateFlashLights(dt);
    updateAvatar();
    UI.update(rdt);
  } else if (!game.started) { // 标题画面：环绕镜头
    const a = game.time * 0.07, ox = Math.sin(a) * 12, oz = Math.cos(a) * 7;
    camera.position.set(ox, 3.0, oz);
    camera.rotation.set(-0.42, Math.atan2(ox, oz), 0);
    vmRoot.visible = false;
  }
  rebuildChunks();
  renderer.clear();
  renderer.render(scene, camera);
  if (game.running && !game.third) { renderer.clearDepth(); renderer.render(vmScene, vmCam); }
  _fpsN++; _fpsT += rdt;
  if (_fpsT > 0.5) { $('fps').textContent = Math.round(_fpsN / _fpsT) + ' FPS · 碎块 ' + bodyCount(); _fpsT = 0; _fpsN = 0; }
}

/* ---------------- 启动 ---------------- */
layout();
makeIcons();
buildSky();
buildOffice(game.seed);
UI.init();
requestAnimationFrame(frame);
if (game.debug) window.__dbg = { game, player, stats, wp, input, objects, pools, looseObjs, start, blast, selectWeapon, raycast, keys, tryGrab, startKick, resetGame, ignite, startHole };
