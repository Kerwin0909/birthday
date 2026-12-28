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

// 预渲染单只翅膀（根部在底部中央 (50, 96)，翅膀朝上）
function makeWingSprite(cCore, cMid, cEdge) {
  const S = 100;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.beginPath();
  x.moveTo(50, 96);
  x.bezierCurveTo(10, 80, 2, 42, 20, 16);
  x.bezierCurveTo(32, 2, 46, 4, 50, 10);
  x.bezierCurveTo(54, 4, 68, 2, 80, 16);
  x.bezierCurveTo(98, 42, 90, 80, 50, 96);
  x.closePath();

  const g = x.createRadialGradient(50, 92, 4, 50, 60, 96);
  g.addColorStop(0, cCore);
  g.addColorStop(0.4, cMid);
  g.addColorStop(1, cEdge);
  x.fillStyle = g;
  x.fill();

  // 翅脉
  x.strokeStyle = 'rgba(255,255,255,0.45)';
  x.lineWidth = 1.6;
  x.lineCap = 'round';
  const veins = [
    [50, 94, 26, 30], [50, 94, 50, 12], [50, 94, 74, 30]
  ];
  for (const [x0, y0, x1, y1] of veins) {
    x.beginPath();
    x.moveTo(x0, y0);
    x.quadraticCurveTo((x0 + x1) / 2 + (x1 < 50 ? -6 : x1 > 50 ? 6 : 0), (y0 + y1) / 2, x1, y1);
    x.stroke();
  }
  // 外缘亮边
  x.strokeStyle = 'rgba(255,255,255,0.35)';
  x.lineWidth = 2;
  x.stroke();
  return c;
}

const WING_PALETTES = [
  ['rgba(255,255,255,0.95)', 'rgba(143,242,255,0.85)', 'rgba(90,125,255,0.10)'],
  ['rgba(255,255,255,0.95)', 'rgba(255,154,213,0.85)', 'rgba(255,79,149,0.10)'],
  ['rgba(255,255,255,0.95)', 'rgba(255,229,138,0.88)', 'rgba(255,171,58,0.10)'],
  ['rgba(255,255,255,0.95)', 'rgba(201,166,255,0.85)', 'rgba(127,92,255,0.10)'],
  ['rgba(255,255,255,0.95)', 'rgba(157,255,208,0.85)', 'rgba(47,207,150,0.10)']
];

const N = 16;

// 发光蝴蝶群：从浮岛边缘与蛋糕周围飞出，带着光粉向上盘旋
export function createButterfliesFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '93'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const wings = WING_PALETTES.map((p) => makeWingSprite(p[0], p[1], p[2]));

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
    if (tIgn < 0.1) return;

    const tSec = now * 0.001;
    const S = Math.min(W, H) / 900;
    const layout = computeCakeLayout(W, H);
    const cx = layout.cx;
    const rx = layout.tiers[0].hw * 1.42;
    const ry = rx * 0.26;
    const icy = layout.bottomY - 2 * S;
    const topY = layout.topY - 30 * S;

    function butterflyPos(seed, u, sizeK) {
      const a0 = seed * 6.283;
      const orbitR = rx * (0.55 + 0.55 * Math.abs(Math.sin(u * 3.1 + seed * 5)));
      const x = cx + Math.cos(a0 + u * 3.0 + Math.sin(u * 6.5 + seed * 4) * 0.6) * orbitR;
      const startY = icy + Math.sin(a0) * ry * 0.55;
      const target = topY - (H * 0.16) * (0.4 + hash(seed * 3.3));
      const y = startY + (target - startY) * u + Math.sin(u * 11 + seed * 7) * 26 * S;
      return [x, y];
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < N; i++) {
      const seed = hash(i * 3.7 + 0.5);
      const seed2 = hash(i * 7.9 + 1.6);
      const delay = 0.15 + hash(i * 5.1) * 1.6;
      const period = 11 + hash(i * 2.3) * 5;
      const t = tIgn - delay;
      if (t < 0) continue;
      const u = (t % period) / period;

      const alpha = smoothstep(0, 0.07, u) * (1 - smoothstep(0.84, 1, u));
      if (alpha <= 0.004) continue;

      const [x, y] = butterflyPos(seed, u, seed2);
      const [x2, y2] = butterflyPos(seed, Math.min(1, u + 0.004), seed2);
      const heading = Math.atan2(y2 - y, x2 - x) + Math.sin(tSec * 3 + seed * 9) * 0.3;

      const size = 26 * S * (0.7 + seed2 * 0.55) * (0.75 + 0.35 * Math.sin(u * Math.PI));
      const sprite = wings[i % wings.length];

      // 光粉尾迹
      for (let k = 1; k <= 4; k++) {
        const uk = Math.max(0, u - k * 0.012);
        const [px, py] = butterflyPos(seed, uk, seed2);
        const tr = (3.2 - k * 0.5) * S;
        ctx.globalAlpha = alpha * (0.5 - k * 0.1);
        ctx.fillStyle = 'rgba(255,240,210,0.9)';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.6, tr), 0, Math.PI * 2);
        ctx.fill();
      }

      // 柔光
      ctx.globalAlpha = alpha * 0.32;
      const glowR = size * 2.2;
      const g = ctx.createRadialGradient(x, y, 0, x, y, glowR);
      g.addColorStop(0, 'rgba(255,240,220,0.55)');
      g.addColorStop(0.5, 'rgba(255,210,200,0.16)');
      g.addColorStop(1, 'rgba(255,200,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - glowR, y - glowR, glowR * 2, glowR * 2);

      const flapPhase = tSec * 13 + seed * 9;
      const sweep = 0.18 + 0.62 * (0.5 + 0.5 * Math.sin(flapPhase));
      const s = size / 100;

      // 两只翅膀
      ctx.globalAlpha = alpha * 0.95;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(heading);
        ctx.rotate(-Math.PI / 2 + side * sweep);
        ctx.scale(s, s);
        ctx.drawImage(sprite, -50, -96, 100, 100);
        ctx.restore();
      }

      // 身体
      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);
      ctx.fillStyle = 'rgba(255,245,220,0.95)';
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.34, size * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
