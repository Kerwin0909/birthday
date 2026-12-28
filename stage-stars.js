function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function createStarsStage(renderer) {
  const COUNT = 850;
  const data = new Float32Array(COUNT * 8);
  const seeds = new Float32Array(COUNT);
  const bases = new Float32Array(COUNT);
  const speeds = new Float32Array(COUNT);

  const TINTS = [
    [0.72, 0.84, 1.00],
    [0.85, 0.92, 1.00],
    [1.00, 0.95, 0.86],
    [1.00, 0.86, 0.92],
    [0.80, 0.95, 1.00]
  ];

  for (let i = 0; i < COUNT; i++) {
    const x = (Math.random() - 0.5) * 28;
    const y = (Math.random() - 0.5) * 18;
    const z = -6 - Math.random() * 12;
    const tint = TINTS[(Math.random() * TINTS.length) | 0];
    const bright = 0.55 + Math.random() * 0.45;

    data[i * 8 + 0] = x;
    data[i * 8 + 1] = y;
    data[i * 8 + 2] = z;
    data[i * 8 + 3] = 0.05 + Math.random() * 0.11;
    data[i * 8 + 4] = tint[0] * bright;
    data[i * 8 + 5] = tint[1] * bright;
    data[i * 8 + 6] = tint[2] * bright;
    data[i * 8 + 7] = 0.3;
    seeds[i] = Math.random();
    bases[i] = 0.22 + Math.random() * 0.42;
    speeds[i] = 1.4 + Math.random() * 2.6;
  }

  const buffer = renderer.createBuffer();
  renderer.upload(buffer, data);

  /* ---------------- 流星 ---------------- */

  const METEORS = [
    { period: 5.6, offset: 1.2 },
    { period: 7.3, offset: 4.0 },
    { period: 9.1, offset: 2.7 }
  ];
  const TRAIL = 18;
  const meteorData = new Float32Array(METEORS.length * (TRAIL + 1) * 8);
  const meteorBuffer = renderer.createBuffer();

  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  function drawMeteors(tSec, viewProj, pointScale) {
    let off = 0;
    for (let m = 0; m < METEORS.length; m++) {
      const meta = METEORS[m];
      const tt = tSec + meta.offset;
      const cycle = Math.floor(tt / meta.period);
      const local = tt - cycle * meta.period;
      if (local > 1.0) continue;

      const q = local / 1.0;
      const head = easeOut(q);
      const h1 = hash(cycle * 13.7 + m * 3.1);
      const h2 = hash(cycle * 7.3 + m * 9.7 + 5.0);
      const dir = h1 > 0.5 ? 1 : -1;

      const sx = dir * (4.0 + h2 * 4.0);
      const sy = 2.8 + h1 * 2.6;
      const dx = -dir * (6.5 + h2 * 3.0);
      const dy = -(2.6 + h1 * 2.2);
      const e = head;

      const fade = Math.sin(Math.min(1, q * 1.05) * Math.PI);
      if (fade <= 0.01) continue;

      for (let k = 0; k <= TRAIL; k++) {
        const kk = 1 - k / (TRAIL + 1);
        const lag = k * 0.045;
        const p = Math.max(0, e - lag);
        const x = sx + dx * p;
        const y = sy + dy * p;
        const z = -4.5;
        const a = fade * Math.pow(kk, 1.8) * 0.85;
        const r = 1.35 * kk + 0.42;
        const g = 1.30 * kk + 0.46;
        const b = 1.40 * kk + 0.55;
        const size = 0.012 + 0.055 * kk * kk;

        meteorData[off++] = x;
        meteorData[off++] = y;
        meteorData[off++] = z;
        meteorData[off++] = size;
        meteorData[off++] = r;
        meteorData[off++] = g;
        meteorData[off++] = b;
        meteorData[off++] = a;
      }
    }

    if (off > 0) {
      renderer.upload(meteorBuffer, meteorData.subarray(0, off));
      renderer.drawBuffer(meteorBuffer, off / 8, viewProj, pointScale, 1.0);
    }
  }

  return {
    draw(now, state, viewProj, pointScale) {
      const tSec = now * 0.001;

      for (let i = 0; i < COUNT; i++) {
        const tw = 0.55 + 0.45 * Math.sin(tSec * speeds[i] + seeds[i] * 30);
        data[i * 8 + 7] = bases[i] * (0.35 + 0.85 * (tw * tw));
      }
      renderer.upload(buffer, data);
      renderer.drawBuffer(buffer, COUNT, viewProj, pointScale, 1.0);

      drawMeteors(tSec, viewProj, pointScale);
    }
  };
}
