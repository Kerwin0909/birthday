import { CAKE_DURATION, IGNITE_START } from './stage-cake.js';

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// 预渲染：一条竖向极光渐变色带
function makeStrip(r, g, b) {
  const W = 96, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const grad = x.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
  grad.addColorStop(0.14, `rgba(${r},${g},${b},0.18)`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},0.55)`);
  grad.addColorStop(0.72, `rgba(${r},${g},${b},0.22)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, W, H);
  // 横向柔和收边，让相邻光柱融合成幕布
  x.globalCompositeOperation = 'destination-in';
  const side = x.createLinearGradient(0, 0, W, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.32, 'rgba(0,0,0,0.55)');
  side.addColorStop(0.5, 'rgba(0,0,0,1)');
  side.addColorStop(0.68, 'rgba(0,0,0,0.55)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = side;
  x.fillRect(0, 0, W, H);
  return c;
}

// 飘动的极光幕布（蛋糕阶段出现，点燃后更亮并加入暖色幕布）
export function createAuroraFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '70'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const curtains = [
    { sprite: makeStrip(70, 255, 190), base: 0.10, amp: 0.050, height: 0.44, freq: 0.0034, speed: 0.24, phase: 0.0, alpha: 0.52 },
    { sprite: makeStrip(90, 180, 255), base: 0.15, amp: 0.055, height: 0.40, freq: 0.0042, speed: 0.17, phase: 1.9, alpha: 0.42 },
    { sprite: makeStrip(186, 128, 255), base: 0.07, amp: 0.038, height: 0.34, freq: 0.0028, speed: 0.13, phase: 3.4, alpha: 0.36 },
    { sprite: makeStrip(255, 150, 185), base: 0.13, amp: 0.045, height: 0.32, freq: 0.0050, speed: 0.20, phase: 4.6, alpha: 0.40, ignite: true }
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
    const tIgn = state.cakeTime - IGNITE_START * CAKE_DURATION;
    const fadeIn = smoothstep(0, 1.4, state.cakeTime);
    const igniteBoost = smoothstep(-0.2, 1.4, tIgn);
    const strength = fadeIn * (0.72 + 0.34 * igniteBoost);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const N = 30;
    const stripW = (W / N) * 2.1;
    for (let ci = 0; ci < curtains.length; ci++) {
      const c = curtains[ci];
      let layerAlpha = c.alpha;
      if (c.ignite) layerAlpha *= igniteBoost;
      if (layerAlpha <= 0.01) continue;

      const t = tSec * c.speed + c.phase;
      for (let i = 0; i < N; i++) {
        const x = (i / N) * W - stripW * 0.5;
        const wave =
          Math.sin(x * c.freq + t * 1.4) * c.amp * H +
          Math.sin(x * c.freq * 2.3 - t * 2.1 + c.phase) * c.amp * H * 0.35;
        const yTop = c.base * H + wave - c.height * H * 0.25;
        const sh = c.height * H * (0.72 + 0.28 * Math.sin(x * c.freq * 1.6 + t * 1.1));
        const ray = 0.5 + 0.5 * Math.sin(i * 0.85 + t * (2.2 + (i % 3) * 0.7));
        const a = strength * layerAlpha * (0.25 + 0.75 * ray * ray);
        if (a <= 0.006) continue;
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(c.sprite, x, yTop, stripW, sh);
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
