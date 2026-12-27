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

function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

// 三层高级配色：深莓紫 / 雾霾蓝 / 柔玫瑰
const LAYERS = [
  {
    r: 1.20, yBase: -1.64, h: 0.50,
    hue: 0.83, sat: 0.40, light: 0.50,
    rimHue: 0.11, rimSat: 0.62, rimLight: 0.62,
    creamHue: 0.11, creamSat: 0.14, creamLight: 0.86,
    count: 3200
  },
  {
    r: 0.92, yBase: -1.14, h: 0.50,
    hue: 0.60, sat: 0.36, light: 0.58,
    rimHue: 0.60, rimSat: 0.10, rimLight: 0.86,
    creamHue: 0.58, creamSat: 0.10, creamLight: 0.88,
    count: 2600
  },
  {
    r: 0.66, yBase: -0.64, h: 0.50,
    hue: 0.97, sat: 0.30, light: 0.66,
    rimHue: 0.11, rimSat: 0.55, rimLight: 0.68,
    creamHue: 0.10, creamSat: 0.12, creamLight: 0.88,
    count: 2000
  }
];

const LAYER_SPAWN = [0.24, 0.48, 0.72];
const ROT_END = 0.72;
const DECOR_SPAWN = 0.76;

export function createCakeStage(renderer) {
  const particles = [];
  const decos = [];
  const dust = [];

  const topY = LAYERS[2].yBase + LAYERS[2].h; // -0.14

  /* ---------------- 1. 蛋糕主体 ---------------- */

  LAYERS.forEach((L, layerIdx) => {
    const { r: R, yBase, h, count } = L;

    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      let x, y, z, cr, cg, cb, size, alpha;

      if (roll < 0.50) {
        // 侧壁 + 竖向抹面纹理
        const theta = Math.random() * Math.PI * 2;
        const u = Math.random();
        const rr = R * (0.995 + (Math.random() - 0.5) * 0.014);
        x = Math.cos(theta) * rr;
        z = Math.sin(theta) * rr;
        y = yBase + u * h;

        const stripe = 0.5 + 0.5 * Math.sin(theta * 14);
        const shade = 0.85 + 0.15 * stripe;
        const vLight = L.light - 0.05 + u * 0.08;
        const [r, g, b] = hslToRgb(L.hue, L.sat, vLight * shade);
        cr = r; cg = g; cb = b;
        size = 0.012 + Math.random() * 0.011;
        alpha = 0.30 + Math.random() * 0.22;
      } else if (roll < 0.72) {
        // 顶面
        const theta = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random()) * R;
        x = Math.cos(theta) * rr;
        z = Math.sin(theta) * rr;
        y = yBase + h + (Math.random() - 0.5) * 0.012;

        const radial = 1 - rr / R;
        const [r, g, b] = hslToRgb(
          L.hue, L.sat * 0.72,
          Math.min(0.88, L.light + 0.08 + radial * 0.10)
        );
        cr = r; cg = g; cb = b;
        size = 0.012 + Math.random() * 0.010;
        alpha = 0.32 + Math.random() * 0.20;
      } else if (roll < 0.86) {
        // 边缘奶油滴落
        const theta = Math.random() * Math.PI * 2;
        const wave = Math.pow(Math.abs(Math.sin(theta * 7 + layerIdx * 1.9)), 0.8);
        const rr = R + 0.018;
        x = Math.cos(theta) * rr;
        z = Math.sin(theta) * rr;
        y = yBase + h - wave * 0.12 - Math.random() * 0.02;

        const [r, g, b] = hslToRgb(
          L.creamHue, L.creamSat, L.creamLight - wave * 0.06
        );
        cr = r; cg = g; cb = b;
        size = 0.012 + Math.random() * 0.009;
        alpha = 0.40 + Math.random() * 0.20;
      } else {
        // 顶面边缘金边 / 银边
        const theta = Math.random() * Math.PI * 2;
        const rr = R + 0.028;
        x = Math.cos(theta) * rr;
        z = Math.sin(theta) * rr;
        y = yBase + h + (Math.random() - 0.5) * 0.02;

        const [r, g, b] = hslToRgb(L.rimHue, L.rimSat, L.rimLight);
        cr = r; cg = g; cb = b;
        size = 0.016 + Math.random() * 0.012;
        alpha = 0.45 + Math.random() * 0.25;
      }

      particles.push({
        layer: layerIdx,
        x, y, z,
        r: cr, g: cg, b: cb,
        size, alpha,
        seed: Math.random()
      });
    }
  });

  /* ---------------- 2. 装饰工具 ---------------- */

  function addSphereDeco(cx, cy, cz, radius, count, hue, sat, light,
                         sizeMin, sizeMax, alphaBase, spawnP, kind, yScale = 1) {
    for (let i = 0; i < count; i++) {
      const phi = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const rr = radius * (0.82 + 0.18 * Math.random());
      const sx = Math.sin(phi) * Math.cos(theta) * rr;
      const sy = Math.cos(phi) * rr * yScale;
      const sz = Math.sin(phi) * Math.sin(theta) * rr;

      const shade = 0.72 + 0.28 * (Math.cos(phi) * 0.5 + 0.5);
      const [r, g, b] = hslToRgb(
        hue, sat, Math.min(0.92, light * (0.8 + 0.2 * shade))
      );

      decos.push({
        spawnP, kind,
        x: cx + sx,
        y: cy + sy,
        z: cz + sz,
        r, g, b,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        alpha: alphaBase * (0.7 + 0.3 * Math.random()),
        seed: Math.random()
      });
    }
  }

  /* ---------------- 3. 装饰：底层 ---------------- */

  // 底部珍珠裙边（金白交替）
  for (let i = 0; i < 40; i++) {
    const ang = (i / 40) * Math.PI * 2;
    const rr = LAYERS[0].r + 0.05;
    const isGold = i % 2 === 0;
    addSphereDeco(
      Math.cos(ang) * rr, LAYERS[0].yBase + 0.015, Math.sin(ang) * rr,
      0.036, 7,
      isGold ? 0.11 : 0.12,
      isGold ? 0.65 : 0.16,
      isGold ? 0.64 : 0.86,
      0.012, 0.02, 0.55,
      LAYER_SPAWN[0] + 0.02, 0
    );
  }

  // 侧面金箔（底层 + 中层）
  for (let i = 0; i < 150; i++) {
    const layerIdx = i % 2;
    const L = LAYERS[layerIdx];
    const theta = Math.random() * Math.PI * 2;
    const u2 = Math.random();
    const rr = L.r + 0.022;
    decos.push({
      spawnP: LAYER_SPAWN[layerIdx] + 0.04,
      kind: 0,
      x: Math.cos(theta) * rr,
      y: L.yBase + u2 * L.h,
      z: Math.sin(theta) * rr,
      r: 1.05, g: 0.88, b: 0.52,
      size: 0.016 + Math.random() * 0.016,
      alpha: 0.50 + Math.random() * 0.25,
      seed: Math.random()
    });
  }

  /* ---------------- 4. 装饰：中层 ---------------- */

  // 顶部银珍珠串
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    const rr = LAYERS[1].r + 0.02;
    addSphereDeco(
      Math.cos(ang) * rr, LAYERS[1].yBase + LAYERS[1].h + 0.012, Math.sin(ang) * rr,
      0.032, 7,
      0.60, 0.12, 0.88,
      0.012, 0.02, 0.55,
      LAYER_SPAWN[1] + 0.02, 0
    );
  }

  // 奶油花边
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2 + 0.09;
    const rr = LAYERS[1].r - 0.07;
    addSphereDeco(
      Math.cos(ang) * rr, LAYERS[1].yBase + LAYERS[1].h + 0.018, Math.sin(ang) * rr,
      0.045, 6,
      LAYERS[1].creamHue, LAYERS[1].creamSat, LAYERS[1].creamLight,
      0.012, 0.018, 0.40,
      LAYER_SPAWN[1] + 0.03, 0
    );
  }

  /* ---------------- 5. 装饰：顶层 ---------------- */

  // 奶油圈
  for (let i = 0; i < 30; i++) {
    const ang = (i / 30) * Math.PI * 2;
    const rr = LAYERS[2].r - 0.07;
    addSphereDeco(
      Math.cos(ang) * rr, topY + 0.02, Math.sin(ang) * rr,
      0.05, 7,
      0.10, 0.14, 0.88,
      0.012, 0.02, 0.42,
      DECOR_SPAWN, 0
    );
  }

  // 草莓 4 个（椭球 + 绿蒂）
  const berryAngles = [0.5, 2.0, 3.6, 5.2];
  for (const a of berryAngles) {
    const rr = 0.40;
    const bx = Math.cos(a) * rr;
    const bz = Math.sin(a) * rr;
    addSphereDeco(
      bx, topY + 0.085, bz,
      0.085, 70,
      0.98, 0.72, 0.52,
      0.012, 0.022, 0.55,
      DECOR_SPAWN + 0.01, 0, 1.25
    );
    for (let i = 0; i < 8; i++) {
      const la = Math.random() * Math.PI * 2;
      const lr = 0.03 * Math.sqrt(Math.random());
      decos.push({
        spawnP: DECOR_SPAWN + 0.03,
        kind: 0,
        x: bx + Math.cos(la) * lr,
        y: topY + 0.085 + 0.105 + (Math.random() - 0.5) * 0.01,
        z: bz + Math.sin(la) * lr,
        r: 0.32, g: 0.52, b: 0.28,
        size: 0.014 + Math.random() * 0.01,
        alpha: 0.55,
        seed: Math.random()
      });
    }
  }

  // 蓝莓 4 个
  const berry2Angles = [1.25, 2.85, 4.45, 5.95];
  for (const a of berry2Angles) {
    const rr = 0.48;
    addSphereDeco(
      Math.cos(a) * rr, topY + 0.06, Math.sin(a) * rr,
      0.06, 55,
      0.66, 0.52, 0.38,
      0.012, 0.02, 0.55,
      DECOR_SPAWN + 0.02, 0
    );
  }

  // 金球 3 个
  const goldAngles = [0.95, 3.05, 5.5];
  for (const a of goldAngles) {
    const rr = 0.33;
    addSphereDeco(
      Math.cos(a) * rr, topY + 0.05, Math.sin(a) * rr,
      0.05, 45,
      0.11, 0.62, 0.66,
      0.012, 0.02, 0.55,
      DECOR_SPAWN + 0.015, 0
    );
  }

  /* ---------------- 6. 蜡烛与火焰 ---------------- */

  function addCandle(px, pz, height, spawnP) {
    for (let i = 0; i < 46; i++) {
      const theta = Math.random() * Math.PI * 2;
      const rr = 0.024 * Math.sqrt(Math.random());
      const y = topY + Math.random() * height;
      const stripe = Math.sin(y * 36) > 0;
      const [r, g, b] = stripe
        ? hslToRgb(0.95, 0.38, 0.72)
        : hslToRgb(0.10, 0.18, 0.86);
      decos.push({
        spawnP, kind: 0,
        x: px + Math.cos(theta) * rr,
        y,
        z: pz + Math.sin(theta) * rr,
        r, g, b,
        size: 0.014 + Math.random() * 0.010,
        alpha: 0.52,
        seed: Math.random()
      });
    }

    for (let i = 0; i < 34; i++) {
      const hf = Math.random();
      const theta = Math.random() * Math.PI * 2;
      const rr = 0.038 * (1 - hf * 0.55) * Math.sqrt(Math.random());
      const y = topY + height + 0.02 + hf * 0.15;
      const [r, g, b] = hslToRgb(0.09 + hf * 0.04, 0.85, 0.60 + hf * 0.22);
      decos.push({
        spawnP: spawnP + 0.03,
        kind: 1,
        x: px + Math.cos(theta) * rr,
        y,
        z: pz + Math.sin(theta) * rr,
        r: r * 1.2, g: g * 1.12, b: b * 0.95,
        size: 0.016 + Math.random() * 0.016,
        alpha: 0.62,
        seed: Math.random()
      });
    }
  }

  // 中央高蜡烛
  addCandle(0, 0, 0.42, DECOR_SPAWN);
  // 周围 4 根
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    addCandle(Math.cos(a) * 0.20, Math.sin(a) * 0.20, 0.26, DECOR_SPAWN + 0.01);
  }

  /* ---------------- 7. 顶部金星 ---------------- */

  const starY = topY + 0.42 + 0.30;
  for (let i = 0; i < 70; i++) {
    const arm = i % 4;
    const t = Math.random();
    const len = 0.14 * t;
    const ang = arm * Math.PI / 2;
    const spread = (1 - t) * 0.02;
    decos.push({
      spawnP: DECOR_SPAWN + 0.07,
      kind: 0,
      x: Math.cos(ang) * len + (Math.random() - 0.5) * spread,
      y: starY + Math.sin(ang) * len + (Math.random() - 0.5) * spread,
      z: (Math.random() - 0.5) * 0.04,
      r: 1.25, g: 1.08, b: 0.66,
      size: 0.016 + Math.random() * 0.014,
      alpha: 0.75,
      seed: Math.random()
    });
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const r2 = 0.03 * Math.sqrt(Math.random());
    decos.push({
      spawnP: DECOR_SPAWN + 0.07,
      kind: 0,
      x: Math.cos(a) * r2,
      y: starY + Math.sin(a) * r2,
      z: (Math.random() - 0.5) * 0.03,
      r: 1.4, g: 1.25, b: 0.8,
      size: 0.02 + Math.random() * 0.014,
      alpha: 0.85,
      seed: Math.random()
    });
  }

  /* ---------------- 8. 漂浮星尘 ---------------- */

  for (let i = 0; i < 180; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 1.5 + Math.random() * 1.6;
    const y = -1.9 + Math.random() * 3.4;
    const hue = Math.random();
    const [r, g, b] = hslToRgb(hue, 0.65, 0.60);
    dust.push({
      x: Math.cos(ang) * rad,
      y,
      z: Math.sin(ang) * rad,
      r, g, b,
      size: 0.013 + Math.random() * 0.015,
      alpha: 0.25 + Math.random() * 0.35,
      seed: Math.random(),
      speed: 0.4 + Math.random() * 0.8
    });
  }

  /* ---------------- 缓冲 ---------------- */

  const MAX_BEAM = 40;
  const MAX_RING = 3 * 130;
  const TOTAL = particles.length + decos.length + dust.length + MAX_BEAM + MAX_RING;

  const data = new Float32Array(TOTAL * 8);
  const buffer = renderer.createBuffer();

  return {
    draw(now, state, viewProj, pointScale) {
      if (state.stage !== 'cake' && state.stage !== 'done') return;

      const p = state.cakeProgress || 0;
      const tSec = now * 0.001;

      let offset = 0;
      function push(x, y, z, size, r, g, b, a) {
        data[offset++] = x;
        data[offset++] = y;
        data[offset++] = z;
        data[offset++] = size;
        data[offset++] = r;
        data[offset++] = g;
        data[offset++] = b;
        data[offset++] = a;
      }

      /* ---------- 1. 蛋糕主体 ---------- */

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const spawnP = LAYER_SPAWN[pt.layer];
        const dt = p - spawnP;
        if (dt <= 0) continue;

        const t = Math.min(1, dt / 0.055);
        const e = easeOut(t);

        const scale = 1 + (1 - e) * 0.14;
        const x = pt.x * scale;
        const z = pt.z * scale;
        const y = pt.y - (1 - e) * 0.06;

        const sparkle = (1 - e) * 0.65;
        let r = pt.r * (1 - sparkle) + 1.0 * sparkle;
        let g = pt.g * (1 - sparkle) + 0.95 * sparkle;
        let b = pt.b * (1 - sparkle) + 0.82 * sparkle;

        const breath = 0.90 + 0.10 * Math.sin(tSec * 2.4 + pt.seed * 25);
        r *= breath; g *= breath; b *= breath;

        const alpha = pt.alpha * e * (0.85 + 0.15 * Math.sin(tSec * 3.0 + pt.seed * 30));
        push(x, y, z, pt.size, r, g, b, alpha);
      }

      /* ---------- 2. 装饰 ---------- */

      for (let i = 0; i < decos.length; i++) {
        const d = decos[i];
        const dt = p - d.spawnP;
        if (dt <= 0) continue;

        const t = Math.min(1, dt / 0.05);
        const e = easeOut(t);

        let x = d.x, y = d.y, z = d.z;
        let r = d.r, g = d.g, b = d.b;
        let alpha = d.alpha * e;
        let size = d.size;

        if (d.kind === 1) {
          const flick = 0.75 + 0.25 * Math.sin(tSec * 11 + d.seed * 40);
          x += Math.sin(tSec * 6 + d.seed * 20) * 0.012;
          z += Math.cos(tSec * 5 + d.seed * 18) * 0.012;
          alpha *= flick;
          r *= 1.15 * flick;
          g *= 1.10 * flick;
          b *= 0.98 * flick;
        } else {
          y -= (1 - e) * 0.08;
          size *= 0.75 + 0.25 * e;
          const breath = 0.92 + 0.08 * Math.sin(tSec * 2.8 + d.seed * 28);
          r *= breath; g *= breath; b *= breath;
        }

        push(x, y, z, size, r, g, b, alpha);
      }

      /* ---------- 3. 星尘 ---------- */

      const dustAppear = smoothstep(0, 0.15, p);
      for (let i = 0; i < dust.length; i++) {
        const s = dust[i];
        const y = s.y + Math.sin(tSec * s.speed + s.seed * 20) * 0.12;
        const x = s.x + Math.cos(tSec * s.speed * 0.7 + s.seed * 15) * 0.06;
        const tw = 0.55 + 0.45 * Math.sin(tSec * 2.5 + s.seed * 30);
        push(x, y, s.z, s.size, s.r, s.g, s.b, s.alpha * tw * dustAppear);
      }

      /* ---------- 4. 白色光球 + 拖尾光带 ---------- */

      const u = Math.min(1, p / ROT_END);
      const beamFade = 1 - smoothstep(0.67, 0.75, p);

      if (u > 0 && beamFade > 0.01) {
        const angle = u * Math.PI * 2 * 3;
        const v = u * 3;
        const curLayer = Math.min(2, Math.floor(v));
        const frac = Math.min(1, v - curLayer);
        const nextLayer = Math.min(2, curLayer + 1);

        let tt = 0;
        if (frac > 0.84 && curLayer < 2) {
          tt = (frac - 0.84) / 0.16;
          tt = tt * tt * (3 - 2 * tt);
        }

        const rA = LAYERS[curLayer].r + 0.17;
        const rB = LAYERS[nextLayer].r + 0.17;
        const yA = LAYERS[curLayer].yBase + LAYERS[curLayer].h * 0.55;
        const yB = LAYERS[nextLayer].yBase + LAYERS[nextLayer].h * 0.55;

        const beamR = rA + (rB - rA) * tt;
        const beamY = yA + (yB - yA) * tt;

        const bx = Math.cos(angle) * beamR;
        const bz = Math.sin(angle) * beamR;
        const pulse = 0.92 + 0.08 * Math.sin(tSec * 12);

        // 光晕三层 + 核心
        push(bx, beamY, bz, 0.44 * pulse, 1.30, 1.26, 1.12, 0.16 * beamFade);
        push(bx, beamY, bz, 0.31 * pulse, 1.45, 1.40, 1.25, 0.30 * beamFade);
        push(bx, beamY, bz, 0.23 * pulse, 1.65, 1.60, 1.42, 0.55 * beamFade);
        push(bx, beamY, bz, 0.16 * pulse, 2.15, 2.10, 1.95, 1.00 * beamFade);

        // 粗拖尾 30 点
        const TRAIL = 30;
        for (let k = 1; k <= TRAIL; k++) {
          const kk = 1 - k / (TRAIL + 1);
          const lagAng = angle - k * 0.058;
          const tx = Math.cos(lagAng) * beamR;
          const tz = Math.sin(lagAng) * beamR;
          const ty = beamY + Math.sin(k * 0.5 + tSec * 5) * 0.008 * kk;
          push(
            tx, ty, tz,
            0.13 * kk * kk + 0.012,
            1.75 * kk + 0.15,
            1.70 * kk + 0.15,
            1.52 * kk + 0.15,
            kk * kk * 0.85 * beamFade
          );
        }
      }

      /* ---------- 5. 每层出现时的白金闪光环 ---------- */

      for (let layerIdx = 0; layerIdx < 3; layerIdx++) {
        const spawnP = LAYER_SPAWN[layerIdx];
        const dt = p - spawnP;
        if (dt < 0 || dt > 0.075) continue;

        const bt = dt / 0.075;
        const L = LAYERS[layerIdx];
        const ringR = L.r * (0.94 + bt * 0.40);
        const ringY = L.yBase + L.h;
        const ringAlpha = (1 - bt) * 0.85;
        const RING_N = 120;

        for (let i = 0; i < RING_N; i++) {
          const ang = (i / RING_N) * Math.PI * 2;
          const rr = ringR + (Math.random() - 0.5) * 0.03;
          const x = Math.cos(ang) * rr;
          const z = Math.sin(ang) * rr;
          const y = ringY + (Math.random() - 0.5) * 0.03 + bt * 0.09;
          push(
            x, y, z,
            0.028 + Math.random() * 0.016,
            1.55, 1.45, 1.18,
            ringAlpha * (0.65 + 0.35 * Math.random())
          );
        }
      }

      const count = offset / 8;
      if (count === 0) return;

      renderer.upload(buffer, data.subarray(0, offset));
      renderer.drawBuffer(buffer, count, viewProj, pointScale, 1.0);
    }
  };
}