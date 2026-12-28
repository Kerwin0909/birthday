import { CAKE_DURATION, IGNITE_START, computeCakeLayout } from './stage-cake.js';

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function hash(n) {
  const s = Math.sin(n * 127.31 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function makeGlowSprite(r, g, b) {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,255,235,1)');
  grad.addColorStop(0.18, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},0.35)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, S, S);
  return c;
}

const N = 44;

// 萤火虫：环绕浮岛与蛋糕缓缓飞舞，点燃后更活跃明亮
export function createFirefliesFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '91'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const sprites = [
    makeGlowSprite(214, 255, 140),
    makeGlowSprite(255, 226, 140),
    makeGlowSprite(150, 255, 215)
  ];

  const flies = [];
  for (let i = 0; i < N; i++) {
    flies.push({
      bx: hash(i * 3.7 + 0.4),
      by: hash(i * 7.3 + 1.8),
      rx: 0.35 + hash(i * 5.9) * 1.5,
      ry: 0.25 + hash(i * 9.1) * 0.85,
      sp1: 0.25 + hash(i * 2.3) * 0.5,
      sp2: 0.3 + hash(i * 6.1) * 0.55,
      ph1: hash(i * 4.4) * 6.28,
      ph2: hash(i * 8.8) * 6.28,
      blink: 0.9 + hash(i * 1.7) * 1.6,
      size: 5 + hash(i * 2.9) * 8,
      col: i % 3,
      rise: 0.012 + hash(i * 3.1) * 0.03
    });
  }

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

    const p = state.cakeProgress;
    const fadeIn = smoothstep(0, 1.0, state.cakeTime);
    if (fadeIn <= 0.004) return;

    const tSec = now * 0.001;
    const tIgn = state.cakeTime - IGNITE_START * CAKE_DURATION;
    const ignite = smoothstep(-0.1, 1.2, tIgn);
    const S = Math.min(W, H) / 900;

    const layout = computeCakeLayout(W, H);
    const cx = layout.cx;
    const rx = layout.tiers[0].hw * 1.42;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < N; i++) {
      const f = flies[i];
      // 在浮岛周围与蛋糕上方漂浮，缓慢向上
      const baseX = cx + (f.bx * 2 - 1) * rx * 1.55;
      const riseU = (f.by + tSec * f.rise * (0.8 + ignite * 0.7)) % 1;
      const baseY = layout.bottomY + rx * 0.35 - riseU * (H * 0.55);
      const x = baseX + Math.sin(tSec * f.sp1 + f.ph1) * rx * 0.28 * f.rx
        + Math.sin(tSec * f.sp2 * 0.6 + f.ph2) * rx * 0.12;
      const y = baseY + Math.cos(tSec * f.sp2 + f.ph2) * (H * 0.035) * f.ry
        + Math.sin(tSec * f.sp1 * 1.3 + f.ph2) * 12 * S;

      if (y < -30 || y > H + 30) continue;

      const blink = Math.pow(Math.max(0, Math.sin(tSec * f.blink * 1.7 + f.ph1)), 3);
      const edgeFade = Math.sin(riseU * Math.PI);
      const alpha = fadeIn * edgeFade * (0.18 + 0.82 * blink) * (0.72 + 0.28 * ignite);
      if (alpha <= 0.01) continue;

      const sp = sprites[f.col];
      const size = f.size * S * (2.6 + 2.2 * (0.5 + 0.5 * ignite)) * (0.75 + 0.35 * blink);
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.drawImage(sp, x - size / 2, y - size / 2, size, size);

      // 核心亮点
      const core = size * 0.22;
      ctx.fillStyle = `rgba(255,255,240,${(alpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.8, core), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
