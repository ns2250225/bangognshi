'use strict';
/* ============================================================
 * models1.js —— 物品模型库（家具 / 建筑构件）
 * 约定：原点在物体底面中心，y 向上，物体“正面”朝 +z
 * ============================================================ */
const C = {
  oak: 0xd8b383, walnut: 0x6b4426, white: 0xf1f0ec, cream: 0xe6dfcf, black: 0x1d1d21, dark: 0x2e3036, dgray: 0x4b4e55,
  gray: 0x8b8f96, lgray: 0xc5c8cc, steel: 0xaab2ba, chrome: 0xd5dade, blue: 0x2f6fd0, navy: 0x27406e, red: 0xd13b30,
  green: 0x3aa655, leaf: 0x3f9a45, leafD: 0x2c7a3a, leafL: 0x66b84f, yellow: 0xf2c230, orange: 0xee8a2a, purple: 0x7d4fc4,
  pink: 0xe870a0, teal: 0x2aa6a0, brown: 0x7a5233, soil: 0x4a3525, card: 0xb98d5a, gold: 0xe8b830, glass: 0x9fd4ee, paper: 0xf7f6f0,
  skin: 0xe9b890,
};
const BOOK_COLORS = [0xb8382f, 0x2f5fb0, 0x2f8f6a, 0xe0a030, 0x6b4aa8, 0xd9d4c6, 0x33373f, 0xc86a2c, 0x3a9aa8, 0x8a2f4a, 0x4f7a2c, 0xe8e2d0];

const MODELS = {};
function def(id, meta, fn) { MODELS[id] = Object.assign({ id, fragile: 1, variants: 1, fn }, meta); }
const _modelCache = {};
function getModel(id, variant) {
  const M = MODELS[id];
  if (!M) throw new Error('未知模型: ' + id);
  const v = ((variant | 0) % M.variants + M.variants) % M.variants;
  const key = id + ':' + v;
  let c = _modelCache[key];
  if (!c) {
    const m = new MB();
    let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    M.fn(m, mulberry32(h + v * 977), v);
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    let vol = 1e-6;
    for (const p of m.p) {
      if (!p.deco) vol += p.w * p.h * p.d;
      mn[0] = Math.min(mn[0], p.x - p.w / 2); mx[0] = Math.max(mx[0], p.x + p.w / 2);
      mn[1] = Math.min(mn[1], p.y - p.h / 2); mx[1] = Math.max(mx[1], p.y + p.h / 2);
      mn[2] = Math.min(mn[2], p.z - p.d / 2); mx[2] = Math.max(mx[2], p.z + p.d / 2);
    }
    c = _modelCache[key] = { parts: m.p, min: mn, max: mx, geoS: buildGeo(m.p, null, 0, false), geoG: buildGeo(m.p, null, 0, true), v, vol };
  }
  return c;
}

/* ---------------- 屏幕画面（朝 +z） ---------------- */
function drawScreen(m, cx, cy, z, w, h, v, r) {
  const kind = v % 7;
  const bg = [0x1b2130, 0xf3f5f2, 0x121a2c, 0x1557c9, 0x2b6ea8, 0x23252b, 0x0b0d18][kind];
  m.b(cx, cy - h / 2, z + 0.002, w, h, 0.004, bg, { e: 0.9, m: 'glass' });
  const zz = z + 0.0055;
  const px = (u, t, pw, ph, c, ly) => m.b(cx - w / 2 + (u + pw / 2) * w, cy + h / 2 - (t + ph) * h, zz + (ly || 0) * 0.0008, pw * w, ph * h, 0.003, c, { deco: 1, e: 1 });
  if (kind === 0) { // 代码编辑器
    px(0, 0, 1, 0.07, 0x2d3548); px(0, 0.07, 0.16, 0.93, 0x232a3b);
    for (let i = 0; i < 5; i++) px(0.02, 0.13 + i * 0.09, 0.06 + r() * 0.07, 0.03, 0x8a93a8, 1);
    const cols = [0x6cb6ff, 0xffb454, 0x9ad06b, 0xd4d8e0, 0xe57ad6];
    for (let i = 0; i < 10; i++) {
      let u = 0.2 + ((r() * 3) | 0) * 0.04; const n = 1 + ((r() * 3) | 0);
      for (let k = 0; k < n; k++) { const pw = 0.06 + r() * 0.16; if (u + pw > 0.96) break; px(u, 0.13 + i * 0.082, pw, 0.035, cols[(r() * cols.length) | 0]); u += pw + 0.02; }
    }
  } else if (kind === 1) { // 表格
    px(0, 0, 1, 0.1, 0x1f8f4e); px(0.03, 0.03, 0.2, 0.04, 0xd8f0e0, 1);
    for (let i = 0; i < 8; i++) px(0, 0.2 + i * 0.1, 1, 0.012, 0xc4cbc4);
    for (let i = 0; i < 5; i++) px(0.12 + i * 0.18, 0.1, 0.008, 0.9, 0xc4cbc4);
    for (let i = 0; i < 9; i++) { const cx2 = (r() * 5) | 0, cy2 = (r() * 8) | 0; px(0.14 + cx2 * 0.18, 0.225 + cy2 * 0.1, 0.07 + r() * 0.07, 0.05, [0x4a4f58, 0xd94a3a, 0x2f7fd8, 0xe0a030][(r() * 4) | 0]); }
    px(0.01, 0.12, 0.1, 0.07, 0xbfe3cc);
  } else if (kind === 2) { // 业绩柱状图
    px(0.08, 0.86, 0.86, 0.02, 0x8fa0c0); px(0.08, 0.1, 0.012, 0.78, 0x8fa0c0);
    for (let i = 0; i < 7; i++) { const hh = 0.7 - i * 0.085 + r() * 0.08; px(0.14 + i * 0.115, 0.86 - hh, 0.075, hh, [0x4a90e2, 0x50c878, 0xf5a623, 0xe04a3a][i % 4]); }
    px(0.62, 0.08, 0.3, 0.06, 0xe04a3a);
  } else if (kind === 3) { // 蓝屏
    px(0.1, 0.12, 0.05, 0.08, 0xffffff); px(0.1, 0.3, 0.05, 0.08, 0xffffff);
    px(0.21, 0.18, 0.04, 0.16, 0xffffff); px(0.25, 0.1, 0.04, 0.08, 0xffffff); px(0.25, 0.34, 0.04, 0.08, 0xffffff);
    px(0.1, 0.54, 0.72, 0.035, 0xffffff); px(0.1, 0.62, 0.56, 0.035, 0xffffff); px(0.1, 0.72, 0.3, 0.03, 0xcfe0ff);
    px(0.1, 0.8, 0.1, 0.15, 0xffffff); px(0.23, 0.82, 0.4, 0.025, 0xcfe0ff); px(0.23, 0.88, 0.3, 0.025, 0xcfe0ff);
  } else if (kind === 4) { // 桌面 + 窗口
    px(0, 0.45, 1, 0.47, 0x3f8f5a); px(0, 0.92, 1, 0.08, 0x1c2e44);
    for (let i = 0; i < 5; i++) px(0.03 + i * 0.07, 0.94, 0.045, 0.045, [0x4a90e2, 0xf5a623, 0x50c878, 0xe04a3a, 0xffffff][i], 1);
    px(0.14, 0.1, 0.5, 0.55, 0xf4f4f4, 1); px(0.14, 0.1, 0.5, 0.07, 0x3b79d8, 2); px(0.6, 0.115, 0.03, 0.04, 0xe04a3a, 3);
    for (let i = 0; i < 5; i++) px(0.17, 0.22 + i * 0.08, 0.2 + r() * 0.22, 0.03, 0x7c828c, 2);
    px(0.52, 0.36, 0.4, 0.44, 0x2a2d33, 4); px(0.52, 0.36, 0.4, 0.06, 0x444850, 5); px(0.55, 0.46, 0.2, 0.03, 0x9ad06b, 5); px(0.55, 0.53, 0.28, 0.03, 0xd4d8e0, 5);
    for (let i = 0; i < 3; i++) px(0.03, 0.08 + i * 0.14, 0.06, 0.09, [0xf5d76e, 0x4a90e2, 0xe0e0e0][i], 1);
  } else if (kind === 5) { // 视频会议
    const sh = [0x4a90e2, 0xd94a3a, 0x50c878, 0xf5a623];
    for (let i = 0; i < 4; i++) {
      const u = 0.04 + (i % 2) * 0.48, t = 0.05 + (i >> 1) * 0.44;
      px(u, t, 0.44, 0.4, 0x3a3f4a); px(u + 0.17, t + 0.07, 0.1, 0.15, C.skin, 1); px(u + 0.165, t + 0.05, 0.11, 0.05, 0x2a2018, 2);
      px(u + 0.12, t + 0.23, 0.2, 0.17, sh[i], 1);
    }
    px(0.46, 0.925, 0.08, 0.06, 0xe04a3a); px(0.36, 0.925, 0.06, 0.06, 0x6a707c); px(0.58, 0.925, 0.06, 0.06, 0x6a707c);
  } else { // 像素小游戏：星空 + 小火箭
    for (let i = 0; i < 16; i++) px(r() * 0.95, r() * 0.8, 0.02, 0.03, [0xffffff, 0xfff2a0, 0x9fd0ff][(r() * 3) | 0]);
    px(0.46, 0.5, 0.08, 0.22, 0xe8e8ee, 1); px(0.48, 0.42, 0.04, 0.08, 0xe04a3a, 1); px(0.41, 0.64, 0.05, 0.1, 0xe04a3a, 1); px(0.54, 0.64, 0.05, 0.1, 0xe04a3a, 1);
    px(0.475, 0.72, 0.05, 0.1, 0xffb030, 1); px(0.48, 0.54, 0.04, 0.05, 0x4a90e2, 2);
    px(0.15, 0.2, 0.09, 0.09, 0x50c878, 1); px(0.75, 0.3, 0.07, 0.07, 0xe57ad6, 1); px(0.3, 0.1, 0.06, 0.06, 0xf5a623, 1);
    px(0.03, 0.9, 0.3, 0.05, 0xfff2a0, 1); px(0.7, 0.9, 0.26, 0.05, 0xe04a3a, 1);
  }
}

/* ================= 家具 ================= */
def('desk', { name: '办公桌', hp: 200, mass: 36, value: 1200, mat: 'wood', top: 0.75, variants: 4 }, (m, r, v) => {
  const top = [C.oak, 0xefeeea, 0x8a5c38, 0xd0d3d6][v], leg = v === 1 || v === 3 ? 0xb9bec4 : C.dark;
  m.b(0, 0.71, 0, 1.5, 0.04, 0.75, top);
  m.b(0, 0.69, 0, 1.42, 0.02, 0.67, shade(top, 0.8));
  for (const s of [-1, 1]) {
    m.b(s * 0.69, 0, 0, 0.05, 0.03, 0.7, leg);
    m.b(s * 0.69, 0.03, -0.29, 0.05, 0.66, 0.05, leg);
    m.b(s * 0.69, 0.03, 0.29, 0.05, 0.66, 0.05, leg);
  }
  m.b(0, 0.3, -0.34, 1.33, 0.36, 0.02, shade(top, 0.92));
  m.b(0, 0.63, -0.3, 1.33, 0.05, 0.04, leg);
  const pc = 0xc9cdd1; // 抽屉柜
  m.b(0.45, 0.1, 0.04, 0.38, 0.58, 0.56, pc);
  for (let i = 0; i < 3; i++) {
    m.b(0.45, 0.115 + i * 0.19, 0.325, 0.35, 0.17, 0.015, shade(pc, 1.06));
    m.d(0.45, 0.19 + i * 0.19, 0.337, 0.12, 0.02, 0.015, C.dgray);
  }
  for (const sx of [-0.14, 0.14]) for (const sz of [-0.2, 0.2]) m.d(0.45 + sx, 0.04, 0.04 + sz, 0.04, 0.06, 0.04, C.black);
});

def('chair', { name: '办公椅', hp: 80, mass: 11, value: 599, mat: 'fabric', variants: 5 }, (m, r, v) => {
  const col = [0x2b2d33, 0x2f5fb0, 0xb8382f, 0x6f747c, 0x2f8f6a][v], fr = C.black;
  m.b(0, 0.05, 0, 0.62, 0.035, 0.06, fr); m.b(0, 0.05, 0, 0.06, 0.035, 0.62, fr);
  for (const [x, z] of [[0.29, 0], [-0.29, 0], [0, 0.29], [0, -0.29]]) m.b(x, 0, z, 0.055, 0.055, 0.055, 0x111114);
  m.b(0, 0.085, 0, 0.05, 0.3, 0.05, C.chrome);
  m.b(0, 0.385, 0, 0.22, 0.045, 0.22, fr);
  m.b(0, 0.43, 0.01, 0.48, 0.085, 0.47, col);
  m.b(0, 0.445, 0.235, 0.44, 0.06, 0.03, shade(col, 0.9));
  m.b(0, 0.43, -0.245, 0.07, 0.26, 0.035, fr);
  m.b(0, 0.62, -0.25, 0.45, 0.5, 0.055, col);
  m.b(0, 0.68, -0.218, 0.36, 0.12, 0.02, shade(col, 1.18));
  m.b(0, 1.12, -0.25, 0.47, 0.03, 0.065, fr);
  for (const s of [-1, 1]) { m.b(s * 0.265, 0.5, -0.03, 0.035, 0.2, 0.035, fr); m.b(s * 0.265, 0.7, 0, 0.065, 0.03, 0.27, 0x3a3c42); }
});

def('execChair', { name: '老板椅', hp: 120, mass: 18, value: 4999, mat: 'fabric' }, (m) => {
  const col = 0x3a2a20, fr = C.chrome;
  m.b(0, 0.05, 0, 0.7, 0.04, 0.07, fr); m.b(0, 0.05, 0, 0.07, 0.04, 0.7, fr);
  for (const [x, z] of [[0.33, 0], [-0.33, 0], [0, 0.33], [0, -0.33]]) m.b(x, 0, z, 0.06, 0.06, 0.06, 0x111114);
  m.b(0, 0.09, 0, 0.06, 0.3, 0.06, fr);
  m.b(0, 0.39, 0.01, 0.58, 0.13, 0.56, col);
  m.b(0, 0.52, 0.03, 0.5, 0.03, 0.46, shade(col, 1.2));
  m.b(0, 0.5, -0.29, 0.58, 0.82, 0.1, col);
  for (let i = 0; i < 4; i++) m.b(0, 0.58 + i * 0.16, -0.235, 0.46, 0.13, 0.02, shade(col, 1.2));
  m.b(0, 1.32, -0.29, 0.36, 0.16, 0.12, shade(col, 1.1));
  for (const s of [-1, 1]) { m.b(s * 0.31, 0.5, -0.02, 0.05, 0.22, 0.05, fr); m.b(s * 0.31, 0.72, 0.0, 0.09, 0.05, 0.36, col); }
});

def('partition', { name: '工位隔板', hp: 90, mass: 14, value: 450, mat: 'fabric', variants: 4 }, (m, r, v) => {
  const W = v === 3 ? 0.78 : 1.5, col = [0x6f88a8, 0x8a9a7a, 0x9a8f86, 0x6f88a8][v], fr = 0xb4b9be;
  m.b(0, 0.06, 0, W - 0.04, 1.1, 0.04, col);
  m.b(0, 1.16, 0, W, 0.04, 0.055, fr); m.b(0, 0.03, 0, W, 0.03, 0.055, fr);
  m.b(-W / 2 + 0.02, 0.06, 0, 0.04, 1.1, 0.055, fr); m.b(W / 2 - 0.02, 0.06, 0, 0.04, 1.1, 0.055, fr);
  m.b(-W / 2 + 0.1, 0, 0, 0.06, 0.03, 0.3, fr); m.b(W / 2 - 0.1, 0, 0, 0.06, 0.03, 0.3, fr);
  const notes = [0xf5e050, 0xf58fb0, 0x8fd0f5, 0xa8e070, 0xf5b050];
  for (const s of [-1, 1]) {
    const n = v === 3 ? 1 : 2 + ((r() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * (W - 0.3), y = 0.8 + r() * 0.26;
      if (r() < 0.3) m.d(x, y - 0.06, s * 0.023, 0.16, 0.2, 0.004, C.paper);
      else m.d(x, y, s * 0.023, 0.075, 0.075, 0.004, notes[(r() * 5) | 0]);
    }
  }
});

def('filing', { name: '文件柜', hp: 240, mass: 42, value: 880, mat: 'metal', fx: 'paper', variants: 3 }, (m, r, v) => {
  const col = [0x9aa1a8, 0xd9dbd6, 0x4f5660][v];
  m.b(0, 0.03, 0, 0.47, 1.29, 0.6, col);
  m.b(0, 0, 0, 0.43, 0.03, 0.54, C.dark);
  for (let i = 0; i < 4; i++) {
    const y = 0.05 + i * 0.315;
    m.b(0, y, 0.305, 0.43, 0.295, 0.015, shade(col, 1.08));
    m.d(0, y + 0.19, 0.318, 0.16, 0.022, 0.018, C.chrome);
    m.d(0, y + 0.1, 0.314, 0.1, 0.045, 0.004, C.paper);
  }
  m.d(0.17, 1.27, 0.314, 0.03, 0.03, 0.006, C.chrome);
});

def('lateral', { name: '矮柜', hp: 200, mass: 35, value: 760, mat: 'wood', top: 0.76, variants: 2 }, (m, r, v) => {
  const col = v ? 0xefeeea : C.oak;
  m.b(0, 0.04, 0, 0.9, 0.7, 0.45, col); m.b(0, 0, 0, 0.84, 0.04, 0.4, C.dark);
  m.b(0, 0.74, 0, 0.94, 0.02, 0.48, shade(col, 0.9));
  for (const s of [-1, 1]) { m.b(s * 0.222, 0.06, 0.228, 0.43, 0.66, 0.012, shade(col, 1.06)); m.d(s * 0.05, 0.36, 0.238, 0.018, 0.14, 0.014, C.chrome); }
});

def('bookshelf', { name: '书架', hp: 220, mass: 55, value: 1800, mat: 'wood', variants: 4 }, (m, r, v) => {
  const wd = [C.oak, C.walnut, 0xefeeea, 0x8a5c38][v], W = 1.0, H = 2.0, D = 0.32;
  m.b(-W / 2 + 0.015, 0, 0, 0.03, H, D, wd); m.b(W / 2 - 0.015, 0, 0, 0.03, H, D, wd);
  m.b(0, 0.03, -D / 2 + 0.008, W - 0.06, H - 0.06, 0.016, shade(wd, 0.8));
  m.b(0, H - 0.03, 0, W - 0.06, 0.03, D, wd); m.b(0, 0, 0, W - 0.06, 0.06, D, shade(wd, 0.9));
  for (let s = 0; s < 5; s++) {
    const y = 0.06 + s * 0.385;
    if (s > 0) m.b(0, y - 0.025, 0, W - 0.06, 0.025, D - 0.02, wd);
    let x = -W / 2 + 0.04;
    while (x < W / 2 - 0.1) {
      const q = r();
      if (q < 0.08) { x += 0.05 + r() * 0.1; continue; }
      if (q < 0.15 && x < W / 2 - 0.3) {
        const n = 2 + ((r() * 3) | 0);
        for (let k = 0; k < n; k++) m.b(x + 0.11, y + k * 0.036, 0.01, 0.2, 0.034, 0.15, BOOK_COLORS[(r() * 12) | 0]);
        x += 0.24; continue;
      }
      if (q < 0.19 && x < W / 2 - 0.3) { // 收纳盒
        m.b(x + 0.11, y, 0.01, 0.2, 0.17, 0.22, [0xb98d5a, 0x6f88a8, 0xd9d4c6][(r() * 3) | 0]); m.d(x + 0.11, y + 0.07, 0.122, 0.08, 0.04, 0.004, C.paper);
        x += 0.23; continue;
      }
      const bw = 0.025 + r() * 0.04, bh = 0.2 + r() * 0.13, bd = 0.17 + r() * 0.06, c = BOOK_COLORS[(r() * 12) | 0];
      m.b(x + bw / 2, y, 0.02, bw, bh, bd, c);
      if (r() < 0.5) m.d(x + bw / 2, y + bh * 0.62, 0.02 + bd / 2 + 0.001, bw * 0.7, 0.03, 0.003, r() < 0.5 ? 0xf5e9c8 : C.gold);
      x += bw + 0.003;
    }
  }
});

def('locker', { name: '储物柜', hp: 260, mass: 60, value: 1500, mat: 'metal', variants: 2 }, (m, r, v) => {
  const body = 0x8f979f, doors = v ? [0x3f7fbf, 0xe0a030, 0x4fa870] : [0xaab2ba, 0xaab2ba, 0xaab2ba];
  m.b(0, 0.05, 0, 0.9, 1.8, 0.45, body); m.b(0, 0, 0, 0.84, 0.05, 0.4, C.dark);
  for (let c = 0; c < 3; c++) for (let rw = 0; rw < 2; rw++) {
    const x = -0.3 + c * 0.3, y = 0.07 + rw * 0.89;
    m.b(x, y, 0.228, 0.28, 0.87, 0.012, doors[(c + rw) % 3]);
    for (let k = 0; k < 4; k++) m.d(x, y + 0.66 + k * 0.035, 0.235, 0.14, 0.012, 0.004, C.dark);
    m.d(x + 0.09, y + 0.42, 0.24, 0.02, 0.08, 0.016, C.chrome);
    m.d(x - 0.06, y + 0.5, 0.235, 0.07, 0.035, 0.004, C.paper);
  }
});

def('sofa', { name: '沙发', hp: 240, mass: 48, value: 3500, mat: 'fabric', variants: 3 }, (m, r, v) => {
  const col = [0x4a6a8a, 0x8a8f96, 0xb85c3a][v], cu = shade(col, 1.15);
  for (const sx of [-0.9, 0.9]) for (const sz of [-0.34, 0.34]) m.b(sx, 0, sz, 0.07, 0.09, 0.07, C.walnut);
  m.b(0, 0.09, 0, 2.0, 0.2, 0.86, col);
  for (const s of [-1, 1]) m.b(s * 0.91, 0.29, 0, 0.18, 0.36, 0.86, col);
  m.b(0, 0.29, -0.33, 1.64, 0.52, 0.2, col);
  for (let i = -1; i <= 1; i++) {
    m.b(i * 0.545, 0.29, 0.09, 0.53, 0.15, 0.64, cu);
    m.b(i * 0.545, 0.44, -0.18, 0.52, 0.36, 0.13, cu);
  }
  m.b(-0.6, 0.44, 0.02, 0.3, 0.3, 0.1, [0xf2c230, 0xe870a0, 0x2aa6a0][v]);
});

def('armchair', { name: '单人沙发', hp: 150, mass: 26, value: 1800, mat: 'fabric', variants: 3 }, (m, r, v) => {
  const col = [0xd0a040, 0x5f7f5f, 0x8a5f8f][v], cu = shade(col, 1.14);
  for (const sx of [-0.36, 0.36]) for (const sz of [-0.32, 0.32]) m.b(sx, 0, sz, 0.06, 0.12, 0.06, C.walnut);
  m.b(0, 0.12, 0, 0.86, 0.18, 0.8, col);
  for (const s of [-1, 1]) m.b(s * 0.37, 0.3, 0, 0.12, 0.3, 0.8, col);
  m.b(0, 0.3, -0.32, 0.62, 0.55, 0.16, col);
  m.b(0, 0.3, 0.06, 0.6, 0.14, 0.6, cu); m.b(0, 0.44, -0.2, 0.58, 0.34, 0.1, cu);
});

def('beanbag', { name: '懒人沙发', hp: 60, mass: 6, value: 399, mat: 'fabric', variants: 4 }, (m, r, v) => {
  const col = [0xe0603a, 0x3a9ad0, 0x8fc040, 0xa060c0][v];
  m.b(0, 0, 0, 0.8, 0.22, 0.8, shade(col, 0.9)); m.b(0, 0.04, 0, 0.9, 0.14, 0.62, shade(col, 0.9)); m.b(0, 0.04, 0, 0.62, 0.14, 0.9, shade(col, 0.9));
  m.b(0, 0.22, -0.03, 0.66, 0.2, 0.66, col);
  m.b(0, 0.42, -0.14, 0.5, 0.2, 0.4, shade(col, 1.1));
});

def('coffeeTable', { name: '茶几', hp: 70, mass: 14, value: 899, mat: 'glass', top: 0.42, fragile: 2 }, (m, r) => {
  for (const sx of [-0.52, 0.52]) for (const sz of [-0.27, 0.27]) m.b(sx, 0, sz, 0.05, 0.4, 0.05, C.walnut);
  m.b(0, 0.12, 0, 1.06, 0.025, 0.56, C.walnut);
  m.g(0, 0.4, 0, 1.2, 0.02, 0.66, C.glass);
  m.b(-0.2, 0.145, 0.05, 0.22, 0.012, 0.3, 0xd94a3a); m.b(-0.17, 0.157, 0.03, 0.22, 0.012, 0.3, 0x3a7ad9); m.b(0.25, 0.145, -0.02, 0.2, 0.03, 0.26, 0xe8e2d0);
});

def('meetingTable', { name: '会议桌', hp: 420, mass: 95, value: 6800, mat: 'wood', top: 0.75 }, (m) => {
  m.b(0, 0.7, 0, 4.0, 0.05, 1.4, 0x7a4e2c);
  m.b(0, 0.68, 0, 3.9, 0.02, 1.3, 0x5a381e);
  for (const s of [-1, 1]) { m.b(s * 1.35, 0.04, 0, 0.12, 0.64, 0.9, C.dark); m.b(s * 1.35, 0, 0, 0.2, 0.04, 1.1, C.dark); }
  m.b(0, 0.5, 0, 2.6, 0.1, 0.06, C.dark);
  m.b(0, 0.751, 0, 0.5, 0.004, 0.14, C.black);
  for (let i = -1; i <= 1; i++) m.d(i * 0.14, 0.753, 0, 0.07, 0.006, 0.07, 0xd9dcdf);
});

def('roundTable', { name: '圆桌', hp: 110, mass: 18, value: 680, mat: 'wood', top: 0.74, variants: 2 }, (m, r, v) => {
  const col = v ? 0xefeeea : C.oak;
  m.b(0, 0.71, 0, 0.94, 0.03, 0.5, col); m.b(0, 0.71, 0, 0.5, 0.03, 0.94, col); m.b(0, 0.71, 0, 0.76, 0.03, 0.76, col);
  m.b(0, 0.03, 0, 0.08, 0.68, 0.08, C.dgray);
  m.b(0, 0, 0, 0.5, 0.03, 0.1, C.dgray); m.b(0, 0, 0, 0.1, 0.03, 0.5, C.dgray);
});

def('stool', { name: '餐椅', hp: 55, mass: 5, value: 199, mat: 'plastic', variants: 4 }, (m, r, v) => {
  const col = [0xe86a3a, 0x3aa6c8, 0xf2c230, 0x60b060][v];
  for (const sx of [-0.15, 0.15]) for (const sz of [-0.15, 0.15]) m.b(sx, 0, sz, 0.03, 0.44, 0.03, C.lgray);
  m.b(0, 0.44, 0, 0.38, 0.04, 0.38, col);
  m.b(-0.15, 0.48, -0.17, 0.03, 0.32, 0.03, C.lgray); m.b(0.15, 0.48, -0.17, 0.03, 0.32, 0.03, C.lgray);
  m.b(0, 0.66, -0.175, 0.38, 0.16, 0.03, col);
});

def('receptionDesk', { name: '前台', hp: 480, mass: 120, value: 12000, mat: 'wood', top: 0.76 }, (m) => {
  m.b(0, 0, 0.36, 3.2, 1.1, 0.08, 0xf1f0ec);
  for (let i = 0; i < 16; i++) m.b(-1.5 + i * 0.2, 0.14, 0.405, 0.12, 0.92, 0.015, i % 2 ? C.oak : shade(C.oak, 0.9));
  m.b(0, 0.02, 0.402, 3.1, 0.05, 0.012, 0x9fe8ff, { e: 1 });
  m.b(0, 1.1, 0.28, 3.3, 0.04, 0.32, 0x3a3c42);
  m.b(0, 0.72, -0.06, 3.1, 0.04, 0.72, C.oak);
  for (const s of [-1, 1]) m.b(s * 1.57, 0, -0.02, 0.06, 1.1, 0.84, 0xf1f0ec);
  m.b(-1.1, 0.1, -0.05, 0.42, 0.6, 0.6, 0xc9cdd1);
  for (let i = 0; i < 3; i++) m.d(-1.1, 0.19 + i * 0.19, -0.345, 0.12, 0.02, 0.015, C.dgray);
});

def('execDesk', { name: '老板桌', hp: 420, mass: 90, value: 16800, mat: 'wood', top: 0.78 }, (m) => {
  const w1 = 0x5a3620, w2 = 0x6f4528;
  m.b(0, 0.72, 0, 2.1, 0.06, 0.95, w1);
  m.b(0, 0.781, 0.12, 0.7, 0.004, 0.45, 0x1f2a24);
  for (const s of [-1, 1]) {
    m.b(s * 0.78, 0, 0, 0.5, 0.72, 0.85, w2);
    for (let i = 0; i < 3; i++) { m.b(s * 0.78, 0.06 + i * 0.22, 0.43, 0.44, 0.2, 0.012, shade(w2, 1.12)); m.d(s * 0.78, 0.15 + i * 0.22, 0.44, 0.1, 0.02, 0.016, C.gold); }
  }
  m.b(0, 0.12, -0.4, 1.08, 0.6, 0.03, w2);
  m.b(0, 0.3, -0.42, 0.7, 0.24, 0.012, shade(w2, 1.15));
});

def('counter', { name: '橱柜', hp: 300, mass: 70, value: 3200, mat: 'wood', top: 0.9, variants: 2 }, (m, r, v) => {
  m.b(0, 0, -0.02, 1.96, 0.1, 0.5, C.dark);
  m.b(0, 0.1, 0, 2.0, 0.76, 0.58, 0xe9e8e3);
  m.b(0, 0.86, 0, 2.06, 0.04, 0.64, 0x54575e);
  for (let i = 0; i < 4; i++) { m.b(-0.75 + i * 0.5, 0.12, 0.295, 0.47, 0.72, 0.012, 0xf6f5f1); m.d(-0.75 + i * 0.5 + (i % 2 ? -0.18 : 0.18), 0.62, 0.305, 0.018, 0.14, 0.016, C.chrome); }
  if (v === 1) { // 水槽
    m.b(0.35, 0.895, 0, 0.56, 0.008, 0.42, 0xb9c0c7); m.b(0.35, 0.897, 0, 0.46, 0.008, 0.32, 0x7f868e);
    m.b(0.35, 0.9, -0.25, 0.04, 0.24, 0.04, C.chrome); m.b(0.35, 1.12, -0.17, 0.035, 0.03, 0.2, C.chrome);
    m.d(0.44, 0.9, -0.25, 0.03, 0.05, 0.03, C.chrome);
  }
});

def('wallCabinet', { name: '吊柜', hp: 160, mass: 30, value: 1500, mat: 'wood', hang: true, fixed: true }, (m) => {
  m.b(0, 0, 0, 2.0, 0.62, 0.34, 0xe9e8e3);
  for (let i = 0; i < 4; i++) { m.b(-0.75 + i * 0.5, 0.02, 0.175, 0.47, 0.58, 0.012, 0xf6f5f1); m.d(-0.75 + i * 0.5 + (i % 2 ? -0.18 : 0.18), 0.08, 0.185, 0.018, 0.12, 0.016, C.chrome); }
});

def('pingpong', { name: '乒乓球桌', hp: 260, mass: 70, value: 2600, mat: 'wood', top: 0.76 }, (m) => {
  m.b(0, 0.735, 0, 2.74, 0.025, 1.525, 0x1f6f8f);
  m.d(0, 0.76, 0.755, 2.74, 0.003, 0.02, C.white); m.d(0, 0.76, -0.755, 2.74, 0.003, 0.02, C.white);
  m.d(1.36, 0.76, 0, 0.02, 0.003, 1.525, C.white); m.d(-1.36, 0.76, 0, 0.02, 0.003, 1.525, C.white);
  m.d(0, 0.76, 0, 2.7, 0.003, 0.012, C.white);
  m.b(0, 0.76, 0, 0.012, 0.15, 1.7, 0xe6e8ea);
  m.b(0, 0.74, 0.86, 0.03, 0.18, 0.03, C.dark); m.b(0, 0.74, -0.86, 0.03, 0.18, 0.03, C.dark);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) m.b(sx * 0.95, 0, sz * 0.55, 0.05, 0.72, 0.05, C.dgray);
    m.b(sx * 0.95, 0.68, 0, 0.05, 0.05, 1.1, C.dgray); m.b(sx * 0.95, 0.2, 0, 0.04, 0.04, 1.1, C.dgray);
  }
  m.b(0, 0.68, 0, 1.9, 0.05, 0.05, C.dgray);
});

def('coatRack', { name: '衣帽架', hp: 50, mass: 6, value: 259, mat: 'wood' }, (m) => {
  m.b(0, 0, 0, 0.5, 0.04, 0.07, C.walnut); m.b(0, 0, 0, 0.07, 0.04, 0.5, C.walnut);
  m.b(0, 0.04, 0, 0.045, 1.7, 0.045, C.walnut);
  m.b(0, 1.62, 0, 0.36, 0.03, 0.03, C.walnut); m.b(0, 1.52, 0, 0.03, 0.03, 0.36, C.walnut);
  m.b(0.2, 0.9, 0, 0.1, 0.7, 0.32, C.navy); m.b(0.2, 1.5, 0, 0.08, 0.1, 0.4, C.navy);
  m.b(0, 1.74, 0, 0.26, 0.03, 0.26, 0x8a6a4a); m.b(0, 1.77, 0, 0.16, 0.08, 0.16, 0x8a6a4a);
});

def('box', { name: '纸箱', hp: 28, mass: 3, value: 60, mat: 'paper', variants: 3 }, (m, r, v) => {
  const [w, h, d] = [[0.45, 0.34, 0.35], [0.6, 0.42, 0.42], [0.36, 0.26, 0.3]][v];
  m.b(0, 0, 0, w, h, d, C.card);
  m.d(0, h, 0, w, 0.003, 0.06, 0xd9c49a); m.d(0, h * 0.2, d / 2 + 0.001, 0.06, h * 0.8, 0.003, 0xd9c49a);
  m.d(w * 0.2, h * 0.3, d / 2 + 0.001, w * 0.3, h * 0.3, 0.004, C.paper);
  m.d(-w * 0.25, h * 0.55, d / 2 + 0.001, 0.06, 0.08, 0.004, C.red);
});

def('trashBin', { name: '垃圾桶', hp: 25, mass: 1.2, value: 39, mat: 'plastic', variants: 2 }, (m, r, v) => {
  const c = v ? 0x3a7a4a : 0x55585e;
  m.b(0, 0, 0, 0.24, 0.02, 0.24, c);
  m.b(-0.125, 0, 0, 0.012, 0.32, 0.26, c); m.b(0.125, 0, 0, 0.012, 0.32, 0.26, c);
  m.b(0, 0, -0.125, 0.24, 0.32, 0.012, c); m.b(0, 0, 0.125, 0.24, 0.32, 0.012, c);
  for (let i = 0; i < 4; i++) m.b((r() - 0.5) * 0.14, 0.04 + i * 0.06, (r() - 0.5) * 0.14, 0.07, 0.06, 0.07, i % 2 ? C.paper : 0xe6e0d0);
});

def('plant', { name: '大盆栽', hp: 70, mass: 12, value: 480, mat: 'plant', variants: 4, fragile: 1.5 }, (m, r, v) => {
  const pot = [0xf1f0ec, 0xc8683a, 0x4b4e55, 0xd9d4c6][v];
  m.b(0, 0, 0, 0.3, 0.1, 0.3, pot, { m: 'ceramic' }); m.b(0, 0.1, 0, 0.38, 0.26, 0.38, pot, { m: 'ceramic' });
  m.b(0, 0.34, 0, 0.32, 0.02, 0.32, C.soil);
  const L = [C.leaf, C.leafD, C.leafL, 0x4fae52];
  if (v === 0) { // 发财树
    m.b(0, 0.36, 0, 0.06, 0.75, 0.06, 0x6a4a2c);
    for (let i = 0; i < 11; i++) { const s = 0.24 + r() * 0.22; m.b((r() - 0.5) * 0.55, 1.0 + r() * 0.6, (r() - 0.5) * 0.55, s, s * 0.7, s, L[(r() * 4) | 0]); }
    m.b(0, 1.2, 0, 0.5, 0.4, 0.5, C.leaf);
  } else if (v === 1) { // 虎皮兰
    for (let i = 0; i < 10; i++) { const h = 0.4 + r() * 0.5, x = (r() - 0.5) * 0.24, z = (r() - 0.5) * 0.24; m.b(x, 0.36, z, 0.06, h, 0.02, i % 2 ? C.leafD : C.leaf); m.d(x, 0.36 + h, z, 0.05, 0.03, 0.02, 0xd8d060); }
  } else if (v === 2) { // 灌木
    for (let i = 0; i < 12; i++) { const s = 0.2 + r() * 0.2; m.b((r() - 0.5) * 0.4, 0.36 + r() * 0.55, (r() - 0.5) * 0.4, s, s, s, L[(r() * 4) | 0]); }
    m.b(0, 0.36, 0, 0.44, 0.5, 0.44, C.leafD);
  } else { // 琴叶榕
    m.b(0, 0.36, 0, 0.05, 1.2, 0.05, 0x5a4028);
    for (let i = 0; i < 9; i++) { const a = r() * TAU, y = 0.8 + i * 0.1, d = 0.16 + r() * 0.08; m.b(Math.cos(a) * d, y, Math.sin(a) * d, 0.26, 0.03, 0.2, L[i % 4]); m.b(Math.cos(a) * d, y + 0.03, Math.sin(a) * d, 0.16, 0.12, 0.12, L[(i + 1) % 4]); }
    m.b(0, 1.56, 0, 0.3, 0.26, 0.3, C.leafL);
  }
});

def('floorLamp', { name: '落地灯', hp: 40, mass: 5, value: 399, mat: 'metal', fragile: 2, fx: 'spark' }, (m) => {
  m.b(0, 0, 0, 0.3, 0.03, 0.3, C.dark); m.b(0, 0.03, 0, 0.03, 1.42, 0.03, C.dark);
  m.b(0, 1.42, 0, 0.36, 0.3, 0.36, 0xfff0c8, { e: 0.75, m: 'fabric' });
  m.b(0, 1.72, 0, 0.3, 0.012, 0.3, 0xe8dcc0);
});

def('whiteboard', { name: '白板', hp: 70, mass: 12, value: 680, mat: 'plastic', hang: true, fixed: true, variants: 2 }, (m, r, v) => whiteboardFace(m, r, 0, v));
def('whiteboardStand', { name: '移动白板', hp: 80, mass: 16, value: 980, mat: 'plastic', variants: 2 }, (m, r, v) => {
  for (const s of [-1, 1]) { m.b(s * 0.95, 0, 0, 0.05, 0.05, 0.6, C.lgray); m.b(s * 0.95, 0.05, 0, 0.04, 1.95, 0.04, C.lgray); }
  m.b(0, 0.3, 0, 1.86, 0.03, 0.03, C.lgray);
  whiteboardFace(m, r, 0.72, v, 1.86);
});
function whiteboardFace(m, r, y0, v, W) {
  W = W || 2.4; const H = 1.2;
  m.b(0, y0, 0, W, H, 0.025, 0xfafafa);
  m.b(0, y0 + H - 0.02, 0, W + 0.04, 0.03, 0.035, C.lgray); m.b(0, y0 - 0.01, 0, W + 0.04, 0.03, 0.035, C.lgray);
  m.b(-W / 2, y0, 0, 0.03, H, 0.035, C.lgray); m.b(W / 2, y0, 0, 0.03, H, 0.035, C.lgray);
  m.b(0, y0 - 0.03, 0.05, W * 0.6, 0.015, 0.08, C.lgray);
  const mk = [C.red, C.blue, C.green, C.black];
  for (let i = 0; i < 4; i++) m.d(-0.3 + i * 0.16, y0 - 0.015, 0.06, 0.11, 0.02, 0.02, mk[i]);
  m.d(0.5, y0 - 0.015, 0.06, 0.12, 0.035, 0.05, 0x3a5a8a);
  const z = 0.0145, u0 = -W / 2 + 0.12;
  if (v === 0) { // 下滑的业绩曲线 + 待办
    m.d(u0, y0 + 0.2, z, 0.012, 0.8, 0.003, C.black); m.d(u0 + 0.5, y0 + 0.2, z, 1.0, 0.012, 0.003, C.black);
    let y = y0 + 0.88;
    for (let i = 0; i < 12; i++) { const ny = y - (0.02 + r() * 0.07) + (i === 4 ? 0.1 : 0); m.d(u0 + 0.06 + i * 0.078, Math.min(y, ny), z, 0.08, Math.abs(ny - y) + 0.014, 0.003, C.red); y = ny; }
    for (let i = 0; i < 5; i++) { m.d(W / 2 - 0.95, y0 + 0.9 - i * 0.14, z, 0.05, 0.05, 0.003, C.blue); m.d(W / 2 - 0.55 + (r() - 0.5) * 0.1, y0 + 0.915 - i * 0.14, z, 0.4 + r() * 0.2, 0.018, 0.003, C.dark); }
  } else { // 流程图
    const bx = [[u0 + 0.2, 0.8], [u0 + 0.8, 0.8], [u0 + 1.4, 0.8], [u0 + 0.8, 0.35]];
    for (const [x, y] of bx) { m.d(x, y0 + y, z, 0.36, 0.014, 0.003, C.blue); m.d(x, y0 + y + 0.2, z, 0.36, 0.014, 0.003, C.blue); m.d(x - 0.18, y0 + y, z, 0.014, 0.21, 0.003, C.blue); m.d(x + 0.18, y0 + y, z, 0.014, 0.21, 0.003, C.blue); m.d(x, y0 + y + 0.09, z, 0.2, 0.02, 0.003, C.dark); }
    m.d(u0 + 0.5, y0 + 0.9, z, 0.22, 0.014, 0.003, C.red); m.d(u0 + 1.1, y0 + 0.9, z, 0.22, 0.014, 0.003, C.red); m.d(u0 + 0.8, y0 + 0.57, z, 0.014, 0.22, 0.003, C.red);
    for (let i = 0; i < 3; i++) m.d(W / 2 - 0.3, y0 + 0.3 + i * 0.2, z, 0.3, 0.02, 0.003, C.green);
  }
  const notes = [0xf5e050, 0xf58fb0, 0x8fd0f5, 0xa8e070];
  for (let i = 0; i < 5; i++) m.d(W / 2 - 0.2 - (i % 2) * 0.11, y0 + 1.06 - ((i / 2) | 0) * 0.11, z, 0.09, 0.09, 0.004, notes[i % 4]);
}

def('painting', { name: '装饰画', hp: 30, mass: 3, value: 1200, mat: 'wood', hang: true, fixed: true, variants: 4, fragile: 2 }, (m, r, v) => {
  const W = v === 3 ? 1.5 : 0.9, H = v === 3 ? 0.9 : 0.65, fr = [C.black, C.gold, C.walnut, C.white][v];
  m.b(0, 0, 0, W, H, 0.03, fr);
  m.b(0, 0.04, 0.012, W - 0.08, H - 0.08, 0.012, [0xf4efe2, 0x1f2a44, 0xe8dcc0, 0x20242c][v]);
  const z = 0.02, pal = [[0xd94a3a, 0x2f5fb0, 0xf2c230, 0x1d1d21], [0xf5a623, 0xe870a0, 0x9fd4ee, 0xffffff], [0x3f9a45, 0x7a5233, 0x9fd4ee, 0xe8b830], [0xe04a3a, 0x50c878, 0xffffff, 0xf5a623]][v];
  if (v === 3) { // KPI 看板
    for (let i = 0; i < 8; i++) { const h = 0.55 - i * 0.055 + r() * 0.04; m.d(-0.55 + i * 0.15, 0.1, z, 0.1, h, 0.004, pal[i < 3 ? 1 : 0], 0.3); }
    m.d(0.4, 0.68, z, 0.5, 0.08, 0.004, pal[2]); m.d(0, 0.08, z, 1.3, 0.012, 0.004, pal[2]);
  } else {
    for (let i = 0; i < 9; i++) { const w = 0.08 + r() * 0.3, h = 0.06 + r() * 0.24; m.d((r() - 0.5) * (W - 0.14 - w), 0.06 + r() * (H - 0.14 - h), z + i * 0.0006, w, h, 0.003, pal[(r() * 4) | 0]); }
  }
});

def('clock', { name: '挂钟', hp: 15, mass: 1, value: 129, mat: 'plastic', hang: true, fixed: true, fragile: 3 }, (m) => {
  m.b(0, 0.06, 0, 0.42, 0.3, 0.035, C.black); m.b(0, 0, 0, 0.3, 0.42, 0.035, C.black); m.b(0, 0.03, 0, 0.36, 0.36, 0.035, C.black);
  m.b(0, 0.08, 0.012, 0.37, 0.26, 0.02, C.white); m.b(0, 0.03, 0.012, 0.26, 0.36, 0.02, C.white); m.b(0, 0.05, 0.012, 0.32, 0.32, 0.02, C.white);
  const z = 0.024;
  m.d(0, 0.35, z, 0.02, 0.035, 0.003, C.black); m.d(0, 0.035, z, 0.02, 0.035, 0.003, C.black);
  m.d(0.16, 0.2, z, 0.035, 0.02, 0.003, C.black); m.d(-0.16, 0.2, z, 0.035, 0.02, 0.003, C.black);
  m.d(0, 0.21, z, 0.016, 0.12, 0.004, C.black); m.d(0.045, 0.202, z, 0.09, 0.016, 0.004, C.black);
  m.d(-0.03, 0.14, z + 0.002, 0.008, 0.08, 0.003, C.red); m.d(0, 0.2, z + 0.003, 0.03, 0.03, 0.004, C.red);
});

/* ================= 建筑构件 ================= */
def('glassWall', { name: '玻璃隔断', hp: 40, mass: 60, value: 2600, mat: 'glass', fixed: true, variants: 3, fragile: 4 }, (m, r, v) => {
  const W = v === 0 ? 2.0 : 1.0, H = 2.7, fr = 0x9aa1a8;
  m.b(0, 0, 0, W, 0.06, 0.07, fr); m.b(0, H - 0.06, 0, W, 0.06, 0.07, fr);
  m.b(-W / 2 + 0.025, 0.06, 0, 0.05, H - 0.12, 0.07, fr); m.b(W / 2 - 0.025, 0.06, 0, 0.05, H - 0.12, 0.07, fr);
  m.g(0, 0.06, 0, W - 0.1, 0.94, 0.03, C.glass); m.g(0, 1.0, 0, W - 0.1, 0.5, 0.03, 0xeef6fa); m.g(0, 1.5, 0, W - 0.1, H - 1.56, 0.03, C.glass);
  if (v === 2) { m.b(W / 2 - 0.16, 0.95, 0.045, 0.03, 0.42, 0.03, C.chrome); m.b(W / 2 - 0.16, 0.95, -0.045, 0.03, 0.42, 0.03, C.chrome); }
  m.b(0, H, 0, W, ROOM.h - H, 0.1, 0xe4e2dc);
});
def('window', { name: '落地玻璃窗', hp: 34, mass: 40, value: 1800, mat: 'glass', fixed: true, fragile: 4 }, (m) => {
  m.g(-0.61, 0, 0, 1.2, 1.8, 0.03, C.glass); m.g(0.61, 0, 0, 1.2, 1.8, 0.03, C.glass); m.b(0, 0, 0, 0.04, 1.8, 0.05, 0xdfe3e6);
});
def('ceilLight', { name: '吊顶灯', hp: 18, mass: 3, value: 380, mat: 'glass', hang: true, fixed: true, fx: 'spark' }, (m) => {
  m.b(0, 0.02, 0, 1.24, 0.05, 0.64, 0xd4d8dc); m.b(0, 0, 0, 1.16, 0.02, 0.56, 0xffffff, { e: 1, m: 'glass' });
});
const GLYPHS = {
  '9': ['.###.', '#...#', '.####', '....#', '.###.'], '6': ['.###.', '#....', '####.', '#...#', '.###.'],
  'I': ['#####', '..#..', '..#..', '..#..', '#####'], 'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#'], 'C': ['.####', '#....', '#....', '#....', '.####'],
};
def('logoWall', { name: '公司Logo墙', hp: 380, mass: 150, value: 28000, mat: 'wood' }, (m) => {
  m.b(0, 0, 0, 5.0, 2.6, 0.16, 0x2b2f38);
  for (let i = 0; i < 10; i++) m.b(-2.25 + i * 0.5, 0.05, 0.085, 0.46, 2.5, 0.012, i % 2 ? 0x343945 : 0x30343f);
  const txt = '996 INC', s = 0.09; let x = -(txt.length * 6 - 1) * s / 2;
  for (const ch of txt) {
    const g = GLYPHS[ch];
    if (g) for (let rw = 0; rw < 5; rw++) for (let c = 0; c < 5; c++) if (g[rw][c] === '#') m.b(x + (c + 0.5) * s, 1.5 - rw * s, 0.1, s, s, 0.05, ch === '9' || ch === '6' ? 0xffc93a : 0xffffff, { e: 0.9 });
    x += 6 * s;
  }
  m.b(0, 0.95, 0.095, 2.6, 0.03, 0.012, 0xffc93a, { e: 0.8 });
  m.b(0, 0, 0.1, 5.0, 0.06, 0.03, 0x9fe8ff, { e: 1 });
});
