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

// 预渲染月亮：光晕 + 月面明暗 + 环形山
function makeMoonSprite(R) {
  const pad = 1.9;
  const S = Math.ceil(R * 2 * pad);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const cx = S / 2, cy = S / 2;

  // 外层光晕
  const halo = x.createRadialGradient(cx, cy, R * 0.85, cx, cy, R * pad);
  halo.addColorStop(0, 'rgba(255,238,200,0.34)');
  halo.addColorStop(0.32, 'rgba(255,220,170,0.14)');
  halo.addColorStop(0.68, 'rgba(255,200,150,0.045)');
  halo.addColorStop(1, 'rgba(255,190,140,0)');
  x.fillStyle = halo;
  x.fillRect(0, 0, S, S);

  // 月盘
  const disc = x.createRadialGradient(cx - R * 0.3, cy - R * 0.32, R * 0.1, cx, cy, R);
  disc.addColorStop(0, '#fffdf2');
  disc.addColorStop(0.5, '#fff0cf');
  disc.addColorStop(0.85, '#f4d7a2');
  disc.addColorStop(1, '#e0bb80');
  x.fillStyle = disc;
  x.beginPath();
  x.arc(cx, cy, R, 0, Math.PI * 2);
  x.fill();

  // 背面阴影
  x.save();
  x.beginPath();
  x.arc(cx, cy, R, 0, Math.PI * 2);
  x.clip();
  const shade = x.createRadialGradient(cx + R * 0.7, cy + R * 0.55, R * 0.2, cx + R * 0.5, cy + R * 0.45, R * 1.5);
  shade.addColorStop(0, 'rgba(120,80,60,0.30)');
  shade.addColorStop(0.55, 'rgba(120,80,60,0.08)');
  shade.addColorStop(1, 'rgba(120,80,60,0)');
  x.fillStyle = shade;
  x.fillRect(0, 0, S, S);

  // 环形山
  const craters = [
    [-0.34, -0.22, 0.20], [0.18, -0.38, 0.13], [0.36, 0.10, 0.17],
    [-0.12, 0.30, 0.15], [-0.50, 0.18, 0.09], [0.08, -0.05, 0.08],
    [0.52, -0.24, 0.07], [-0.22, -0.56, 0.06]
  ];
  for (let i = 0; i < craters.length; i++) {
    const [dx, dy, rr] = craters[i];
    const px = cx + dx * R, py = cy + dy * R, pr = rr * R;
    const g = x.createRadialGradient(px - pr * 0.25, py - pr * 0.25, pr * 0.1, px, py, pr);
    g.addColorStop(0, 'rgba(170,130,95,0.34)');
    g.addColorStop(0.7, 'rgba(160,120,90,0.20)');
    g.addColorStop(1, 'rgba(160,120,90,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, pr, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = 'rgba(255,250,235,0.28)';
    x.lineWidth = Math.max(1, R * 0.012);
    x.beginPath();
    x.arc(px + pr * 0.06, py + pr * 0.06, pr * 0.86, Math.PI * 0.9, Math.PI * 1.9);
    x.stroke();
  }
  x.restore();

  // 边缘亮线
  x.strokeStyle = 'rgba(255,252,240,0.65)';
  x.lineWidth = Math.max(1, R * 0.018);
  x.beginPath();
  x.arc(cx, cy, R - R * 0.01, Math.PI * 1.05, Math.PI * 1.75);
  x.stroke();

  return { sprite: c, pad };
}

// 掠过月面的薄云
function makeCloudSprite() {
  const W = 256, H = 96;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  const blobs = [[70, 58, 44], [120, 46, 52], [176, 56, 46], [140, 62, 40]];
  for (const [bx, by, br] of blobs) {
    const g = x.createRadialGradient(bx, by, 0, bx, by, br);
    g.addColorStop(0, 'rgba(190,205,245,0.50)');
    g.addColorStop(0.55, 'rgba(170,185,235,0.22)');
    g.addColorStop(1, 'rgba(160,175,230,0)');
    x.fillStyle = g;
    x.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  return c;
}

// 满月：文字阶段出现，蛋糕阶段高悬在岛屿后方
export function createMoonFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '71'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const cloudSprite = makeCloudSprite();

  let W = 1, H = 1, DPR = 1, R = 0;
  let moon = null, builtKey = '';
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
      alpha = smoothstep(0.22, 0.6, state.textProgress) * 0.85;
    } else {
      alpha = 1;
    }
    if (alpha <= 0.004) return;

    const targetR = Math.min(W, H) * 0.088;
    const key = `${W}x${H}`;
    if (key !== builtKey) {
      builtKey = key;
      R = targetR;
      moon = makeMoonSprite(R);
    }

    const isCake = state.stage === 'cake';
    const rise = isCake ? smoothstep(0, 2.2, state.cakeTime) : 0;
    const mx = W * 0.80;
    const my = H * 0.25 - rise * H * 0.035 + Math.sin(tSec * 0.4) * 3;

    const tIgn = isCake ? state.cakeTime - IGNITE_START * CAKE_DURATION : -99;
    const igniteWarm = smoothstep(-0.2, 1.2, tIgn);

    ctx.save();
    ctx.globalAlpha = alpha;

    // 呼吸外晕
    const breath = 1 + 0.05 * Math.sin(tSec * 1.1);
    const haloR = R * 2.5 * breath;
    const halo = ctx.createRadialGradient(mx, my, R * 0.8, mx, my, haloR);
    halo.addColorStop(0, `rgba(255,232,190,${(0.16 + 0.10 * igniteWarm).toFixed(3)})`);
    halo.addColorStop(0.5, `rgba(255,205,150,${(0.06 + 0.05 * igniteWarm).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(255,190,140,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(mx - haloR, my - haloR, haloR * 2, haloR * 2);

    // 月盘
    const S = R * 2 * moon.pad;
    ctx.drawImage(moon.sprite, mx - S / 2, my - S / 2, S, S);

    // 点燃后的暖色光泽
    if (igniteWarm > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const warm = ctx.createRadialGradient(mx, my, 0, mx, my, R * 1.15);
      warm.addColorStop(0, `rgba(255,208,130,${(0.16 * igniteWarm).toFixed(3)})`);
      warm.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.arc(mx, my, R * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 掠过的薄云
    const clouds = 3;
    for (let i = 0; i < clouds; i++) {
      const cw = R * (2.3 + i * 0.5);
      const ch = cw * 0.375;
      const speed = 14 + i * 7;
      const u = ((tSec * speed + i * 420) % (W + cw * 2)) / (W + cw * 2);
      const cx = -cw + u * (W + cw * 2);
      const cy = my - R * 0.25 + i * R * 0.5 + Math.sin(tSec * 0.3 + i) * 4;
      ctx.globalAlpha = alpha * (0.30 - i * 0.06);
      ctx.drawImage(cloudSprite, cx - cw / 2, cy - ch / 2, cw, ch);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  return { draw };
}
