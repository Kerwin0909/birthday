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

// 预渲染花瓣：底部深、尖端浅，带柔和高光
function makePetalSprite(cLight, cMid, cDark) {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  // 花瓣：底端在 (32, 58)，尖端朝上
  x.beginPath();
  x.moveTo(32, 58);
  x.bezierCurveTo(8, 50, 4, 24, 32, 6);
  x.bezierCurveTo(60, 24, 56, 50, 32, 58);
  x.closePath();
  const g = x.createLinearGradient(0, 58, 0, 6);
  g.addColorStop(0, cDark);
  g.addColorStop(0.45, cMid);
  g.addColorStop(1, cLight);
  x.fillStyle = g;
  x.fill();
  // 中间亮脉
  x.strokeStyle = 'rgba(255,255,255,0.35)';
  x.lineWidth = 1.4;
  x.beginPath();
  x.moveTo(32, 54);
  x.quadraticCurveTo(30, 32, 32, 12);
  x.stroke();
  // 高光
  x.fillStyle = 'rgba(255,255,255,0.30)';
  x.beginPath();
  x.ellipse(24, 30, 5, 10, -0.35, 0, Math.PI * 2);
  x.fill();
  return c;
}

function drawPetal(ctx, sprite, x, y, size, rot, flutter) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(flutter, 1);
  ctx.drawImage(sprite, -size * 0.5, -size * 0.9, size, size);
  ctx.restore();
}

const RAIN_N = 54;
const STORM_N = 78;

// 花瓣雨 + 点燃瞬间的旋转花瓣风暴
export function createPetalsFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '92'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const sprites = [
    makePetalSprite('#ffe6ef', '#ffb3cc', '#f57ba6'),
    makePetalSprite('#fff3e4', '#ffd0ae', '#f7a078'),
    makePetalSprite('#fffaf6', '#ffe3ea', '#f6b7c8'),
    makePetalSprite('#f3e8ff', '#d9c2ff', '#b18ff2')
  ];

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

    const tSec = now * 0.001;
    const cakeTime = state.cakeTime;
    const S = Math.min(W, H) / 900;
    const layout = computeCakeLayout(W, H);
    const cx = layout.cx;
    const rx = layout.tiers[0].hw * 1.42;

    /* ---------- 点燃瞬间的花瓣风暴 ---------- */
    const tIgn = cakeTime - IGNITE_START * CAKE_DURATION;
    if (tIgn > 0.04 && tIgn < 3.2) {
      const env = smoothstep(0, 0.28, tIgn) * (1 - smoothstep(2.2, 3.2, tIgn));
      if (env > 0.004) {
        for (let i = 0; i < STORM_N; i++) {
          const seed = hash(i * 4.7 + 1.1);
          const seed2 = hash(i * 8.3 + 2.9);
          const u = (seed + tIgn * 0.42) % 1;
          const ang = seed2 * 6.283 + tIgn * 2.6 + u * 5.2;
          const rad = (0.30 + u * 0.95) * rx * 1.75 * (0.78 + 0.22 * Math.sin(seed * 11 + tSec));
          const x = cx + Math.cos(ang) * rad;
          const y = layout.bottomY + 46 * S - u * (H * 0.62) + Math.sin(ang * 2 + tSec * 2) * 14 * S;
          const alpha = env * Math.pow(Math.sin(u * Math.PI), 0.65) * 0.92;
          if (alpha <= 0.01) continue;
          const size = (20 + seed2 * 20) * S * (0.75 + 0.35 * u);
          const rot = ang * 1.6 + tIgn * 3.2 + seed * 6;
          const flutter = 0.35 + 0.65 * Math.abs(Math.sin(tIgn * 4.5 + seed * 9));
          ctx.globalAlpha = alpha;
          drawPetal(ctx, sprites[i % sprites.length], x, y, size, rot, flutter);
        }
        ctx.globalAlpha = 1;
      }
    }

    /* ---------- 持续飘落的花瓣雨 ---------- */
    const rainFade = smoothstep(0, 1.4, cakeTime);
    if (rainFade > 0.004) {
      for (let i = 0; i < RAIN_N; i++) {
        const seed = hash(i * 3.9 + 0.7);
        const seed2 = hash(i * 7.1 + 4.3);
        const fall = (42 + seed2 * 58) * S;
        const period = (H + 160) / fall;
        const tt = ((cakeTime + seed * 13) % period);
        const y = -70 + tt * fall;
        const x0 = hash(i * 5.7 + 1.3) * W;
        const x = x0 + Math.sin(tt * (0.9 + seed * 0.7) + i * 1.3) * 42 * S
          + Math.cos(tt * 0.55 + i * 2.1) * 22 * S
          + tt * (seed - 0.5) * 14 * S;
        const size = (20 + seed * 20) * S;
        const rot = tt * (0.8 + seed2 * 1.5) + i * 2.2;
        const flutter = 0.30 + 0.70 * Math.abs(Math.sin(tt * 2.1 + i * 1.7));
        const edge = smoothstep(0, 0.08, tt * fall / H) * (1 - smoothstep(0.9, 1, y / H));
        const alpha = rainFade * (0.55 + 0.35 * seed) * edge;
        if (alpha <= 0.008) continue;
        ctx.globalAlpha = Math.min(1, alpha);
        drawPetal(ctx, sprites[(i + 1) % sprites.length], x, y, size, rot, flutter);
      }
      ctx.globalAlpha = 1;
    }
  }

  return { draw };
}
