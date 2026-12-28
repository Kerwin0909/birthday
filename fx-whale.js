import { CAKE_DURATION, IGNITE_START } from './stage-cake.js';

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// 鲸鱼身体轮廓（朝右，原点在身体中心）
function bodyPath(ctx, L, Hh) {
  ctx.beginPath();
  ctx.moveTo(0.50 * L, 0.02 * Hh);
  ctx.bezierCurveTo(0.44 * L, -0.46 * Hh, 0.08 * L, -0.58 * Hh, -0.20 * L, -0.38 * Hh);
  ctx.bezierCurveTo(-0.34 * L, -0.28 * Hh, -0.44 * L, -0.16 * Hh, -0.52 * L, -0.07 * Hh);
  ctx.lineTo(-0.52 * L, 0.07 * Hh);
  ctx.bezierCurveTo(-0.40 * L, 0.18 * Hh, -0.24 * L, 0.40 * Hh, 0.0, 0.44 * Hh);
  ctx.bezierCurveTo(0.24 * L, 0.48 * Hh, 0.44 * L, 0.30 * Hh, 0.50 * L, 0.02 * Hh);
  ctx.closePath();
}

// 身体内部的星座星点（相对坐标）
const STARS = [];
for (let i = 0; i < 46; i++) {
  STARS.push({
    x: (hash(i * 3.1 + 1.0) * 2 - 1) * 0.42,
    y: (hash(i * 7.7 + 2.0) * 2 - 1) * 0.38,
    r: 0.9 + hash(i * 5.3) * 1.9,
    tw: 1.4 + hash(i * 9.1) * 2.4,
    ph: hash(i * 2.7) * 6.28
  });
}
const CONSTELLATION = [
  [0.30, -0.10], [0.18, -0.20], [0.06, -0.12], [-0.06, -0.22],
  [-0.18, -0.10], [-0.28, -0.16], [0.12, 0.08], [0.0, 0.16], [-0.14, 0.10]
];

// 星空巨鲸：点燃后从云海上方缓缓游过天空（之后周期性出现）
export function createWhaleFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '73'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let W = 1, H = 1, DPR = 1, wasActive = false;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.25);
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

    const tIgn = state.cakeTime - IGNITE_START * CAKE_DURATION;
    if (tIgn < 0.9) return;

    const tSec = now * 0.001;
    const local = tIgn - 0.9;
    const PERIOD = 17;
    const CROSS = 11;
    const cycle = local % PERIOD;
    if (cycle > CROSS) return;

    const p = cycle / CROSS;
    const alpha = smoothstep(0, 0.08, p) * (1 - smoothstep(0.92, 1, p));
    if (alpha <= 0.004) return;

    const L = Math.min(W * 0.5, H * 0.68);
    const Hh = L * 0.19;
    const wx = -0.28 * W + p * 1.56 * W;
    const wy = H * 0.29 + Math.sin(cycle * 0.75) * H * 0.022;
    const tilt = Math.sin(cycle * 0.75 + 0.6) * 0.045;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(wx, wy);
    ctx.rotate(tilt);

    /* 尾部 + 光尾 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 16; k++) {
      const kk = 1 - k / 16;
      const sx = (-0.56 - k * 0.055) * L;
      const sy = Math.sin(tSec * 1.6 + k * 0.7) * Hh * 0.14 * (k / 16 + 0.3);
      const sz = (5 + kk * 10) * (0.7 + 0.3 * Math.sin(tSec * 3 + k * 1.3));
      ctx.globalAlpha = alpha * kk * kk * 0.65;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, sz);
      g.addColorStop(0, 'rgba(210,235,255,0.9)');
      g.addColorStop(0.4, 'rgba(140,190,255,0.35)');
      g.addColorStop(1, 'rgba(110,160,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - sz, sy - sz, sz * 2, sz * 2);
    }
    ctx.restore();

    /* 尾鳍（摆动） */
    const wag = Math.sin(tSec * 1.5) * 0.22;
    ctx.save();
    ctx.translate(-0.5 * L, 0);
    ctx.rotate(wag);
    const tailG = ctx.createLinearGradient(0, 0, -0.32 * L, 0);
    tailG.addColorStop(0, 'rgba(130,175,255,0.55)');
    tailG.addColorStop(1, 'rgba(170,215,255,0.30)');
    ctx.fillStyle = tailG;
    ctx.beginPath();
    ctx.moveTo(0, -0.05 * Hh);
    ctx.quadraticCurveTo(-0.15 * L, -0.32 * Hh, -0.31 * L, -0.30 * Hh);
    ctx.quadraticCurveTo(-0.19 * L, -0.12 * Hh, -0.02 * L, 0.0);
    ctx.quadraticCurveTo(-0.19 * L, 0.12 * Hh, -0.31 * L, 0.30 * Hh);
    ctx.quadraticCurveTo(-0.15 * L, 0.32 * Hh, 0, 0.05 * Hh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    /* 身体 */
    bodyPath(ctx, L, Hh);
    const bodyG = ctx.createLinearGradient(0, -Hh * 0.6, 0, Hh * 0.5);
    bodyG.addColorStop(0, 'rgba(120,155,255,0.46)');
    bodyG.addColorStop(0.45, 'rgba(58,88,205,0.52)');
    bodyG.addColorStop(0.85, 'rgba(40,60,150,0.42)');
    bodyG.addColorStop(1, 'rgba(150,205,255,0.30)');
    ctx.fillStyle = bodyG;
    ctx.fill();

    /* 身体内部：星空 + 星座连线 */
    ctx.save();
    bodyPath(ctx, L, Hh);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(180,215,255,0.30)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < CONSTELLATION.length; i++) {
      const c = CONSTELLATION[i];
      const px = c[0] * L, py = c[1] * Hh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    for (let i = 0; i < STARS.length; i++) {
      const st = STARS[i];
      const px = st.x * L;
      const py = st.y * Hh * 1.1;
      const tw = 0.4 + 0.6 * Math.sin(tSec * st.tw + st.ph);
      const sz = st.r * (0.8 + 0.5 * tw);
      ctx.globalAlpha = alpha * (0.35 + 0.65 * tw);
      const g = ctx.createRadialGradient(px, py, 0, px, py, sz * 3.2);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.35, 'rgba(200,230,255,0.5)');
      g.addColorStop(1, 'rgba(150,200,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - sz * 3.2, py - sz * 3.2, sz * 6.4, sz * 6.4);
    }
    // 腹部柔光
    const belly = ctx.createLinearGradient(0, Hh * 0.1, 0, Hh * 0.5);
    belly.addColorStop(0, 'rgba(170,215,255,0)');
    belly.addColorStop(1, 'rgba(180,225,255,0.28)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = belly;
    ctx.fillRect(-0.6 * L, 0, 1.2 * L, Hh * 0.6);
    ctx.restore();

    /* 轮廓光 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bodyPath(ctx, L, Hh);
    ctx.strokeStyle = 'rgba(160,215,255,0.42)';
    ctx.lineWidth = Math.max(2, L * 0.008);
    ctx.stroke();
    bodyPath(ctx, L, Hh);
    ctx.strokeStyle = 'rgba(120,170,255,0.14)';
    ctx.lineWidth = Math.max(8, L * 0.035);
    ctx.stroke();
    ctx.restore();

    /* 胸鳍（轻盈摆动） */
    const fin = Math.sin(tSec * 1.3 + 0.8) * 0.18;
    ctx.save();
    ctx.translate(0.07 * L, 0.30 * Hh);
    ctx.rotate(0.55 + fin);
    const finG = ctx.createLinearGradient(0, 0, -0.22 * L, 0.1 * L);
    finG.addColorStop(0, 'rgba(110,150,255,0.55)');
    finG.addColorStop(1, 'rgba(170,215,255,0.20)');
    ctx.fillStyle = finG;
    ctx.beginPath();
    ctx.moveTo(0.02 * L, -0.02 * Hh);
    ctx.quadraticCurveTo(-0.12 * L, 0.04 * L, -0.23 * L, 0.10 * L);
    ctx.quadraticCurveTo(-0.10 * L, 0.07 * L, -0.02 * L, 0.04 * Hh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    /* 眼睛 + 喷出的星屑 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ex = 0.36 * L, ey = -0.03 * Hh;
    const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, L * 0.035);
    eg.addColorStop(0, 'rgba(255,255,255,0.95)');
    eg.addColorStop(0.35, 'rgba(190,230,255,0.55)');
    eg.addColorStop(1, 'rgba(140,190,255,0)');
    ctx.fillStyle = eg;
    ctx.fillRect(ex - L * 0.04, ey - L * 0.04, L * 0.08, L * 0.08);

    // 头顶偶尔喷出的星屑
    const spray = Math.max(0, Math.sin(tSec * 0.9));
    if (spray > 0.55) {
      const k = (spray - 0.55) / 0.45;
      for (let i = 0; i < 8; i++) {
        const ang = -Math.PI * 0.5 + (hash(i * 3.7) - 0.5) * 1.1;
        const dist = (0.05 + 0.2 * k * (0.5 + hash(i * 5.1))) * L;
        const px = 0.16 * L + Math.cos(ang) * dist;
        const py = -0.42 * Hh + Math.sin(ang) * dist;
        const sz = (2 + hash(i * 2.3) * 3) * (1 - k * 0.4);
        ctx.globalAlpha = alpha * k * 0.9;
        ctx.fillStyle = 'rgba(215,240,255,0.95)';
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
