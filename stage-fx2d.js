import {
  CAKE_DURATION,
  LAYER_SPAWN,
  IGNITE_START,
  CANDLE_SPAWN,
  computeCakeLayout
} from './stage-cake.js';
import { FIREWORK_DURATION } from './stage-fireworks.js';

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}
function fract(v) {
  return v - Math.floor(v);
}
function hash(n) {
  return fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
}
function css(c, mult = 1, a = 1) {
  const r = Math.min(255, Math.max(0, c[0] * mult * 255)) | 0;
  const g = Math.min(255, Math.max(0, c[1] * mult * 255)) | 0;
  const b = Math.min(255, Math.max(0, c[2] * mult * 255)) | 0;
  return `rgba(${r},${g},${b},${a})`;
}
function hsla(h, s, l, a) {
  return `hsla(${(h * 360).toFixed(0)},${(s * 100).toFixed(0)}%,${(l * 100).toFixed(0)}%,${a})`;
}

/* ================= 精灵预渲染 ================= */

function makeStarSprite() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.22);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,242,214,0.8)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);

  x.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k++) {
    x.save();
    x.translate(S / 2, S / 2);
    x.rotate(k * Math.PI / 2);
    const gr = x.createLinearGradient(-S * 0.48, 0, S * 0.48, 0);
    gr.addColorStop(0, 'rgba(255,230,180,0)');
    gr.addColorStop(0.5, 'rgba(255,250,235,0.95)');
    gr.addColorStop(1, 'rgba(255,230,180,0)');
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(-S * 0.48, 0);
    x.quadraticCurveTo(0, -S * 0.055, S * 0.48, 0);
    x.quadraticCurveTo(0, S * 0.055, -S * 0.48, 0);
    x.fill();
    x.restore();
  }
  return c;
}

function makeFlareSprite() {
  const W = 512, H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.globalCompositeOperation = 'lighter';

  x.save();
  x.translate(W / 2, H / 2);
  x.scale(1, 0.11);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, W * 0.49);
  g.addColorStop(0, 'rgba(255,255,250,1)');
  g.addColorStop(0.25, 'rgba(255,238,205,0.75)');
  g.addColorStop(0.6, 'rgba(255,205,140,0.22)');
  g.addColorStop(1, 'rgba(255,180,100,0)');
  x.fillStyle = g;
  x.beginPath();
  x.arc(0, 0, W * 0.49, 0, Math.PI * 2);
  x.fill();
  x.restore();

  const core = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.46);
  core.addColorStop(0, 'rgba(255,255,255,0.95)');
  core.addColorStop(0.3, 'rgba(255,240,210,0.45)');
  core.addColorStop(1, 'rgba(255,220,160,0)');
  x.fillStyle = core;
  x.fillRect(0, 0, W, H);

  const lg = x.createLinearGradient(0, 0, W, 0);
  lg.addColorStop(0, 'rgba(255,240,210,0)');
  lg.addColorStop(0.5, 'rgba(255,252,240,0.95)');
  lg.addColorStop(1, 'rgba(255,240,210,0)');
  x.fillStyle = lg;
  x.fillRect(W * 0.03, H / 2 - 1.2, W * 0.94, 2.4);
  return c;
}

function makeRaysSprite() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.globalCompositeOperation = 'lighter';
  if ('filter' in x) x.filter = 'blur(3px)';

  const glow = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.42);
  glow.addColorStop(0, 'rgba(255,236,198,0.55)');
  glow.addColorStop(0.32, 'rgba(255,208,134,0.20)');
  glow.addColorStop(1, 'rgba(255,180,90,0)');
  x.fillStyle = glow;
  x.beginPath();
  x.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2);
  x.fill();

  const RAYS = 24;
  for (let i = 0; i < RAYS; i++) {
    const ang = (i / RAYS) * Math.PI * 2 + (hash(i * 3.7) - 0.5) * 0.28;
    const len = S * 0.5 * (0.52 + hash(i * 11.3 + 5) * 0.48);
    const w0 = S * (0.004 + hash(i * 7.1) * 0.006);
    x.save();
    x.translate(S / 2, S / 2);
    x.rotate(ang);
    const gr = x.createLinearGradient(0, 0, len, 0);
    gr.addColorStop(0, 'rgba(255,232,184,0.36)');
    gr.addColorStop(0.45, 'rgba(255,214,150,0.13)');
    gr.addColorStop(1, 'rgba(255,198,120,0)');
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(0, -w0);
    x.lineTo(len, -w0 * 3.0);
    x.lineTo(len, w0 * 3.0);
    x.lineTo(0, w0);
    x.closePath();
    x.fill();
    x.restore();
  }
  if ('filter' in x) x.filter = 'none';
  return c;
}

function makeBokehSprite(r, g, b) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.55)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.28)`);
  grad.addColorStop(0.86, `rgba(${r},${g},${b},0.10)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, S, S);
  return c;
}

/* ================= 主模块 ================= */

export function createFx2dStage(fireworksStage) {
  const overlay = document.createElement('canvas');
  overlay.style.position = 'fixed';
  overlay.style.left = '0';
  overlay.style.top = '0';
  overlay.style.width = '100vw';
  overlay.style.height = '100vh';
  overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = '95';
  document.body.appendChild(overlay);

  const ctx = overlay.getContext('2d');

  let W = 1, H = 1, DPR = 1, S = 1;

  const starSprite = makeStarSprite();
  const flareSprite = makeFlareSprite();
  const raysSprite = makeRaysSprite();
  const bokehSprites = [
    makeBokehSprite(255, 214, 150),
    makeBokehSprite(255, 150, 190),
    makeBokehSprite(170, 150, 255),
    makeBokehSprite(140, 210, 255)
  ];

  const schedule = fireworksStage.schedule;
  const wishSchedule = fireworksStage.wishSchedule;

  const FOV_SCALE = Math.tan(55 * Math.PI / 360);

  /* ---------------- 基础绘制工具 ---------------- */

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(window.innerWidth * DPR);
    const h = Math.floor(window.innerHeight * DPR);
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w;
      overlay.height = h;
    }
    W = window.innerWidth;
    H = window.innerHeight;
    S = Math.min(W, H) / 900;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function makeProjector(viewProj) {
    const m = viewProj;
    const f = (H * 0.5) / FOV_SCALE;
    return (pos) => {
      const x = m[0] * pos[0] + m[4] * pos[1] + m[8] * pos[2] + m[12];
      const y = m[1] * pos[0] + m[5] * pos[1] + m[9] * pos[2] + m[13];
      const w = m[3] * pos[0] + m[7] * pos[1] + m[11] * pos[2] + m[15];
      if (w <= 0.05) return null;
      return {
        x: (x / w * 0.5 + 0.5) * W,
        y: (1 - (y / w * 0.5 + 0.5)) * H,
        w,
        scale: f / w
      };
    };
  }

  function drawSprite(sprite, x, y, w, h, alpha, rot = 0) {
    if (alpha <= 0.004 || w <= 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.globalAlpha = alpha > 1 ? 1 : alpha;
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  function drawStar(x, y, size, alpha, rot = 0) {
    drawSprite(starSprite, x, y, size, size, alpha, rot);
  }

  function drawFlare(x, y, w, alpha, rot = 0) {
    drawSprite(flareSprite, x, y, w, w * (160 / 512), alpha, rot);
  }

  function drawRays(x, y, size, alpha, rot = 0) {
    drawSprite(raysSprite, x, y, size, size, alpha, rot);
  }

  function drawGlow(x, y, r, color, alpha, squash = 1) {
    if (alpha <= 0.004 || r <= 0.5) return;
    const a = Math.min(1, alpha);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, css(color, 1.0, a));
    g.addColorStop(0.32, css(color, 0.8, a * 0.55));
    g.addColorStop(0.68, css(color, 0.6, a * 0.16));
    g.addColorStop(1, css(color, 0.5, 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, squash);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  function drawRing(x, y, radius, squash, color, alpha) {
    if (alpha <= 0.004 || radius <= 1) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, squash);
    ctx.strokeStyle = css(color, 1.15, 1);
    ctx.globalAlpha = Math.min(1, alpha * 0.20);
    ctx.lineWidth = Math.max(5, radius * 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, alpha * 0.55);
    ctx.lineWidth = Math.max(2, radius * 0.028);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.lineWidth = Math.max(1, radius * 0.009);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------- 背景光斑 ---------------- */

  function drawBokeh(tSec) {
    const N = 24;
    for (let i = 0; i < N; i++) {
      const sp = bokehSprites[i % bokehSprites.length];
      const seed = hash(i * 5.3 + 1.7);
      const seed2 = hash(i * 9.1 + 4.3);
      const speed = 0.004 + seed2 * 0.010;
      const x = ((seed + Math.sin(tSec * 0.07 + i) * 0.05 + 1) % 1) * W;
      const u = fract(seed2 - tSec * speed * 0.12 + 1);
      const y = (1 - u) * H;
      const size = S * (60 + seed2 * 150);
      const tw = 0.55 + 0.45 * Math.sin(tSec * (0.5 + seed * 0.9) + i * 2.1);
      const a = 0.05 * (0.4 + tw * 0.6);
      drawSprite(sp, x, y, size, size, a);
    }
  }

  /* ---------------- 倒计时 ---------------- */

  function drawCountdown(now, state, project) {
    const idx = state.countIndex;
    if (idx < 0 || idx >= 5) return;
    const p = state.countProgress;
    const tSec = now * 0.001;
    const c = project([0, 0.05, -0.15]);
    if (!c) return;

    const enter = smoothstep(0, 0.16, p);
    const exit = smoothstep(0.78, 1, p);
    const life = enter * (1 - exit);
    if (life <= 0.004) return;

    const raysSize = 5.6 * c.scale * (1.08 - 0.12 * smoothstep(0, 0.3, p));
    drawRays(c.x, c.y, raysSize, life * (0.55 + 0.12 * Math.sin(tSec * 4.2 + idx)), tSec * (0.45 + idx * 0.04) + idx);

    const q = p / 0.34;
    if (q < 1) {
      const fade = Math.pow(1 - q, 2.0);
      const e = easeOut(q);
      drawFlare(c.x, c.y, 6.2 * c.scale * (0.55 + 0.65 * e), fade * 0.9);
      drawGlow(c.x, c.y, 2.2 * c.scale * (0.5 + 0.5 * e), [1.0, 0.9, 0.72], fade * 0.45);
    }

    const rq = p / 0.55;
    if (rq < 1) {
      const rr = (0.55 + easeOut(rq) * 2.7) * c.scale;
      drawRing(c.x, c.y, rr, 0.82, [1.0, 0.88, 0.62], Math.pow(1 - rq, 1.6) * 0.6);
    }
    const rq2 = (p - 0.05) / 0.55;
    if (rq2 > 0 && rq2 < 1) {
      const rr = (0.35 + easeOut(rq2) * 2.2) * c.scale;
      drawRing(c.x, c.y, rr, 0.82, [1.0, 0.78, 0.45], Math.pow(1 - rq2, 1.8) * 0.4);
    }

    const bq = p / 0.46;
    if (bq < 1) {
      const e = easeOut(bq);
      const fade = Math.pow(1 - bq, 1.5);
      const N = 20;
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * Math.PI * 2 + hash(i * 3.3 + idx) * 0.6;
        const dist = (0.95 + hash(i * 7.7 + idx) * 1.95) * e * c.scale;
        const x = c.x + Math.cos(ang) * dist;
        const y = c.y + Math.sin(ang) * dist * 0.84;
        const size = S * (14 + hash(i * 2.1) * 26) * (1 - bq * 0.35);
        drawStar(x, y, size, fade * (0.55 + 0.45 * hash(i * 5.5)), ang + bq * 1.5);
      }
    }
  }

  /* ---------------- 烟花爆炸光效 ---------------- */

  function drawExplosionFx(list, stageTime, project) {
    for (let i = 0; i < list.length; i++) {
      const ev = list[i];
      const t = stageTime - ev.explodeTime;
      if (t < 0 || t > 1.5) continue;
      const pr = project(ev.pos);
      if (!pr) continue;
      const sx = pr.x;
      const sy = pr.y;
      const R = ev.radius * pr.scale;

      const q = t / 0.40;
      if (q < 1) {
        const fade = Math.pow(1 - q, 2.4);
        const e = easeOut(q);
        drawGlow(sx, sy, R * 0.85 * (0.45 + 0.55 * e), ev.color, fade * 0.85);
        drawFlare(sx, sy, R * 1.7 * (0.55 + 0.65 * e), fade * 0.6);
        drawStar(sx, sy, R * 0.65, fade * 0.75);
      }

      const rq = t / 0.8;
      if (rq < 1) {
        const rr = R * (0.1 + easeOut(rq) * 0.85);
        drawRing(sx, sy, rr, 0.95, ev.color, Math.pow(1 - rq, 1.8) * 0.26);
      }

      const sq = t / 0.9;
      if (sq < 1) {
        const fade = Math.pow(1 - sq, 1.8);
        const e = easeOut(sq);
        const N = 8;
        for (let k = 0; k < N; k++) {
          const ang = hash(i * 17.3 + k * 5.9) * Math.PI * 2;
          const dist = R * (0.3 + hash(i * 3.1 + k * 9.7) * 0.8) * e;
          const x = sx + Math.cos(ang) * dist;
          const y = sy + Math.sin(ang) * dist * 0.92 + sq * sq * 22 * S;
          const size = S * (8 + hash(i + k * 2.7) * 18) * (1 - sq * 0.4);
          drawStar(x, y, size, fade * 0.75, ang + sq * 2.0);
        }
      }

      const gq = t / 1.5;
      drawGlow(sx, sy, R * (0.65 + gq * 0.3), ev.color, Math.pow(1 - gq, 2.5) * 0.16);
    }
  }

  function drawFireworksFx(now, state, project) {
    if (state.stage === 'fireworks' || state.stage === 'text') {
      const stageTime =
        state.stage === 'fireworks'
          ? state.fireProgress * FIREWORK_DURATION
          : FIREWORK_DURATION + state.stageTime;
      drawExplosionFx(schedule, stageTime, project);
    } else if (state.stage === 'wish') {
      drawExplosionFx(wishSchedule, state.stageTime, project);
    }
  }

  /* ---------------- 文字阶段 ---------------- */

  function textCenterY(state) {
    if (state.stage === 'cake') {
      const p = state.cakeProgress || 0;
      const mv = smoothstep(0, 0.12, p);
      const cy = 0.60 + (0.80 - 0.60) * mv;
      return H * 0.5 - cy * H * 0.5;
    }
    if (state.stage === 'wish') return H * 0.5 - 0.80 * H * 0.5;
    return H * 0.5 - 0.60 * H * 0.5;
  }

  function drawTextFx(now, state) {
    if (state.stage !== 'text' && state.stage !== 'cake' && state.stage !== 'wish') return;
    const tSec = now * 0.001;
    const cx = W * 0.5;
    const cy = textCenterY(state);

    const p = state.stage === 'text' ? state.textProgress : 1;
    const reveal = smoothstep(0.08, 0.5, p);
    const breath = 0.9 + 0.1 * Math.sin(tSec * 1.6);
    const raysSize = Math.max(W * 0.92, H * 0.72);
    drawRays(cx, cy, raysSize, reveal * 0.22 * breath, tSec * 0.1);
    drawGlow(cx, cy, Math.max(W * 0.42, H * 0.3), [1.0, 0.82, 0.5], reveal * 0.12 * breath, 0.42);

    if (state.stage === 'text' && p < 0.13) {
      const q = p / 0.13;
      drawRing(cx, cy, W * (0.18 + easeOut(q) * 0.42), 0.28, [1.0, 0.88, 0.62], Math.pow(1 - q, 1.6) * 0.32);
    }

    const N = 16;
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996 + 0.6;
      const rx = W * (0.29 + hash(i * 3.1) * 0.10);
      const ry = H * (0.055 + hash(i * 7.7) * 0.045);
      const x = cx + Math.cos(a + tSec * 0.06) * rx;
      const y = cy + Math.sin(a + tSec * 0.06) * ry;
      const tw = 0.5 + 0.5 * Math.sin(tSec * (1.6 + hash(i) * 2.0) + i * 2.3);
      const size = S * (12 + hash(i * 5.3) * 20) * (0.7 + 0.5 * tw);
      drawStar(x, y, size, reveal * tw * 0.7, tSec * 0.3 + i);
    }

    if (state.stage === 'text') {
      const bt = (state.textProgress - 0.62) / 0.34;
      if (bt > 0 && bt < 1) {
        const fade = Math.pow(1 - bt, 1.6);
        const e = easeOut(bt);
        const M = 26;
        for (let i = 0; i < M; i++) {
          const ang = (i / M) * Math.PI * 2 + hash(i * 4.3) * 0.4;
          const rx = W * 0.26, ry = H * 0.062;
          const ex = cx + Math.cos(ang) * rx;
          const ey = cy + Math.sin(ang) * ry;
          const dist = (40 + hash(i * 6.1) * 140) * S * e;
          const x = ex + Math.cos(ang) * dist;
          const y = ey + Math.sin(ang) * dist * 0.8;
          const size = S * (12 + hash(i * 2.9) * 24) * (1 - bt * 0.4);
          drawStar(x, y, size, fade * 0.85, ang + bt * 1.2);
        }
        const q = bt / 0.45;
        if (q < 1) {
          const rr = Math.max(W * 0.22, 220 * S) + easeOut(q) * W * 0.34;
          drawRing(cx, cy, rr, 0.32, [1.0, 0.86, 0.58], Math.pow(1 - q, 1.8) * 0.35);
        }
      }
    }
  }

  /* ---------------- 蛋糕阶段 ---------------- */

  const BALLOON_COLORS = [
    [0.95, 0.72, 0.60],
    [0.10, 0.88, 0.60],
    [0.46, 0.72, 0.62],
    [0.74, 0.66, 0.66],
    [0.57, 0.78, 0.64],
    [0.03, 0.86, 0.64],
    [0.85, 0.68, 0.64],
    [0.16, 0.82, 0.62]
  ];

  function drawBalloons(tIgn) {
    if (tIgn < 0) return;
    const N = 8;
    for (let i = 0; i < N; i++) {
      const delay = 0.25 + i * 0.28 + hash(i * 5.1) * 0.35;
      const t = tIgn - delay;
      if (t < 0) continue;
      const period = 15 + hash(i * 3.3) * 4;
      const u = (t % period) / period;
      const r = S * (32 + hash(i * 9.7) * 20);
      const x0 = W * (0.06 + (i / (N - 1)) * 0.88);
      const sway = Math.sin(t * (0.5 + hash(i * 2.2) * 0.45) + i * 1.9);
      const x = x0 + sway * 28 * S + Math.sin(t * 0.23 + i) * 18 * S;
      const y = H + r * 2.2 - u * (H + r * 4.4);
      if (y < -r * 3 || y > H + r * 3) continue;

      const col = BALLOON_COLORS[i % BALLOON_COLORS.length];
      const h = col[0], s = col[1];
      const tilt = sway * 0.10;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);

      const bodyR = r;
      const bcy = -bodyR * 0.12;
      const grad = ctx.createRadialGradient(-bodyR * 0.32, bcy - bodyR * 0.42, bodyR * 0.05, 0, bcy, bodyR * 1.08);
      grad.addColorStop(0, hsla(h, Math.min(1, s + 0.1), 0.86, 1));
      grad.addColorStop(0.28, hsla(h, s, 0.66, 1));
      grad.addColorStop(0.78, hsla(h, s, 0.52, 1));
      grad.addColorStop(1, hsla(h, s, 0.36, 1));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, bcy, bodyR * 0.84, bodyR, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hl = ctx.createRadialGradient(-bodyR * 0.34, bcy - bodyR * 0.45, 0, -bodyR * 0.34, bcy - bodyR * 0.45, bodyR * 0.42);
      hl.addColorStop(0, 'rgba(255,255,255,0.60)');
      hl.addColorStop(0.5, 'rgba(255,255,255,0.16)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hl;
      ctx.beginPath();
      ctx.ellipse(-bodyR * 0.30, bcy - bodyR * 0.42, bodyR * 0.22, bodyR * 0.36, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const knotY = bcy + bodyR * 0.97;
      ctx.fillStyle = hsla(h, s, 0.46, 1);
      ctx.beginPath();
      ctx.moveTo(0, knotY - bodyR * 0.06);
      ctx.lineTo(-bodyR * 0.13, knotY + bodyR * 0.15);
      ctx.lineTo(bodyR * 0.13, knotY + bodyR * 0.15);
      ctx.closePath();
      ctx.fill();

      const strLen = bodyR * 2.1;
      const strSway = Math.sin(t * 1.3 + i * 2.1) * bodyR * 0.32;
      ctx.strokeStyle = 'rgba(255,236,205,0.42)';
      ctx.lineWidth = Math.max(1, 1.4 * S);
      ctx.beginPath();
      ctx.moveTo(0, knotY + bodyR * 0.14);
      ctx.quadraticCurveTo(strSway, knotY + strLen * 0.5, strSway * 0.4, knotY + strLen);
      ctx.stroke();

      ctx.restore();
    }
  }

  const CONFETTI_COLORS = [
    'rgb(255,95,143)', 'rgb(255,209,102)', 'rgb(124,245,200)',
    'rgb(124,196,255)', 'rgb(199,155,255)', 'rgb(255,138,92)', 'rgb(255,241,184)'
  ];

  function drawConfetti(tIgn) {
    if (tIgn < 0) return;

    const burstT = tIgn;
    if (burstT < 2.0) {
      const N = 46;
      const alphaAll = 1 - smoothstep(1.35, 2.0, burstT);
      const ox = W * 0.5;
      const oy = H * 0.5;
      for (let i = 0; i < N; i++) {
        const a = (hash(i * 3.7) - 0.5) * Math.PI * 1.1 - Math.PI * 0.44;
        const sp = (0.30 + hash(i * 7.3) * 0.85) * H;
        const vx = Math.cos(a) * sp * 0.9;
        const vy = Math.sin(a) * sp - 0.22 * H;
        const g = 1.05 * H;
        const x = ox + vx * burstT + Math.sin(burstT * 3.1 + i) * 16 * S;
        const y = oy + vy * burstT + 0.5 * g * burstT * burstT * 0.55;
        if (y > H + 40 || y < -60) continue;
        const w = (9 + hash(i * 2.1) * 9) * S;
        const h = (4 + hash(i * 5.9) * 4) * S;
        const rot = burstT * (3 + hash(i * 4.4) * 6) + i;
        const flip = Math.cos(burstT * (6 + hash(i * 1.3) * 7) + i * 2);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(1, Math.max(0.15, Math.abs(flip)));
        ctx.globalAlpha = alphaAll;
        ctx.fillStyle = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();
      }
    }

    const N = 70;
    for (let i = 0; i < N; i++) {
      const delay = 0.15 + hash(i * 8.1) * 2.4;
      const t = tIgn - delay;
      if (t < 0) continue;
      const fall = (0.075 + hash(i * 4.3) * 0.065) * H;
      const period = (H + 120) / fall;
      const tt = t % period;
      const x0 = hash(i * 2.7) * W;
      const x = x0 + Math.sin(tt * (0.8 + hash(i * 6.1) * 0.9) + i * 1.7) * 34 * S + tt * (hash(i * 9.9) - 0.5) * 22 * S;
      const y = -50 + fall * tt;
      const w = (8 + hash(i * 3.3) * 8) * S;
      const h = (4 + hash(i * 5.1) * 4) * S;
      const rot = tt * (2.2 + hash(i * 4.7) * 4.5) + i;
      const flip = Math.cos(tt * (4 + hash(i * 1.9) * 5) + i * 2);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, Math.max(0.15, Math.abs(flip)));
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = CONFETTI_COLORS[(i + 3) % CONFETTI_COLORS.length];
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  function drawCandleGlow(tSec, p, layout, fireLevel) {
    if (fireLevel <= 0.01 || p < CANDLE_SPAWN) return;
    const S2 = layout.S;
    const flicker = 0.84 + 0.12 * Math.sin(tSec * 17.3) + 0.06 * Math.sin(tSec * 29.1 + 1.3);
    const a = fireLevel * flicker;
    const f0 = layout.flames[0];
    const f1 = layout.flames[1];
    const mx = (f0.x + f1.x) * 0.5;
    const my = (f0.y + f1.y) * 0.5 - 6 * S2;

    drawRays(mx, my, 480 * S2, a * 0.24, tSec * 0.3);
    drawGlow(mx, my, 190 * S2, [1.0, 0.68, 0.34], a * 0.30);
    for (const f of [f0, f1]) {
      drawGlow(f.x, f.y - 10 * S2, 72 * S2, [1.0, 0.82, 0.5], a * 0.30);
      drawStar(f.x, f.y - 14 * S2, 24 * S2 * (0.85 + 0.25 * flicker), a * 0.5, tSec * 0.4);
    }
    drawFlare(mx, my, 440 * S2, a * 0.2 * (0.6 + 0.4 * Math.sin(tSec * 5.1)));
  }

  function drawSparklerFountain(tIgn, tSec, layout) {
    if (tIgn <= 0 || tIgn > 1.75) return;
    const S2 = layout.S;
    const env = smoothstep(0, 0.12, tIgn) * (1 - smoothstep(1.15, 1.7, tIgn));
    if (env <= 0.005) return;
    const N = 54;
    for (let i = 0; i < N; i++) {
      const origin = layout.flames[i % 2];
      const cx = origin.x;
      const cy = origin.y - 4 * S2;
      const seed = hash(i * 4.7 + 0.3);
      const seed2 = hash(i * 8.9 + 1.1);
      const cycleDur = 0.5 + seed2 * 0.45;
      const u = fract((tIgn + seed * 5) / cycleDur);
      const vx = (seed - 0.5) * 300 * S2;
      const vy = -(190 + seed2 * 250) * S2;
      const g = 560 * S2;
      const x = cx + vx * u;
      const y = cy + vy * u + 0.5 * g * u * u;
      const vxNow = vx;
      const vyNow = vy + g * u;
      const tw = 0.55 + 0.45 * Math.sin(tSec * 34 + i * 2.7);
      const a = env * Math.pow(1 - u, 0.7) * tw;
      if (a <= 0.01) continue;
      const len = 0.035;
      ctx.strokeStyle = `rgba(255,${(215 + seed * 30) | 0},${(120 + seed2 * 80) | 0},${a.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, (2.4 - u * 1.5) * S2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - vxNow * len, y - vyNow * len);
      ctx.lineTo(x, y);
      ctx.stroke();
      if (i % 5 === 0) {
        drawStar(x, y, S * (11 + seed * 12) * (1 - u * 0.5), a * 0.8, i + u * 3);
      }
    }
  }

  function drawCakeFx(now, state) {
    const p = state.stage === 'wish' ? 1 : (state.cakeProgress || 0);
    const tSec = now * 0.001;
    const cakeTime = state.cakeTime != null ? state.cakeTime : state.stageTime;
    const tIgn = cakeTime - IGNITE_START * CAKE_DURATION;
    const isWish = state.stage === 'wish';
    const wishTime = isWish ? state.stageTime : -1;
    const layout = computeCakeLayout(W, H);
    const S2 = layout.S;

    const fireLevel = isWish
      ? Math.max(0, 1 - wishTime / 0.45)
      : smoothstep(IGNITE_START, IGNITE_START + 0.03, p);

    if (p < 0.15) {
      const q = p / 0.15;
      drawRing(layout.cx, layout.center.y, layout.tiers[0].hw * (0.5 + easeOut(q) * 1.5), 0.3, [1.0, 0.86, 0.58], Math.pow(1 - q, 1.6) * 0.4);
    }

    for (let i = 0; i < 3; i++) {
      const dt = p - LAYER_SPAWN[i];
      if (dt < 0 || dt > 0.09) continue;
      const q = dt / 0.09;
      const tier = layout.tiers[i];
      drawRing(tier.x, tier.yTop, tier.hw * (0.85 + easeOut(q) * 0.55), 0.27, [1.0, 0.92, 0.72], Math.pow(1 - q, 1.5) * 0.5);
    }

    if (tIgn > 0 && tIgn < 0.85) {
      const mx = (layout.flames[0].x + layout.flames[1].x) * 0.5;
      const my = layout.flames[0].y + 8 * S2;
      const q = tIgn / 0.85;
      drawRing(mx, my, (0.1 + easeOut(q) * 3.6) * 110 * S2, 0.85, [1.0, 0.85, 0.55], Math.pow(1 - q, 1.7) * 0.7);
      const q2 = (tIgn - 0.08) / 0.85;
      if (q2 > 0 && q2 < 1) {
        drawRing(mx, my, (0.08 + easeOut(q2) * 2.4) * 110 * S2, 0.85, [1.0, 0.95, 0.78], Math.pow(1 - q2, 1.9) * 0.5);
      }
      if (tIgn < 0.4) {
        const fq = tIgn / 0.4;
        const fade = Math.pow(1 - fq, 2.0);
        drawGlow(mx, my, 260 * S2 * (0.5 + 0.5 * easeOut(fq)), [1.0, 0.88, 0.65], fade * 0.7);
        drawFlare(mx, my, 620 * S2 * (0.5 + 0.6 * easeOut(fq)), fade * 0.62);
        drawStar(mx, my, 130 * S2, fade * 0.8);
      }
    }

    if (tIgn > 0 && tIgn < 0.8) {
      const q = tIgn / 0.8;
      const fade = Math.pow(1 - q, 1.6);
      const e = easeOut(q);
      const M = 22;
      for (let i = 0; i < M; i++) {
        const f = layout.flames[i % 2];
        const ang = (i / M) * Math.PI * 2 + hash(i * 3.9) * 0.5;
        const dist = (0.2 + hash(i * 6.7) * 0.7) * e * 170 * S2;
        const x = f.x + Math.cos(ang) * dist;
        const y = f.y - 6 * S2 + Math.sin(ang) * dist * 0.85;
        const size = S * (10 + hash(i * 2.3) * 20) * (1 - q * 0.35);
        drawStar(x, y, size, fade * 0.85, ang + q * 1.6);
      }
    }

    drawCandleGlow(tSec, p, layout, fireLevel);
    drawSparklerFountain(tIgn, tSec, layout);

    if (p > IGNITE_START) {
      const N = 22;
      const a0 = smoothstep(IGNITE_START, IGNITE_START + 0.08, p);
      for (let i = 0; i < N; i++) {
        const seed = hash(i * 5.3 + 2.2);
        const seed2 = hash(i * 9.7 + 0.8);
        const u = fract(seed + tSec * (0.045 + seed2 * 0.05));
        const x = layout.cx + Math.cos(i * 2.399 + tSec * 0.2) * layout.tiers[0].hw * (0.75 + seed2 * 0.95);
        const y = layout.bottomY - 10 * S2 - u * (H * 0.52) + Math.sin(tSec * 1.1 + i) * 14 * S;
        const tw = 0.5 + 0.5 * Math.sin(tSec * 2.6 + i * 1.7);
        drawStar(x, y, S * (9 + seed * 16) * (0.7 + 0.5 * tw), a0 * Math.sin(u * Math.PI) * tw * 0.65, i + tSec * 0.2);
      }
    }

    if (isWish && wishTime < 3.2) {
      const fadeAll = 1 - smoothstep(2.2, 3.2, wishTime);
      for (let i = 0; i < 26; i++) {
        const delay = hash(i * 3.1) * 1.2;
        const tt = wishTime - delay;
        if (tt < 0) continue;
        const x0 = hash(i * 7.3 + 1.1) * W;
        const fall = (0.12 + hash(i * 4.9) * 0.12) * H;
        const y = -20 + fall * tt;
        const x = x0 + Math.sin(tt * 1.6 + i * 1.3) * 26 * S;
        const tw = 0.5 + 0.5 * Math.sin(tSec * 3 + i * 2.2);
        drawStar(x, y, S * (10 + hash(i * 2.7) * 18), fadeAll * tw * 0.75, tt * 1.2 + i);
      }
    }
  }

  /* ---------------- 入口 ---------------- */

  return {
    draw(now, state, viewProj) {
      resize();
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const tSec = now * 0.001;
      const project = makeProjector(viewProj);

      ctx.globalCompositeOperation = 'lighter';
      drawBokeh(tSec);

      const inCake = state.stage === 'cake' || state.stage === 'wish';
      if (inCake) {
        const cakeTime = state.cakeTime != null ? state.cakeTime : state.stageTime;
        const tIgn = cakeTime - IGNITE_START * CAKE_DURATION;
        ctx.globalCompositeOperation = 'source-over';
        drawBalloons(tIgn);
        drawConfetti(tIgn);
      }

      ctx.globalCompositeOperation = 'lighter';
      if (state.stage === 'countdown') {
        drawCountdown(now, state, project);
      }
      drawFireworksFx(now, state, project);
      drawTextFx(now, state);
      if (inCake) {
        drawCakeFx(now, state);
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  };
}
