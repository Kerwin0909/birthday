import { multiply } from './gl-utils.js';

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
  const THICKNESS = 0.5;
  const LAYERS = 2; // 层数减半，避免重叠过曝
  const STEP = 3;   // 采样步长加大，粒子稀疏可见

  for (let y = 0; y < S; y += STEP) {
    for (let x = 0; x < S; x += STEP) {
      if (img.data[(y * S + x) * 4 + 3] > 128) {
        const wx = (x / S - 0.5) * WORLD_SIZE;
        const wy = -(y / S - 0.5) * WORLD_SIZE;
        for (let l = 0; l < LAYERS; l++) {
          const wz = (l / (LAYERS - 1) - 0.5) * THICKNESS
                   + (Math.random() - 0.5) * 0.10;
          pts.push([wx, wy, wz, x / S, y / S]);
        }
      }
    }
  }

  const n = pts.length;
  const data = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) {
    const [x, y, z, nx, ny] = pts[i];

    // 金色：上部亮金、下部暖金，边缘更亮
    const edge = 1 - Math.abs(nx - 0.5) * 1.2;
    const vertical = 1 - ny;
    const hue = 0.10 + vertical * 0.04 + edge * 0.015;
    const light = 0.50 + edge * 0.14 + vertical * 0.12;
    const [r, g, b] = hslToRgb(hue, 0.98, Math.min(0.82, light));

    // 不再放大 boost，保持 0~1 原色
    data[i * 8 + 0] = x;
    data[i * 8 + 1] = y;
    data[i * 8 + 2] = z;
    data[i * 8 + 3] = 0.020 + Math.random() * 0.012;
    data[i * 8 + 4] = r;
    data[i * 8 + 5] = g;
    data[i * 8 + 6] = b;
    data[i * 8 + 7] = 0.55 + Math.random() * 0.35;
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

  return {
    draw(now, state, viewProj, pointScale) {
      if (state.stage !== 'countdown') return;
      const idx = state.countIndex;
      if (idx >= buffers.length) return;

      const p = state.countProgress;
      const fadeIn = Math.min(1, p / 0.15);
      const fadeOut = 1 - Math.max(0, (p - 0.80) / 0.20);
      const life = Math.min(fadeIn, fadeOut);

      const mvp = multiply(viewProj, new Float32Array([
        1, 0, 0, 0,
        0, 1, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
      ]));

      renderer.drawBuffer(buffers[idx], counts[idx], mvp, pointScale, life * 0.85);
    }
  };
}