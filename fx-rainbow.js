function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const BAND_COLORS = ['#ff6f92', '#ff9a5e', '#ffd462', '#7de39a', '#5cc8ff', '#8d8aff', '#cf7bff'];

// 在离屏画布上预渲染整道彩虹（模糊后的柔和弧线）
function buildRainbow(W, H, s) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(W * s));
  c.height = Math.max(1, Math.floor(H * s));
  const x = c.getContext('2d');
  x.scale(s, s);

  const cx = W * 0.5;
  const cy = H * 1.08;
  const R0 = Math.min(W * 0.58, H * 1.04);
  const bandW = R0 * 0.023;

  x.globalCompositeOperation = 'lighter';
  x.lineCap = 'round';

  // 两遍：柔光 + 明亮芯线
  const passes = [
    { blur: 14, width: 1.9, alpha: 0.34 },
    { blur: 4, width: 1.05, alpha: 0.42 }
  ];
  for (const pass of passes) {
    if ('filter' in x) x.filter = `blur(${pass.blur}px)`;
    for (let i = 0; i < BAND_COLORS.length; i++) {
      const r = R0 - (i + 0.5) * bandW;
      x.strokeStyle = BAND_COLORS[i];
      x.globalAlpha = pass.alpha;
      x.lineWidth = bandW * pass.width;
      x.beginPath();
      x.arc(cx, cy, r, Math.PI * 1.04, Math.PI * 1.96);
      x.stroke();
    }
  }
  if ('filter' in x) x.filter = 'none';
  x.globalAlpha = 1;
  return c;
}

// 彩虹：烟花结束后在文字阶段形成，贯穿文字与蛋糕阶段
export function createRainbowFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '72'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  let W = 1, H = 1, DPR = 1;
  let sprite = null, builtKey = '';
  let wasActive = false;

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

    const active = state.stage === 'text' || state.stage === 'cake';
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
    let alpha = 0;
    if (state.stage === 'text') {
      // 烟花落幕，彩虹慢慢浮现
      alpha = smoothstep(0.18, 0.55, state.textProgress) * 0.44;
    } else {
      alpha = 0.22 * smoothstep(0, 1.2, state.cakeTime);
    }
    if (alpha <= 0.004) return;

    const key = `${W}x${H}@${DPR}`;
    if (key !== builtKey) {
      builtKey = key;
      sprite = buildRainbow(W, H, DPR * Math.min(1, H / 700));
    }

    const breath = 0.92 + 0.08 * Math.sin(tSec * 0.8);
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha * breath);
    ctx.drawImage(sprite, 0, 0, W, H);
    ctx.restore();

    // 弧线上闪烁的细碎光点
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cx = W * 0.5, cy = H * 1.08;
    const R = Math.min(W * 0.58, H * 1.04) - 3.5 * Math.min(W * 0.58, H * 1.04) * 0.023;
    const glints = 9;
    for (let i = 0; i < glints; i++) {
      const a = Math.PI * (1.12 + (i / (glints - 1)) * 0.76);
      const px = cx + Math.cos(a) * R;
      const py = cy + Math.sin(a) * R;
      if (py > H * 0.72) continue;
      const tw = 0.5 + 0.5 * Math.sin(tSec * (2.2 + hash(i) * 1.8) + i * 2.1);
      const sz = (6 + hash(i * 3.3) * 8) * (0.6 + 0.6 * tw) * Math.min(1, H / 700);
      ctx.globalAlpha = alpha * tw * 0.85;
      const g = ctx.createRadialGradient(px, py, 0, px, py, sz);
      g.addColorStop(0, 'rgba(255,255,250,0.95)');
      g.addColorStop(0.4, 'rgba(255,240,215,0.4)');
      g.addColorStop(1, 'rgba(255,230,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - sz, py - sz, sz * 2, sz * 2);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
