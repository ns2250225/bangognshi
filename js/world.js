'use strict';
/* ============================================================
 * world.js —— 办公室建筑与物品布局
 * ============================================================ */
let archMesh = null, ceilMesh = null, skyMesh = null;
const PI = Math.PI;

function buildSky() {
  if (skyMesh) return;
  const m = new MB(), r = mulberry32(2024);
  m.b(0, -82, 0, 900, 2, 900, 0x7c8878);
  const pal = [0x8ea0b4, 0x9aa7b5, 0x7f8fa3, 0xa9b4c0, 0xb7a99a, 0x6f7f95, 0xc2c8cf];
  for (let i = 0; i < 80; i++) {
    const a = r() * TAU, dist = 62 + r() * 190, w = 12 + r() * 20, d = 12 + r() * 20, top = -45 + r() * 85 - dist * 0.08;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist, c = pal[(r() * pal.length) | 0];
    m.b(x, -80, z, w, top + 80, d, c);
    const wc = r() < 0.5 ? shade(c, 0.62) : 0x4a6078;
    for (let y = top - 3; y > Math.max(-60, top - 46); y -= 4.2) m.b(x, y, z, w + 0.3, 1.5, d + 0.3, wc);
    if (r() < 0.4) m.b(x + (r() - 0.5) * w * 0.4, top, z + (r() - 0.5) * d * 0.4, w * 0.3, 2 + r() * 4, d * 0.3, shade(c, 0.8));
  }
  skyMesh = new THREE.Mesh(buildGeo(m.p, null, 0, false), MAT.solid);
  skyMesh.matrixAutoUpdate = false; skyMesh.updateMatrix();
  scene.add(skyMesh);
}

function buildArch() {
  const H = ROOM.h, m = new MB(), c = new MB();
  const WALL = 0xe9e7e0, TRIM = 0xf6f5f1, BASE = 0x70747c;
  // ---- 地面（分区铺装）
  for (let x = -20; x < 20; x += 2) for (let z = -14; z < 14; z += 2) {
    const cx = x + 1, cz = z + 1; let pal;
    if (cx > 8 && cz > 8) pal = [0xd9d5c9, 0xcbc7ba];
    else if (cx < -8 && cz > 8) pal = [0xb58f62, 0xa9855a];
    else if (cz > 8) pal = [0x6c7078, 0x62666e];
    else if (cx < -12 && cz < -8) pal = [0x4f6a80, 0x49637a];
    else if (cx > 12 && cz < -8) pal = [0x7a5a3c, 0x72543a];
    else pal = [0x5d6877, 0x566170];
    m.b(cx, -0.2, cz, 2, 0.2, 2, pal[((x / 2 + z / 2) & 1)]);
  }
  m.b(0, -0.2, 0, 40.6, 0.19, 28.6, 0x55585e);
  addArchCol(-20.3, -1, -14.3, 20.3, 0, 14.3, false);
  // ---- 天花板
  for (let x = -20; x < 20; x += 2) for (let z = -14; z < 14; z += 2) c.b(x + 1, H, z + 1, 2, 0.2, 2, ((x / 2 + z / 2) & 1) ? 0xeeeeea : 0xe5e5e1);
  addArchCol(-21, H, -15, 21, H + 1, 15, false);
  // ---- 北墙（带窗）
  const nN = 13, mN = (40 - nN * 2.4) / (nN + 1);
  m.b(0, 0, -14.15, 40.6, 0.9, 0.3, WALL); m.b(0, 2.7, -14.15, 40.6, H - 2.7, 0.3, WALL);
  m.b(0, 0.9, -14.08, 40, 0.03, 0.22, TRIM);
  addArchCol(-21.5, -1, -15.5, 21.5, 0.9, -14); addArchCol(-21.5, 2.7, -15.5, 21.5, H + 1, -14);
  for (let i = 0; i <= nN; i++) {
    const x = -20 + mN / 2 + i * (2.4 + mN);
    m.b(x, 0.9, -14.15, mN, 1.8, 0.3, WALL);
    addArchCol(x - mN / 2, 0.9, -15.5, x + mN / 2, 2.7, -14);
    if (i < nN) spawnObj('window', x + mN / 2 + 1.2, 0.9, -14.1, 0, 0);
  }
  // ---- 西墙（带窗）
  const nW = 9, mW = (28 - nW * 2.4) / (nW + 1);
  m.b(-20.15, 0, 0, 0.3, 0.9, 28.6, WALL); m.b(-20.15, 2.7, 0, 0.3, H - 2.7, 28.6, WALL);
  m.b(-20.08, 0.9, 0, 0.22, 0.03, 28, TRIM);
  addArchCol(-21.5, -1, -15.5, -20, 0.9, 15.5); addArchCol(-21.5, 2.7, -15.5, -20, H + 1, 15.5);
  for (let i = 0; i <= nW; i++) {
    const z = -14 + mW / 2 + i * (2.4 + mW);
    m.b(-20.15, 0.9, z, 0.3, 1.8, mW, WALL);
    addArchCol(-21.5, 0.9, z - mW / 2, -20, 2.7, z + mW / 2);
    if (i < nW) spawnObj('window', -20.1, 0.9, z + mW / 2 + 1.2, PI / 2, 0);
  }
  // ---- 东墙 / 南墙（实墙）
  m.b(20.15, 0, 0, 0.3, H, 28.6, WALL); addArchCol(20, -1, -15.5, 21.5, H + 1, 15.5);
  m.b(0, 0, 14.15, 40.6, H, 0.3, WALL); addArchCol(-21.5, -1, 14, 21.5, H + 1, 15.5);
  m.b(19.99, 0, 0, 0.02, 0.1, 28, BASE); m.b(0, 0, 13.99, 40, 0.1, 0.02, BASE);
  m.b(0, 0, -13.99, 40, 0.1, 0.02, BASE); m.b(-19.99, 0, 0, 0.02, 0.1, 28, BASE);
  m.b(19.985, 1.0, 0, 0.012, 0.05, 28, 0xd8d5cc);
  // 大门
  m.b(0, 0, 13.97, 2.6, 2.3, 0.06, 0x3a3d44);
  m.b(-0.62, 0.05, 13.93, 1.18, 2.2, 0.04, 0x8a5c38); m.b(0.62, 0.05, 13.93, 1.18, 2.2, 0.04, 0x8a5c38);
  m.b(-0.62, 1.1, 13.905, 0.5, 0.9, 0.012, 0x9fd4ee, { e: 0.3 }); m.b(0.62, 1.1, 13.905, 0.5, 0.9, 0.012, 0x9fd4ee, { e: 0.3 });
  m.b(-0.1, 0.95, 13.89, 0.03, 0.3, 0.04, C.chrome); m.b(0.1, 0.95, 13.89, 0.03, 0.3, 0.04, C.chrome);
  // 柱子
  for (const px of [-6.2, 6.2]) {
    m.b(px, 0, 8.0, 0.6, H, 0.6, 0xc2c0b8); m.b(px, 0, 8.0, 0.64, 0.12, 0.64, BASE);
    addArchCol(px - 0.3, 0, 7.7, px + 0.3, H, 8.3);
  }
  archMesh = new THREE.Mesh(buildGeo(m.p, null, 0, false), MAT.solid);
  archMesh.receiveShadow = true; archMesh.matrixAutoUpdate = false; archMesh.updateMatrix();
  ceilMesh = new THREE.Mesh(buildGeo(c.p, null, 0, false), MAT.solid);
  ceilMesh.matrixAutoUpdate = false; ceilMesh.updateMatrix();
  scene.add(archMesh, ceilMesh);
}

function buildOffice(seed) {
  const R = mulberry32(seed || 996), rnd = (a, b) => a + R() * (b - a), H = ROOM.h;
  const V = (id) => (R() * MODELS[id].variants) | 0;
  const put = (id, x, z, rot, v, y) => spawnObj(id, x, y || 0, z, rot || 0, v === undefined ? V(id) : v);
  const rel = (p, lx, lz) => { const c = Math.cos(p.rot), s = Math.sin(p.rot); return [p.x + lx * c + lz * s, p.z - lx * s + lz * c]; };
  const on = (p, id, lx, lz, ro, v) => {
    const top = p.M.top !== undefined ? p.M.top : p.bc[1] + p.bh[1], [x, z] = rel(p, lx, lz);
    const o = spawnObj(id, x, p.y + top, z, p.rot + (ro || 0), v === undefined ? V(id) : v);
    o.support = p; return o;
  };
  const near = (p, id, lx, lz, ro, v) => { const [x, z] = rel(p, lx, lz); return spawnObj(id, x, 0, z, p.rot + (ro || 0), v === undefined ? V(id) : v); };

  batching = true;
  buildArch();

  /* ---------- 工位 ---------- */
  const EXTRA = ['mug', 'mug', 'mug', 'phone', 'deskLamp', 'paperStack', 'paperStack', 'penHolder', 'deskPlant', 'photoFrame', 'milktea', 'milktea', 'stapler', 'takeout', 'binders'];
  function workstation(x, z, rot) {
    const d = put('desk', x, z, rot);
    near(d, 'chair', rnd(-0.15, 0.15), 0.72 + rnd(0, 0.3), PI + rnd(-0.7, 0.7));
    const t = R();
    let slots = [[-0.58, 0.03], [-0.52, 0.21], [0.63, 0.22], [0.64, -0.04]];
    if (t < 0.5) { on(d, 'monitor', rnd(-0.05, 0.05), -0.2, rnd(-0.1, 0.1)); slots.push([-0.5, -0.24], [0.6, -0.26]); }
    else if (t < 0.78) { on(d, 'monitor', -0.3, -0.2, 0.22); on(d, 'monitor', 0.3, -0.2, -0.22); }
    else { on(d, 'laptop', rnd(-0.1, 0.1), 0.02, rnd(-0.15, 0.15)); slots.push([-0.5, -0.24], [0.6, -0.26]); if (R() < 0.4) on(d, 'monitor', rnd(-0.05, 0.05), -0.25, 0); }
    if (t < 0.78) {
      on(d, 'keyboard', rnd(-0.03, 0.03), 0.14, rnd(-0.06, 0.06)); on(d, 'mouse', 0.36, 0.15, rnd(-0.15, 0.15));
      if (R() < 0.85) near(d, 'pcTower', -0.5, -0.04, 0);
    }
    for (let i = slots.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [slots[i], slots[j]] = [slots[j], slots[i]]; }
    const n = Math.min(slots.length, 2 + ((R() * 3) | 0)), used = {};
    for (let i = 0; i < n; i++) {
      let id = EXTRA[(R() * EXTRA.length) | 0];
      const s = slots[i], back = s[1] < -0.2;
      if (id === 'binders' && !(back && s[0] < 0)) id = 'mug';
      if (id === 'paperStack' && back) id = 'penHolder';
      if (used[id] && id !== 'mug' && id !== 'paperStack') continue;
      used[id] = 1;
      on(d, id, s[0] + rnd(-0.02, 0.02), s[1] + rnd(-0.02, 0.02), id === 'binders' ? 0 : rnd(-0.5, 0.5));
    }
    if (R() < 0.35) near(d, 'trashBin', -0.12 + rnd(-0.08, 0.08), -0.1, 0);
    if (R() < 0.3) near(d, 'backpack', R() < 0.5 ? -0.95 : 0.95, 0.75 + rnd(0, 0.3), rnd(-1, 1));
  }
  function cluster(cx, cz, cols) {
    for (let i = 0; i < cols; i++) {
      const x = cx + (i - (cols - 1) / 2) * 1.5;
      workstation(x, cz - 0.41, PI); workstation(x, cz + 0.41, 0);
      put('partition', x, cz, 0, (R() * 3) | 0);
    }
    for (let i = 1; i < cols; i++) {
      const x = cx + (i - cols / 2) * 1.5;
      put('partition', x, cz - 0.44, PI / 2, 3); put('partition', x, cz + 0.44, PI / 2, 3);
    }
  }
  for (const cx of [-7.5, 0, 7.5]) for (const cz of [-4.2, 2.2]) cluster(cx, cz, 3);
  cluster(15.5, -3.7, 2);
  cluster(-15.6, 3.7, 2);

  /* ---------- 会议室（西北角，玻璃隔断） ---------- */
  for (const x of [-19, -17, -15]) put('glassWall', x, -8, 0, 0);
  put('glassWall', -13.5, -8, 0, 2); put('glassWall', -12.5, -8, 0, 1);
  for (const z of [-13, -11, -9]) put('glassWall', -12, z, PI / 2, 0);
  const mt = put('meetingTable', -16, -11, 0);
  for (const x of [-17.5, -16.5, -15.5, -14.5]) { put('chair', x + rnd(-0.1, 0.1), -12.1, rnd(-0.3, 0.3), 0); put('chair', x + rnd(-0.1, 0.1), -9.9, PI + rnd(-0.3, 0.3), 3); }
  put('chair', -18.65, -11, PI / 2, 0); put('chair', -13.35, -11, -PI / 2, 3);
  on(mt, 'speakerphone', 0.5, 0, 0.3); on(mt, 'laptop', -1.2, 0.38, 0.1); on(mt, 'laptop', 0.3, -0.4, PI - 0.15); on(mt, 'laptop', 1.3, 0.36, -0.1);
  on(mt, 'mug', -0.7, 0.3, 1); on(mt, 'mug', 0.9, -0.35, 2); on(mt, 'paperStack', -0.4, -0.38, 0.2); on(mt, 'paperStack', 0.75, 0.4, -0.3); on(mt, 'milktea', -1.6, -0.3, 0);
  on(mt, 'penHolder', -0.05, 0.05, 0);
  put('tvStand', -19.25, -11, PI / 2, 0);
  put('whiteboardStand', -13.4, -13.0, -0.7, 0);
  put('projector', -16, -11, -PI / 2, 0, H - 0.44);
  put('plant', -19.3, -8.7, 0, 0); put('plant', -12.65, -13.4, 0, 1);

  /* ---------- 老板办公室（东北角） ---------- */
  put('glassWall', 12.5, -8, 0, 1); put('glassWall', 13.5, -8, 0, 2);
  for (const x of [15, 17, 19]) put('glassWall', x, -8, 0, 0);
  for (const z of [-13, -11, -9]) put('glassWall', 12, z, PI / 2, 0);
  const ed = put('execDesk', 17, -11, PI / 2);
  put('execChair', 18.05, -11, -PI / 2 + 0.15);
  put('chair', 15.6, -11.55, PI / 2 + 0.2, 3); put('chair', 15.6, -10.45, PI / 2 - 0.2, 3);
  on(ed, 'monitor', 0.45, -0.22, -0.25, 2); on(ed, 'laptop', -0.1, 0.08, 0.1); on(ed, 'phone', -0.78, -0.05, 0.2); on(ed, 'deskLamp', 0.88, -0.3, 0, 2);
  on(ed, 'trophy', -0.82, -0.34, PI); on(ed, 'globe', 0.82, 0.22, 0); on(ed, 'photoFrame', -0.45, -0.3, 0.3); on(ed, 'mug', 0.35, 0.28, 0, 4); on(ed, 'paperStack', -0.55, 0.22, 0.2);
  put('bookshelf', 19.83, -13.3, -PI / 2, 1); put('bookshelf', 19.83, -12.25, -PI / 2, 1);
  put('painting', 19.97, -10.4, -PI / 2, 1, 1.5);
  put('ac', 19.88, -8.8, -PI / 2, 0, 2.6);
  put('sofa', 14.6, -13.4, 0, 2); put('coffeeTable', 14.6, -12.2, 0);
  put('floorLamp', 12.7, -13.4, 0); put('plant', 12.65, -8.7, 0, 3);
  put('safe', 19.62, -8.55, -PI / 2);

  /* ---------- 北侧：文印区 / 休闲区 / 机房 ---------- */
  put('copier', -10.8, -13.5, 0);
  const lc = put('lateral', -9.6, -13.7, 0, 1); on(lc, 'printer', -0.1, 0, 0); on(lc, 'paperStack', 0.32, 0.02, 0.2, 2);
  const b1 = put('box', -8.55, -13.6, 0.1, 1); on(b1, 'box', 0.02, 0, 0.3, 0); put('box', -7.95, -13.55, -0.2, 2); put('box', -8.3, -13.0, 0.5, 0);
  for (let i = 0; i < 5; i++) put('filing', -6.9 + i * 0.5, -13.62, 0, i % 3);
  for (let i = 0; i < 3; i++) put('bookshelf', -3.7 + i * 1.03, -13.78, 0);
  put('arcade', 0.15, -13.5, 0, 0); put('arcade', 1.0, -13.5, 0, 1);
  put('locker', 2.3, -13.72, 0, 1); put('locker', 3.24, -13.72, 0, 0);
  put('fan', 4.4, -13.4, 0.3); put('plant', 5.3, -13.5, 0, 2);
  put('box', 6.3, -13.6, 0, 1); put('box', 6.25, -13.05, 0.4, 2);
  put('extinguisher', 7.4, -13.75, 0);
  for (let i = 0; i < 3; i++) put('serverRack', 8.6 + i * 0.7, -13.45, 0);
  put('floorAC', 11.2, -13.7, 0);
  put('beanbag', -1.3, -10.3, rnd(0, 6)); put('beanbag', 0.3, -9.7, rnd(0, 6)); put('beanbag', -0.5, -11.3, rnd(0, 6)); put('beanbag', 1.2, -11.1, rnd(0, 6));
  put('floorLamp', 1.9, -10.0, 0);
  const pp = put('pingpong', 5.8, -10.6, 0); on(pp, 'paddle', -0.9, 0.3, 0.5, 0); on(pp, 'paddle', 0.8, -0.35, 2.4, 1);
  put('whiteboardStand', -6.6, -9.3, 0, 1); put('plant', -11.3, -9.0, 0, 0);

  /* ---------- 东侧：讨论区 / 资料墙 ---------- */
  for (let i = 0; i < 4; i++) put('filing', 19.68, -6.9 + i * 0.5, -PI / 2, (i + 1) % 3);
  put('painting', 19.97, -3.6, -PI / 2, 3, 1.25);
  put('tvWall', 19.96, -0.6, -PI / 2, 0, 1.2);
  put('whiteboard', 19.97, 2.9, -PI / 2, 0, 1.0);
  put('clock', 19.97, 1.15, -PI / 2, 0, 2.5);
  put('ac', 19.88, 5.0, -PI / 2, 0, 2.6);
  put('bookshelf', 19.83, 5.4, -PI / 2, 2); put('bookshelf', 19.83, 6.45, -PI / 2, 0);
  put('plant', 19.35, 7.5, 0, 1);
  const rt = put('roundTable', 16.2, 2.6, 0, 1);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; put('stool', 16.2 + Math.sin(a) * 0.82, 2.6 + Math.cos(a) * 0.82, a + PI + rnd(-0.2, 0.2)); }
  on(rt, 'laptop', -0.1, 0.12, 0.4); on(rt, 'milktea', 0.25, -0.15, 0); on(rt, 'paperStack', -0.2, -0.22, 1.2, 0);
  put('extinguisher', 19.7, 4.2, -PI / 2);

  /* ---------- 西侧：沙发区 / 储物 ---------- */
  put('sofa', -16.5, -6.6, 0, 0); put('sofa', -16.5, -2.6, PI, 1);
  const ct = put('coffeeTable', -16.5, -4.6, 0); on(ct, 'paperStack', -0.3, 0.05, 0.4, 0); on(ct, 'mug', 0.3, -0.1, 0); on(ct, 'deskPlant', 0.05, 0.15, 0, 1);
  put('armchair', -14.1, -4.6, -PI / 2); put('armchair', -18.95, -4.6, PI / 2);
  put('floorLamp', -18.9, -6.8, 0); put('plant', -12.6, -7.3, 0, 2); put('plant', -19.2, -0.9, 0, 3);
  put('coatRack', -19.3, 0.4, 0);
  for (let i = 0; i < 3; i++) put('locker', -19.72, 6.2 + i * 0.94, PI / 2, i % 2);
  put('fan', -12.9, 0.6, -1.2);
  const b2 = put('box', -19.3, 1.6, 0.2, 1); on(b2, 'box', 0, 0, -0.3, 2);

  /* ---------- 南侧：等候区 / 前台 / 茶水间 ---------- */
  put('sofa', -15, 13.35, PI, 1);
  put('armchair', -17.5, 11.3, PI / 2, 0); put('armchair', -12.5, 11.3, -PI / 2, 0);
  const ct2 = put('coffeeTable', -15, 11.5, 0); on(ct2, 'fruitBowl', 0.1, 0, 0); on(ct2, 'paperStack', -0.4, 0.05, 0.3, 0);
  put('bookshelf', -19.83, 10.0, PI / 2, 3); put('bookshelf', -19.83, 11.05, PI / 2, 0);
  put('plant', -19.3, 13.3, 0, 0); put('floorLamp', -17.2, 13.5, 0); put('plant', -8.7, 13.4, 0, 3);
  put('tvWall', -10.6, 13.96, PI, 1, 1.25);
  put('waterCooler', -12.2, 13.7, PI);

  const rd = put('receptionDesk', 0, 10.6, 0);
  put('chair', 0.2, 9.8, 0.2, 2);
  put('logoWall', 0, 8.3, 0);
  on(rd, 'monitor', -0.35, -0.12, PI, 4); on(rd, 'keyboard', -0.35, -0.3, PI, 1); on(rd, 'mouse', -0.75, -0.3, PI, 1); on(rd, 'phone', 0.35, -0.15, PI); on(rd, 'penHolder', 0.8, -0.05, 0);
  on(rd, 'paperStack', 1.15, -0.2, 0.2, 1);
  spawnObj('deskPlant', -1.2, 1.14, 10.88, 0, 2).support = rd; spawnObj('deskPlant', 1.25, 1.14, 10.88, 0, 1).support = rd;
  put('plant', -2.5, 10.7, 0, 0); put('plant', 2.5, 10.7, 0, 0);
  put('extinguisher', 3.3, 13.75, PI);
  put('exitSign', 0, 13.95, PI, 0, 2.45);
  put('clock', 4.6, 13.975, PI, 0, 2.2);
  put('painting', -4.6, 13.97, PI, 0, 1.4); put('painting', 7.0, 13.97, PI, 2, 1.4);
  put('camera', 2.3, 13.8, PI, 0, H - 0.23); put('camera', -11.6, -7.7, 0.5, 0, H - 0.23); put('camera', 11.6, -7.7, -0.5, 0, H - 0.23);
  put('router', -6.2, 7.5, 0, 0, 0);

  const c1 = put('counter', 19.68, 9.6, -PI / 2, 0), c2 = put('counter', 19.68, 11.67, -PI / 2, 1);
  put('wallCabinet', 19.82, 9.6, -PI / 2, 0, 1.5); put('wallCabinet', 19.82, 11.67, -PI / 2, 0, 1.5);
  put('fridge', 19.62, 13.35, -PI / 2);
  on(c1, 'microwave', -0.6, -0.04, 0); on(c1, 'coffeeMachine', 0.15, -0.06, 0); on(c1, 'mug', 0.55, 0.12, 0.5); on(c1, 'mug', 0.72, -0.08, 1); on(c1, 'mug', 0.85, 0.1, 2);
  on(c2, 'kettle', -0.75, -0.05, 0.4); on(c2, 'fruitBowl', -0.3, 0.02, 0); on(c2, 'mug', 0.85, 0.1, 0);
  put('vending', 15.9, 13.58, PI, 0); put('vending', 14.8, 13.58, PI, 1);
  put('waterCooler', 13.8, 13.7, PI); put('trashBin', 13.15, 13.75, 0, 0); put('trashBin', 12.8, 13.75, 0, 1);
  put('ac', 10.2, 13.88, PI, 0, 2.6); put('plant', 8.7, 13.3, 0, 2);
  for (const [tx, tz] of [[11.2, 10.6], [15.1, 10.3]]) {
    const t = put('roundTable', tx, tz, 0, 0);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + rnd(0, 0.5); put('stool', tx + Math.sin(a) * 0.82, tz + Math.cos(a) * 0.82, a + PI + rnd(-0.3, 0.3)); }
    on(t, 'milktea', 0.2, 0.1, 0); on(t, 'takeout', -0.15, -0.12, rnd(0, 3)); on(t, 'mug', -0.2, 0.25, 0);
  }

  /* ---------- 吊顶灯 ---------- */
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) put('ceilLight', -17.5 + i * 5, -11.2 + j * 5.6, 0, 0, H - 0.07);
  batching = false;
  updateAmbient();
}
