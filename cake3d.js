import {
  perspective,
  lookAt,
  multiply,
  rotationY,
  translation
} from './gl-utils.js';
import {
  CAKE_DURATION,
  LAYER_SPAWN,
  CANDLE_SPAWN,
  IGNITE_START,
  computeCakeLayout
} from './stage-cake.js';

/* ================= 小工具 ================= */

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}
function scaleM(s) {
  return new Float32Array([
    s, 0, 0, 0,
    0, s, 0, 0,
    0, 0, s, 0,
    0, 0, 0, 1
  ]);
}
function transformPoint(m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]
  ];
}
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function lerp3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/* ================= 网格构建器 ================= */

function createBuilder() {
  const P = [], N = [], C = [], M = [], I = [];
  let count = 0;
  return {
    vertex(x, y, z, nx, ny, nz, col, mat) {
      P.push(x, y, z);
      N.push(nx, ny, nz);
      C.push(col[0], col[1], col[2]);
      M.push(mat[0], mat[1], mat[2], mat[3]);
      return count++;
    },
    tri(a, b, c) { I.push(a, b, c); },
    count() { return count; },
    // 对已有范围做（绕 Y 旋转 + 缩放 + 平移）
    transformRange(start, tx, ty, tz, rotY, sc) {
      const c = Math.cos(rotY), s = Math.sin(rotY);
      for (let i = start; i < count; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        P[i * 3] = (x * c + z * s) * sc + tx;
        P[i * 3 + 2] = (-x * s + z * c) * sc + tz;
        P[i * 3 + 1] = y * sc + ty;
        const nx = N[i * 3], nz = N[i * 3 + 2];
        N[i * 3] = nx * c + nz * s;
        N[i * 3 + 2] = -nx * s + nz * c;
      }
    },
    build() {
      const v = new Float32Array(count * 13);
      for (let i = 0; i < count; i++) {
        const o = i * 13;
        v[o] = P[i * 3]; v[o + 1] = P[i * 3 + 1]; v[o + 2] = P[i * 3 + 2];
        v[o + 3] = N[i * 3]; v[o + 4] = N[i * 3 + 1]; v[o + 5] = N[i * 3 + 2];
        v[o + 6] = C[i * 3]; v[o + 7] = C[i * 3 + 1]; v[o + 8] = C[i * 3 + 2];
        v[o + 9] = M[i * 4]; v[o + 10] = M[i * 4 + 1]; v[o + 11] = M[i * 4 + 2]; v[o + 12] = M[i * 4 + 3];
      }
      return { vertices: v, indices: new Uint16Array(I), indexCount: I.length };
    }
  };
}

function hintsFromProfile(profile, sign) {
  // profile: [[r, y], ...] → 每个点的二维法线提示 (nr, ny)
  const out = [];
  const n = profile.length;
  for (let j = 0; j < n; j++) {
    const a = profile[Math.max(0, j - 1)];
    const b = profile[Math.min(n - 1, j + 1)];
    const dr = b[0] - a[0], dy = b[1] - a[1];
    let nr = sign * dy, ny = -sign * dr;
    const l = Math.hypot(nr, ny) || 1;
    out.push([nr / l, ny / l]);
  }
  return out;
}

// 旋转体：由 profile 生成，自动计算平滑法线
function addLathe(b, profile, N, colorFn, mat, sign = 1) {
  const hints = hintsFromProfile(profile, sign);
  const jCount = profile.length;
  const grid = new Array(jCount * N);
  for (let j = 0; j < jCount; j++) {
    const [r, y] = profile[j];
    for (let i = 0; i < N; i++) {
      const th = (i / N) * Math.PI * 2;
      grid[j * N + i] = [r * Math.cos(th), y, r * Math.sin(th)];
    }
  }
  const base = b.count();
  for (let j = 0; j < jCount; j++) {
    for (let i = 0; i < N; i++) {
      const th = (i / N) * Math.PI * 2;
      const p = grid[j * N + i];
      const iL = (i - 1 + N) % N, iR = (i + 1) % N;
      const pL = grid[j * N + iL], pR = grid[j * N + iR];
      const jD = Math.max(0, j - 1), jU = Math.min(jCount - 1, j + 1);
      const pD = grid[jD * N + i], pU = grid[jU * N + i];
      const du = [pR[0] - pL[0], pR[1] - pL[1], pR[2] - pL[2]];
      const dv = [pU[0] - pD[0], pU[1] - pD[1], pU[2] - pD[2]];
      let n = cross(du, dv);
      const h2 = hints[j];
      const hint = [Math.cos(th) * h2[0], h2[1], Math.sin(th) * h2[0]];
      let l = Math.hypot(n[0], n[1], n[2]);
      if (l < 1e-10) { n = hint; l = Math.hypot(n[0], n[1], n[2]) || 1; }
      n[0] /= l; n[1] /= l; n[2] /= l;
      if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) {
        n = [-n[0], -n[1], -n[2]];
      }
      b.vertex(p[0], p[1], p[2], n[0], n[1], n[2], colorFn(th, j), mat);
    }
  }
  for (let j = 0; j < jCount - 1; j++) {
    for (let i = 0; i < N; i++) {
      const a = base + j * N + i;
      const b1 = base + j * N + ((i + 1) % N);
      const c = base + (j + 1) * N + i;
      const d = base + (j + 1) * N + ((i + 1) % N);
      b.tri(a, b1, c);
      b.tri(b1, d, c);
    }
  }
}

// 奶油盖：顶面 + 圆角翻边 + 沿圆周起伏的滴落
function addFrosting(b, N, R, h, lobes, ph, mat) {
  const J = 12;
  const base = b.count();

  function guide(th) {
    const lobe = Math.pow(0.5 + 0.5 * Math.cos(lobes * (th - ph)), 0.62);
    const wob = 0.5 + 0.5 * Math.sin(3 * th + ph * 1.7 + 0.6);
    const drip = 0.06 + 0.185 * lobe + 0.035 * wob;
    const topRipple = 0.011 * Math.sin(th * 3 + R * 5.5) + 0.006 * Math.sin(th * 5 - R * 7 + 1.0);
    const tipY = h - 0.02 - drip;
    const pts = [
      [0.0, h + 0.062],
      [R * 0.5, h + 0.062],
      [R - 0.015, h + 0.060 + topRipple],
      [R + 0.045, h + 0.048],
      [R + 0.078, h + 0.018],
      [R + 0.082, h - 0.02],
      [R + 0.085, lerp3([0, h - 0.02, 0], [0, tipY, 0], 0.35)[1]],
      [R + 0.082, lerp3([0, h - 0.02, 0], [0, tipY, 0], 0.70)[1]],
      [R + 0.070, tipY + 0.02],
      [R + 0.040, tipY],
      [R + 0.004, tipY + 0.004],
      [R - 0.01, tipY + 0.03]
    ];
    // 法线提示由切线得到（此路径方向与主体相反，取反号）
    const hints = [];
    for (let j = 0; j < J; j++) {
      const a = pts[Math.max(0, j - 1)];
      const c = pts[Math.min(J - 1, j + 1)];
      const dr = c[0] - a[0], dy = c[1] - a[1];
      let nr = -dy, ny = dr;
      const l = Math.hypot(nr, ny) || 1;
      hints.push([nr / l, ny / l]);
    }
    return { pts, hints, tipY };
  }

  const grids = [];
  const hintsArr = [];
  const tipYs = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    const g = guide(th);
    const row = [];
    for (let j = 0; j < J; j++) {
      row.push([g.pts[j][0] * Math.cos(th), g.pts[j][1], g.pts[j][0] * Math.sin(th)]);
    }
    grids.push(row);
    hintsArr.push(g.hints);
    tipYs.push(g.tipY);
  }

  const cTop = [1.0, 0.995, 0.965];
  const cMid = [0.985, 0.955, 0.905];
  const cLip = [0.95, 0.90, 0.84];

  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    for (let j = 0; j < J; j++) {
      const p = grids[i][j];
      const iL = (i - 1 + N) % N, iR = (i + 1) % N;
      const du = [
        grids[iR][j][0] - grids[iL][j][0],
        grids[iR][j][1] - grids[iL][j][1],
        grids[iR][j][2] - grids[iL][j][2]
      ];
      const jD = Math.max(0, j - 1), jU = Math.min(J - 1, j + 1);
      const dv = [
        grids[i][jU][0] - grids[i][jD][0],
        grids[i][jU][1] - grids[i][jD][1],
        grids[i][jU][2] - grids[i][jD][2]
      ];
      const h2 = hintsArr[i][j];
      const hint = [Math.cos(th) * h2[0], h2[1], Math.sin(th) * h2[0]];
      let n = cross(du, dv);
      let l = Math.hypot(n[0], n[1], n[2]);
      if (l < 1e-10) { n = hint; l = Math.hypot(n[0], n[1], n[2]) || 1; }
      n[0] /= l; n[1] /= l; n[2] /= l;
      if (n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2] < 0) n = [-n[0], -n[1], -n[2]];

      const col = j <= 2 ? cTop : (j <= 5 ? lerp3(cTop, cMid, (j - 2) / 3) : lerp3(cMid, cLip, (j - 6) / (J - 7)));
      b.vertex(p[0], p[1], p[2], n[0], n[1], n[2], col, mat);
    }
  }
  for (let i = 0; i < N; i++) {
    const iR = (i + 1) % N;
    for (let j = 0; j < J - 1; j++) {
      const a = base + i * J + j;
      const b1 = base + iR * J + j;
      const c = base + i * J + j + 1;
      const d = base + iR * J + j + 1;
      b.tri(a, b1, c);
      b.tri(b1, d, c);
    }
  }
}

// 椭球（樱桃、珍珠、糖针、奶油球）
function addEllipsoid(b, cx, cy, cz, rx, ry, rz, color, mat, segU = 14, segV = 9, rotY = 0) {
  const base = b.count();
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const rows = segV + 1;
  for (let j = 0; j < rows; j++) {
    const v = -Math.PI / 2 + (j / segV) * Math.PI;
    const cv = Math.cos(v), sv = Math.sin(v);
    for (let i = 0; i < segU; i++) {
      const u = (i / segU) * Math.PI * 2;
      const ux = cv * Math.cos(u), uy = sv, uz = cv * Math.sin(u);
      let px = ux * rx, py = uy * ry, pz = uz * rz;
      let nx = ux / rx, ny = uy / ry, nz = uz / rz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const wx = px * c + pz * s + cx;
      const wz = -px * s + pz * c + cz;
      const wnx = nx * c + nz * s;
      const wnz = -nx * s + nz * c;
      b.vertex(wx, py + cy, wz, wnx, ny, wnz, color, mat);
    }
  }
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const iR = (i + 1) % segU;
      const a = base + j * segU + i;
      const b1 = base + j * segU + iR;
      const c2 = base + (j + 1) * segU + i;
      const d = base + (j + 1) * segU + iR;
      b.tri(a, b1, c2);
      b.tri(b1, d, c2);
    }
  }
}

// 圆管（数字蜡烛）：沿 XY 平面内的路径扫掠圆截面
function addTube(b, path, radius, closed, colorFn, mat, seg = 16) {
  const n = path.length;
  const base = b.count();
  const cum = [0];
  for (let i = 1; i < n; i++) {
    cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  }
  let total = cum[n - 1];
  if (closed) {
    total += Math.hypot(path[0][0] - path[n - 1][0], path[0][1] - path[n - 1][1]);
  }

  for (let k = 0; k < n; k++) {
    const pPrev = path[(k - 1 + n) % n];
    const pNext = path[(k + 1) % n];
    const p = path[k];
    let tx, ty;
    if (closed) {
      tx = pNext[0] - pPrev[0];
      ty = pNext[1] - pPrev[1];
    } else {
      const a = path[Math.max(0, k - 1)];
      const c = path[Math.min(n - 1, k + 1)];
      tx = c[0] - a[0];
      ty = c[1] - a[1];
    }
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    // 截面基向量：法线（平面内垂直）+ 副法线（z 轴）
    const nx = ty, ny = -tx;
    const frac = closed ? cum[k] / total : cum[k] / total;
    for (let a = 0; a < seg; a++) {
      const ang = (a / seg) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ox = nx * ca, oy = ny * ca, oz = sa;
      const vx = p[0] + ox * radius;
      const vy = p[1] + oy * radius;
      const vz = (p[2] || 0) + oz * radius;
      b.vertex(vx, vy, vz, ox, oy, oz, colorFn(frac, ang, k), mat);
    }
  }
  const ringCount = closed ? n : n - 1;
  for (let k = 0; k < ringCount; k++) {
    const kR = (k + 1) % n;
    // 最后一个环的累计长度
    for (let a = 0; a < seg; a++) {
      const aR = (a + 1) % seg;
      const v0 = base + k * seg + a;
      const v1 = base + k * seg + aR;
      const v2 = base + kR * seg + a;
      const v3 = base + kR * seg + aR;
      b.tri(v0, v1, v2);
      b.tri(v1, v3, v2);
    }
  }
  if (!closed) {
    // 两端圆头
    const start = path[0], end = path[n - 1];
    addEllipsoid(b, start[0], start[1], start[2] || 0, radius, radius, radius, colorFn(0, 0, 0), mat, 12, 8);
    addEllipsoid(b, end[0], end[1], end[2] || 0, radius, radius, radius, colorFn(1, 0, n - 1), mat, 12, 8);
  }
}

/* ================= 采样路径 ================= */

function catmullRom(points, subdiv) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(n - 1, i + 2)];
    for (let s = 0; s < subdiv; s++) {
      const t = s / subdiv;
      const t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y, 0]);
    }
  }
  out.push([points[n - 1][0], points[n - 1][1], 0]);
  return out;
}

function digitZeroPath() {
  const pts = [];
  const N = 44;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    pts.push([Math.cos(a) * 0.132, 0.31 + Math.sin(a) * 0.235, 0]);
  }
  return pts;
}

function digitTwoPath() {
  const raw = [];
  // 上方圆弧：200° 顺时针到 -20°
  const arcN = 22;
  for (let i = 0; i <= arcN; i++) {
    const a = (200 - (220 * i) / arcN) * Math.PI / 180;
    raw.push([Math.cos(a) * 0.13, 0.405 + Math.sin(a) * 0.14]);
  }
  const endArc = raw[raw.length - 1];
  // 向左下的弧线
  const ctrl = [0.055, 0.14];
  const diagEnd = [-0.14, 0.075];
  const diagN = 12;
  for (let i = 1; i <= diagN; i++) {
    const t = i / diagN;
    const mt = 1 - t;
    raw.push([
      mt * mt * endArc[0] + 2 * mt * t * ctrl[0] + t * t * diagEnd[0],
      mt * mt * endArc[1] + 2 * mt * t * ctrl[1] + t * t * diagEnd[1]
    ]);
  }
  // 底部横线
  const baseEnd = [0.145, 0.075];
  for (let i = 1; i <= 4; i++) {
    const t = i / 4;
    raw.push([diagEnd[0] + (baseEnd[0] - diagEnd[0]) * t, 0.075]);
  }
  return catmullRom(raw, 3);
}

/* ================= 着色器 ================= */

const CAKE_VS = `
  attribute vec3 a_pos;
  attribute vec3 a_norm;
  attribute vec3 a_color;
  attribute vec4 a_mat;

  uniform mat4 u_mvp;
  uniform mat4 u_model;

  varying vec3 v_wpos;
  varying vec3 v_norm;
  varying vec3 v_color;
  varying vec4 v_mat;

  void main() {
    vec4 wp = u_model * vec4(a_pos, 1.0);
    v_wpos = wp.xyz;
    v_norm = normalize((u_model * vec4(a_norm, 0.0)).xyz);
    v_color = a_color;
    v_mat = a_mat;
    gl_Position = u_mvp * vec4(a_pos, 1.0);
  }
`;

const CAKE_FS = `
  precision mediump float;
  varying vec3 v_wpos;
  varying vec3 v_norm;
  varying vec3 v_color;
  varying vec4 v_mat;

  uniform vec3 u_camPos;
  uniform vec3 u_keyDir;
  uniform vec3 u_keyCol;
  uniform vec3 u_fillDir;
  uniform vec3 u_fillCol;
  uniform vec3 u_rimCol;
  uniform vec3 u_ambient;
  uniform vec3 u_candlePos;
  uniform vec3 u_candleCol;
  uniform float u_glow;

  void main() {
    vec3 N = normalize(v_norm);
    vec3 V = normalize(u_camPos - v_wpos);

    // 环境光（带上下色调）
    vec3 amb = u_ambient * (0.72 + 0.28 * (N.y * 0.5 + 0.5));
    vec3 col = v_color * amb;

    // 主光（柔和包裹）
    float ndl = dot(N, u_keyDir);
    float keyDiff = max(ndl, 0.0) * 0.85 + max(ndl + 0.4, 0.0) * 0.15;
    col += v_color * u_keyCol * keyDiff;

    // 环境补光（冷色）
    float fdl = max(dot(N, u_fillDir), 0.0);
    col += v_color * u_fillCol * (fdl * 0.75 + 0.25);

    // 烛光点光源
    vec3 Lv = u_candlePos - v_wpos;
    float dist = length(Lv);
    vec3 Ln = Lv / max(dist, 0.0001);
    float att = 1.0 / (1.0 + 0.55 * dist * dist);
    float cndl = max(dot(N, Ln), 0.0) * 0.8 + 0.2;
    col += v_color * u_candleCol * cndl * att;

    // 高光：主光 + 烛光
    vec3 H = normalize(u_keyDir + V);
    float spec = pow(max(dot(N, H), 0.0), v_mat.y) * v_mat.x;
    col += u_keyCol * spec * 1.35;

    vec3 Hc = normalize(Ln + V);
    float specC = pow(max(dot(N, Hc), 0.0), v_mat.y) * v_mat.x * att * 2.2;
    col += u_candleCol * specC;

    // 菲涅尔边缘光
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    col += u_rimCol * fres * v_mat.z;

    // 自发光（点燃后的蜡烛暖光）
    col += v_color * v_mat.w * u_glow;

    // 柔和压暗高光
    col = col / (1.0 + col * 0.12);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const FLAME_VS = `
  attribute vec2 a_uv;
  uniform vec3 u_center;
  uniform vec3 u_right;
  uniform vec3 u_up;
  uniform vec2 u_half;
  uniform mat4 u_vp;
  varying vec2 v_uv;
  void main() {
    v_uv = a_uv;
    vec3 wp = u_center
      + u_right * ((a_uv.x - 0.5) * 2.0 * u_half.x)
      + u_up * ((a_uv.y - 0.5) * 2.0 * u_half.y);
    gl_Position = u_vp * vec4(wp, 1.0);
  }
`;

const FLAME_FS = `
  precision mediump float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform float u_seed;
  uniform float u_level;

  void main() {
    float lv = max(u_level, 0.001);
    float y = v_uv.y;
    float x = v_uv.x - 0.5;
    float flick = 0.93 + 0.05 * sin(u_time * 13.0 + u_seed * 5.0) + 0.03 * sin(u_time * 21.0 + u_seed);
    float yn = y / (flick * lv);
    float wob = (sin(u_time * 6.5 + u_seed) * 0.055 + sin(u_time * 11.3 + u_seed * 2.3) * 0.028) * smoothstep(0.15, 1.0, yn);
    float cx = x - wob;

    // 水滴形：底部圆润、顶部收尖
    float hw;
    if (yn < 0.34) {
      float t = clamp(yn / 0.34, 0.0, 1.0);
      hw = 0.30 * sqrt(max(0.0, 1.0 - (1.0 - t) * (1.0 - t)));
    } else {
      hw = 0.30 * pow(max(0.0, 1.0 - (yn - 0.34) / 0.66), 1.25);
    }
    float d = abs(cx) / max(hw, 0.0008);
    float body = smoothstep(1.0, 0.5, d) * step(0.0, yn) * smoothstep(1.02, 0.9, yn);

    float k = clamp(d, 0.0, 1.0);
    vec3 cCore = vec3(1.0, 1.0, 0.94);
    vec3 cMid = vec3(1.0, 0.85, 0.38);
    vec3 cOuter = vec3(1.0, 0.40, 0.10);
    vec3 col = mix(cCore, cMid, smoothstep(0.0, 0.5, k));
    col = mix(col, cOuter, smoothstep(0.5, 1.0, k));
    col = mix(col, cOuter * 0.9, smoothstep(0.55, 1.0, yn) * 0.75);

    float r = length(vec2(cx * 1.5, (yn - 0.3) * 0.9));
    float edge = smoothstep(0.0, 0.14, v_uv.x) * smoothstep(1.0, 0.86, v_uv.x)
               * smoothstep(0.0, 0.10, v_uv.y) * smoothstep(1.0, 0.8, v_uv.y);
    float glow = exp(-r * r * 11.0) * 0.22 * lv * edge;
    vec3 outCol = col * body * lv + vec3(1.0, 0.62, 0.28) * glow;
    gl_FragColor = vec4(outCol, 1.0);
  }
`;

/* ================= 3D 蛋糕 ================= */

export function createCake3dStage() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '80'
  });
  document.body.appendChild(canvas);

  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    depth: true
  });
  if (!gl) throw new Error('WebGL not supported for cake3d');

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
    }
    return s;
  }
  function makeProg(vs, fs, attribs, uniforms) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(p));
    }
    const locs = {};
    for (const a of attribs) locs[a] = gl.getAttribLocation(p, a);
    for (const u of uniforms) locs[u] = gl.getUniformLocation(p, u);
    return { program: p, locs };
  }

  const cakeProg = makeProg(CAKE_VS, CAKE_FS,
    ['a_pos', 'a_norm', 'a_color', 'a_mat'],
    ['u_mvp', 'u_model', 'u_camPos', 'u_keyDir', 'u_keyCol', 'u_fillDir', 'u_fillCol',
      'u_rimCol', 'u_ambient', 'u_candlePos', 'u_candleCol', 'u_glow']);
  const flameProg = makeProg(FLAME_VS, FLAME_FS,
    ['a_uv'],
    ['u_center', 'u_right', 'u_up', 'u_half', 'u_vp', 'u_time', 'u_seed', 'u_level']);

  /* ---------------- 构建各部件网格 ---------------- */

  const MAT_FROST = [0.55, 26, 0.30, 0.0];
  const MAT_CAKE = [0.30, 20, 0.32, 0.0];
  const MAT_PEARL = [1.0, 52, 0.55, 0.0];
  const MAT_CHERRY = [1.0, 70, 0.45, 0.0];
  const MAT_GOLD = [0.95, 44, 0.55, 0.0];
  const MAT_WAX = [0.62, 32, 0.40, 0.24];
  const MAT_WICK = [0.08, 10, 0.0, 0.0];
  const MAT_SPRINKLE = [0.55, 30, 0.3, 0.0];

  const TIERS = [
    { R: 1.5, h: 0.85, y0: 0.10, lobes: 9, ph: 0.5, cTop: [1.0, 0.62, 0.73], cBot: [0.88, 0.28, 0.44] },
    { R: 1.1, h: 0.74, y0: 0.95, lobes: 7, ph: 1.9, cTop: [1.0, 0.93, 0.79], cBot: [0.93, 0.72, 0.46] },
    { R: 0.75, h: 0.62, y0: 1.69, lobes: 5, ph: 3.1, cTop: [0.86, 0.76, 1.0], cBot: [0.60, 0.44, 0.88] }
  ];
  const CANDLE_Y = 2.34;
  const CANDLE_X = [-0.26, 0.26];
  const WICK_LOCAL = [0, 0.675, 0];

  const SPRINKLE_COLS = [
    [1.0, 0.42, 0.60], [1.0, 0.82, 0.32], [0.42, 0.86, 0.72],
    [0.48, 0.68, 1.0], [0.72, 0.52, 1.0], [1.0, 0.56, 0.32]
  ];

  function buildPlate() {
    const b = createBuilder();
    const N = 112;
    const profile = [
      [0, 0],
      [1.62, 0], [1.8, 0.0], [1.94, 0.012], [2.02, 0.04], [2.04, 0.075],
      [1.99, 0.105], [1.86, 0.115], [1.66, 0.12], [0, 0.12]
    ];
    addLathe(b, profile, N, (th, j) => {
      const y = profile[j][1] / 0.12;
      const base = lerp3([0.92, 0.68, 0.34], [1.0, 0.86, 0.52], y);
      const ring = 1 - 0.12 * Math.max(0, Math.cos(th * 40)) * (j >= 4 && j <= 6 ? 1 : 0);
      return [base[0] * ring, base[1] * ring, base[2] * ring];
    }, MAT_GOLD);
    // 盘沿一圈小珠
    const beadR = 2.01;
    for (let i = 0; i < 34; i++) {
      const th = (i / 34) * Math.PI * 2;
      addEllipsoid(b, Math.cos(th) * beadR, 0.085, Math.sin(th) * beadR, 0.032, 0.026, 0.032, [1.0, 0.9, 0.6], MAT_PEARL, 8, 6);
    }
    return b.build();
  }

  function buildTier(idx) {
    const b = createBuilder();
    const T = TIERS[idx];
    const { R, h, lobes, ph, cTop, cBot } = T;
    const N = 112;

    /* 蛋糕胚体：圆角圆柱 + 微微鼓起的侧面 */
    const profile = [];
    profile.push([0, 0]);
    const bevel = 0.065;
    profile.push([R - bevel, 0]);
    for (let k = 1; k <= 5; k++) {
      const a = -Math.PI / 2 + (k / 5) * (Math.PI / 2);
      profile.push([R - bevel + Math.cos(a) * bevel, bevel + Math.sin(a) * bevel]);
    }
    const sideN = 9;
    for (let k = 1; k < sideN; k++) {
      const u = k / sideN;
      profile.push([R + Math.sin(u * Math.PI) * 0.022, bevel + u * (h - 2 * bevel)]);
    }
    for (let k = 0; k <= 5; k++) {
      const a = (k / 5) * (Math.PI / 2);
      profile.push([R - bevel + Math.cos(a) * bevel, h - bevel + Math.sin(a) * bevel]);
    }
    profile.push([0, h]);

    addLathe(b, profile, N, (th, j) => {
      const y = profile[j][1] / h;
      const c = lerp3(cBot, cTop, Math.pow(clamp01(y), 1.1));
      // 侧面竖向奶油条纹肌理（很淡）
      const stripe = 1 + 0.03 * Math.sin(th * 26) * (j >= 3 && j <= 3 + sideN + 2 ? 1 : 0);
      return [c[0] * stripe, c[1] * stripe, c[2] * stripe];
    }, MAT_CAKE);

    /* 奶油盖 + 滴落 */
    addFrosting(b, N, R, h, lobes, ph, MAT_FROST);

    /* 底部金珠 */
    const beadN = idx === 0 ? 26 : idx === 1 ? 20 : 14;
    const br = idx === 0 ? 0.034 : idx === 1 ? 0.03 : 0.026;
    for (let i = 0; i < beadN; i++) {
      const th = (i / beadN) * Math.PI * 2 + 0.1;
      addEllipsoid(b, Math.cos(th) * (R + 0.012), 0.07, Math.sin(th) * (R + 0.012), br, br * 0.95, br, [1.0, 0.82, 0.46], MAT_PEARL, 8, 6);
    }

    const topY = h + 0.062;

    if (idx === 0) {
      /* 底层顶面：樱桃 + 奶油球 */
      const outerR = 1.33;
      for (let i = 0; i < 7; i++) {
        const th = (i / 7) * Math.PI * 2 + 0.35;
        const cx = Math.cos(th) * outerR, cz = Math.sin(th) * outerR;
        addEllipsoid(b, cx, topY + 0.085, cz, 0.098, 0.105, 0.098, [0.95, 0.12, 0.20], MAT_CHERRY, 14, 10);
        // 叶
        addEllipsoid(b, cx + 0.045, topY + 0.185, cz + 0.02, 0.06, 0.016, 0.032, [0.30, 0.68, 0.26], MAT_SPRINKLE, 8, 6, 0.6);
      }
      // 奶油球装饰
      for (let i = 0; i < 10; i++) {
        const th = (i / 10) * Math.PI * 2 + 0.72;
        const cx = Math.cos(th) * 1.265, cz = Math.sin(th) * 1.265;
        addEllipsoid(b, cx, topY + 0.055, cz, 0.06, 0.082, 0.06, [1.0, 0.98, 0.93], MAT_FROST, 10, 7);
      }
      // 糖针
      for (let i = 0; i < 22; i++) {
        const th = hash(i * 3.3 + 0.7) * Math.PI * 2;
        const rr = 1.19 + hash(i * 7.1 + 1.2) * 0.24;
        const cx = Math.cos(th) * rr, cz = Math.sin(th) * rr;
        const col = SPRINKLE_COLS[i % SPRINKLE_COLS.length];
        addEllipsoid(b, cx, topY + 0.012, cz, 0.03, 0.014, 0.014, col, MAT_SPRINKLE, 7, 5, hash(i * 2.3) * Math.PI);
      }
    } else if (idx === 1) {
      /* 中层顶面：糖针 + 奶油球 */
      for (let i = 0; i < 16; i++) {
        const th = hash(i * 4.1 + 2.2) * Math.PI * 2;
        const rr = 0.87 + hash(i * 6.7 + 0.5) * 0.17;
        const cx = Math.cos(th) * rr, cz = Math.sin(th) * rr;
        const col = SPRINKLE_COLS[(i + 2) % SPRINKLE_COLS.length];
        addEllipsoid(b, cx, topY + 0.012, cz, 0.028, 0.013, 0.013, col, MAT_SPRINKLE, 7, 5, hash(i * 1.9) * Math.PI);
      }
      for (let i = 0; i < 8; i++) {
        const th = (i / 8) * Math.PI * 2 + 0.2;
        const cx = Math.cos(th) * 0.965, cz = Math.sin(th) * 0.965;
        addEllipsoid(b, cx, topY + 0.045, cz, 0.05, 0.068, 0.05, [1.0, 0.98, 0.93], MAT_FROST, 10, 7);
      }
    } else {
      /* 顶层：糖针 + 两颗草莓 */
      for (let i = 0; i < 12; i++) {
        const th = hash(i * 3.7 + 4.4) * Math.PI * 2;
        const rr = 0.58 + hash(i * 8.3 + 1.9) * 0.12;
        const cx = Math.cos(th) * rr, cz = Math.sin(th) * rr;
        const col = SPRINKLE_COLS[(i + 4) % SPRINKLE_COLS.length];
        addEllipsoid(b, cx, topY + 0.012, cz, 0.026, 0.012, 0.012, col, MAT_SPRINKLE, 7, 5, hash(i * 2.7) * Math.PI);
      }
      for (const sx of [-0.52, 0.52]) {
        addEllipsoid(b, sx, topY + 0.075, 0.16, 0.085, 0.095, 0.085, [0.96, 0.13, 0.2], MAT_CHERRY, 14, 10);
        addEllipsoid(b, sx + 0.035, topY + 0.165, 0.18, 0.052, 0.014, 0.028, [0.3, 0.68, 0.26], MAT_SPRINKLE, 8, 6, 0.5);
      }
    }

    return b.build();
  }

  function buildCandle(which) {
    const b = createBuilder();
    const waxColor = (frac, ang) => {
      const stripe = 0.5 + 0.5 * Math.sin(frac * Math.PI * 2 * 5 + 0.6);
      const cream = [1.0, 0.93, 0.79];
      const pink = which === 0 ? [1.0, 0.66, 0.72] : [1.0, 0.80, 0.52];
      return lerp3(cream, pink, stripe * 0.55);
    };
    const path = which === 0 ? digitTwoPath() : digitZeroPath();
    addTube(b, path, 0.082, which === 1, waxColor, MAT_WAX, 16);
    // 烛芯
    addTube(b, [[0, 0.61, 0], [0, 0.675, 0]], 0.013, false, () => [0.28, 0.18, 0.13], MAT_WICK, 6);
    return b.build();
  }

  /* ---------------- 上传到 GPU ---------------- */

  function uploadMesh(mesh) {
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    return { vbo, ibo, indexCount: mesh.indexCount };
  }

  const meshes = {
    plate: uploadMesh(buildPlate()),
    tiers: [uploadMesh(buildTier(0)), uploadMesh(buildTier(1)), uploadMesh(buildTier(2))],
    candles: [uploadMesh(buildCandle(0)), uploadMesh(buildCandle(1))]
  };

  // 火焰四边形
  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    0, 0, 1, 0, 0, 1,
    1, 0, 1, 1, 0, 1
  ]), gl.STATIC_DRAW);

  /* ---------------- 相机拟合 ---------------- */

  let W = 1, H = 1, DPR = 1;
  let fit = null;
  let fitKey = '';

  function projectWith(vp, p) {
    const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
    const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
    const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
    return [(x / w * 0.5 + 0.5) * W, (1 - (y / w * 0.5 + 0.5)) * H, w];
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * DPR);
    const h = Math.floor(window.innerHeight * DPR);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    W = window.innerWidth;
    H = window.innerHeight;
    const key = `${W}x${H}`;
    if (key !== fitKey) {
      fitKey = key;
      fitCamera();
    }
  }

  function fitCamera() {
    const layout = computeCakeLayout(W, H);
    const aspect = W / Math.max(1, H);
    const FOV = 21 * Math.PI / 180;
    const eye = [0, 1.95, 13.5];
    const target = [0, 1.5, 0];
    const view = lookAt(eye, target, [0, 1, 0]);
    const proj = perspective(FOV, aspect, 0.1, 60);
    const vp = multiply(proj, view);

    let s = 1, ty = 0;
    const flameLocal = [0.26, CANDLE_Y + WICK_LOCAL[1], 0];
    const targetPx = Math.abs(layout.flames[1].x - layout.cx);
    for (let it = 0; it < 5; it++) {
      const [, y0] = projectWith(vp, [0, ty, 0]);
      const [, y1] = projectWith(vp, [0, ty + 1, 0]);
      const pxPerY = y0 - y1;
      ty += -(layout.bottomY - y0) / pxPerY;
      const [xa] = projectWith(vp, [flameLocal[0] * s, flameLocal[1] * s + ty, 0]);
      const [xb] = projectWith(vp, [0, flameLocal[1] * s + ty, 0]);
      const measured = Math.abs(xa - xb);
      if (measured > 0.001) s *= targetPx / measured;
    }

    // 相机右/上方向（用于火焰公告板）
    const right = [view[0], view[4], view[8]];
    const up = [view[1], view[5], view[9]];
    fit = { vp, s, ty, eye, right, up };
  }

  /* ---------------- 绘制 ---------------- */

  const BLACK = [0, 0, 0];

  function bindCakeAttribs(mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    const stride = 52;
    gl.enableVertexAttribArray(cakeProg.locs.a_pos);
    gl.vertexAttribPointer(cakeProg.locs.a_pos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(cakeProg.locs.a_norm);
    gl.vertexAttribPointer(cakeProg.locs.a_norm, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(cakeProg.locs.a_color);
    gl.vertexAttribPointer(cakeProg.locs.a_color, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(cakeProg.locs.a_mat);
    gl.vertexAttribPointer(cakeProg.locs.a_mat, 4, gl.FLOAT, false, stride, 36);
  }

  function drawMesh(mesh, model, vp) {
    const mvp = multiply(vp, model);
    gl.uniformMatrix4fv(cakeProg.locs.u_mvp, false, mvp);
    gl.uniformMatrix4fv(cakeProg.locs.u_model, false, model);
    bindCakeAttribs(mesh);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    gl.drawElements(gl.TRIANGLES, mesh.indexCount, gl.UNSIGNED_SHORT, 0);
  }

  function draw(now, state) {
    resize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (state.stage !== 'cake') return;

    const tSec = now * 0.001;
    const p = state.cakeProgress;
    const tIgn = state.cakeTime - IGNITE_START * CAKE_DURATION;
    const ignite = smoothstep(0, 0.35, tIgn);

    if (!fit) fitCamera();

    const S = fit.s, ty = fit.ty;
    const sway = Math.sin(tSec * 0.42) * 0.085 + Math.sin(tSec * 0.17 + 1.1) * 0.04;
    const base = multiply(translation(0, ty, 0), multiply(scaleM(S), rotationY(sway)));

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    gl.useProgram(cakeProg.program);
    const L = cakeProg.locs;

    // 光照
    const camPos = fit.eye;
    gl.uniform3fv(L.u_camPos, camPos);
    const keyDir = [0.34, 0.86, 0.55];
    const kl = Math.hypot(keyDir[0], keyDir[1], keyDir[2]);
    gl.uniform3f(L.u_keyDir, keyDir[0] / kl, keyDir[1] / kl, keyDir[2] / kl);
    const keyI = 0.92;
    gl.uniform3f(L.u_keyCol, 1.0 * keyI, 0.95 * keyI, 0.88 * keyI);
    const fillDir = [0.78, 0.22, 0.5];
    const fl = Math.hypot(fillDir[0], fillDir[1], fillDir[2]);
    gl.uniform3f(L.u_fillDir, fillDir[0] / fl, fillDir[1] / fl, fillDir[2] / fl);
    gl.uniform3f(L.u_fillCol, 0.30, 0.38, 0.62);
    gl.uniform3f(L.u_rimCol, 0.62 * (0.7 + 0.3 * ignite), 0.66 * (0.7 + 0.3 * ignite), 0.92);
    gl.uniform3f(L.u_ambient, 0.24, 0.22, 0.32);

    // 烛光位置（世界坐标）：在两根蜡烛中间上方
    const candleLocalMid = [0, CANDLE_Y + 0.78, 0];
    const candleWorld = transformPoint(base, candleLocalMid);
    gl.uniform3f(L.u_candlePos, candleWorld[0], candleWorld[1], candleWorld[2] + 0.25);
    const cI = 2.4 * ignite;
    gl.uniform3f(L.u_candleCol, 1.0 * cI, 0.72 * cI, 0.40 * cI);
    gl.uniform1f(L.u_glow, ignite);

    /* 盘子 */
    drawMesh(meshes.plate, base, fit.vp);

    /* 三层蛋糕（逐层落入） */
    const tierActive = [];
    for (let i = 0; i < 3; i++) {
      const dt = p - LAYER_SPAWN[i];
      if (dt <= 0) { tierActive.push(0); continue; }
      const sec = dt * CAKE_DURATION;
      const e = easeOutBack(clamp01(sec / 0.62));
      const drop = (1 - e) * 1.15;
      const m = multiply(base, translation(0, TIERS[i].y0 + drop, 0));
      drawMesh(meshes.tiers[i], m, fit.vp);
      tierActive.push(1);
    }

    /* 数字蜡烛 */
    const candleDt = p - CANDLE_SPAWN;
    const candleScales = [0, 0];
    if (candleDt > 0) {
      const sec = candleDt * CAKE_DURATION;
      const cs = easeOutBack(clamp01(sec / 0.55));
      for (let i = 0; i < 2; i++) {
        candleScales[i] = cs;
        if (cs <= 0.001) continue;
        const m = multiply(base,
          multiply(translation(CANDLE_X[i], CANDLE_Y, 0), scaleM(cs)));
        drawMesh(meshes.candles[i], m, fit.vp);
      }
    }

    gl.disable(gl.DEPTH_TEST);
  }

  return { draw };
}
