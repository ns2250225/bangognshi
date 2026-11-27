'use strict';
/* ============================================================
 * physics.js —— 物体 / 碎块刚体 / 碰撞网格 / 射线 / 破坏与爆炸
 * ============================================================ */
const GRAV = 20;
const objects = [];      // 所有可破坏物体
const looseObjs = [];    // 处于“被击飞/坠落”状态的整件物体刚体
const archCols = [];     // 不可破坏的建筑碰撞盒
const burning = [];
const timers = [];
const pendingImpacts = [];
const stats = { money: 0, destroyed: 0, total: 0, totalValue: 0, combo: 0, comboT: 0, lights: 0, lightsAlive: 0, hits: 0 };
const HOOKS = { onDestroy: null, shake: null, onHit: null, playerPush: null, heldLost: null };
const DENS = { wood: 600, metal: 900, glass: 2400, plastic: 350, fabric: 180, paper: 450, plant: 300, ceramic: 1800, elec: 500, stone: 2300 };
const FLAM = { wood: 1, paper: 1, fabric: 1, plant: 1, plastic: 0.5, elec: 0.4, metal: 0, glass: 0, ceramic: 0, stone: 0 };
const _t3 = [0, 0, 0], _t3b = [0, 0, 0], _t3c = [0, 0, 0];

function rotV(qx, qy, qz, qw, x, y, z, o) {
  const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
  o[0] = ix * qw - iw * qx - iy * qz + iz * qy;
  o[1] = iy * qw - iw * qy - iz * qx + ix * qz;
  o[2] = iz * qw - iw * qz - ix * qy + iy * qx;
}
function after(t, fn) { timers.push({ t, fn }); }
function updateTimers(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { const T = timers[i]; T.t -= dt; if (T.t <= 0) { timers.splice(i, 1); T.fn(); } }
}

/* ---------------- 碰撞网格 ---------------- */
const GCELL = 2, GX0 = -26, GZ0 = -20, GW = 26, GH = 20;
const grid = [];
for (let i = 0; i < GW * GH; i++) grid.push([]);
let _stamp = 1;
function gridEach(minx, minz, maxx, maxz, fn) {
  let ix0 = Math.floor((minx - GX0) / GCELL), ix1 = Math.floor((maxx - GX0) / GCELL), iz0 = Math.floor((minz - GZ0) / GCELL), iz1 = Math.floor((maxz - GZ0) / GCELL);
  if (ix0 < 0) ix0 = 0; if (iz0 < 0) iz0 = 0; if (ix1 >= GW) ix1 = GW - 1; if (iz1 >= GH) iz1 = GH - 1;
  for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) fn(grid[ix + iz * GW]);
}
function gridAdd(c) { gridEach(c.minx, c.minz, c.maxx, c.maxz, (cell) => cell.push(c)); }
function gridRemove(c) { gridEach(c.minx, c.minz, c.maxx, c.maxz, (cell) => { const i = cell.indexOf(c); if (i >= 0) { cell[i] = cell[cell.length - 1]; cell.pop(); } }); }
function addArchCol(minx, miny, minz, maxx, maxy, maxz, inGrid) {
  const c = { minx, miny, minz, maxx, maxy, maxz, obj: null, stamp: 0 };
  archCols.push(c);
  if (inGrid !== false) gridAdd(c);
  return c;
}

/* ---------------- 碎块实例池 ---------------- */
function makePool(cap, mat, cast) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, cap);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = true;
  if (!cast) mesh.renderOrder = 3;
  scene.add(mesh);
  return { mesh, cap, list: [], dirty: false, scan: 0 };
}
const poolS = makePool(7000, MAT.instSolid, true), poolG = makePool(1800, MAT.instGlass, false);
const pools = [poolS, poolG];
const SOFT_CAP = IS_MOBILE ? 3000 : 5200;

function writeMatrix(b, pool) {
  const a = pool.mesh.instanceMatrix.array, o = b.idx * 16;
  const x = b.qx, y = b.qy, z = b.qz, w = b.qw, sx = b.hx * 2, sy = b.hy * 2, sz = b.hz * 2;
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  a[o] = (1 - 2 * (yy + zz)) * sx; a[o + 1] = 2 * (xy + wz) * sx; a[o + 2] = 2 * (xz - wy) * sx; a[o + 3] = 0;
  a[o + 4] = 2 * (xy - wz) * sy; a[o + 5] = (1 - 2 * (xx + zz)) * sy; a[o + 6] = 2 * (yz + wx) * sy; a[o + 7] = 0;
  a[o + 8] = 2 * (xz + wy) * sz; a[o + 9] = 2 * (yz - wx) * sz; a[o + 10] = (1 - 2 * (xx + yy)) * sz; a[o + 11] = 0;
  a[o + 12] = b.x; a[o + 13] = b.y; a[o + 14] = b.z; a[o + 15] = 1;
  pool.dirty = true;
}
function writeColor(b, pool) {
  const a = pool.mesh.instanceColor.array, o = b.idx * 3, c = b.c;
  a[o] = ((c >> 16) & 255) / 255; a[o + 1] = ((c >> 8) & 255) / 255; a[o + 2] = (c & 255) / 255;
  pool.cdirty = true;
}
function removeBody(b) {
  if (b.idx < 0) return;
  const pool = b.glass ? poolG : poolS, L = pool.list, last = L.pop();
  if (last !== b) { L[b.idx] = last; last.idx = b.idx; writeMatrix(last, pool); writeColor(last, pool); }
  b.idx = -1; b.dead = true;
  pool.mesh.count = L.length; pool.dirty = true;
}
function cullOne(pool) { // 回收一个最老的小碎屑
  const L = pool.list;
  for (let k = 0; k < 60 && L.length; k++) {
    pool.scan = (pool.scan + 1) % L.length;
    const b = L[pool.scan];
    if (b.kind === 0) { removeBody(b); return true; }
  }
  if (L.length) { removeBody(L[pool.scan % L.length]); return true; }
  return false;
}
function spawnBody(x, y, z, hx, hy, hz, qx, qy, qz, qw, c, glass, mat, mass, kind) {
  const pool = glass ? poolG : poolS;
  if (pool.list.length >= pool.cap - 2) cullOne(pool);
  if (pool.list.length >= pool.cap - 2) return null;
  const b = {
    x, y, z, vx: 0, vy: 0, vz: 0, qx, qy, qz, qw, wx: 0, wy: 0, wz: 0, hx, hy, hz, ex: hx, ey: hy, ez: hz,
    c, glass: !!glass, mat, mass, kind, hp: 8 + 55 * Math.max(hx, hy, hz) * 2, sleep: false, rest: 0, age: 0, idx: pool.list.length,
    ignore: null, obj: null, flutter: false, ground: null, dead: false, g: false,
  };
  pool.list.push(b); pool.mesh.count = pool.list.length;
  writeMatrix(b, pool); writeColor(b, pool);
  return b;
}
function bodyCount() { return poolS.list.length + poolG.list.length; }

/* ---------------- 物体 ---------------- */
const _emptyGeo = new THREE.BufferGeometry();
function updateLocalBox(o) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  const P = o.parts, A = o.alive;
  for (let i = 0; i < P.length; i++) {
    if (A && !A[i]) continue;
    const p = P[i];
    if (p.x - p.w / 2 < x0) x0 = p.x - p.w / 2; if (p.x + p.w / 2 > x1) x1 = p.x + p.w / 2;
    if (p.y - p.h / 2 < y0) y0 = p.y - p.h / 2; if (p.y + p.h / 2 > y1) y1 = p.y + p.h / 2;
    if (p.z - p.d / 2 < z0) z0 = p.z - p.d / 2; if (p.z + p.d / 2 > z1) z1 = p.z + p.d / 2;
  }
  if (x0 > x1) { x0 = y0 = z0 = -0.01; x1 = y1 = z1 = 0.01; }
  o.bc = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  o.bh = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
}
function objCenter(o, out) {
  rotV(o.qx, o.qy, o.qz, o.qw, o.bc[0], o.bc[1], o.bc[2], out);
  out[0] += o.x; out[1] += o.y; out[2] += o.z;
}
function quatExtents(qx, qy, qz, qw, hx, hy, hz, out) {
  const xx = qx * qx, yy = qy * qy, zz = qz * qz, xy = qx * qy, xz = qx * qz, yz = qy * qz, wx = qw * qx, wy = qw * qy, wz = qw * qz;
  out[0] = Math.abs(1 - 2 * (yy + zz)) * hx + Math.abs(2 * (xy - wz)) * hy + Math.abs(2 * (xz + wy)) * hz;
  out[1] = Math.abs(2 * (xy + wz)) * hx + Math.abs(1 - 2 * (xx + zz)) * hy + Math.abs(2 * (yz - wx)) * hz;
  out[2] = Math.abs(2 * (xz - wy)) * hx + Math.abs(2 * (yz + wx)) * hy + Math.abs(1 - 2 * (xx + yy)) * hz;
}
function computeCol(o) {
  objCenter(o, _t3);
  quatExtents(o.qx, o.qy, o.qz, o.qw, o.bh[0], o.bh[1], o.bh[2], _t3b);
  const ex = Math.max(_t3b[0], 0.07), ez = Math.max(_t3b[2], 0.07), ey = _t3b[1];
  return { minx: _t3[0] - ex, miny: _t3[1] - ey, minz: _t3[2] - ez, maxx: _t3[0] + ex, maxy: _t3[1] + ey, maxz: _t3[2] + ez, obj: o, stamp: 0 };
}
function syncMesh(o) {
  o.mesh.position.set(o.x, o.y, o.z); o.mesh.quaternion.set(o.qx, o.qy, o.qz, o.qw); o.mesh.updateMatrix();
}
/* ---------------- 静态合批：没被碰过的物体按区块合并成一个网格 ---------------- */
const CHUNK = 8, chunks = new Map();
let batching = false;
function chunkFor(o) {
  const k = Math.floor((o.x + 32) / CHUNK) + Math.floor((o.z + 32) / CHUNK) * 64 + (o.id === 'ceilLight' ? 100000 : 0);
  let c = chunks.get(k);
  if (!c) {
    c = { objs: [], mesh: new THREE.Mesh(_emptyGeo, MAT.solid), dirty: false };
    c.mesh.castShadow = o.id !== 'ceilLight'; c.mesh.receiveShadow = true; c.mesh.matrixAutoUpdate = false;
    scene.add(c.mesh); chunks.set(k, c);
  }
  return c;
}
function unbatch(o) {
  const c = o.batch; if (!c) return;
  o.batch = null;
  const i = c.objs.indexOf(o); if (i >= 0) { c.objs[i] = c.objs[c.objs.length - 1]; c.objs.pop(); }
  c.dirty = true; o.mesh.visible = true;
}
function buildChunkGeo(objs) {
  let n = 0;
  for (const o of objs) n += o.parts.length;
  if (!n) return null;
  const pos = new Float32Array(n * 72), nor = new Float32Array(n * 72), col = new Float32Array(n * 72), emi = new Float32Array(n * 24);
  const idx = n * 24 > 65535 ? new Uint32Array(n * 36) : new Uint16Array(n * 36);
  let k = 0;
  for (const o of objs) {
    const cs = 1 - 2 * o.qy * o.qy, sn = 2 * o.qy * o.qw, P = o.parts;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], c = p.c, r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
      const hx = p.w / 2, hy = p.h / 2, hz = p.d / 2;
      for (let f = 0; f < 6; f++) {
        const N = _FACES[f][0], V = _FACES[f][1], vb = k * 24 + f * 4;
        const nx = N[0] * cs + N[2] * sn, nz = -N[0] * sn + N[2] * cs;
        for (let v = 0; v < 4; v++) {
          const q = (vb + v) * 3, lx = p.x + V[v][0] * hx, lz = p.z + V[v][2] * hz;
          pos[q] = o.x + lx * cs + lz * sn; pos[q + 1] = o.y + p.y + V[v][1] * hy; pos[q + 2] = o.z - lx * sn + lz * cs;
          nor[q] = nx; nor[q + 1] = N[1]; nor[q + 2] = nz;
          col[q] = r; col[q + 1] = g; col[q + 2] = b; emi[vb + v] = p.e;
        }
        const io = k * 36 + f * 6;
        idx[io] = vb; idx[io + 1] = vb + 1; idx[io + 2] = vb + 2; idx[io + 3] = vb; idx[io + 4] = vb + 2; idx[io + 5] = vb + 3;
      }
      k++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aEmis', new THREE.BufferAttribute(emi, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere();
  return geo;
}
function rebuildChunks() {
  for (const c of chunks.values()) {
    if (!c.dirty) continue;
    c.dirty = false;
    const old = c.mesh.geometry;
    c.mesh.geometry = buildChunkGeo(c.objs) || _emptyGeo;
    if (old !== _emptyGeo) old.dispose();
  }
}
function spawnObj(id, x, y, z, rot, variant) {
  const M = MODELS[id], mc = getModel(id, variant || 0);
  rot = rot || 0;
  const mesh = new THREE.Mesh(mc.geoS || _emptyGeo, MAT.solid);
  mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
  if (mc.geoG) { const gm = new THREE.Mesh(mc.geoG, MAT.glass); gm.renderOrder = 2; mesh.add(gm); mesh.userData.glass = gm; }
  const o = {
    id, M, parts: mc.parts, alive: null, nDet: 0, x, y, z, qx: 0, qy: Math.sin(rot / 2), qz: 0, qw: Math.cos(rot / 2), rot,
    hp: M.hp, maxHp: M.hp, mass: M.mass, state: 'static', dead: false, body: null, col: null, mesh, ownGeo: false,
    burn: 0, burning: false, char: 0, charShown: 0, spreadT: 0, support: null, fell: false, bc: null, bh: null, batch: null, vol: mc.vol,
  };
  updateLocalBox(o);
  mesh.castShadow = (o.bh[0] + o.bh[1] + o.bh[2]) > 0.3 && id !== 'window' && id !== 'ceilLight';
  syncMesh(o);
  scene.add(mesh);
  if (batching && !mc.geoG) { const c = chunkFor(o); o.batch = c; c.objs.push(o); c.dirty = true; mesh.visible = false; }
  o.col = computeCol(o); gridAdd(o.col);
  objects.push(o);
  stats.total++; stats.totalValue += M.value;
  if (id === 'ceilLight') { stats.lights++; stats.lightsAlive++; }
  return o;
}
function rebuildObj(o) {
  unbatch(o);
  const gs = buildGeo(o.parts, o.alive, o.char, false), gg = buildGeo(o.parts, o.alive, o.char, true);
  if (o.ownGeo) { if (o.mesh.geometry !== _emptyGeo) o.mesh.geometry.dispose(); if (o.mesh.userData.glass) o.mesh.userData.glass.geometry.dispose(); }
  o.mesh.geometry = gs || _emptyGeo;
  let gm = o.mesh.userData.glass;
  if (gg) {
    if (!gm) { gm = new THREE.Mesh(gg, MAT.glass); gm.renderOrder = 2; o.mesh.add(gm); o.mesh.userData.glass = gm; } else gm.geometry = gg;
  } else if (gm) { o.mesh.remove(gm); o.mesh.userData.glass = null; }
  o.ownGeo = true; o.charShown = o.char;
}
function refreshBox(o) {
  updateLocalBox(o);
  if (o.state === 'static') { gridRemove(o.col); o.col = computeCol(o); gridAdd(o.col); }
  else if (o.body) { const b = o.body; objCenter(o, _t3); b.x = _t3[0]; b.y = _t3[1]; b.z = _t3[2]; b.hx = o.bh[0]; b.hy = o.bh[1]; b.hz = o.bh[2]; }
}
function isFixed(o) { return o.M.fixed && !o.fell; }

// 让物体脱离静止，成为会飞会滚的刚体
function makeLoose(o, vx, vy, vz, spin) {
  if (o.dead) return null;
  if (o.state === 'loose') { const b = o.body; b.vx += vx; b.vy += vy; b.vz += vz; b.sleep = false; b.rest = 0; return b; }
  let c = null;
  unbatch(o);
  if (o.state === 'static') { c = o.col; gridRemove(c); o.col = null; }
  o.state = 'loose';
  objCenter(o, _t3);
  const s = spin === undefined ? 2 : spin;
  const b = {
    x: _t3[0], y: _t3[1], z: _t3[2], vx, vy, vz, qx: o.qx, qy: o.qy, qz: o.qz, qw: o.qw, wx: rand(-s, s), wy: rand(-s, s), wz: rand(-s, s),
    hx: o.bh[0], hy: o.bh[1], hz: o.bh[2], ex: 0, ey: 0, ez: 0, c: 0, glass: false, mat: o.M.mat, mass: o.mass, kind: 2, hp: 1e9,
    sleep: false, rest: 0, age: 0, idx: -1, ignore: null, obj: o, flutter: false, ground: null, dead: false, g: false, thrown: false,
  };
  o.body = b; o.support = null;
  looseObjs.push(b);
  if (c) supportCheck(c, o);
  return b;
}
function settleObject(o) {
  const b = o.body;
  const i = looseObjs.indexOf(b); if (i >= 0) looseObjs.splice(i, 1);
  o.body = null; o.state = 'static'; o.support = b.ground && !b.ground.dead ? b.ground : null;
  o.col = computeCol(o); gridAdd(o.col);
}
function syncObjFromBody(o) {
  const b = o.body;
  o.qx = b.qx; o.qy = b.qy; o.qz = b.qz; o.qw = b.qw;
  rotV(b.qx, b.qy, b.qz, b.qw, o.bc[0], o.bc[1], o.bc[2], _t3);
  o.x = b.x - _t3[0]; o.y = b.y - _t3[1]; o.z = b.z - _t3[2];
  syncMesh(o);
}
// 支撑物消失：上面的东西掉下来
function supportCheck(c, src) {
  const list = [];
  const st = ++_stamp;
  gridEach(c.minx, c.minz, c.maxx, c.maxz, (cell) => {
    for (let i = 0; i < cell.length; i++) {
      const k = cell[i], o = k.obj;
      if (!o || k.stamp === st) continue; k.stamp = st;
      if (o.dead || o.state !== 'static' || isFixed(o)) continue;
      if (o.support && o.support !== src && !o.support.dead && o.support.state === 'static') continue;
      if (k.miny < 0.04 || k.miny < c.miny + 0.03 || k.miny > c.maxy + 0.12) continue;
      const cx = (k.minx + k.maxx) / 2, cz = (k.minz + k.maxz) / 2;
      if (cx < c.minx - 0.05 || cx > c.maxx + 0.05 || cz < c.minz - 0.05 || cz > c.maxz + 0.05) continue;
      list.push(o);
    }
  });
  for (const o of list) makeLoose(o, rand(-0.4, 0.4), rand(0, 0.5), rand(-0.4, 0.4), 1.2);
  for (const pool of pools) {
    const L = pool.list;
    for (let i = 0; i < L.length; i++) {
      const b = L[i];
      if (b.sleep && b.x > c.minx - 0.1 && b.x < c.maxx + 0.1 && b.z > c.minz - 0.1 && b.z < c.maxz + 0.1 && b.y > c.miny && b.y < c.maxy + 1.5) { b.sleep = false; b.rest = 0; }
    }
  }
}

/* ---------------- 刚体积分 ---------------- */
function inRoom(x, z) { return x > -20.3 && x < 20.3 && z > -14.3 && z < 14.3; }
function integrate(b, dt) {
  // 旋转
  const wl = b.wx * b.wx + b.wy * b.wy + b.wz * b.wz;
  if (wl > 1e-6) {
    const hx = b.wx * dt * 0.5, hy = b.wy * dt * 0.5, hz = b.wz * dt * 0.5;
    const qx = b.qx, qy = b.qy, qz = b.qz, qw = b.qw;
    let nx = qx + hx * qw + hy * qz - hz * qy, ny = qy + hy * qw + hz * qx - hx * qz, nz = qz + hz * qw + hx * qy - hy * qx, nw = qw - hx * qx - hy * qy - hz * qz;
    const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
    b.qx = nx * l; b.qy = ny * l; b.qz = nz * l; b.qw = nw * l;
  }
  quatExtents(b.qx, b.qy, b.qz, b.qw, b.hx, b.hy, b.hz, _t3);
  b.ex = _t3[0]; b.ey = _t3[1]; b.ez = _t3[2];
  const sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
  let n = Math.ceil(sp * dt / 0.2); if (n < 1) n = 1; else if (n > 7) n = 7;
  const h = dt / n;
  b.g = false;
  for (let s = 0; s < n; s++) {
    if (b.flutter) {
      b.vy -= 3.2 * h; const d = 1 - 2.2 * h; b.vx = b.vx * d + rand(-5, 5) * h; b.vy *= d; b.vz = b.vz * d + rand(-5, 5) * h;
    } else b.vy -= GRAV * h;
    b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
    if (inRoom(b.x, b.z)) {
      if (b.y - b.ey < 0) {
        const vn = -b.vy; b.y = b.ey;
        if (vn > 0) {
          bodyImpact(b, null, vn, 0, 1, 0);
          b.vy = vn > 1.2 ? vn * 0.28 : 0;
          b.vx *= 0.8; b.vz *= 0.8; b.wx *= 0.82; b.wy *= 0.82; b.wz *= 0.82;
          if (vn > 2.5) { b.wx += rand(-1, 1) * vn * 0.5; b.wz += rand(-1, 1) * vn * 0.5; }
        }
        b.g = true; b.ground = null;
      } else if (b.y + b.ey > ROOM.h && b.vy > 0 && b.x > -20 && b.x < 20 && b.z > -14 && b.z < 14) { b.y = ROOM.h - b.ey; b.vy *= -0.3; }
    }
    collideBody(b);
  }
  if (b.g) {
    // 落地后逐渐躺平
    const qx = b.qx, qy = b.qy, qz = b.qz, qw = b.qw;
    const m10 = 2 * (qx * qy + qw * qz), m11 = 1 - 2 * (qx * qx + qz * qz), m12 = 2 * (qy * qz - qw * qx);
    let ax, ay, az;
    const a0 = Math.abs(m10), a1 = Math.abs(m11), a2 = Math.abs(m12);
    if (a0 >= a1 && a0 >= a2) { const s = m10 < 0 ? -1 : 1; ax = (1 - 2 * (qy * qy + qz * qz)) * s; ay = m10 * s; az = 2 * (qx * qz - qw * qy) * s; }
    else if (a1 >= a2) { const s = m11 < 0 ? -1 : 1; ax = 2 * (qx * qy - qw * qz) * s; ay = m11 * s; az = 2 * (qy * qz + qw * qx) * s; }
    else { const s = m12 < 0 ? -1 : 1; ax = 2 * (qx * qz + qw * qy) * s; ay = m12 * s; az = (1 - 2 * (qx * qx + qy * qy)) * s; }
    const al = Math.sqrt(ax * ax + az * az);
    let tilt = 0;
    if (al > 1e-4) {
      tilt = Math.asin(Math.min(1, al)); const k = tilt * 11 / al;
      b.wx = b.wx * 0.6 + (-az) * k * 0.4; b.wz = b.wz * 0.6 + ax * k * 0.4; b.wy *= 0.9;
    }
    const v2 = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz;
    if (v2 < 0.09) { b.rest += dt; if ((tilt < 0.04 && b.rest > 0.25) || b.rest > 1.4) { b.sleep = true; b.vx = b.vy = b.vz = 0; b.wx = b.wy = b.wz = 0; } }
    else b.rest = 0;
  } else b.rest = 0;
  return b.y > -45;
}
function collideBody(b) {
  const st = ++_stamp;
  let ix0 = Math.floor((b.x - b.ex - GX0) / GCELL), ix1 = Math.floor((b.x + b.ex - GX0) / GCELL), iz0 = Math.floor((b.z - b.ez - GZ0) / GCELL), iz1 = Math.floor((b.z + b.ez - GZ0) / GCELL);
  if (ix0 < 0) ix0 = 0; if (iz0 < 0) iz0 = 0; if (ix1 >= GW) ix1 = GW - 1; if (iz1 >= GH) iz1 = GH - 1;
  for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
    const cell = grid[ix + iz * GW];
    for (let i = 0; i < cell.length; i++) {
      const c = cell[i];
      if (c.stamp === st) continue; c.stamp = st;
      if (c.obj && (c.obj === b.ignore || c.obj === b.obj)) continue;
      const dx = b.x - (c.minx + c.maxx) * 0.5, px = (c.maxx - c.minx) * 0.5 + b.ex - Math.abs(dx); if (px <= 0) continue;
      const dz = b.z - (c.minz + c.maxz) * 0.5, pz = (c.maxz - c.minz) * 0.5 + b.ez - Math.abs(dz); if (pz <= 0) continue;
      const dy = b.y - (c.miny + c.maxy) * 0.5, py = (c.maxy - c.miny) * 0.5 + b.ey - Math.abs(dy); if (py <= 0) continue;
      let axis;
      if (b.vy <= 0 && b.y - b.ey > c.maxy - 0.22) axis = 1;
      else axis = px < pz ? (px < py ? 0 : 1) : (pz < py ? 2 : 1);
      if (axis === 0) {
        const s = dx < 0 ? -1 : 1; b.x += s * px; const vn = -b.vx * s;
        if (vn > 0) { bodyImpact(b, c, vn, s, 0, 0); b.vx = s * vn * 0.3; b.vz *= 0.85; b.vy *= 0.92; b.wx *= 0.85; b.wy *= 0.85; b.wz *= 0.85; }
      } else if (axis === 2) {
        const s = dz < 0 ? -1 : 1; b.z += s * pz; const vn = -b.vz * s;
        if (vn > 0) { bodyImpact(b, c, vn, 0, 0, s); b.vz = s * vn * 0.3; b.vx *= 0.85; b.vy *= 0.92; b.wx *= 0.85; b.wy *= 0.85; b.wz *= 0.85; }
      } else {
        const s = dy < 0 ? -1 : 1; b.y += s * py; const vn = -b.vy * s;
        if (vn > 0) {
          bodyImpact(b, c, vn, 0, s, 0);
          b.vy = vn > 1.2 ? s * vn * 0.28 : 0; b.vx *= 0.8; b.vz *= 0.8; b.wx *= 0.82; b.wy *= 0.82; b.wz *= 0.82;
          if (vn > 2.5) { b.wx += rand(-1, 1) * vn * 0.5; b.wz += rand(-1, 1) * vn * 0.5; }
        }
        if (s > 0) { b.g = true; b.ground = c.obj; }
      }
    }
  }
}
let _impactSoundT = 0;
function bodyImpact(b, c, speed, nx, ny, nz) {
  if (speed < 2) return;
  if (b.kind === 2) pendingImpacts.push({ o: b.obj, self: true, speed, x: b.x, y: b.y, z: b.z, nx, ny, nz });
  else if (speed > 4 && b.kind === 1 && _impactSoundT <= 0) { _impactSoundT = 0.05; SFX.play(b.mat, clamp(speed / 22, 0.1, 0.5), HOOKS.dist ? HOOKS.dist(b.x, b.y, b.z) : 0); }
  if (c && c.obj && !c.obj.dead && b.mass >= 0.4 && (b.kind === 2 ? speed > 3.5 : b.kind === 1 && speed > 5.5))
    pendingImpacts.push({ o: c.obj, self: false, speed, mass: b.mass, k: b.kind === 2 ? 1.25 : 0.7, x: b.x, y: b.y, z: b.z, nx, ny, nz });
}
function stepBodies(dt) {
  _impactSoundT -= dt;
  for (const pool of pools) {
    const L = pool.list;
    for (let i = 0; i < L.length; i++) {
      const b = L[i]; b.age += dt;
      if (b.sleep) continue;
      if (!integrate(b, dt)) { removeBody(b); i--; continue; }
      writeMatrix(b, pool);
    }
    // 软上限：回收又老又小的碎屑
    let over = bodyCount() - SOFT_CAP, guard = 0;
    while (over > 0 && guard++ < 40 && L.length) {
      pool.scan = (pool.scan + 1) % L.length;
      const b = L[pool.scan];
      if ((b.kind === 0 && b.age > 6) || (b.sleep && b.age > 25 && over > 400)) { removeBody(b); over--; }
    }
    if (pool.dirty) { pool.mesh.instanceMatrix.needsUpdate = true; pool.dirty = false; }
    if (pool.cdirty) { pool.mesh.instanceColor.needsUpdate = true; pool.cdirty = false; }
  }
  for (let i = 0; i < looseObjs.length; i++) {
    const b = looseObjs[i], o = b.obj;
    b.age += dt;
    if (!integrate(b, dt)) { // 飞出窗外
      looseObjs.splice(i, 1); i--; o.body = null;
      finishObject(o, b.x, b.y, b.z, true);
      continue;
    }
    syncObjFromBody(o);
    if (b.sleep) { settleObject(o); i--; }
  }
  // 结算撞击伤害
  if (pendingImpacts.length) {
    const P = pendingImpacts.splice(0, pendingImpacts.length);
    for (const I of P) {
      const o = I.o;
      if (o.dead || o.state === 'held') continue;
      if (I.self) {
        const dmg = Math.max(0, I.speed - 2.2) * o.maxHp * 0.12 * o.M.fragile;
        if (dmg > 0.5) damageObject(o, dmg, I.x - I.nx * 0.2, I.y - I.ny * 0.2, I.z - I.nz * 0.2, I.nx, I.ny, I.nz, 0, 0.3, { noLoose: true });
      } else {
        const dmg = Math.pow(I.mass, 0.6) * I.speed * I.k;
        damageObject(o, dmg, I.x, I.y, I.z, -I.nx, -I.ny, -I.nz, I.mass * I.speed * 0.4, 0.35);
      }
    }
  }
}

/* ---------------- 射线检测 ---------------- */
let _ax = -1, _sg = 0;
function rayAABB(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
  let tmin = 0, tmax = 1e9, ax = -1, sg = 0;
  if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return -1; }
  else { let t1 = (x0 - ox) / dx, t2 = (x1 - ox) / dx, s = -1; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; } if (t1 > tmin) { tmin = t1; ax = 0; sg = s; } if (t2 < tmax) tmax = t2; if (tmin > tmax) return -1; }
  if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return -1; }
  else { let t1 = (y0 - oy) / dy, t2 = (y1 - oy) / dy, s = -1; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; } if (t1 > tmin) { tmin = t1; ax = 1; sg = s; } if (t2 < tmax) tmax = t2; if (tmin > tmax) return -1; }
  if (Math.abs(dz) < 1e-9) { if (oz < z0 || oz > z1) return -1; }
  else { let t1 = (z0 - oz) / dz, t2 = (z1 - oz) / dz, s = -1; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; } if (t1 > tmin) { tmin = t1; ax = 2; sg = s; } if (t2 < tmax) tmax = t2; if (tmin > tmax) return -1; }
  _ax = ax; _sg = sg;
  return tmin;
}
const _lo = [0, 0, 0], _ld = [0, 0, 0], _ln = [0, 0, 0];
// 返回 {t,x,y,z,nx,ny,nz,obj,part,body,arch} 或 null
function raycast(ox, oy, oz, dx, dy, dz, maxT, skipBodies, ignoreObj) {
  let best = maxT, hit = null, hax = -1, hsg = 0;
  for (let i = 0; i < archCols.length; i++) {
    const c = archCols[i];
    const t = rayAABB(ox, oy, oz, dx, dy, dz, c.minx, c.miny, c.minz, c.maxx, c.maxy, c.maxz);
    if (t >= 0 && t < best) { best = t; hax = _ax; hsg = _sg; hit = { arch: c }; }
  }
  let nx = 0, ny = 0, nz = 0;
  if (hit) { nx = hax === 0 ? hsg : 0; ny = hax === 1 ? hsg : 0; nz = hax === 2 ? hsg : 0; }
  for (let i = 0; i < objects.length; i++) {
    const o = objects[i];
    if (o.dead || o.state === 'held' || o === ignoreObj) continue;
    if (o.state === 'static') {
      const c = o.col;
      const t = rayAABB(ox, oy, oz, dx, dy, dz, c.minx, c.miny, c.minz, c.maxx, c.maxy, c.maxz);
      if (t < 0 || t > best) continue;
    }
    rotV(-o.qx, -o.qy, -o.qz, o.qw, ox - o.x, oy - o.y, oz - o.z, _lo);
    rotV(-o.qx, -o.qy, -o.qz, o.qw, dx, dy, dz, _ld);
    const bc = o.bc, bh = o.bh;
    const tb = rayAABB(_lo[0], _lo[1], _lo[2], _ld[0], _ld[1], _ld[2], bc[0] - bh[0] - 0.01, bc[1] - bh[1] - 0.01, bc[2] - bh[2] - 0.01, bc[0] + bh[0] + 0.01, bc[1] + bh[1] + 0.01, bc[2] + bh[2] + 0.01);
    if (tb < 0 || tb > best) continue;
    const P = o.parts, A = o.alive;
    let bp = -1;
    for (let k = 0; k < P.length; k++) {
      if (A && !A[k]) continue;
      const p = P[k];
      const t = rayAABB(_lo[0], _lo[1], _lo[2], _ld[0], _ld[1], _ld[2], p.x - p.w / 2, p.y - p.h / 2, p.z - p.d / 2, p.x + p.w / 2, p.y + p.h / 2, p.z + p.d / 2);
      if (t >= 0 && t < best) { best = t; bp = k; hax = _ax; hsg = _sg; }
    }
    if (bp >= 0) {
      hit = { obj: o, part: bp };
      rotV(o.qx, o.qy, o.qz, o.qw, hax === 0 ? hsg : 0, hax === 1 ? hsg : 0, hax === 2 ? hsg : 0, _ln);
      nx = _ln[0]; ny = _ln[1]; nz = _ln[2];
    }
  }
  if (!skipBodies) {
    for (const pool of pools) {
      const L = pool.list;
      for (let i = 0; i < L.length; i++) {
        const b = L[i];
        if (b.kind !== 1) continue;
        const mx = b.x - ox, my = b.y - oy, mz = b.z - oz;
        const tca = mx * dx + my * dy + mz * dz, r = b.hx + b.hy + b.hz;
        if (tca < -r || tca > best + r) continue;
        if (mx * mx + my * my + mz * mz - tca * tca > r * r) continue;
        rotV(-b.qx, -b.qy, -b.qz, b.qw, -mx, -my, -mz, _lo);
        rotV(-b.qx, -b.qy, -b.qz, b.qw, dx, dy, dz, _ld);
        const t = rayAABB(_lo[0], _lo[1], _lo[2], _ld[0], _ld[1], _ld[2], -b.hx, -b.hy, -b.hz, b.hx, b.hy, b.hz);
        if (t >= 0 && t < best) {
          best = t; hit = { body: b };
          rotV(b.qx, b.qy, b.qz, b.qw, _ax === 0 ? _sg : 0, _ax === 1 ? _sg : 0, _ax === 2 ? _sg : 0, _ln);
          nx = _ln[0]; ny = _ln[1]; nz = _ln[2];
        }
      }
    }
  }
  if (!hit) return null;
  hit.t = best; hit.x = ox + dx * best; hit.y = oy + dy * best; hit.z = oz + dz * best;
  if (nx === 0 && ny === 0 && nz === 0) { nx = -dx; ny = -dy; nz = -dz; }
  hit.nx = nx; hit.ny = ny; hit.nz = nz;
  return hit;
}

/* ---------------- 破坏 ---------------- */
function partColor(o, p) { return o.char > 0 ? mixc(p.c, CHAR_COLOR, o.char * 0.85) : p.c; }
function spawnPiece(o, x, y, z, hx, hy, hz, c, glass, mat, px, py, pz, dx, dy, dz, force, viol, keepIgnore, forceFrag) {
  const md = Math.max(hx, hy, hz) * 2;
  const kind = !forceFrag && md >= 0.13 ? 1 : 0;
  if (kind === 0 && bodyCount() > SOFT_CAP + 600 && Math.random() < 0.6) return null;
  const mass = clamp(o.mass * hx * hy * hz * 8 / o.vol, 0.02, o.mass);
  const b = spawnBody(x, y, z, Math.max(hx, 0.006), Math.max(hy, 0.006), Math.max(hz, 0.006), o.qx, o.qy, o.qz, o.qw, c, glass, mat, mass, kind);
  if (!b) return null;
  let ox = x - px, oy = y - py, oz = z - pz;
  const d = Math.sqrt(ox * ox + oy * oy + oz * oz) + 0.001;
  ox /= d; oy /= d; oz /= d;
  const sp = (1.0 + viol * 7) * rand(0.35, 1) / (1 + d * 0.8);
  const fv = Math.min(15, force / Math.max(o.mass, 2.5)) * rand(0.4, 1) / (1 + d * 1.2);
  b.vx = ox * sp + dx * fv; b.vy = oy * sp + dy * fv + rand(0, 1.2 + viol * 2.5); b.vz = oz * sp + dz * fv;
  if (o.body) { b.vx += o.body.vx; b.vy += o.body.vy; b.vz += o.body.vz; }
  const w = 2 + viol * 9;
  b.wx = rand(-w, w); b.wy = rand(-w, w); b.wz = rand(-w, w);
  if (keepIgnore) b.ignore = o;
  return b;
}
function releasePart(o, i, px, py, pz, dx, dy, dz, force, viol, keepIgnore) {
  const p = o.parts[i];
  const c = partColor(o, p), mat = p.m || o.M.mat;
  if (p.deco) {
    rotV(o.qx, o.qy, o.qz, o.qw, p.x, p.y, p.z, _t3);
    spawnPiece(o, o.x + _t3[0], o.y + _t3[1], o.z + _t3[2], p.w / 2, p.h / 2, p.d / 2, c, false, mat, px, py, pz, dx, dy, dz, force, viol, keepIgnore, true);
    return;
  }
  let mp = lerp(1.3, 0.24, clamp(viol, 0, 1));
  if (p.g) mp = Math.min(mp, 0.3);
  let nx = clamp(Math.ceil(p.w / mp), 1, 6), ny = clamp(Math.ceil(p.h / mp), 1, 6), nz = clamp(Math.ceil(p.d / mp), 1, 6);
  const cap = p.g ? 28 : 14;
  while (nx * ny * nz > cap) { if (nx >= ny && nx >= nz) nx--; else if (ny >= nz) ny--; else nz--; }
  const sw = p.w / nx, sh = p.h / ny, sd = p.d / nz;
  for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) for (let e = 0; e < nz; e++) {
    rotV(o.qx, o.qy, o.qz, o.qw, p.x - p.w / 2 + (a + 0.5) * sw, p.y - p.h / 2 + (b + 0.5) * sh, p.z - p.d / 2 + (e + 0.5) * sd, _t3);
    spawnPiece(o, o.x + _t3[0], o.y + _t3[1], o.z + _t3[2], sw / 2, sh / 2, sd / 2, c, p.g, mat, px, py, pz, dx, dy, dz, force, viol, keepIgnore, false);
  }
}
function hitFeedback(o, px, py, pz, dmg, quiet) {
  if (quiet) return;
  const mat = o.M.mat;
  SFX.play(mat, clamp(0.35 + dmg / 120, 0.3, 1), HOOKS.dist ? HOOKS.dist(px, py, pz) : 0);
  const P = o.parts, p = P[(Math.random() * P.length) | 0];
  FX.dust(px, py, pz, clamp((dmg / 14) | 0, 2, 7), mat === 'glass' ? 0xdff2ff : partColor(o, p), 2.2);
  if (mat === 'elec' || mat === 'metal') FX.sparks(px, py, pz, 3, 4);
  stats.hits++;
  if (HOOKS.onHit) HOOKS.onHit(o, dmg);
}
// 对物体造成伤害。返回 true 表示被彻底摧毁
function damageObject(o, dmg, px, py, pz, dx, dy, dz, force, viol, opt) {
  if (o.dead || o.state === 'held') return false;
  o.hp -= dmg;
  hitFeedback(o, px, py, pz, dmg, opt && opt.quiet);
  if (o.hp <= o.maxHp * 0.3) { destroyObject(o, px, py, pz, dx, dy, dz, force, viol); return true; }
  const np = o.parts.length, want = Math.floor(np * (1 - o.hp / o.maxHp) * 0.8);
  if (np > 3 && want > o.nDet) {
    if (!o.alive) { o.alive = new Uint8Array(np); o.alive.fill(1); }
    rotV(-o.qx, -o.qy, -o.qz, o.qw, px - o.x, py - o.y, pz - o.z, _t3c);
    const lx = _t3c[0], ly = _t3c[1], lz = _t3c[2];
    let n = want - o.nDet;
    while (n-- > 0) {
      let bi = -1, bd = 1e9;
      for (let i = 0; i < np; i++) {
        if (!o.alive[i]) continue;
        const p = o.parts[i];
        const ex = Math.max(0, Math.abs(p.x - lx) - p.w / 2), ey = Math.max(0, Math.abs(p.y - ly) - p.h / 2), ez = Math.max(0, Math.abs(p.z - lz) - p.d / 2);
        const d = ex * ex + ey * ey + ez * ez + (p.w + p.h + p.d) * 0.02;
        if (d < bd) { bd = d; bi = i; }
      }
      if (bi < 0) break;
      o.alive[bi] = 0; o.nDet++;
      releasePart(o, bi, px, py, pz, dx, dy, dz, force, viol, true);
    }
    rebuildObj(o); refreshBox(o);
  }
  if (o.M.hang && !o.fell && o.hp < o.maxHp * 0.62) { o.fell = true; makeLoose(o, dx * 1.5, 0.5, dz * 1.5, 2); }
  else if (!isFixed(o) && force > 0 && !(opt && opt.noLoose)) {
    const v = force / o.mass;
    if (v > 1.2) { const s = Math.min(v, 18); makeLoose(o, dx * s, dy * s + s * 0.22, dz * s, Math.min(6, 1 + s * 0.4)); }
  }
  return false;
}
function destroyObject(o, px, py, pz, dx, dy, dz, force, viol) {
  if (o.dead) return;
  const P = o.parts;
  for (let i = 0; i < P.length; i++) { if (o.alive && !o.alive[i]) continue; releasePart(o, i, px, py, pz, dx, dy, dz, force, viol, false); }
  objCenter(o, _t3);
  finishObject(o, _t3[0], _t3[1], _t3[2], false);
}
function finishObject(o, cx, cy, cz, silent) {
  if (o.dead) return;
  o.dead = true; unbatch(o);
  if (o.body) { const i = looseObjs.indexOf(o.body); if (i >= 0) looseObjs.splice(i, 1); o.body = null; }
  if (o.mesh.parent) o.mesh.parent.remove(o.mesh);
  if (o.ownGeo) { if (o.mesh.geometry !== _emptyGeo) o.mesh.geometry.dispose(); if (o.mesh.userData.glass) o.mesh.userData.glass.geometry.dispose(); }
  const c = o.col; o.col = null;
  if (c) { gridRemove(c); supportCheck(c, o); }
  stats.destroyed++; stats.money += o.M.value; stats.combo++; stats.comboT = 2.6;
  if (o.id === 'ceilLight') { stats.lightsAlive--; updateAmbient(); }
  if (!silent) {
    const dist = HOOKS.dist ? HOOKS.dist(cx, cy, cz) : 0;
    SFX.play('crash', clamp(0.3 + o.mass / 60, 0.3, 1), dist);
    SFX.play(o.M.mat, 0.9, dist);
    deathFx(o, cx, cy, cz);
  }
  if (HOOKS.onDestroy) HOOKS.onDestroy(o, silent);
}
function updateAmbient() {
  const f = stats.lights ? stats.lightsAlive / stats.lights : 1;
  hemi.intensity = 0.36 + 0.28 * f; sun.intensity = 0.3 + 0.14 * f; // 灯砸得越多，办公室越暗
}
function spawnPaper(x, y, z, n, color) {
  for (let i = 0; i < n; i++) {
    const a = rand(TAU);
    const b = spawnBody(x + rand(-0.15, 0.15), y + rand(0, 0.3), z + rand(-0.15, 0.15), 0.105, 0.002, 0.148, 0, Math.sin(a / 2), 0, Math.cos(a / 2), color || 0xf7f6f0, false, 'paper', 0.01, 0);
    if (!b) break;
    b.flutter = true; b.vx = rand(-3, 3); b.vy = rand(2, 6); b.vz = rand(-3, 3); b.wx = rand(-4, 4); b.wy = rand(-4, 4); b.wz = rand(-4, 4);
  }
}
function deathFx(o, x, y, z) {
  const fx = o.M.fx; if (!fx) return;
  if (fx.includes('spark')) { FX.sparks(x, y, z, 22, 6); SFX.play('zap', 1); flashLight(x, y, z, 0x9fd0ff, 1.6, 0.18); FX.smoke(x, y, z, 4, 0.2, true); }
  if (fx.includes('paper')) spawnPaper(x, y, z, o.id === 'copier' ? 26 : o.id === 'filing' ? 18 : 9);
  if (fx.includes('water')) {
    FX.water(x, y, z, o.id === 'waterCooler' ? 70 : 18); SFX.play('water', 1);
    if (o.id === 'waterCooler') for (let i = 0; i < 12; i++) { const px = x + rand(-1.2, 1.2), pz = z + rand(-1.2, 1.2); if (inRoom(px, pz) && Math.abs(px) < 19.8 && Math.abs(pz) < 13.8) addDecal(px, 0.003 + i * 0.0004, pz, 0, 1, 0, rand(0.25, 0.6), 0x5f93b8); }
  }
  if (fx.includes('gas')) { FX.gas(x, y, z, 80); SFX.play('gas', 1); after(0.05, () => blast(x, y, z, 3.2, 20, 260, 0.2, { noFx: true })); }
  if (fx.includes('boom')) after(0.12, () => blast(x, y, z, 2.8, 120, 240, 0.7, { small: true }));
  if (fx.includes('cans')) {
    const pc = [0xe04a3a, 0x50c878, 0xf5a623, 0x4a90e2, 0xa060e0, 0xf0f0f0];
    for (let i = 0; i < 16; i++) {
      const b = spawnBody(x + rand(-0.3, 0.3), y + rand(-0.6, 0.4), z + rand(-0.2, 0.2), 0.031, 0.058, 0.031, rand(-1, 1), rand(-1, 1), 0, 1, pc[i % 6], false, 'metal', 0.35, 1);
      if (!b) break;
      const l = Math.hypot(b.qx, b.qy, b.qz, b.qw); b.qx /= l; b.qy /= l; b.qw /= l;
      b.vx = rand(-4, 4); b.vy = rand(1, 5); b.vz = rand(-4, 4); b.wx = rand(-8, 8); b.wz = rand(-8, 8);
    }
  }
  if (fx.includes('cash')) {
    SFX.play('cash', 1);
    spawnPaper(x, y, z, 40, 0x58b06a);
    for (let i = 0; i < 3; i++) { const g = spawnObj('cashBag', x + rand(-0.3, 0.3), y + rand(0, 0.3), z + rand(-0.3, 0.3), rand(TAU), 0); makeLoose(g, rand(-3, 3), rand(2, 5), rand(-3, 3), 4); }
  }
}
function splitBody(b, viol) {
  const d = [b.hx * 2, b.hy * 2, b.hz * 2];
  const n = d.map((v) => (v > 0.16 ? (v > 0.7 && viol > 0.5 ? 3 : 2) : 1));
  if (n[0] * n[1] * n[2] === 1) { b.kind = 0; return; }
  const sw = d[0] / n[0], sh = d[1] / n[1], sd = d[2] / n[2];
  for (let a = 0; a < n[0]; a++) for (let c = 0; c < n[1]; c++) for (let e = 0; e < n[2]; e++) {
    const lx = -b.hx + (a + 0.5) * sw, ly = -b.hy + (c + 0.5) * sh, lz = -b.hz + (e + 0.5) * sd;
    rotV(b.qx, b.qy, b.qz, b.qw, lx, ly, lz, _t3);
    const kind = Math.max(sw, sh, sd) >= 0.13 ? 1 : 0;
    const nb = spawnBody(b.x + _t3[0], b.y + _t3[1], b.z + _t3[2], sw / 2, sh / 2, sd / 2, b.qx, b.qy, b.qz, b.qw, b.c, b.glass, b.mat, Math.max(0.02, b.mass / (n[0] * n[1] * n[2])), kind);
    if (!nb) continue;
    const l = Math.hypot(_t3[0], _t3[1], _t3[2]) + 0.01, s = 1 + viol * 4;
    nb.vx = b.vx + _t3[0] / l * s * rand(0.3, 1); nb.vy = b.vy + _t3[1] / l * s * rand(0.3, 1) + rand(0, 1.5); nb.vz = b.vz + _t3[2] / l * s * rand(0.3, 1);
    nb.wx = b.wx + rand(-5, 5); nb.wy = b.wy + rand(-5, 5); nb.wz = b.wz + rand(-5, 5);
    nb.ignore = b.ignore;
  }
  removeBody(b);
}
// 击中一个碎块
function damageBody(b, dmg, dx, dy, dz, force, viol) {
  if (b.dead) return;
  b.sleep = false; b.rest = 0;
  const dv = Math.min(20, force / Math.max(b.mass, 0.5));
  b.vx += dx * dv; b.vy += dy * dv + dv * 0.2; b.vz += dz * dv;
  b.wx += rand(-6, 6); b.wy += rand(-6, 6); b.wz += rand(-6, 6);
  SFX.play(b.mat, 0.4, HOOKS.dist ? HOOKS.dist(b.x, b.y, b.z) : 0);
  FX.dust(b.x, b.y, b.z, 2, b.c, 1.5);
  if (dmg >= b.hp) splitBody(b, viol); else b.hp -= dmg * 0.5;
}
// 统一处理射线命中
function applyHit(h, dmg, dx, dy, dz, force, viol) {
  if (h.obj) return damageObject(h.obj, dmg, h.x, h.y, h.z, dx, dy, dz, force, viol);
  if (h.body) damageBody(h.body, dmg, dx, dy, dz, force, viol);
  return false;
}
// 爆炸 / 范围冲击
function blast(x, y, z, R, dmg, force, viol, opt) {
  opt = opt || {};
  if (!opt.noFx) {
    if (opt.small) { FX.sparks(x, y, z, 16, 7); FX.fire(x, y, z, 14, 0.3, 2.5); FX.smoke(x, y, z, 8, 0.4, true); SFX.play('boom', 0.5, HOOKS.dist ? HOOKS.dist(x, y, z) : 0); flashLight(x, y + 0.3, z, 0xffb060, 2.2, 0.22); }
    else { FX.explosion(x, y, z, R); SFX.play('boom', 1, HOOKS.dist ? HOOKS.dist(x, y, z) : 0); flashLight(x, y + 0.5, z, 0xffb060, 4.5, 0.4); }
    if (y < 2.2 && inRoom(x, z)) scorch(x, z, R * (opt.small ? 0.6 : 0.8));
    if (HOOKS.shake) HOOKS.shake(x, y, z, opt.small ? 0.35 : 1);
  }
  const n0 = objects.length;
  for (let i = 0; i < n0; i++) {
    const o = objects[i];
    if (o.dead || o.state === 'held' || o === opt.exclude) continue;
    let cx, cy, cz, d;
    if (o.state === 'static') {
      const c = o.col;
      cx = clamp(x, c.minx, c.maxx); cy = clamp(y, c.miny, c.maxy); cz = clamp(z, c.minz, c.maxz);
    } else { cx = o.body.x; cy = o.body.y; cz = o.body.z; }
    d = Math.hypot(cx - x, cy - y, cz - z);
    if (d >= R) continue;
    const f = 1 - d / R;
    objCenter(o, _t3c);
    let dx = _t3c[0] - x, dy = _t3c[1] - y + 0.35, dz = _t3c[2] - z; const l = Math.hypot(dx, dy, dz) + 0.001; dx /= l; dy /= l; dz /= l;
    damageObject(o, dmg * f, cx, cy, cz, dx, dy, dz, force * f, clamp(viol * (0.4 + f * 0.6), 0, 1), { quiet: true });
  }
  const targets = [];
  for (const pool of pools) {
    const L = pool.list;
    for (let i = 0; i < L.length; i++) { const b = L[i]; const ddx = b.x - x, ddy = b.y - y, ddz = b.z - z; if (ddx * ddx + ddy * ddy + ddz * ddz < R * R) targets.push(b); }
  }
  let splits = 0;
  for (const b of targets) {
    if (b.dead) continue;
    let dx = b.x - x, dy = b.y - y + 0.25, dz = b.z - z; const d = Math.hypot(dx, dy, dz) + 0.001, f = Math.max(0, 1 - d / R);
    dx /= d; dy /= d; dz /= d;
    const dv = Math.min(24, force * f / Math.max(b.mass, 0.8)) * rand(0.6, 1);
    b.vx += dx * dv; b.vy += dy * dv; b.vz += dz * dv; b.wx += rand(-8, 8) * f; b.wy += rand(-8, 8) * f; b.wz += rand(-8, 8) * f;
    b.sleep = false; b.rest = 0;
    if (b.kind === 1 && dmg * f > b.hp * 1.5 && splits < 90) { splits++; splitBody(b, viol); }
  }
  if (HOOKS.playerPush && !opt.noFx) HOOKS.playerPush(x, y, z, R, force);
}

/* ---------------- 燃烧 ---------------- */
function ignite(o, t) {
  if (o.dead || o.state === 'held') return;
  if (!o.burning) { o.burning = true; burning.push(o); }
  o.burn = Math.max(o.burn, t);
}
function updateBurning(dt) {
  for (let i = burning.length - 1; i >= 0; i--) {
    const o = burning[i];
    if (o.dead || o.burn <= 0) { o.burning = false; burning.splice(i, 1); continue; }
    const fl = FLAM[o.M.mat] || 0;
    o.burn -= dt;
    if (fl >= 0.4) o.burn = Math.max(o.burn, 0.8);
    const size = o.bh[0] + o.bh[1] + o.bh[2];
    let n = dt * (5 + size * 14); n = (n | 0) + (Math.random() < n % 1 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const p = o.parts[(Math.random() * o.parts.length) | 0];
      rotV(o.qx, o.qy, o.qz, o.qw, p.x + rand(-p.w, p.w) * 0.5, p.y + p.h * 0.5, p.z + rand(-p.d, p.d) * 0.5, _t3);
      FX.fire(o.x + _t3[0], o.y + _t3[1], o.z + _t3[2], 1, 0.03, 0.4);
      if (Math.random() < 0.12) FX.smoke(o.x + _t3[0], o.y + _t3[1] + 0.3, o.z + _t3[2], 1, 0.05, true);
    }
    o.char = Math.min(1, o.char + dt * 0.3);
    if (o.char - o.charShown > 0.14) rebuildObj(o);
    objCenter(o, _t3c);
    const cx = _t3c[0], cy = _t3c[1], cz = _t3c[2];
    o.spreadT += dt;
    if (o.spreadT > 0.5) {
      o.spreadT = 0;
      for (let k = 0; k < objects.length; k++) {
        const q = objects[k];
        if (q.dead || q.burning || q.state !== 'static') continue;
        const f2 = FLAM[q.M.mat] || 0; if (f2 <= 0) continue;
        const c = q.col;
        const ddx = Math.max(c.minx - cx, 0, cx - c.maxx), ddy = Math.max(c.miny - cy, 0, cy - c.maxy), ddz = Math.max(c.minz - cz, 0, cz - c.maxz);
        if (ddx * ddx + ddy * ddy + ddz * ddz < (0.5 + size * 0.5) ** 2 && Math.random() < 0.22 * f2) ignite(q, 3);
      }
    }
    damageObject(o, dt * o.maxHp * (fl >= 0.4 ? 0.17 : 0.06), cx, cy, cz, 0, 1, 0, 0, 0.25, { noLoose: true, quiet: true });
  }
}

function resetPhysics() {
  for (const o of objects) {
    if (o.mesh.parent) o.mesh.parent.remove(o.mesh);
    if (o.ownGeo && !o.dead) { if (o.mesh.geometry !== _emptyGeo) o.mesh.geometry.dispose(); if (o.mesh.userData.glass) o.mesh.userData.glass.geometry.dispose(); }
  }
  objects.length = 0; looseObjs.length = 0; burning.length = 0; timers.length = 0; pendingImpacts.length = 0; archCols.length = 0;
  for (const c of chunks.values()) { scene.remove(c.mesh); if (c.mesh.geometry !== _emptyGeo) c.mesh.geometry.dispose(); }
  chunks.clear();
  for (const cell of grid) cell.length = 0;
  for (const pool of pools) { pool.list.length = 0; pool.mesh.count = 0; }
  particles.n = 0; clearDecals();
  Object.assign(stats, { money: 0, destroyed: 0, total: 0, totalValue: 0, combo: 0, comboT: 0, lights: 0, lightsAlive: 0, hits: 0 });
  updateAmbient();
}
