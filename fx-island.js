import { CAKE_DURATION, IGNITE_START, computeCakeLayout } from './stage-cake.js';

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function makeCloudSprite() {
  const W = 256, H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const blobs = [
    [70, 76, 52], [128, 58, 62], [188, 76, 50], [104, 84, 44], [166, 88, 42]
  ];
  for (const [bx, by, br] of blobs) {
    const g = x.createRadialGradient(bx, by, 0, bx, by, br);
    g.addColorStop(0, 'rgba(186,202,242,0.55)');
    g.addColorStop(0.5, 'rgba(160,178,228,0.26)');
    g.addColorStop(1, 'rgba(140,160,215,0)');
    x.fillStyle = g;
    x.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  return c;
}

// 浮岛岩石轮廓（相对坐标，x 以 rx 为单位，y 以 rx 为深度单位，从岛屿上表面中心向下）
const ROCK = [
  [-0.94, 0.06], [-0.82, 0.30], [-0.66, 0.46], [-0.54, 0.72], [-0.34, 0.64],
  [-0.22, 0.90], [-0.06, 1.22], [0.10, 1.00], [0.30, 0.86], [0.44, 0.62],
  [0.62, 0.54], [0.80, 0.30], [0.94, 0.10]
];

const MUSH_COLORS = [
  [120, 255, 220], [255, 150, 220], [180, 150, 255], [255, 220, 140], [150, 220, 255]
];

// 悬浮生日岛：岩石底座、瀑布、云海、发光植物与藤蔓灯
export function createIslandFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '74'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const cloudSprite = makeCloudSprite();

  const plants = [
    { t: -0.86, kind: 0, scale: 1.0, col: 1 },
    { t: -0.70, kind: 1, scale: 0.9, col: 0 },
    { t: -0.55, kind: 0, scale: 1.35, col: 0 },
    { t: -0.39, kind: 2, scale: 0.85, col: 2 },
    { t: -0.24, kind: 0, scale: 0.8, col: 3 },
    { t: 0.24, kind: 1, scale: 1.0, col: 4 },
    { t: 0.40, kind: 0, scale: 1.1, col: 2 },
    { t: 0.80, kind: 0, scale: 1.2, col: 1 },
    { t: 0.90, kind: 1, scale: 0.8, col: 3 }
  ];

  let W = 1, H = 1, DPR = 1, wasActive = false;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.floor(window.innerWidth * DPR);
    const h = Math.floor(window.innerHeight * DPR);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    W = window.innerWidth;
    H = window.innerHeight;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function drawPlant(px, py, kind, sc, col, S, tSec, seed) {
    const c = MUSH_COLORS[col % MUSH_COLORS.length];
    const sway = Math.sin(tSec * 1.3 + seed * 4) * 0.08;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(sway);

    if (kind === 0) {
      // 发光小蘑菇
      const h = 15 * S * sc;
      const cw = 9 * S * sc;
      // 茎
      ctx.fillStyle = 'rgba(228,235,250,0.85)';
      ctx.beginPath();
      ctx.moveTo(-cw * 0.22, 0);
      ctx.quadraticCurveTo(-cw * 0.3, -h * 0.5, -cw * 0.16, -h);
      ctx.lineTo(cw * 0.16, -h);
      ctx.quadraticCurveTo(cw * 0.3, -h * 0.5, cw * 0.22, 0);
      ctx.closePath();
      ctx.fill();
      // 光晕
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.72 + 0.28 * Math.sin(tSec * 1.9 + seed * 5);
      const gr = ctx.createRadialGradient(0, -h, 0, 0, -h, cw * 3.2);
      gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${(0.5 * pulse).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      ctx.fillStyle = gr;
      ctx.fillRect(-cw * 3.2, -h - cw * 3.2, cw * 6.4, cw * 6.4);
      ctx.restore();
      // 伞盖
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.95, cw, cw * 0.82, 0, Math.PI, 0);
      ctx.closePath();
      const capG = ctx.createLinearGradient(0, -h * 0.95 - cw * 0.82, 0, -h * 0.95);
      capG.addColorStop(0, `rgb(${Math.min(255, c[0] + 50)},${Math.min(255, c[1] + 40)},${Math.min(255, c[2] + 50)})`);
      capG.addColorStop(1, `rgb(${c[0]},${c[1]},${c[2]})`);
      ctx.fillStyle = capG;
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(-cw * 0.28, -h * 0.95 - cw * 0.35, cw * 0.13, 0, Math.PI * 2);
      ctx.arc(cw * 0.30, -h * 0.95 - cw * 0.28, cw * 0.10, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 1) {
      // 发光小花
      const h = 20 * S * sc;
      ctx.strokeStyle = 'rgba(110,220,175,0.85)';
      ctx.lineWidth = Math.max(1.2, 1.8 * S * sc);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(4 * S * sc, -h * 0.55, 0, -h);
      ctx.stroke();
      const pr = 4.6 * S * sc;
      const rot = tSec * 0.35 + seed * 2;
      ctx.save();
      ctx.translate(0, -h);
      ctx.rotate(rot);
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.7 + 0.3 * Math.sin(tSec * 2.1 + seed * 3);
      const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, pr * 4);
      gl.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${(0.42 * pulse).toFixed(3)})`);
      gl.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      ctx.fillStyle = gl;
      ctx.fillRect(-pr * 4, -pr * 4, pr * 8, pr * 8);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * pr * 1.15, Math.sin(a) * pr * 1.15, pr * 0.72, pr * 0.42, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe07a';
      ctx.beginPath();
      ctx.arc(0, 0, pr * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // 发光水晶芽
      const h = 17 * S * sc;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.65 + 0.35 * Math.sin(tSec * 1.6 + seed * 4);
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(0.78 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(5.5 * S * sc, -h * 0.35);
      ctx.lineTo(0, 0);
      ctx.lineTo(-5.5 * S * sc, -h * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.lineTo(2.2 * S * sc, -h * 0.45);
      ctx.lineTo(0, -h * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function draw(now, state) {
    resize();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const active = state.stage === 'cake';
    if (!active) {
      if (wasActive) {
        ctx.clearRect(0, 0, W, H);
        wasActive = false;
      }
      return;
    }
    wasActive = true;
    ctx.clearRect(0, 0, W, H);

    const p = state.cakeProgress;
    const fadeP = smoothstep(0, 0.055, p);
    if (fadeP <= 0.004) return;

    const tSec = now * 0.001;
    const tIgn = state.cakeTime - IGNITE_START * CAKE_DURATION;
    const ignite = smoothstep(-0.15, 0.8, tIgn);

    const layout = computeCakeLayout(W, H);
    const S = layout.S;
    const cx = layout.cx;
    const rx = layout.tiers[0].hw * 1.42;
    const ry = rx * 0.26;
    const icy = layout.bottomY - 2 * S;

    ctx.save();
    ctx.globalAlpha = fadeP;

    /* ---------- 云海（后层） ---------- */
    for (let i = 0; i < 9; i++) {
      const seed = hash(i * 5.1 + 1.3);
      const seed2 = hash(i * 9.7 + 2.1);
      const cw = rx * (1.5 + seed * 1.4);
      const speed = (6 + seed2 * 14) * S;
      const x = ((seed * (W + cw * 2) + tSec * speed * (seed > 0.5 ? 1 : -0.6) + 2000) % (W + cw * 2)) - cw;
      const y = icy + ry + rx * 0.42 + seed2 * (H - icy - ry) * 0.9 + Math.sin(tSec * 0.35 + i) * 5 * S;
      if (y > H + cw * 0.2) continue;
      ctx.save();
      ctx.globalAlpha = fadeP * (0.52 + seed * 0.25);
      ctx.drawImage(cloudSprite, x - cw / 2, y - cw * 0.25, cw, cw * 0.5);
      ctx.restore();
    }

    /* ---------- 悬浮小岩石 ---------- */
    const chunks = [
      { x: -1.38, y: 0.28, sz: 0.20, ph: 0.3 },
      { x: 1.34, y: 0.20, sz: 0.24, ph: 1.7 },
      { x: -1.02, y: 0.78, sz: 0.15, ph: 2.9 },
      { x: 1.62, y: -0.05, sz: 0.13, ph: 4.1 }
    ];
    for (let i = 0; i < chunks.length; i++) {
      const ch = chunks[i];
      const bx = cx + ch.x * rx;
      const by = icy + ch.y * rx + Math.sin(tSec * 0.8 + ch.ph) * 9 * S;
      const w = ch.sz * rx;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.sin(tSec * 0.5 + ch.ph) * 0.12);
      const g = ctx.createLinearGradient(0, -w * 0.3, 0, w * 0.6);
      g.addColorStop(0, '#56446f');
      g.addColorStop(0.5, '#33264d');
      g.addColorStop(1, '#170f28');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-w * 0.55, -w * 0.18);
      ctx.lineTo(-w * 0.2, -w * 0.36);
      ctx.lineTo(w * 0.42, -w * 0.28);
      ctx.lineTo(w * 0.55, 0);
      ctx.lineTo(w * 0.18, w * 0.52);
      ctx.lineTo(-w * 0.2, w * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(90,190,160,0.55)';
      ctx.beginPath();
      ctx.ellipse(0, -w * 0.24, w * 0.4, w * 0.09, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* ---------- 浮岛岩石底座 ---------- */
    ctx.beginPath();
    ctx.moveTo(cx + ROCK[0][0] * rx, icy + ROCK[0][1] * rx);
    for (let i = 1; i < ROCK.length; i++) {
      ctx.lineTo(cx + ROCK[i][0] * rx, icy + ROCK[i][1] * rx);
    }
    ctx.closePath();
    const rockG = ctx.createLinearGradient(0, icy, 0, icy + rx * 1.25);
    rockG.addColorStop(0, '#5d4a7c');
    rockG.addColorStop(0.38, '#3a2b57');
    rockG.addColorStop(0.75, '#221738');
    rockG.addColorStop(1, '#120b21');
    ctx.fillStyle = rockG;
    ctx.fill();

    // 岩石侧面暗部
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + ROCK[0][0] * rx, icy + ROCK[0][1] * rx);
    for (let i = 1; i < ROCK.length; i++) ctx.lineTo(cx + ROCK[i][0] * rx, icy + ROCK[i][1] * rx);
    ctx.closePath();
    ctx.clip();
    const sideG = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    sideG.addColorStop(0, 'rgba(150,190,255,0.10)');
    sideG.addColorStop(0.3, 'rgba(0,0,0,0)');
    sideG.addColorStop(0.72, 'rgba(0,0,0,0.12)');
    sideG.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = sideG;
    ctx.fillRect(cx - rx, icy, rx * 2, rx * 1.4);
    // 岩层纹理
    ctx.strokeStyle = 'rgba(255,255,255,0.055)';
    ctx.lineWidth = Math.max(1, 1.5 * S);
    for (let i = 0; i < 5; i++) {
      const y0 = icy + rx * (0.2 + i * 0.16);
      ctx.beginPath();
      ctx.moveTo(cx - rx * (0.8 - i * 0.09), y0);
      ctx.quadraticCurveTo(cx + (hash(i * 3.3) - 0.5) * rx * 0.4, y0 + rx * 0.08, cx + rx * (0.78 - i * 0.08), y0 + rx * 0.03);
      ctx.stroke();
    }
    ctx.restore();

    /* ---------- 垂下的藤蔓灯 ---------- */
    const vines = [1, 3, 4, 6, 8, 10];
    for (let vi = 0; vi < vines.length; vi++) {
      const rp = ROCK[vines[vi]];
      const vx = cx + rp[0] * rx;
      const vy = icy + rp[1] * rx;
      const len = (34 + hash(vi * 4.1 + 2) * 52) * S * (rx / (213 * S) * 0.9 + 0.1);
      const sway = Math.sin(tSec * 1.1 + vi * 1.6) * len * 0.18;
      ctx.strokeStyle = 'rgba(95,180,145,0.55)';
      ctx.lineWidth = Math.max(1, 1.4 * S);
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.quadraticCurveTo(vx + sway * 0.5, vy + len * 0.55, vx + sway, vy + len);
      ctx.stroke();
      // 灯珠
      const warm = hash(vi * 3.7) > 0.4;
      const col = warm ? [255, 214, 130] : [130, 255, 220];
      const pulse = 0.6 + 0.4 * Math.sin(tSec * (1.6 + hash(vi) * 1.4) + vi * 2.1);
      const br = (3.2 + hash(vi * 2.3) * 1.8) * S;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(vx + sway, vy + len, 0, vx + sway, vy + len, br * 4.5);
      g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${(0.75 * pulse).toFixed(3)})`);
      g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(vx + sway - br * 4.5, vy + len - br * 4.5, br * 9, br * 9);
      ctx.fillStyle = `rgba(255,250,235,${(0.7 + 0.3 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(vx + sway, vy + len, br * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* ---------- 岛屿表面 ---------- */
    ctx.beginPath();
    ctx.ellipse(cx, icy, rx, ry, 0, 0, Math.PI * 2);
    const topG = ctx.createRadialGradient(cx - rx * 0.22, icy - ry * 0.35, rx * 0.05, cx, icy, rx * 1.02);
    topG.addColorStop(0, '#3f7d68');
    topG.addColorStop(0.55, '#28554c');
    topG.addColorStop(1, '#162e31');
    ctx.fillStyle = topG;
    ctx.fill();

    // 蛋糕盘下的接触阴影
    {
      const sy = icy + ry * 0.12;
      const csh = ctx.createRadialGradient(cx, sy, 0, cx, sy, rx * 1.04);
      csh.addColorStop(0, 'rgba(4,2,12,0.58)');
      csh.addColorStop(0.55, 'rgba(4,2,12,0.30)');
      csh.addColorStop(1, 'rgba(4,2,12,0)');
      ctx.fillStyle = csh;
      ctx.beginPath();
      ctx.ellipse(cx, sy, rx * 1.02, ry * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 发光草边
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rimA = 0.20 + 0.30 * ignite + 0.08 * Math.sin(tSec * 1.7);
    ctx.strokeStyle = `rgba(120,255,210,${Math.min(0.7, rimA).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, 2.4 * S);
    ctx.beginPath();
    ctx.ellipse(cx, icy, rx * 0.995, ry * 0.995, 0, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = `rgba(100,240,200,${(rimA * 0.33).toFixed(3)})`;
    ctx.lineWidth = Math.max(5, 9 * S);
    ctx.beginPath();
    ctx.ellipse(cx, icy, rx * 0.995, ry * 0.995, 0, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // 草叶
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const t = -0.94 + (i / 33) * 1.88;
      if (Math.abs(t - 0.60) < 0.06) continue;
      const bx = cx + t * rx;
      const by = icy + Math.sqrt(Math.max(0, 1 - t * t)) * ry;
      const gh = (5 + hash(i * 3.1) * 9) * S;
      const sway = Math.sin(tSec * 1.6 + i * 0.9) * 3.2 * S;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(150,255,215,0.65)' : 'rgba(80,190,140,0.65)';
      ctx.lineWidth = Math.max(1, 1.6 * S);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway * 0.4, by - gh * 0.6, bx + sway, by - gh);
      ctx.stroke();
    }
    ctx.restore();

    /* ---------- 发光植物 ---------- */
    for (let i = 0; i < plants.length; i++) {
      const pl = plants[i];
      const px = cx + pl.t * rx;
      const py = icy + Math.sqrt(Math.max(0, 1 - pl.t * pl.t)) * ry * 0.96 + 3 * S;
      drawPlant(px, py, pl.kind, pl.scale * (0.75 + 0.35 * ignite), pl.col, S, tSec, i + 1);
    }

    /* ---------- 瀑布 ---------- */
    const wfT = 0.60;
    const wfX = cx + wfT * rx;
    const wfY = icy + Math.sqrt(1 - wfT * wfT) * ry * 0.95;
    const wfW = rx * 0.125;
    const wfBottom = H + 60;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let y = wfY; y <= wfBottom; y += 18 * S + 6) {
        const u = (y - wfY) / (wfBottom - wfY);
        const px = wfX + (k - 1) * wfW * 0.34 + Math.sin(y * 0.03 + tSec * 4.5 + k * 1.7) * wfW * (0.16 + u * 0.14);
        if (y === wfY) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      const grad = ctx.createLinearGradient(0, wfY, 0, wfBottom);
      grad.addColorStop(0, `rgba(205,246,255,${0.78 - k * 0.16})`);
      grad.addColorStop(0.35, `rgba(140,212,255,${0.42 - k * 0.1})`);
      grad.addColorStop(1, 'rgba(120,190,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = wfW * (0.42 - k * 0.09);
      ctx.stroke();
    }

    // 水流高光短线
    for (let i = 0; i < 22; i++) {
      const seed = hash(i * 4.3 + 1.9);
      const u = (seed + tSec * (0.55 + seed * 0.3)) % 1;
      const yy = wfY + u * (wfBottom - wfY);
      const xx = wfX + (hash(i * 7.1) - 0.5) * wfW * 0.8 + Math.sin(yy * 0.03 + tSec * 4.5) * wfW * 0.2;
      const len = (10 + seed * 16) * S;
      ctx.strokeStyle = `rgba(235,252,255,${(0.7 * (1 - u)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, (1.2 + seed) * S);
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx, yy + len);
      ctx.stroke();
    }

    // 瀑布底部水雾
    for (let i = 0; i < 2; i++) {
      const cw = rx * (1.0 + i * 0.4);
      const xx = wfX + Math.sin(tSec * 0.6 + i * 2) * 12 * S - cw * 0.5;
      const yy = H * (0.94 + i * 0.04);
      ctx.save();
      ctx.globalAlpha = 0.42 - i * 0.12;
      ctx.drawImage(cloudSprite, xx, yy - cw * 0.25, cw, cw * 0.5);
      ctx.restore();
    }
    ctx.restore();

    /* ---------- 前景云雾 ---------- */
    for (let i = 0; i < 3; i++) {
      const seed = hash(i * 6.7 + 3.1);
      const cw = rx * (1.8 + seed * 0.8);
      const x = ((seed * (W + cw) + tSec * (10 + seed * 8) * S) % (W + cw)) - cw;
      const y = H - cw * 0.16 + Math.sin(tSec * 0.3 + i * 2) * 6 * S;
      ctx.save();
      ctx.globalAlpha = fadeP * (0.38 - i * 0.06);
      ctx.drawImage(cloudSprite, x, y, cw, cw * 0.5);
      ctx.restore();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
