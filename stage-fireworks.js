export const FIREWORK_DURATION = 5.6;

function fibonacciSphere(n) {
  const pts = [];
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = phi * i;
    pts.push([Math.cos(theta) * r, y, Math.sin(theta) * r, Math.random()]);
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

function rotY(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
function rotX(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

/* ---------------- 特殊弹型 ---------------- */

function heartDirs(n) {
  const pts = [];
  const tiltY = (Math.random() - 0.5) * 0.7;
  const tiltX = (Math.random() - 0.5) * 0.35;
  for (let i = 0; i < n; i++) {
    const t = Math.random() * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) / 17;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.30;
    const k = 0.80 + Math.random() * 0.20;
    let v = [x * k * 1.08, y * k * 1.08, (Math.random() - 0.5) * 0.26];
    v = rotY(v, tiltY);
    v = rotX(v, tiltX);
    pts.push([v[0], v[1], v[2], Math.random()]);
  }
  return pts;
}

function starDirs(n) {
  const pts = [];
  const points = 5;
  const inner = 0.42;
  const rot = (Math.random() - 0.5) * 0.6;
  const tiltX = (Math.random() - 0.5) * 0.3;
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const seg = (ang / (Math.PI * 2)) * points * 2;
    const frac = seg - Math.floor(seg);
    const even = Math.floor(seg) % 2 === 0;
    const boundary = even ? 1 - (1 - inner) * frac : inner + (1 - inner) * frac;
    const r = boundary * (0.84 + Math.random() * 0.16);
    let v = [Math.cos(ang - Math.PI / 2) * r, Math.sin(ang - Math.PI / 2) * r, (Math.random() - 0.5) * 0.22];
    v = rotY(v, rot);
    v = rotX(v, tiltX);
    pts.push([v[0], v[1], v[2], Math.random()]);
  }
  return pts;
}

function ringDirs(n) {
  const pts = [];
  const tiltX = (Math.random() - 0.5) * 1.6;
  const tiltY = (Math.random() - 0.5) * 1.2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.05;
    const rr = 0.92 + Math.random() * 0.10;
    let v = [Math.cos(a) * rr, (Math.random() - 0.5) * 0.06, Math.sin(a) * rr];
    v = rotX(v, tiltX);
    v = rotY(v, tiltY);
    pts.push([v[0], v[1], v[2], Math.random()]);
  }
  return pts;
}

function spiralDirs(n) {
  const pts = [];
  const arms = 3;
  const twist = 4.2;
  const tiltX = (Math.random() - 0.5) * 1.1;
  const tiltY = (Math.random() - 0.5) * 1.0;
  for (let i = 0; i < n; i++) {
    const arm = i % arms;
    const u = Math.pow(Math.random(), 0.7) * 0.6 + 0.4 * Math.random();
    const ang = arm * (Math.PI * 2 / arms) + u * twist;
    let v = [Math.cos(ang) * u, (Math.random() - 0.5) * 0.14, Math.sin(ang) * u];
    v = rotX(v, tiltX);
    v = rotY(v, tiltY);
    pts.push([v[0], v[1], v[2], Math.random()]);
  }
  return pts;
}

function saturnDirs(n) {
  const pts = [];
  const tiltX = 0.35 + (Math.random() - 0.5) * 0.5;
  const tiltY = (Math.random() - 0.5) * 0.7;
  const ringN = Math.floor(n * 0.62);
  for (let i = 0; i < ringN; i++) {
    const a = Math.random() * Math.PI * 2;
    const rr = 0.82 + Math.random() * 0.18;
    let v = [Math.cos(a) * rr, (Math.random() - 0.5) * 0.05, Math.sin(a) * rr];
    v = rotX(v, tiltX);
    v = rotY(v, tiltY);
    pts.push([v[0], v[1], v[2], Math.random()]);
  }
  const ball = fibonacciSphere(n - ringN);
  for (const d of ball) {
    let v = [d[0] * 0.42, d[1] * 0.42, d[2] * 0.42];
    v = rotY(v, tiltY);
    pts.push([v[0], v[1], v[2], d[3]]);
  }
  return pts;
}

function makeDirs(type, n) {
  if (type === 'heart') return heartDirs(n);
  if (type === 'star') return starDirs(n);
  if (type === 'ring') return ringDirs(n);
  if (type === 'spiral') return spiralDirs(n);
  if (type === 'saturn') return saturnDirs(n);
  return fibonacciSphere(n);
}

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

const TYPES = [
  'double', 'chrysanthemum', 'willow', 'ring', 'spiral',
  'heart', 'palm', 'saturn', 'crackle', 'star',
  'chrysanthemum', 'willow', 'ring', 'double', 'spiral',
  'star', 'palm', 'heart', 'saturn', 'crackle',
  'double', 'star', 'heart', 'ring'
];

function makeShell(cfg) {
  const palette = cfg.palette;
  const type = cfg.type;
  const dirCount = cfg.dirCount || (type === 'double' ? 140 : type === 'crackle' ? 80 : 110);
  return {
    launchTime: cfg.launchTime,
    flight: cfg.flight == null ? 0.38 : cfg.flight,
    explodeTime: cfg.launchTime + (cfg.flight == null ? 0.38 : cfg.flight),
    life: cfg.life || 1.65 + Math.random() * 0.4,
    startPos: cfg.startPos,
    endPos: cfg.endPos,
    palette,
    color: hslToRgb(palette.h, palette.s, Math.min(0.82, palette.l + 0.06)),
    type,
    big: !!cfg.big,
    speed: cfg.speed,
    spin: cfg.spin == null ? 1 : cfg.spin,
    dirs: makeDirs(type, dirCount)
  };
}

export function createFireworksStage(renderer) {
  const FW_COUNT = 24;
  const fireworks = [];

  for (let i = 0; i < FW_COUNT; i++) {
    const palette = PALETTES[i % PALETTES.length];
    const type = TYPES[i % TYPES.length];
    const salvo = i < 6;
    const finale = i >= FW_COUNT - 3;

    let launchTime;
    if (salvo) {
      launchTime = i * 0.11 + Math.random() * 0.03;
    } else if (finale) {
      launchTime = 4.72 + (i - (FW_COUNT - 3)) * 0.16 + Math.random() * 0.03;
    } else {
      const t = (i - 6) / (FW_COUNT - 3 - 6);
      launchTime = 0.9 + t * 3.4 + (Math.random() - 0.5) * 0.10;
    }

    const side = i % 2 === 0 ? -1 : 1;
    let endX, endY;
    if (salvo) {
      endX = side * (1.0 + Math.random() * 2.4);
      endY = 1.2 + Math.random() * 2.6;
    } else if (finale) {
      endX = side * (1.0 + Math.random() * 1.2);
      endY = 1.8 + Math.random() * 1.8;
    } else {
      endX = (Math.random() - 0.5) * 7.0;
      endY = 0.8 + Math.random() * 3.4;
    }

    const big = type === 'heart' || type === 'star' || type === 'saturn';
    const endPos = [endX, endY, -2.2 + Math.random() * 4.0];
    const speedBase = type === 'crackle' ? 2.0 : (type === 'willow' ? 2.1 : 2.5);
    const speed = (speedBase + Math.random() * 1.4) * (big ? 1.1 : 0.95);

    const fw = makeShell({
      launchTime,
      flight: 0.36 + Math.random() * 0.07,
      endPos,
      startPos: [
        endX * 0.7 + (Math.random() - 0.5) * 1.4,
        -7.4,
        -2.6 + Math.random() * 4.2
      ],
      palette,
      type,
      speed,
      big,
      spin: (Math.random() > 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.6)
    });
    fireworks.push(fw);

    // 少量礼花二次开花，增加层次但不刷屏
    if ((type === 'chrysanthemum' || type === 'double' || type === 'star') && i % 3 === 1 && !finale) {
      const childCount = 1 + ((Math.random() * 2) | 0);
      for (let c = 0; c < childCount; c++) {
        const ang = Math.random() * Math.PI * 2;
        const off = 0.5 + Math.random() * 0.45;
        const cp = [
          endPos[0] + Math.cos(ang) * off,
          endPos[1] + Math.sin(ang) * off * 0.8,
          endPos[2] + (Math.random() - 0.5) * 0.7
        ];
        const cpal = PALETTES[(i + c + 3) % PALETTES.length];
        const childLaunch = fw.explodeTime + 0.26 + c * 0.08;
        fireworks.push(makeShell({
          launchTime: childLaunch,
          flight: 0,
          life: 0.95 + Math.random() * 0.25,
          startPos: cp,
          endPos: cp,
          palette: cpal,
          type: c % 2 === 0 ? 'crackle' : 'ring',
          speed: 1.15 + Math.random() * 0.7,
          dirCount: 64
        }));
      }
    }
  }

  const schedule = fireworks
    .map((f) => ({
      launchTime: f.launchTime,
      explodeTime: f.explodeTime,
      flight: f.flight,
      startPos: f.startPos,
      pos: f.endPos,
      color: f.color,
      type: f.type,
      big: f.big,
      radius: f.speed * (f.big ? 1.1 : 1.0)
    }))
    .sort((a, b) => a.explodeTime - b.explodeTime);

  /* ---------------- 许愿后的心形烟花收尾 ---------------- */

  const wishCfgs = [
    { type: 'heart', endPos: [-1.65, 1.42, 0.2], palette: { h: 0.93, s: 1.0, l: 0.68 }, speed: 1.5, launchTime: 0.05, big: true, life: 2.2 },
    { type: 'heart', endPos: [1.65, 1.50, 0.0], palette: { h: 0.10, s: 1.0, l: 0.66 }, speed: 1.5, launchTime: 0.34, big: true, life: 2.2 },
    { type: 'star', endPos: [0.0, 1.86, -0.3], palette: { h: 0.76, s: 0.95, l: 0.70 }, speed: 1.65, launchTime: 0.95, big: true, life: 2.2 },
    { type: 'heart', endPos: [-2.15, 1.0, 0.4], palette: { h: 0.95, s: 0.9, l: 0.72 }, speed: 1.2, launchTime: 1.55, big: false, life: 1.9 },
    { type: 'heart', endPos: [2.15, 1.05, 0.4], palette: { h: 0.12, s: 0.95, l: 0.70 }, speed: 1.2, launchTime: 1.66, big: false, life: 1.9 }
  ];

  const wishShells = wishCfgs.map((cfg) => makeShell({
    launchTime: cfg.launchTime,
    flight: 0.36,
    endPos: cfg.endPos,
    startPos: [cfg.endPos[0] * 0.45, -1.8, cfg.endPos[2]],
    palette: cfg.palette,
    type: cfg.type,
    speed: cfg.speed,
    big: cfg.big,
    life: cfg.life,
    dirCount: 120
  }));

  const wishSchedule = wishShells
    .map((f) => ({
      explodeTime: f.explodeTime,
      pos: f.endPos,
      color: f.color,
      type: f.type,
      big: f.big,
      radius: f.speed * (f.big ? 1.05 : 1.0)
    }))
    .sort((a, b) => a.explodeTime - b.explodeTime);

  const buffer = renderer.createBuffer();
  let data = new Float32Array(60000 * 8);
  let currentOff = 0;

  function ensure(extra) {
    if ((data.length - currentOff) / 8 >= extra) return;
    const grown = new Float32Array(Math.max(data.length * 2, currentOff + extra * 8));
    grown.set(data.subarray(0, currentOff));
    data = grown;
  }

  function pushParticle(x, y, z, size, r, g, b, a) {
    data[currentOff++] = x;
    data[currentOff++] = y;
    data[currentOff++] = z;
    data[currentOff++] = size;
    data[currentOff++] = r;
    data[currentOff++] = g;
    data[currentOff++] = b;
    data[currentOff++] = a;
  }

  return {
    schedule,
    wishSchedule,

    draw(now, state, viewProj, pointScale) {
      let list = null;
      let stageTime = 0;

      if (state.stage === 'fireworks' || state.stage === 'text') {
        list = fireworks;
        stageTime =
          state.stage === 'fireworks'
            ? state.fireProgress * FIREWORK_DURATION
            : FIREWORK_DURATION + state.stageTime;
      } else if (state.stage === 'wish') {
        list = wishShells;
        stageTime = state.stageTime;
      } else {
        return;
      }

      currentOff = 0;
      ensure(40000);

      /* ---------- 倒计时 -> 烟花 的交界闪光 ---------- */

      if (state.stage === 'fireworks' && stageTime < 0.8) {
        const q = stageTime / 0.8;
        const e = easeOut(q);
        const fade = Math.pow(1 - q, 1.6);

        pushParticle(0, 0, 0, 2.4 * (1 - q) + 0.32, 1.6, 1.38, 1.0, fade * 0.7);

        for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
          const qq = Math.min(1, q * (ringIdx === 0 ? 1.0 : 0.72) + (ringIdx === 0 ? 0 : -0.1));
          if (qq <= 0) continue;
          const ringN = 90;
          const rr = 0.25 + easeOut(qq) * (4.0 + ringIdx * 1.7);
          const rfade = Math.pow(1 - qq, 1.6);
          for (let i = 0; i < ringN; i++) {
            const ang = (i / ringN) * Math.PI * 2;
            const rj = rr * (0.94 + 0.06 * Math.sin(ang * 5 + i));
            pushParticle(
              Math.cos(ang) * rj,
              Math.sin(ang) * rj * 0.82,
              Math.sin(ang * 3 + ringIdx) * 0.18,
              0.06 * (1 - qq) + 0.015,
              1.5, 1.28, 0.8,
              rfade * (ringIdx === 0 ? 0.75 : 0.45)
            );
          }
        }
      }

      /* ---------- 烟花 ---------- */

      for (let fi = 0; fi < list.length; fi++) {
        const fw = list[fi];
        if (stageTime < fw.launchTime) continue;
        const t = stageTime - fw.launchTime;

        const { h, s, l } = fw.palette;
        const FLIGHT = fw.flight;

        if (t < FLIGHT) {
          const p = t / FLIGHT;
          const head = lerp3(fw.startPos, fw.endPos, easeOut(p));

          for (let k = 0; k < 12; k++) {
            const tp = Math.max(0, p - k * 0.022);
            const tpos = lerp3(fw.startPos, fw.endPos, easeOut(tp));
            const kk = 1 - k / 12;
            const [r, g, b] = hslToRgb(h, s, l + kk * 0.28);
            pushParticle(
              tpos[0] + (Math.random() - 0.5) * (1 - kk) * 0.04,
              tpos[1],
              tpos[2] + (Math.random() - 0.5) * (1 - kk) * 0.04,
              0.08 * kk + 0.02,
              r * 1.35, g * 1.35, b * 1.45,
              kk * 0.9
            );
          }

          pushParticle(head[0], head[1], head[2], 0.12, 1.4, 1.32, 1.14, 0.8);
        } else {
          const et = t - FLIGHT;
          const LIFE = fw.life;
          if (et > LIFE) continue;

          const ep = et / LIFE;
          const fade = Math.pow(1 - ep, 1.3);
          const type = fw.type;

          // 爆炸瞬间的中心闪光
          if (et < 0.16) {
            const fq = et / 0.16;
            const [fr, fg, fb] = hslToRgb(h, s * 0.45, 0.88);
            const fs = (fw.big ? 1.25 : 0.95) * (1 - fq) + 0.24;
            pushParticle(fw.endPos[0], fw.endPos[1], fw.endPos[2], fs, fr * 1.5, fg * 1.5, fb * 1.5, Math.pow(1 - fq, 1.5) * 0.85);
          }

          const dirs = fw.dirs;
          const dirCount = dirs.length;
          const grav =
            type === 'willow' ? 3.0 :
            type === 'palm' ? 2.5 :
            type === 'crackle' ? 1.2 :
            type === 'spiral' || type === 'saturn' ? 1.15 :
            type === 'heart' || type === 'star' ? 1.45 : 1.9;

          const spinAng = type === 'spiral' ? et * 1.4 * fw.spin : 0;

          for (let di = 0; di < dirCount; di++) {
            const dir = dirs[di];
            const isInner = type === 'double' && di < dirCount / 2;

            let dist = fw.speed * et * (1 - ep * 0.35);
            if (type === 'willow') dist *= 0.78;
            if (type === 'ring') dist *= 1.08;
            if (type === 'saturn') dist *= 1.12;
            if (type === 'spiral') dist *= 1.02;
            if (isInner) dist *= 0.52;
            if (type === 'palm') dist *= 0.88;
            if (type === 'crackle') dist *= 0.9;

            let dx = dir[0], dz = dir[2];
            if (spinAng !== 0) {
              const c = Math.cos(spinAng), sn = Math.sin(spinAng);
              const nx = dx * c + dz * sn;
              dz = -dx * sn + dz * c;
              dx = nx;
            }

            const x = fw.endPos[0] + dx * dist;
            const y = fw.endPos[1] + dir[1] * dist - grav * et * et;
            const z = fw.endPos[2] + dz * dist;

            const facing = 0.5 + 0.5 * dir[2];
            let bright = 1.0 + facing * 0.6;

            let hue = isInner ? (h + 0.5) % 1 : h;
            let light = isInner ? Math.min(0.85, l + 0.12) : l;
            let alpha = fade;

            if (type === 'crackle') {
              const flick = 0.45 + 0.55 * Math.sin(et * 42 + dir[3] * 90);
              bright *= 0.6 + 0.55 * flick;
              alpha *= 0.55 + 0.45 * flick;
              hue = 0.12;
              light = 0.78;
            } else {
              const tw = 0.82 + 0.18 * Math.sin(et * 15 + dir[3] * 40);
              bright *= tw;
              if (ep > 0.55) {
                const glit = Math.sin(et * 50 + dir[3] * 120);
                bright *= 1 + Math.max(0, glit) * 0.7 * (ep - 0.55) * 2.0;
              }
            }

            const [r, g, b] = hslToRgb(hue, s, light);
            const size = (type === 'ring' ? 0.068 : 0.058) + (1 - ep) * (fw.big ? 0.05 : 0.038);

            const gain = fw.big ? 1.65 : 1.5;
            pushParticle(x, y, z, size, r * bright * gain, g * bright * gain, b * bright * gain * 1.05, alpha);

            if (type === 'willow' || type === 'palm') {
              for (let k = 1; k <= 2; k++) {
                const tp = Math.max(0, et - k * 0.06);
                const ep2 = tp / LIFE;
                const d2 = fw.speed * tp * (1 - ep2 * 0.35) * (type === 'willow' ? 0.78 : 0.88);
                const x2 = fw.endPos[0] + dir[0] * d2;
                const y2 = fw.endPos[1] + dir[1] * d2 - grav * tp * tp;
                const z2 = fw.endPos[2] + dir[2] * d2;
                const kk = 1 - k / 3;
                pushParticle(
                  x2, y2, z2,
                  size * 0.72 * kk,
                  r * bright * 1.25,
                  g * bright * 1.25,
                  b * bright * 1.35,
                  fade * kk * 0.5
                );
              }
            }
          }
        }
      }

      const count = currentOff / 8;
      if (count === 0) return;

      renderer.upload(buffer, data.subarray(0, currentOff));
      renderer.drawBuffer(buffer, count, viewProj, pointScale, 1.0);
    }
  };
}
