function fibonacciSphere(n) {
  const pts = [];
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = phi * i;
    pts.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
  }
  return pts;
}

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

function lerp3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  ];
}

function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

const FIREWORK_DURATION = 5.8;

const PALETTES = [
  { h: 0.50, s: 1.00, l: 0.62 },
  { h: 0.76, s: 0.98, l: 0.66 },
  { h: 0.93, s: 1.00, l: 0.68 },
  { h: 0.12, s: 1.00, l: 0.66 },
  { h: 0.45, s: 0.95, l: 0.64 },
  { h: 0.04, s: 1.00, l: 0.65 },
  { h: 0.60, s: 0.98, l: 0.68 },
  { h: 0.85, s: 1.00, l: 0.70 },
  { h: 0.16, s: 0.95, l: 0.72 }
];

const TYPES = ['chrysanthemum', 'willow', 'ring', 'double', 'palm'];

export function createFireworksStage(renderer) {
  const FW_COUNT = 18;
  const fireworks = [];

  for (let i = 0; i < FW_COUNT; i++) {
    const palette = PALETTES[i % PALETTES.length];
    const type = TYPES[i % TYPES.length];

    fireworks.push({
      launchTime: i * 0.20 + Math.random() * 0.10,
      startPos: [
        (Math.random() - 0.5) * 10,
        -7.5,
        -3.5 + Math.random() * 5.5
      ],
      endPos: [
        (Math.random() - 0.5) * 7.5,
        0.6 + Math.random() * 4.6,
        -3 + Math.random() * 5.5
      ],
      palette,
      type,
      speed: 3.0 + Math.random() * 3.0,
      dirs: fibonacciSphere(type === 'double' ? 240 : 180)
    });
  }

  let buffer = renderer.createBuffer();
  let particleData = new Float32Array(0);

  function pushParticle(arr, x, y, z, size, r, g, b, a) {
    arr.push(x, y, z, size, r, g, b, a);
  }

  return {
    draw(now, state, viewProj, pointScale) {
      if (state.stage !== 'fireworks') return;

      const stageTime = state.fireProgress * FIREWORK_DURATION;
      const particles = [];

      for (const fw of fireworks) {
        const t = stageTime - fw.launchTime;
        if (t < 0) continue;

        const FLIGHT = 0.48;
        const { h, s, l } = fw.palette;

        if (t < FLIGHT) {
          const p = t / FLIGHT;

          for (let k = 0; k < 14; k++) {
            const tp = Math.max(0, p - k * 0.025);
            const tpos = lerp3(fw.startPos, fw.endPos, easeOut(tp));
            const kk = 1 - k / 14;
            const [r, g, b] = hslToRgb(h, s, l + kk * 0.25);
            pushParticle(
              particles,
              tpos[0], tpos[1], tpos[2],
              0.09 * kk + 0.02,
              r * 1.5, g * 1.5, b * 1.6,
              kk * 0.95
            );
          }
        } else {
          const et = t - FLIGHT;
          const LIFE = 2.0;
          if (et > LIFE) continue;

          const ep = et / LIFE;
          const fade = Math.pow(1 - ep, 1.25);

          for (let di = 0; di < fw.dirs.length; di++) {
            const dir = fw.dirs[di];
            const isInner = fw.type === 'double' && di < fw.dirs.length / 2;

            let dist = fw.speed * et * (1 - ep * 0.35);
            if (fw.type === 'willow') dist *= 0.78;
            if (fw.type === 'ring') dist *= 1.08;
            if (isInner) dist *= 0.52;
            if (fw.type === 'palm') dist *= 0.88;

            const gravity = fw.type === 'willow' ? 2.8 : 1.9;
            const x = fw.endPos[0] + dir[0] * dist;
            const y = fw.endPos[1] + dir[1] * dist - gravity * et * et;
            const z = fw.endPos[2] + dir[2] * dist;

            const facing = 0.5 + 0.5 * dir[2];
            const bright = 1.0 + facing * 0.7;

            const hue = isInner ? (h + 0.5) % 1 : h;
            const light = isInner ? Math.min(0.85, l + 0.12) : l;

            const [r, g, b] = hslToRgb(hue, s, light);

            const size = (fw.type === 'ring' ? 0.075 : 0.065) + (1 - ep) * 0.05;

            pushParticle(
              particles,
              x, y, z,
              size,
              r * bright * 1.8,
              g * bright * 1.8,
              b * bright * 1.9,
              fade
            );

            if (fw.type === 'willow' || fw.type === 'palm') {
              for (let k = 1; k <= 4; k++) {
                const tp = Math.max(0, et - k * 0.05);
                const ep2 = tp / LIFE;
                const d2 = fw.speed * tp * (1 - ep2 * 0.35) * (fw.type === 'willow' ? 0.78 : 0.88);
                const x2 = fw.endPos[0] + dir[0] * d2;
                const y2 = fw.endPos[1] + dir[1] * d2 - gravity * tp * tp;
                const z2 = fw.endPos[2] + dir[2] * d2;
                const kk = 1 - k / 5;
                pushParticle(
                  particles,
                  x2, y2, z2,
                  size * 0.75 * kk,
                  r * bright * 1.4,
                  g * bright * 1.4,
                  b * bright * 1.5,
                  fade * kk * 0.6
                );
              }
            }
          }
        }
      }

      const count = particles.length / 8;
      if (count === 0) return;

      if (particleData.length < particles.length) {
        particleData = new Float32Array(particles.length);
      }
      particleData.set(particles);
      renderer.upload(buffer, particleData.subarray(0, particles.length));
      renderer.drawBuffer(buffer, count, viewProj, pointScale, 1.0);
    }
  };
}