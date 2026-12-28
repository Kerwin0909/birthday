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
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/* ---------------- 四角星芒 ---------------- */

function drawSparkle(ctx, x, y, r, alpha, rot) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, `rgba(255,250,235,${Math.min(1, alpha).toFixed(3)})`);
  g.addColorStop(0.4, `rgba(255,225,170,${(alpha * 0.45).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,210,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.strokeStyle = `rgba(255,244,214,${(alpha * 0.85).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, r * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0);
  ctx.moveTo(0, -r * 1.6); ctx.lineTo(0, r * 1.6);
  ctx.stroke();
  ctx.restore();
}

function drawBow(ctx, x, y, u) {
  ctx.save();
  ctx.translate(x, y);
  const gold = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#fff4cc');
    g.addColorStop(0.45, '#ffd170');
    g.addColorStop(1, '#d9952f');
    return g;
  };
  // 两条飘带
  ctx.fillStyle = gold(-30 * u, 0, 30 * u, 40 * u);
  ctx.beginPath();
  ctx.moveTo(-6 * u, 4 * u);
  ctx.quadraticCurveTo(-34 * u, 26 * u, -42 * u, 52 * u);
  ctx.lineTo(-24 * u, 48 * u);
  ctx.quadraticCurveTo(-18 * u, 26 * u, 2 * u, 10 * u);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6 * u, 4 * u);
  ctx.quadraticCurveTo(34 * u, 26 * u, 42 * u, 52 * u);
  ctx.lineTo(24 * u, 48 * u);
  ctx.quadraticCurveTo(18 * u, 26 * u, -2 * u, 10 * u);
  ctx.closePath();
  ctx.fill();

  // 左右蝴蝶结环
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(dir * 30 * u, -8 * u);
    ctx.rotate(dir * 0.55);
    ctx.fillStyle = gold(-30 * u, -18 * u, 30 * u, 18 * u);
    ctx.beginPath();
    ctx.ellipse(0, 0, 32 * u, 18 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(170,100,30,0.35)';
    ctx.beginPath();
    ctx.ellipse(dir * 6 * u, 1 * u, 14 * u, 7 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 中心结
  const kg = ctx.createRadialGradient(-4 * u, -5 * u, 0, 0, 0, 14 * u);
  kg.addColorStop(0, '#fff7d8');
  kg.addColorStop(0.5, '#ffd57a');
  kg.addColorStop(1, '#c9872c');
  ctx.fillStyle = kg;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14 * u, 12 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const BOX_W = 168, BOX_H = 128, LID_W = 194, LID_H = 42;

function drawBoxBody(ctx, cx, cy, u) {
  const w = BOX_W * u;
  const h = BOX_H * u;
  const r = 16 * u;
  const topY = cy - h / 2;

  // 盒子主体
  const bg = ctx.createLinearGradient(0, topY, 0, topY + h);
  bg.addColorStop(0, '#ffa6c2');
  bg.addColorStop(0.5, '#f0749e');
  bg.addColorStop(1, '#c94c78');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(cx - w / 2, topY, w, h, r) : ctx.rect(cx - w / 2, topY, w, h);
  ctx.fill();

  // 侧面暗部
  const side = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  side.addColorStop(0, 'rgba(255,255,255,0.14)');
  side.addColorStop(0.3, 'rgba(255,255,255,0)');
  side.addColorStop(0.75, 'rgba(90,20,50,0)');
  side.addColorStop(1, 'rgba(90,20,50,0.30)');
  ctx.fillStyle = side;
  ctx.fill();

  // 竖向金丝带
  const rbW = 26 * u;
  const rg = ctx.createLinearGradient(cx - rbW / 2, 0, cx + rbW / 2, 0);
  rg.addColorStop(0, '#e7a845');
  rg.addColorStop(0.3, '#fff0c2');
  rg.addColorStop(0.55, '#ffd170');
  rg.addColorStop(1, '#d6942f');
  ctx.fillStyle = rg;
  ctx.fillRect(cx - rbW / 2, topY, rbW, h);

  // 盒身高光
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.28, topY + h * 0.22, w * 0.12, h * 0.07, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

}

function drawLid(ctx, cx, cy, u) {
  const topY = cy - BOX_H * u / 2;
  const rbW = 26 * u;
  // 盒盖
  const lidW = LID_W * u;
  const lidH = LID_H * u;
  const lidY = topY - lidH + 6 * u;
  const lg = ctx.createLinearGradient(0, lidY, 0, lidY + lidH);
  lg.addColorStop(0, '#ffb3cd');
  lg.addColorStop(0.45, '#f585ab');
  lg.addColorStop(1, '#d2537f');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(cx - lidW / 2, lidY, lidW, lidH, 12 * u) : ctx.rect(cx - lidW / 2, lidY, lidW, lidH);
  ctx.fill();

  // 盖子丝带
  const lg2 = ctx.createLinearGradient(0, lidY, 0, lidY + lidH);
  lg2.addColorStop(0, '#fff0c2');
  lg2.addColorStop(0.55, '#ffd070');
  lg2.addColorStop(1, '#dd9c38');
  ctx.fillStyle = lg2;
  ctx.fillRect(cx - rbW / 2, lidY, rbW, lidH);

  // 盖子高光
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - lidW * 0.26, lidY + lidH * 0.30, lidW * 0.16, lidH * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 蝴蝶结
  drawBow(ctx, cx, lidY + 2 * u, u);
}

function drawGiftBox(ctx, cx, cy, u) {
  drawBoxBody(ctx, cx, cy, u);
  drawLid(ctx, cx, cy, u);
}

/* ---------------- 主模块 ---------------- */

export function createIntroStage() {
  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.left = '0';
  canvas.style.top = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '100';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const ui = document.createElement('div');
  ui.id = 'intro-ui';
  ui.innerHTML = '<div class="intro-hint">轻触屏幕，拆开礼物</div>';
  document.body.appendChild(ui);

  let W = 1, H = 1, DPR = 1;
  let openRequested = false;
  let openAt = null;
  let openedFlag = false;
  let uiShown = false;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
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

  function setUi(show) {
    if (show === uiShown) return;
    uiShown = show;
    ui.style.opacity = show ? '1' : '0';
    if (show) ui.style.display = 'block';
  }

  function draw(now, state) {
    resize();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (state.stage !== 'intro') {
      setUi(false);
      openRequested = false;
      openAt = null;
      openedFlag = false;
      return;
    }

    if (!openedFlag) setUi(true);

    const tSec = now * 0.001;
    const u = Math.min(W * 0.48, H * 0.40) / 168;
    const cx = W * 0.5;
    let cy = H * 0.52 + Math.sin(tSec * 1.5) * 8 * u;

    let openT = -1;
    if (openRequested) {
      if (openAt === null) openAt = now;
      openT = (now - openAt) / 1000;
      if (openT > 0.9) openedFlag = true;
      // 打开前蓄力抖动
      if (openT < 0.28) {
        const k = openT / 0.28;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(Math.sin(openT * 70) * 0.055 * k);
        ctx.translate(Math.sin(openT * 55) * 7 * u * k - cx, -cy);
      }
    }

    /* 背后的暖光 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.85 + 0.15 * Math.sin(tSec * 2.0);
    const glowR = 360 * u;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    g.addColorStop(0, `rgba(255,190,130,${(0.20 * pulse).toFixed(3)})`);
    g.addColorStop(0.4, `rgba(255,120,170,${(0.10 * pulse).toFixed(3)})`);
    g.addColorStop(1, 'rgba(120,80,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - glowR, cy - glowR, glowR * 2, glowR * 2);
    ctx.restore();

    /* 地面阴影 */
    ctx.save();
    const shR = 150 * u;
    const sh = ctx.createRadialGradient(cx, cy + 120 * u, 0, cx, cy + 120 * u, shR);
    sh.addColorStop(0, 'rgba(0,0,0,0.5)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 122 * u, shR, 26 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* 环绕的小星芒 */
    const orbitN = 9;
    for (let i = 0; i < orbitN; i++) {
      const a = tSec * (0.35 + (i % 3) * 0.12) + i * 2.2;
      const rx = (150 + hash(i * 3.1) * 60) * u;
      const ry = (95 + hash(i * 7.7) * 50) * u;
      const sx = cx + Math.cos(a) * rx;
      const sy = cy - 10 * u + Math.sin(a) * ry;
      const tw = 0.5 + 0.5 * Math.sin(tSec * (1.8 + hash(i) * 1.5) + i * 2.1);
      drawSparkle(ctx, sx, sy, (9 + hash(i * 5.3) * 10) * u * (0.7 + 0.5 * tw), 0.35 + 0.45 * tw, tSec * 0.4 + i);
    }

    /* 礼物盒 */
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(tSec * 0.9) * 0.02);
    ctx.translate(-cx, -cy);

    // 盒身在打开瞬间轻微下压
    if (openT >= 0.28) {
      const lt = openT - 0.28;
      const squash = 1 - 0.05 * Math.max(0, 1 - lt * 5);
      ctx.translate(cx, cy + 60 * u);
      ctx.scale(1, squash);
      ctx.translate(-cx, -(cy + 60 * u));
    }
    drawBoxBody(ctx, cx, cy, u);

    // 盒盖（静止 / 飞出）
    if (openT >= 0.28) {
      const lt = openT - 0.28;
      const lift = easeOut(Math.min(1, lt / 0.55));
      const lidY = -lift * 240 * u - lt * 140 * u;
      const lidX = Math.sin(lt * 4.5) * 46 * u;
      ctx.save();
      ctx.translate(cx + lidX, cy + lidY);
      ctx.rotate(lt * 3.2);
      ctx.translate(-cx, -cy);
      drawLid(ctx, cx, cy, u);
      ctx.restore();
    } else {
      drawLid(ctx, cx, cy, u);
    }
    ctx.restore();

    /* 打开瞬间：光柱 + 扩散环 + 星爆 */
    if (openT >= 0.24) {
      const bt = clamp01((openT - 0.24) / 0.66);
      const fade = Math.pow(1 - bt, 1.3);
      const e = easeOut(bt);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 光柱
      const beamW = (1 - bt * 0.55) * 150 * u;
      const beamH = H * (0.35 + e * 0.55);
      const baseY = cy - 44 * u;
      const bg2 = ctx.createLinearGradient(0, baseY, 0, baseY - beamH);
      bg2.addColorStop(0, `rgba(255,244,214,${(0.75 * fade).toFixed(3)})`);
      bg2.addColorStop(0.4, `rgba(255,214,150,${(0.34 * fade).toFixed(3)})`);
      bg2.addColorStop(1, 'rgba(255,200,130,0)');
      ctx.fillStyle = bg2;
      ctx.beginPath();
      ctx.moveTo(cx - beamW * 0.55, baseY);
      ctx.lineTo(cx - beamW * 1.25, baseY - beamH);
      ctx.lineTo(cx + beamW * 1.25, baseY - beamH);
      ctx.lineTo(cx + beamW * 0.55, baseY);
      ctx.closePath();
      ctx.fill();

      // 中心闪光
      const cg = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, 260 * u * (0.5 + e));
      cg.addColorStop(0, `rgba(255,252,238,${(0.9 * fade).toFixed(3)})`);
      cg.addColorStop(0.35, `rgba(255,220,150,${(0.4 * fade).toFixed(3)})`);
      cg.addColorStop(1, 'rgba(255,200,130,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, baseY, 260 * u * (0.5 + e), 0, Math.PI * 2);
      ctx.fill();

      // 扩散环
      ctx.strokeStyle = `rgba(255,232,180,${(0.7 * fade).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, 5 * u * (1 - bt * 0.6));
      ctx.beginPath();
      ctx.ellipse(cx, baseY, (60 + e * 420) * u, (60 + e * 420) * u * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 星爆
      const N = 22;
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * Math.PI * 2 + hash(i * 3.3) * 0.5;
        const dist = (60 + hash(i * 7.1) * 230) * u * e;
        const x = cx + Math.cos(ang) * dist;
        const y = baseY + Math.sin(ang) * dist * 0.85;
        const size = (7 + hash(i * 2.7) * 12) * u * (1 - bt * 0.3);
        drawSparkle(ctx, x, y, size, fade * 0.95, ang + bt * 2);
      }
      ctx.restore();
    }

    if (openT >= 0 && openT < 0.28) ctx.restore();
  }

  return {
    draw,
    open() {
      if (openRequested) return;
      openRequested = true;
      openAt = null;
      setUi(false);
    },
    get opened() {
      return openedFlag;
    }
  };
}
