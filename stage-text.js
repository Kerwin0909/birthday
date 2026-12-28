function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

export function createTextStage(renderer) {
  const overlay = document.createElement('canvas');
  overlay.style.position = 'fixed';
  overlay.style.left = '0';
  overlay.style.top = '0';
  overlay.style.width = '100vw';
  overlay.style.height = '100vh';
  overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = '110';
  document.body.appendChild(overlay);

  const ctx = overlay.getContext('2d');

  const TEXT = 'Happy Birthday';
  const SUBTEXT = '生日快乐';
  const TEXT_CENTER_X = 0.0;
  const TEXT_CENTER_Y = 0.60;
  const TEXT_HEIGHT = 0.26;
  const SCAN_SOFTNESS = 0.020;
  // 竖屏时文字更宽，保证手机上也能看清
  let widthFrac = 0.52;
  function updateLayout() {
    widthFrac = window.innerWidth < window.innerHeight ? 0.84 : 0.52;
  }

  const REVEAL_SPLIT = 0.62;

  let W = 0, H = 0, DPR = 1;
  let renderKey = '';
  let textImageData = null;
  let tw = 0, th = 0;
  let textCanvas = null;
  let tmpCanvas = null;
  let tmpCtx = null;
  let workImage = null;
  let colMult = null;

  /* ---------------- 环绕文字的金色微粒 ---------------- */

  const MOTES = 28;
  const motes = [];
  for (let i = 0; i < MOTES; i++) {
    motes.push({
      x: 0.06 + Math.random() * 0.88,
      y: Math.random(),
      speed: 0.05 + Math.random() * 0.09,
      phase: Math.random() * Math.PI * 2,
      size: 0.8 + Math.random() * 1.6,
      alpha: 0.35 + Math.random() * 0.45
    });
  }

  function resize() {
    DPR = window.devicePixelRatio || 1;
    W = Math.floor(window.innerWidth * DPR);
    H = Math.floor(window.innerHeight * DPR);
    updateLayout();
    if (overlay.width !== W || overlay.height !== H) {
      overlay.width = W;
      overlay.height = H;
    }
  }

  function renderBuffer() {
    tw = Math.max(1, Math.floor(widthFrac * window.innerWidth * DPR));
    th = Math.max(1, Math.floor(TEXT_HEIGHT * window.innerHeight * DPR));

    const off = document.createElement('canvas');
    off.width = tw;
    off.height = th;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.clearRect(0, 0, tw, th);

    const fontSize = Math.min(tw * 0.102, th * 0.42);
    const mainY = th * 0.44;
    o.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
    o.textAlign = 'center';
    o.textBaseline = 'middle';

    o.shadowColor = 'rgba(255, 205, 110, 0.95)';
    o.shadowBlur = fontSize * 0.48;

    const g = o.createLinearGradient(0, mainY - fontSize * 0.5, 0, mainY + fontSize * 0.5);
    g.addColorStop(0, '#fffef5');
    g.addColorStop(0.4, '#ffe9a8');
    g.addColorStop(1, '#ffc85c');

    o.fillStyle = g;
    o.fillText(TEXT, tw / 2, mainY);

    o.shadowBlur = fontSize * 0.22;
    o.fillStyle = 'rgba(255, 255, 255, 0.55)';
    o.fillText(TEXT, tw / 2, mainY);

    // 副标题：生日快乐
    const subSize = Math.min(tw * 0.05, th * 0.17);
    const subY = th * 0.86;
    try {
      o.letterSpacing = `${(subSize * 0.42).toFixed(1)}px`;
    } catch (e) { /* 旧浏览器忽略 */ }
    o.font = `600 ${subSize}px "Songti SC", "STSong", "Noto Serif SC", "SimSun", Georgia, serif`;
    o.shadowColor = 'rgba(255, 190, 90, 0.9)';
    o.shadowBlur = subSize * 0.55;
    const g2 = o.createLinearGradient(0, subY - subSize * 0.5, 0, subY + subSize * 0.5);
    g2.addColorStop(0, '#fff8e2');
    g2.addColorStop(0.5, '#ffe0a0');
    g2.addColorStop(1, '#ffbe70');
    o.fillStyle = g2;
    o.fillText(SUBTEXT, tw / 2 - subSize * 0.21, subY);
    o.shadowBlur = 0;
    try {
      o.letterSpacing = '0px';
    } catch (e) { /* ignore */ }

    textImageData = o.getImageData(0, 0, tw, th);
    textCanvas = off;

    tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = tw;
    tmpCanvas.height = th;
    tmpCtx = tmpCanvas.getContext('2d');
    workImage = tmpCtx.createImageData(tw, th);
    colMult = new Float32Array(tw);
  }

  function getRect(state) {
    let cy = TEXT_CENTER_Y;
    let sc = 1;

    if (state.stage === 'cake' || state.stage === 'wish') {
      const p = state.stage === 'wish' ? 1 : (state.cakeProgress || 0);
      const mv = smoothstep(0, 0.12, p);
      cy = TEXT_CENTER_Y + (0.80 - TEXT_CENTER_Y) * mv;
      sc = 1 - 0.20 * mv;
    }

    const w = widthFrac * W * sc;
    const h = TEXT_HEIGHT * H * sc;
    const left = W * 0.5 + TEXT_CENTER_X * W * 0.5 - w / 2;
    const top = H * 0.5 - cy * H * 0.5 - h / 2;
    return { left, top, w, h };
  }

  function drawMotes(rect, tSec) {
    const { left, top, w, h } = rect;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const u = (m.y - tSec * m.speed + 1) % 1;
      const yy = top + h * (1 - u);
      const xx = left + w * m.x + Math.sin(tSec * 0.9 + m.phase) * w * 0.012;
      const a = Math.sin(u * Math.PI) * 0.55 * m.alpha;
      if (a <= 0.004) continue;
      ctx.fillStyle = `rgba(255,226,160,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(xx, yy, m.size * DPR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSettled(rect, tSec) {
    const { left, top, w, h } = rect;

    ctx.drawImage(textCanvas, left, top, w, h);

    // 呼吸的暖光
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.10 + 0.07 * Math.sin(tSec * 1.8);
    ctx.drawImage(textCanvas, left, top, w, h);
    ctx.restore();

    // 循环扫过文字的高光
    const sweep = ((tSec * 0.28) % 1.7) - 0.35;
    if (sweep > -0.25 && sweep < 1.25) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      const cx = left + sweep * w;
      const bw = w * 0.15;
      const sg = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,250,228,0.42)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(cx - bw, top, bw * 2, h);
      ctx.restore();
    }

    drawMotes(rect, tSec);
  }

  function drawReveal(rect, p, tSec) {
    const { left, top, w, h } = rect;
    const revealP = Math.min(1, p / REVEAL_SPLIT);
    const ease = easeInOut(revealP);
    const scanMin = -widthFrac / 2 - 0.03;
    const scanMax = widthFrac / 2 + 0.03;
    const scanX = scanMin + ease * (scanMax - scanMin);

    // 按列擦出文字
    const src = textImageData.data;
    const dst = workImage.data;
    dst.set(src);

    for (let px = 0; px < tw; px++) {
      const worldX = TEXT_CENTER_X + (px / tw - 0.5) * widthFrac;
      const r = smoothstep(scanX - SCAN_SOFTNESS, scanX + SCAN_SOFTNESS, worldX);
      colMult[px] = 1 - r;
    }

    for (let px = 0; px < tw; px++) {
      const mult = colMult[px];
      if (mult >= 0.999) continue;
      if (mult <= 0.001) {
        for (let py = 0; py < th; py++) dst[(py * tw + px) * 4 + 3] = 0;
      } else {
        for (let py = 0; py < th; py++) {
          const i = (py * tw + px) * 4 + 3;
          dst[i] = Math.floor(dst[i] * mult);
        }
      }
    }

    tmpCtx.putImageData(workImage, 0, 0);
    ctx.drawImage(tmpCanvas, left, top, w, h);

    // 扫描边缘的金色光带
    const edgeA = Math.min(1, revealP / 0.08) * (1 - smoothstep(0.93, 1.0, revealP));
    if (edgeA > 0.01) {
      const edgeX = left + ((scanX - TEXT_CENTER_X) / widthFrac + 0.5) * w;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const bw = w * 0.07;
      const eg = ctx.createLinearGradient(edgeX - bw, 0, edgeX + bw, 0);
      eg.addColorStop(0, 'rgba(255,220,150,0)');
      eg.addColorStop(0.5, `rgba(255,240,195,${(0.70 * edgeA).toFixed(3)})`);
      eg.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = eg;
      ctx.fillRect(edgeX - bw, top - h * 0.10, bw * 2, h * 1.20);

      // 边缘迸出的细小星点
      for (let i = 0; i < 12; i++) {
        const s = Math.sin(i * 91.7 + Math.floor(tSec * 14) * 3.3) * 43758.5;
        const r1 = s - Math.floor(s);
        const s2 = Math.sin(i * 37.1 + 12.0) * 2718.2;
        const r2 = s2 - Math.floor(s2);
        const sy = top + h * (0.18 + r2 * 0.64);
        const sx = edgeX + (r1 - 0.5) * w * 0.05;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(tSec * 9 + i * 1.7));
        ctx.fillStyle = `rgba(255,236,185,${(0.8 * edgeA * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (1.0 + r1 * 1.8) * DPR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function draw(now, state) {
    resize();
    ctx.clearRect(0, 0, W, H);

    if (state.stage !== 'text' && state.stage !== 'cake' && state.stage !== 'wish') return;

    const key = `${window.innerWidth}x${window.innerHeight}@${DPR}`;
    updateLayout();
    if (!textImageData || key !== renderKey) {
      renderKey = key;
      renderBuffer();
    }

    const tSec = now * 0.001;
    const rect = getRect(state);

    if (state.stage === 'cake' || state.stage === 'wish') {
      drawSettled(rect, tSec);
      return;
    }

    const p = state.textProgress;
    if (p < REVEAL_SPLIT) {
      drawReveal(rect, p, tSec);
    } else {
      drawSettled(rect, tSec);
    }
  }

  return { draw };
}
