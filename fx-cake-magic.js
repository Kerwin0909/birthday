import {
  CAKE_DURATION,
  LAYER_SPAWN,
  CANDLE_SPAWN,
  IGNITE_START,
  computeCakeLayout
} from './stage-cake.js';

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function fract(v) { return v - Math.floor(v); }

function makeStarSprite() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.24);
  g.addColorStop(0, 'rgba(255,255,252,1)');
  g.addColorStop(0.35, 'rgba(255,244,220,0.85)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    x.save();
    x.translate(S / 2, S / 2);
    x.rotate(k * Math.PI / 2);
    const gr = x.createLinearGradient(-S * 0.48, 0, S * 0.48, 0);
    gr.addColorStop(0, 'rgba(255,232,190,0)');
    gr.addColorStop(0.5, 'rgba(255,252,240,0.95)');
    gr.addColorStop(1, 'rgba(255,232,190,0)');
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(-S * 0.48, 0);
    x.quadraticCurveTo(0, -S * 0.05, S * 0.48, 0);
    x.quadraticCurveTo(0, S * 0.05, -S * 0.48, 0);
    x.fill();
    x.restore();
  }
  return c;
}

function makeDotSprite(r, g, b) {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,255,245,1)');
  grad.addColorStop(0.25, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.32)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, S, S);
  return c;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function flameShape(ctx, w, h, sway) {
  ctx.beginPath();
  ctx.moveTo(sway, -h);
  ctx.bezierCurveTo(sway + w * 0.25, -h * 0.62, w * 1.05, -h * 0.30, w * 0.86, 0);
  ctx.quadraticCurveTo(w * 0.55, h * 0.22, 0, h * 0.22);
  ctx.quadraticCurveTo(-w * 0.55, h * 0.22, -w * 0.86, 0);
  ctx.bezierCurveTo(-w * 1.05, -h * 0.30, sway - w * 0.25, -h * 0.62, sway, -h);
  ctx.closePath();
}

// 二层蜡质烛火：柔和外焰 + 明亮内焰 + 光晕
function drawFlame(ctx, x, y, S, tSec, level, seed) {
  if (level <= 0.01) return;
  const f1 = Math.sin(tSec * 13 + seed * 7);
  const f2 = Math.sin(tSec * 23 + seed * 3);
  const flick = 0.88 + 0.09 * f1 + 0.05 * f2;
  const h = 40 * S * level * flick;
  const w = 12.5 * S * level * (0.94 + 0.06 * Math.sin(tSec * 17 + seed));
  const sway = Math.sin(tSec * 7 + seed * 5) * 3.4 * S * level;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const R = 64 * S * level;
  const glow = ctx.createRadialGradient(x, y - h * 0.4, 0, x, y - h * 0.4, R);
  glow.addColorStop(0, 'rgba(255,205,120,0.52)');
  glow.addColorStop(0.38, 'rgba(255,150,60,0.17)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - R, y - h * 0.4 - R, R * 2, R * 2);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  flameShape(ctx, w, h, sway);
  const g = ctx.createLinearGradient(0, -h, 0, h * 0.22);
  g.addColorStop(0, 'rgba(255,128,36,0.9)');
  g.addColorStop(0.42, '#ffcb4c');
  g.addColorStop(0.8, '#fff2b8');
  g.addColorStop(1, 'rgba(255,246,200,0.95)');
  ctx.fillStyle = g;
  ctx.fill();

  ctx.translate(0, h * 0.08);
  flameShape(ctx, w * 0.48, h * 0.62, sway * 0.4);
  const g2 = ctx.createLinearGradient(0, -h * 0.62, 0, h * 0.14);
  g2.addColorStop(0, 'rgba(255,220,120,0.6)');
  g2.addColorStop(0.6, 'rgba(255,252,225,0.95)');
  g2.addColorStop(1, 'rgba(255,255,245,0.98)');
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.restore();
}

// 蛋糕专属魔法特效：表面星芒、奶油闪光、光带扫过、螺旋金粉、数字光环、点燃后沿蛋糕上升的光波
export function createCakeMagicFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '97'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const starSprite = makeStarSprite();
  const goldDot = makeDotSprite(255, 216, 130);
  const whiteDot = makeDotSprite(255, 245, 228);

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

  function drawStar(x, y, size, alpha, rot) {
    if (alpha <= 0.01 || size <= 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(starSprite, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function drawDot(sprite, x, y, size, alpha) {
    if (alpha <= 0.01 || size <= 0.5) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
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

    const tSec = now * 0.001;
    const p = state.cakeProgress;
    const cakeTime = state.cakeTime;
    const tIgn = cakeTime - IGNITE_START * CAKE_DURATION;

    const layout = computeCakeLayout(W, H);
    const S = layout.S;
    const cx = layout.cx;
    const tiers = layout.tiers;
    const bottomY = layout.bottomY;
    const topY = layout.topY;
    const cakeH = bottomY - topY;

    const fade = smoothstep(0, 0.55, cakeTime);
    if (fade <= 0.004) return;
    const ignite = smoothstep(-0.1, 0.8, tIgn);

    // 沿蛋糕高度插值半径（用于光波、螺旋金粉、剪影）
    function radiusAt(u) {
      const r0 = tiers[0].hw * 1.1;
      const r1 = tiers[1].hw * 1.1;
      const r2 = tiers[2].hw * 1.1;
      if (u < 0.36) return r0 + (r1 - r0) * (u / 0.36);
      if (u < 0.72) return r1 + (r2 - r1) * ((u - 0.36) / 0.36);
      return r2 * (1 - 0.25 * ((u - 0.72) / 0.28));
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    /* ---------- 1. 点燃后：沿蛋糕自下而上扫过的光波（每 6.5 秒一次） ---------- */
    if (tIgn > 0) {
      const period = 6.5;
      const dur = 1.25;
      const local = tIgn % period;
      if (local < dur) {
        const q = local / dur;
        const u = q;
        const r = radiusAt(u) * 1.22;
        const y = bottomY - 6 * S - u * (cakeH + 24 * S);
        const alpha = Math.sin(q * Math.PI) * (tIgn < period ? 0.85 : 0.5);
        ctx.save();
        ctx.translate(cx, y);
        ctx.scale(1, 0.28);
        ctx.strokeStyle = 'rgba(255,224,160,1)';
        ctx.globalAlpha = alpha * 0.22;
        ctx.lineWidth = Math.max(8, r * 0.10);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = Math.max(1.6, r * 0.022);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        // 环上的星点
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + tSec * 2.4;
          const px = cx + Math.cos(a) * r;
          const py = y + Math.sin(a) * r * 0.28;
          const tw = 0.5 + 0.5 * Math.sin(tSec * 10 + i * 2.1);
          drawStar(px, py, S * (10 + hash(i * 3.3) * 14) * (0.7 + 0.5 * tw), alpha * tw * 0.9, a * 1.6);
        }
      }
      // 点燃瞬间：蛋糕中央向上的光束
      if (tIgn < 1.0) {
        const q = tIgn / 1.0;
        const a = Math.pow(1 - q, 1.6) * 0.5;
        const bw = tiers[2].hw * 1.5 * (1 - q * 0.4);
        const bh = H * 0.42;
        const g = ctx.createLinearGradient(0, topY - 20 * S, 0, topY - 20 * S - bh);
        g.addColorStop(0, `rgba(255,240,200,${a.toFixed(3)})`);
        g.addColorStop(0.5, `rgba(255,205,130,${(a * 0.4).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx - bw * 0.5, topY - 10 * S);
        ctx.lineTo(cx - bw * 1.5, topY - 10 * S - bh);
        ctx.lineTo(cx + bw * 1.5, topY - 10 * S - bh);
        ctx.lineTo(cx + bw * 0.5, topY - 10 * S);
        ctx.closePath();
        ctx.fill();
      }
    }

    /* ---------- 2. 螺旋上升的金粉光带 ---------- */
    {
      const N = 46;
      const show = fade * (0.45 + 0.45 * ignite);
      for (let i = 0; i < N; i++) {
        const u = fract(i / N + tSec * 0.05);
        const ang = i * 0.92 + tSec * 1.15;
        const r = radiusAt(u) * 1.17;
        const x = cx + Math.cos(ang) * r;
        const y = bottomY - 8 * S - u * (cakeH + 30 * S);
        const front = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(ang));
        const edge = Math.sin(u * Math.PI);
        const tw = 0.55 + 0.45 * Math.sin(tSec * 4.2 + i * 1.7);
        const a = show * front * Math.pow(edge, 0.5) * tw;
        const size = (3.2 + 2.8 * tw) * S;
        drawDot(goldDot, x, y, size * 3.4, a * 0.9);
      }
    }

    /* ---------- 3. 表面星芒 + 奶油边高光 ---------- */
    for (let ti = 0; ti < 3; ti++) {
      const tier = tiers[ti];
      const dt = p - LAYER_SPAWN[ti];
      if (dt <= 0) continue;
      const appear = smoothstep(0, 0.035, dt);

      // 胚体表面的闪光
      for (let i = 0; i < 10; i++) {
        const seed = ti * 100 + i * 7.3 + 1.2;
        const t = (hash(seed) * 2 - 1) * 0.82;
        const u = 0.16 + hash(seed + 2.1) * 0.62;
        const sx = cx + t * tier.hw * 1.02;
        const arc = Math.sqrt(Math.max(0, 1 - t * t));
        const sy = tier.yTop + tier.ry * arc * 0.9 + u * (tier.yBot - tier.yTop - tier.ry * arc * 0.9);
        const sp = 1.3 + hash(seed + 4.6) * 2.2;
        const ph = hash(seed + 8.3) * 6.28;
        const tw = Math.pow(Math.max(0, Math.sin(tSec * sp + ph)), 5);
        if (tw <= 0.02) continue;
        const size = (11 + hash(seed + 5.5) * 15) * S * (0.65 + 0.55 * tw);
        const alpha = appear * tw * (0.45 + 0.55 * ignite) * fade;
        drawStar(sx, sy, size, alpha, tSec * 0.4 + i);
      }

      // 奶油顶边的高光星点
      for (let i = 0; i < 8; i++) {
        const seed = ti * 50 + i * 5.1 + 3.3;
        const a = Math.PI * (0.12 + (i + 0.5 + (hash(seed) - 0.5) * 0.4) / 8 * 0.76);
        const px = cx + Math.cos(a) * tier.hw * 1.04;
        const py = tier.yTop + Math.sin(a) * tier.ry * 1.04;
        const tw = Math.pow(Math.max(0, Math.sin(tSec * (1.8 + hash(seed) * 1.6) + seed)), 6);
        if (tw <= 0.02) continue;
        drawStar(px, py, (9 + hash(seed + 1.7) * 10) * S * (0.7 + 0.5 * tw), appear * tw * 0.95 * fade, tSec * 0.3 + i);
      }
    }

    /* ---------- 4. 奶油光泽：斜向光带周期扫过蛋糕表面 ---------- */
    {
      const period = 5.2;
      const dur = 1.5;
      const local = (cakeTime + 0.6) % period;
      if (local < dur) {
        const q = local / dur;
        const sw = tiers[0].hw;
        const sweepX = cx + (q * 2 - 1) * sw * 1.4;
        const alpha = Math.sin(q * Math.PI) * (0.15 + 0.1 * ignite) * fade;

        ctx.save();
        // 近似蛋糕剪影的裁剪区域
        ctx.beginPath();
        for (let ti = 0; ti < 3; ti++) {
          const tier = tiers[ti];
          ctx.moveTo(cx + tier.hw * 1.06, tier.yTop);
          ctx.ellipse(cx, tier.yTop, tier.hw * 1.06, tier.ry * 1.06, 0, 0, Math.PI * 2);
          ctx.rect(cx - tier.hw * 1.06, tier.yTop, tier.hw * 2.12, tier.yBot - tier.yTop + tier.ry * 0.6);
        }
        ctx.clip();

        ctx.translate(sweepX, bottomY);
        ctx.rotate(-0.42);
        const bw = tiers[0].hw * 0.42;
        const g = ctx.createLinearGradient(-bw, 0, bw, 0);
        g.addColorStop(0, 'rgba(255,250,235,0)');
        g.addColorStop(0.5, `rgba(255,250,235,${alpha.toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,250,235,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-bw, -H, bw * 2, H * 2.2);
        ctx.restore();
      }
    }

    /* ---------- 5. 数字蜡烛的环绕光环 ---------- */
    const candleDt = p - CANDLE_SPAWN;
    if (candleDt > 0) {
      const appear = smoothstep(0, 0.05, candleDt) * fade;
      for (let i = 0; i < 2; i++) {
        const num = layout.numbers[i];
        const rx = layout.numSize * 0.62;
        const ry = layout.numSize * 0.30;
        const ny = num.baseY - layout.numSize * 0.36;
        const M = 12;
        for (let j = 0; j < M; j++) {
          const a = (j / M) * Math.PI * 2 + tSec * (1.2 + i * 0.25) * (i === 0 ? 1 : -1);
          const px = num.x + Math.cos(a) * rx;
          const py = ny + Math.sin(a) * ry;
          const front = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(a));
          const tw = 0.55 + 0.45 * Math.sin(tSec * 3.6 + j * 1.9 + i);
          const size = (5 + 3 * tw) * S;
          drawDot(i === 0 ? goldDot : whiteDot, px, py, size * 2.8, appear * front * tw * (0.45 + 0.45 * ignite) * 0.9);
        }
      }
    }

    /* ---------- 烛火（贴合 3D 蜡烛顶部） ---------- */
    if (candleDt > 0) {
      const cs = Math.max(0, easeOutBack(clamp01((candleDt * CAKE_DURATION) / 0.55)));
      const ignite = smoothstep(IGNITE_START, IGNITE_START + 0.022, p);
      if (ignite > 0.01 && cs > 0.5) {
        for (let i = 0; i < 2; i++) {
          const f = layout.flames[i];
          drawFlame(ctx, f.x, f.y + 2 * S, S, tSec, ignite, i * 3.1 + 1.2);
        }
      }
    }

    /* ---------- 6. 蛋糕周围飘落的糖霜细屑 ---------- */
    {
      const N = 26;
      const show = fade * smoothstep(0.1, 0.2, p);
      for (let i = 0; i < N; i++) {
        const seed = hash(i * 4.9 + 1.3);
        const seed2 = hash(i * 8.7 + 2.9);
        const speed = 0.05 + seed2 * 0.05;
        const u = fract(seed + tSec * speed * 0.35);
        const x = cx + (hash(i * 3.1) * 2 - 1) * tiers[0].hw * 1.25 + Math.sin(tSec * 0.8 + i) * 14 * S;
        const y = topY - 50 * S + u * (cakeH + 90 * S);
        const tw = 0.5 + 0.5 * Math.sin(tSec * (2 + seed * 2) + i * 2.3);
        drawDot(whiteDot, x, y, (4 + seed2 * 5) * S * (0.7 + 0.5 * tw), show * tw * 0.7 * Math.sin(u * Math.PI));
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
