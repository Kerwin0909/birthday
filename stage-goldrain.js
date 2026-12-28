import { CAKE_DURATION, IGNITE_START } from './stage-cake.js';

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const DUST = 170;
const METEORS = 4;

// 金箔流星雨（WebGL）：点燃后金箔光尘缓缓飘落，间或有流星划过天空
export function createGoldrainStage(renderer) {
  const seeds = new Float32Array(DUST * 4);
  for (let i = 0; i < DUST * 4; i++) seeds[i] = hash(i * 3.17 + 1.3);

  const buffer = renderer.createBuffer();
  let data = new Float32Array(4000 * 8);
  let off = 0;

  function push(x, y, z, size, r, g, b, a) {
    data[off++] = x;
    data[off++] = y;
    data[off++] = z;
    data[off++] = size;
    data[off++] = r;
    data[off++] = g;
    data[off++] = b;
    data[off++] = a;
  }

  return {
    draw(now, state, viewProj, pointScale) {
      if (state.stage !== 'cake') return;
      const t = state.cakeTime - IGNITE_START * CAKE_DURATION;
      if (t < 0) return;

      const tSec = now * 0.001;
      const fadeIn = Math.min(1, t / 0.9);
      off = 0;

      /* 金箔光尘 */
      for (let i = 0; i < DUST; i++) {
        const s1 = seeds[i * 4];
        const s2 = seeds[i * 4 + 1];
        const s3 = seeds[i * 4 + 2];
        const s4 = seeds[i * 4 + 3];
        const speed = 0.045 + s2 * 0.05;
        const u = (s1 + t * speed) % 1;
        const x = (s3 * 2 - 1) * 5.8 + Math.sin(tSec * 0.55 + s4 * 20) * 0.4;
        const y = 4.8 - u * 7.6;
        const z = -2.8 + s4 * 5.4;
        const tw = 0.5 + 0.5 * Math.sin(tSec * (1.4 + s2 * 2.6) + s1 * 40);
        const edge = Math.pow(Math.sin(u * Math.PI), 0.6);
        const alpha = fadeIn * edge * (0.3 + 0.7 * tw);
        const size = 0.022 + s2 * 0.03;
        const warm = s3 > 0.78;
        const r = warm ? 1.6 : 1.45;
        const g = warm ? 1.35 : 1.12 + s3 * 0.16;
        const b = warm ? 0.95 : 0.52 + s3 * 0.22;
        const k = 0.78 + 0.35 * tw;
        push(x, y, z, size, r * k, g * k, b * k, alpha);
      }

      /* 流星 */
      for (let m = 0; m < METEORS; m++) {
        const period = 2.7 + m * 0.85;
        const local = (t + m * 1.05) % period;
        const dur = 0.8;
        if (local > dur) continue;
        const p = local / dur;
        const fade = Math.sin(p * Math.PI) * fadeIn;
        const sx = -5.6 + m * 2.9;
        const sy = 3.7 - (m % 2) * 0.8;
        const dx = 3.6 + (m % 2) * 0.9;
        const dy = -2.4 - (m % 2) * 0.3;
        const z = -1.2 - m * 0.35;
        for (let k = 0; k < 20; k++) {
          const tp = p - k * 0.012;
          if (tp < 0) break;
          const kk = 1 - k / 20;
          push(
            sx + dx * tp,
            sy + dy * tp,
            z,
            0.05 * kk + 0.02,
            (1.5 * kk + 0.45),
            (1.35 * kk + 0.38),
            (0.95 * kk + 0.3),
            fade * kk * kk
          );
        }
      }

      const count = off / 8;
      if (count === 0) return;
      renderer.upload(buffer, data.subarray(0, off));
      renderer.drawBuffer(buffer, count, viewProj, pointScale, 1.0);
    }
  };
}
