import { CAKE_DURATION, IGNITE_START, computeCakeLayout } from './stage-cake.js';

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// 预渲染一束聚光灯（上窄下宽的锥形光束，带柔边）
function makeBeamSprite() {
  const W = 256, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  if ('filter' in x) x.filter = 'blur(10px)';
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,246,228,0.95)');
  g.addColorStop(0.35, 'rgba(255,236,205,0.55)');
  g.addColorStop(0.75, 'rgba(255,225,185,0.20)');
  g.addColorStop(1, 'rgba(255,220,180,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(W * 0.44, 0);
  x.lineTo(W * 0.56, 0);
  x.lineTo(W * 0.94, H);
  x.lineTo(W * 0.06, H);
  x.closePath();
  x.fill();
  if ('filter' in x) x.filter = 'none';
  return c;
}

const LIGHT_TINTS = [
  [255, 205, 228],
  [200, 225, 255],
  [255, 232, 195],
  [222, 208, 255]
];
const WARM = [255, 226, 180];

// 舞台聚光灯：文字收尾时从顶部扫入，蛋糕阶段汇聚到蜡烛上，点燃后淡出
export function createSpotlightsFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '90'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const beam = makeBeamSprite();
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

    let active = false;
    let intensity = 0;
    let converge = 0;

    if (state.stage === 'text' && state.textProgress > 0.72) {
      active = true;
      intensity = smoothstep(0.72, 0.9, state.textProgress) * 0.75;
    } else if (state.stage === 'cake') {
      const tIgn = state.cakeTime - IGNITE_START * CAKE_DURATION;
      if (tIgn < 0.8) {
        active = true;
        const fadeIn = smoothstep(0, 0.85, state.cakeTime);
        const after = tIgn > 0 ? 1 - smoothstep(0, 0.8, tIgn) : 1;
        const ramp = 0.75 + 0.45 * smoothstep(-2.1, -0.25, tIgn);
        intensity = fadeIn * after * ramp;
        converge = smoothstep(-2.1, -0.15, tIgn);
      }
    }

    if (!active || intensity <= 0.004) {
      if (wasActive) {
        ctx.clearRect(0, 0, W, H);
        wasActive = false;
      }
      return;
    }
    wasActive = true;
    ctx.clearRect(0, 0, W, H);

    const tSec = now * 0.001;
    const layout = computeCakeLayout(W, H);
    const S = layout.S;
    const flameMid = {
      x: (layout.flames[0].x + layout.flames[1].x) * 0.5,
      y: (layout.flames[0].y + layout.flames[1].y) * 0.5
    };

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const LIGHTS = 4;
    for (let i = 0; i < LIGHTS; i++) {
      const sx = W * (0.14 + i * 0.24);
      const sy = -H * 0.08;

      const sweepX = W * (0.5 + 0.33 * Math.sin(tSec * 0.75 + i * 1.9));
      const sweepY = layout.bottomY - layout.tiers[0].hw * (0.25 + 0.12 * Math.sin(tSec * 0.6 + i * 0.8));
      const tx = sweepX + (flameMid.x - sweepX) * converge;
      const ty = sweepY + (flameMid.y - sweepY) * converge;

      const dx = tx - sx;
      const dy = ty - sy;
      const dist = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx) - Math.PI / 2;

      const flicker = 0.8 + 0.2 * Math.sin(tSec * 5.2 + i * 2.3);
      const beamAlpha = intensity * (0.38 + 0.12 * flicker);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      const bw = dist * 0.42;
      ctx.globalAlpha = Math.min(1, beamAlpha);
      ctx.drawImage(beam, -bw / 2, 0, bw, dist);
      ctx.restore();

      // 地面光斑
      const cool = LIGHT_TINTS[i];
      const tint = [
        cool[0] + (WARM[0] - cool[0]) * converge,
        cool[1] + (WARM[1] - cool[1]) * converge,
        cool[2] + (WARM[2] - cool[2]) * converge
      ];
      const poolR = layout.tiers[0].hw * (1.05 - 0.35 * converge);
      const poolA = intensity * (0.24 + 0.08 * flicker);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(1, 0.36);
      const pg = ctx.createRadialGradient(0, 0, 0, 0, 0, poolR);
      pg.addColorStop(0, `rgba(${tint[0] | 0},${tint[1] | 0},${tint[2] | 0},${poolA.toFixed(3)})`);
      pg.addColorStop(0.55, `rgba(${tint[0] | 0},${tint[1] | 0},${tint[2] | 0},${(poolA * 0.4).toFixed(3)})`);
      pg.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = pg;
      ctx.fillRect(-poolR, -poolR, poolR * 2, poolR * 2);
      ctx.restore();
    }

    // 汇聚时的烛心亮点
    if (converge > 0.55) {
      const ca = (converge - 0.55) / 0.45;
      const glowR = 120 * S * (0.8 + 0.2 * Math.sin(tSec * 6));
      const g = ctx.createRadialGradient(flameMid.x, flameMid.y, 0, flameMid.x, flameMid.y, glowR);
      g.addColorStop(0, `rgba(255,248,228,${(0.55 * ca * intensity).toFixed(3)})`);
      g.addColorStop(0.4, `rgba(255,220,160,${(0.22 * ca * intensity).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,200,130,0)');
      ctx.fillStyle = g;
      ctx.fillRect(flameMid.x - glowR, flameMid.y - glowR, glowR * 2, glowR * 2);
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
