import { multiply, rotationY, translation } from './gl-utils.js';

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - c / 2;
  let r, g, b;
  const hh = h * 6;
  if (hh < 1) { r = c; g = x; b = 0; }
  else if (hh < 2) { r = x; g = c; b = 0; }
  else if (hh < 3) { r = 0; g = c; b = x; }
  else if (hh < 4) { r = 0; g = x; b = c; }
  else if (hh < 5) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  return [r + m, g + m, b + m];
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function scaleMatrix(s) {
  return new Float32Array([
    s, 0, 0, 0,
    0, s, 0, 0,
    0, 0, s, 0,
    0, 0, 0, 1
  ]);
}

function makeDigitParticles(digit) {
  const S = 200;
  const off = document.createElement('canvas');
  off.width = S;
  off.height = S;
  const ctx = off.getContext('2d');
  ctx.font = `900 ${S * 0.8}px "Arial Black", "Helvetica Neue", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(String(digit), S / 2, S / 2);

  const img = ctx.getImageData(0, 0, S, S);
  const pts = [];
  const WORLD_SIZE = 2.6;
  const THICKNESS = 0.55;
  const LAYERS = 3;
  const STEP = 3;

  for (let y = 0; y < S; y += STEP) {
    for (let x = 0; x < S; x += STEP) {
      if (img.data[(y * S + x) * 4 + 3] > 128) {
        const wx = (x / S - 0.5) * WORLD_SIZE;
        const wy = -(y / S - 0.5) * WORLD_SIZE;
        for (let l = 0; l < LAYERS; l++) {
          const wz = (l / (LAYERS - 1) - 0.5) * THICKNESS
                   + (Math.random() - 0.5) * 0.10;
          pts.push([wx, wy, wz, x / S, y / S, l]);
        }
      }
    }
  }

  const n = pts.length;
  const data = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) {
    const [x, y, z, nx, ny, l] = pts[i];

    // 金色：上部亮金、下部暖金，边缘更亮
    const edge = 1 - Math.abs(nx - 0.5) * 1.2;
    const vertical = 1 - ny;
    const hue = 0.10 + vertical * 0.04 + edge * 0.015;
    const light = 0.50 + edge * 0.14 + vertical * 0.12 + l * 0.03;
    const [r, g, b] = hslToRgb(hue, 0.98, Math.min(0.85, light));

    // 外围粒子的体积层次感：外层稍暗
    const depth = l === 1 ? 1 : 0.72;

    data[i * 8 + 0] = x;
    data[i * 8 + 1] = y;
    data[i * 8 + 2] = z;
    data[i * 8 + 3] = 0.020 + Math.random() * 0.014;
    data[i * 8 + 4] = r * depth;
    data[i * 8 + 5] = g * depth;
    data[i * 8 + 6] = b * depth;
    data[i * 8 + 7] = (0.55 + Math.random() * 0.35) * (0.75 + 0.25 * depth);
  }
  return data;
}

export function createCountdownStage(renderer) {
  const digits = [5, 4, 3, 2, 1];
  const buffers = [];
  const counts = [];

  for (const d of digits) {
    const data = makeDigitParticles(d);
    const buf = renderer.createBuffer();
    renderer.upload(buf, data);
    buffers.push(buf);
    counts.push(data.length / 8);
  }

  /* ---------------- 环绕与浮尘 ---------------- */

  const ORBIT_N = 44;
  const orbit = [];
  for (let i = 0; i < ORBIT_N; i++) {
    orbit.push({
      phase: (i / ORBIT_N) * Math.PI * 2,
      rMul: 0.88 + Math.random() * 0.22,
      yMul: 0.82 + Math.random() * 0.30,
      speed: 0.55 + Math.random() * 0.35,
      size: 0.022 + Math.random() * 0.028,
      seed: Math.random()
    });
  }

  const EMBER_N = 40;
  const embers = [];
  for (let i = 0; i < EMBER_N; i++) {
    embers.push({
      x: (Math.random() - 0.5) * 4.8,
      yOff: Math.random(),
      z: -1.4 + Math.random() * 2.6,
      speed: 0.16 + Math.random() * 0.20,
      size: 0.012 + Math.random() * 0.018,
      seed: Math.random()
    });
  }

  const SHOCK_N = 84;
  const MAX_FX = 2 + SHOCK_N + ORBIT_N + EMBER_N;
  const fxData = new Float32Array(MAX_FX * 8);
  const fxBuffer = renderer.createBuffer();

  return {
    draw(now, state, viewProj, pointScale) {
      if (state.stage !== 'countdown') return;
      const idx = state.countIndex;
      if (idx >= buffers.length) return;

      const p = state.countProgress;
      const tSec = now * 0.001;

      const enter = smoothstep(0, 0.10, p);
      const enterEase = easeOutCubic(smoothstep(0, 0.22, p));
      const exit = smoothstep(0.78, 1.0, p);

      const life = enter * (1 - exit);
      const pulse = 0.95 + 0.05 * Math.sin(tSec * 4.2);

      const scale = (1.42 - 0.42 * enterEase) * (1 - 0.32 * exit) * pulse;
      const rotY = (1 - enterEase) * 0.85 + Math.sin(tSec * 1.15 + idx * 0.9) * 0.16 + exit * 0.4;
      const yOff = 0.05 + (1 - enterEase) * 0.12 - exit * 0.08;

      const model = multiply(
        translation(0, yOff, 0),
        multiply(rotationY(rotY), scaleMatrix(scale))
      );
      const mvp = multiply(viewProj, model);

      renderer.drawBuffer(buffers[idx], counts[idx], mvp, pointScale, life * 0.95);

      /* ---------------- 动态光效 ---------------- */

      let off = 0;
      function push(x, y, z, size, r, g, b, a) {
        fxData[off++] = x;
        fxData[off++] = y;
        fxData[off++] = z;
        fxData[off++] = size;
        fxData[off++] = r;
        fxData[off++] = g;
        fxData[off++] = b;
        fxData[off++] = a;
      }

      const glowA = life * pulse;

      // 数字背后的柔和暖光
      push(0, 0.05, -0.25, 3.6, 1.00, 0.70, 0.32, 0.050 * glowA);
      push(0, 0.05, -0.15, 2.3, 1.05, 0.84, 0.50, 0.085 * glowA);

      // 每个数字出现时的扩散光环
      if (p < 0.6) {
        const q = p / 0.6;
        const rr = 0.85 + easeOutCubic(q) * 2.7;
        const ringAlpha = Math.pow(1 - q, 1.6) * 0.75;
        for (let i = 0; i < SHOCK_N; i++) {
          const ang = (i / SHOCK_N) * Math.PI * 2;
          const wobble = 1 + Math.sin(ang * 3 + tSec * 2) * 0.03;
          push(
            Math.cos(ang) * rr * wobble,
            0.05 + Math.sin(ang) * rr * 0.78 * wobble,
            -0.2 + Math.sin(ang * 2) * 0.12,
            0.045 * (1 - q * 0.6) + 0.012,
            1.35, 1.15, 0.72,
            ringAlpha
          );
        }
      }

      // 环绕数字的金色星环
      const orbitA = enter * (1 - exit * 0.7);
      for (let i = 0; i < ORBIT_N; i++) {
        const o = orbit[i];
        const ang = o.phase + tSec * o.speed;
        const rx = 1.78 * o.rMul;
        const ry = 1.15 * o.yMul;
        const x = Math.cos(ang) * rx;
        const y = 0.05 + Math.sin(ang) * ry;
        const z = Math.sin(ang) * 0.55;
        const facing = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(ang));
        const tw = 0.55 + 0.45 * Math.sin(tSec * 3.5 + o.seed * 30);
        push(
          x, y, z,
          o.size * (0.7 + 0.5 * facing),
          1.45 * facing + 0.25,
          1.20 * facing + 0.20,
          0.68 * facing + 0.12,
          orbitA * tw * 0.6
        );
      }

      // 缓缓上升的星尘
      const emberA = smoothstep(0, 0.3, p) * 0.9 + 0.1;
      for (let i = 0; i < EMBER_N; i++) {
        const e = embers[i];
        const u = (tSec * e.speed + e.yOff) % 1;
        const y = -2.7 + u * 5.4;
        const wob = Math.sin(tSec * 1.4 + e.seed * 20) * 0.18;
        const fade = Math.sin(u * Math.PI);
        push(
          e.x + wob, y, e.z,
          e.size,
          1.20, 0.90, 0.50,
          fade * fade * 0.45 * emberA
        );
      }

      renderer.upload(fxBuffer, fxData.subarray(0, off));
      renderer.drawBuffer(fxBuffer, off / 8, viewProj, pointScale, 1.0);
    }
  };
}
