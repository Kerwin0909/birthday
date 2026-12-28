import { CAKE_DURATION, IGNITE_START, computeCakeLayout } from './stage-cake.js';

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function makeGlow(r, g, b) {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(255,255,245,1)');
  grad.addColorStop(0.22, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.32)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, S, S);
  return c;
}

const PHX_START = 0.25;   // 点燃后多久飞出
const BURST_T = 5.1;      // 凤鸣升空后化作漫天火星

// 火焰凤凰：从烛火中飞出，绕蛋糕盘旋，再冲向天空炸成金红火星
export function createPhoenixFx() {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    position: 'fixed', left: '0', top: '0', width: '100vw', height: '100vh',
    pointerEvents: 'none', zIndex: '94'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const glowGold = makeGlow(255, 224, 150);
  const glowOrange = makeGlow(255, 152, 70);
  const glowRed = makeGlow(255, 92, 50);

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
    const t = tIgn - PHX_START;
    if (t < 0 || t > BURST_T + 2.2) return;

    const tSec = now * 0.001;
    const S = Math.min(W, H) / 900;
    const layout = computeCakeLayout(W, H);
    const f0 = layout.flames[0], f1 = layout.flames[1];
    const fx = (f0.x + f1.x) * 0.5;
    const fy = (f0.y + f1.y) * 0.5 - 4 * S;
    const orbitCx = layout.cx;
    const orbitCy = layout.topY - 55 * S;
    const rxO = layout.tiers[0].hw * 1.9;
    const ryO = H * 0.105;
    const THETA_END = Math.PI + 3.5 * 1.7;
    const ex = orbitCx + Math.cos(THETA_END) * rxO;
    const ey = orbitCy + Math.sin(THETA_END) * ryO;

    // 凤凰任意时刻的位置 / 缩放 / 透明度
    function pos(tt) {
      if (tt < 0 || tt > 5.9) return null;
      if (tt < 1.05) {
        const p = easeOut(tt / 1.05);
        const tx = orbitCx - rxO;
        const ty = orbitCy;
        return {
          x: fx + (tx - fx) * p - Math.sin(p * Math.PI) * 26 * S,
          y: fy + (ty - fy) * p,
          s: 0.35 + 0.65 * p,
          a: smoothstep(0, 0.2, tt)
        };
      }
      if (tt < 4.55) {
        const ot = tt - 1.05;
        const theta = Math.PI + ot * 1.7;
        return {
          x: orbitCx + Math.cos(theta) * rxO,
          y: orbitCy + Math.sin(theta) * ryO - Math.sin(ot * 1.4) * 7 * S,
          s: 1,
          a: 1
        };
      }
      const at = tt - 4.55;
      const p = Math.min(1, at / 0.95);
      const e = p * p;
      return {
        x: ex + e * 150 * S + Math.sin(at * 4) * 10 * S,
        y: ey - e * H * 0.44,
        s: 1 + 0.18 * p,
        a: 1 - smoothstep(0.55, 1, p)
      };
    }

    const cur = pos(t);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    /* ---------- 爆散火星 ---------- */
    const bt = t - BURST_T;
    if (bt > 0) {
      const bp = pos(BURST_T);
      if (bp) {
        const q = Math.min(1, bt / 1.7);
        const fade = Math.pow(1 - q, 1.5);
        const e = easeOut(q);
        const M = 68;
        for (let i = 0; i < M; i++) {
          const ang = hash(i * 3.9 + 1.2) * 6.283;
          const sp = (90 + hash(i * 7.7 + 2.4) * 300) * S;
          const x = bp.x + Math.cos(ang) * sp * e;
          const y = bp.y + Math.sin(ang) * sp * e + 110 * S * q * q;
          const tw = 0.55 + 0.45 * Math.sin(bt * 18 + i * 2.3);
          const size = (6 + hash(i * 5.3) * 12) * S * (1 - q * 0.45) * (0.7 + 0.5 * tw);
          const sp2 = i % 3 === 0 ? glowGold : i % 3 === 1 ? glowOrange : glowRed;
          ctx.globalAlpha = Math.min(1, fade * (0.5 + 0.5 * tw));
          ctx.drawImage(sp2, x - size, y - size, size * 2, size * 2);
        }
        // 扩散环
        const ringR = (40 + e * 360) * S;
        ctx.globalAlpha = fade * 0.55;
        ctx.strokeStyle = 'rgba(255,200,120,1)';
        ctx.lineWidth = Math.max(2, 4 * S * (1 - q * 0.6));
        ctx.beginPath();
        ctx.ellipse(bp.x, bp.y, ringR, ringR * 0.9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (cur && cur.a > 0.004) {
      /* ---------- 流火长尾 ---------- */
      const TAIL = 28;
      for (let k = 1; k <= TAIL; k++) {
        const pk = pos(t - k * 0.047);
        if (!pk) break;
        const kk = 1 - k / (TAIL + 1);
        const sp = kk > 0.66 ? glowGold : kk > 0.33 ? glowOrange : glowRed;
        const size = (16 * kk * kk + 3) * S * pk.s * 1.6;
        ctx.globalAlpha = Math.min(1, pk.a * cur.a * Math.pow(kk, 1.4) * 0.78);
        ctx.drawImage(sp, pk.x - size, pk.y - size, size * 2, size * 2);
      }

      /* ---------- 环绕的碎火星 ---------- */
      for (let i = 0; i < 14; i++) {
        const seed = hash(i * 4.3 + 0.7);
        const seed2 = hash(i * 8.9 + 1.5);
        const ang = seed * 6.283 + t * 2.4;
        const rr = (38 + seed2 * 70) * S * (0.65 + 0.35 * Math.sin(t * 4 + seed * 7));
        const px = cur.x + Math.cos(ang) * rr;
        const py = cur.y + Math.sin(ang) * rr + Math.sin(t * 2 + i) * 8 * S;
        const tw = 0.5 + 0.5 * Math.sin(tSec * 12 + i * 2.7);
        const sz = (2.4 + seed * 3) * S * (0.7 + 0.5 * tw);
        ctx.globalAlpha = cur.a * tw * 0.85;
        ctx.drawImage(glowGold, px - sz, py - sz, sz * 2, sz * 2);
      }

      /* ---------- 头部朝向 ---------- */
      const nxt = pos(t + 0.012);
      let heading = 0;
      if (nxt) {
        heading = Math.atan2(nxt.y - cur.y, nxt.x - cur.x);
      } else {
        heading = -Math.PI / 2 + 0.4;
      }

      ctx.save();
      ctx.translate(cur.x, cur.y);
      ctx.rotate(heading);
      ctx.scale(cur.s, cur.s);
      ctx.globalAlpha = cur.a;

      /* 双翼（向两侧展开并上下扇动） */
      const flap = Math.sin(t * 9.2);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * (0.62 + 0.30 * flap));
        const wl = 118 * S;
        const wg = ctx.createLinearGradient(0, 0, 0, side * wl);
        wg.addColorStop(0, 'rgba(255,240,190,0.95)');
        wg.addColorStop(0.45, 'rgba(255,170,70,0.85)');
        wg.addColorStop(1, 'rgba(255,80,40,0.15)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(10 * S, 0);
        ctx.bezierCurveTo(52 * S, side * 26 * S, 78 * S, side * 70 * S, 44 * S, side * wl);
        ctx.bezierCurveTo(26 * S, side * 84 * S, 6 * S, side * 40 * S, -16 * S, side * 8 * S);
        ctx.closePath();
        ctx.fill();

        // 羽尖高光
        ctx.strokeStyle = 'rgba(255,236,180,0.75)';
        ctx.lineWidth = 2.6 * S;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(8 * S, side * 4 * S);
        ctx.quadraticCurveTo(40 * S, side * 46 * S, 46 * S, side * (wl - 8 * S));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, side * 6 * S);
        ctx.quadraticCurveTo(22 * S, side * 44 * S, 22 * S, side * (wl * 0.8));
        ctx.stroke();
        ctx.restore();
      }

      /* 身体 */
      const bodyG = ctx.createLinearGradient(-26 * S, 0, 30 * S, 0);
      bodyG.addColorStop(0, 'rgba(255,96,50,0.9)');
      bodyG.addColorStop(0.5, 'rgba(255,190,90,0.98)');
      bodyG.addColorStop(1, 'rgba(255,246,214,1)');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, 0, 32 * S, 11 * S, 0, 0, Math.PI * 2);
      ctx.fill();

      // 尾羽分叉
      ctx.strokeStyle = 'rgba(255,170,80,0.85)';
      ctx.lineWidth = 4 * S;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24 * S, 0);
      ctx.quadraticCurveTo(-52 * S, Math.sin(t * 8) * 10 * S, -76 * S, -14 * S + Math.sin(t * 8 + 1) * 10 * S);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-24 * S, 0);
      ctx.quadraticCurveTo(-52 * S, 12 * S, -72 * S, 18 * S + Math.sin(t * 8 + 2) * 8 * S);
      ctx.stroke();

      // 头、喙、冠羽
      ctx.fillStyle = 'rgba(255,248,225,1)';
      ctx.beginPath();
      ctx.arc(26 * S, -2 * S, 9 * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,210,120,0.95)';
      ctx.beginPath();
      ctx.moveTo(34 * S, -3 * S);
      ctx.lineTo(46 * S, 1 * S);
      ctx.lineTo(34 * S, 4 * S);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,236,170,0.9)';
      ctx.lineWidth = 2.4 * S;
      ctx.beginPath();
      ctx.moveTo(20 * S, -8 * S);
      ctx.quadraticCurveTo(4 * S, -22 * S, -14 * S, -16 * S);
      ctx.moveTo(22 * S, -9 * S);
      ctx.quadraticCurveTo(10 * S, -26 * S, -4 * S, -24 * S);
      ctx.stroke();
      // 眼睛
      ctx.fillStyle = 'rgba(255,120,60,0.95)';
      ctx.beginPath();
      ctx.arc(29 * S, -4 * S, 1.8 * S, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return { draw };
}
