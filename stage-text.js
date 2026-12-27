export function createTextStage(renderer) {
  const overlay = document.createElement('canvas');
  overlay.style.position = 'fixed';
  overlay.style.left = '0';
  overlay.style.top = '0';
  overlay.style.width = '100vw';
  overlay.style.height = '100vh';
  overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = '10';
  document.body.appendChild(overlay);

  const ctx = overlay.getContext('2d');

  const TEXT = 'Happy Birthday';
  const TEXT_CENTER_X = 0.0;
  const TEXT_CENTER_Y = 0.62;
  const TEXT_WIDTH = 0.46;
  const TEXT_HEIGHT = 0.11;
  const SCAN_SOFTNESS = 0.015;
  const TEXT_SCAN_MIN = -TEXT_WIDTH / 2 - 0.02;
  const TEXT_SCAN_MAX = TEXT_WIDTH / 2 + 0.02;

  let W = 0, H = 0, DPR = 1;
  let textImageData = null, tw = 0, th = 0;
  let textBufferCanvas = null;

  function smoothstep(a, b, x) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function resize() {
    DPR = window.devicePixelRatio || 1;
    W = Math.floor(window.innerWidth * DPR);
    H = Math.floor(window.innerHeight * DPR);
    if (overlay.width !== W || overlay.height !== H) {
      overlay.width = W;
      overlay.height = H;
    }
  }

  function renderBuffer() {
    tw = Math.max(1, Math.floor(TEXT_WIDTH * window.innerWidth * DPR));
    th = Math.max(1, Math.floor(TEXT_HEIGHT * window.innerHeight * DPR));

    const off = document.createElement('canvas');
    off.width = tw;
    off.height = th;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.clearRect(0, 0, tw, th);

    const fontSize = Math.min(tw * 0.095, th * 0.62);
    o.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
    o.textAlign = 'center';
    o.textBaseline = 'middle';

    o.shadowColor = 'rgba(255, 210, 120, 0.95)';
    o.shadowBlur = fontSize * 0.6;

    const g = o.createLinearGradient(0, th * 0.15, 0, th * 0.85);
    g.addColorStop(0, '#fffef5');
    g.addColorStop(0.4, '#ffe9a8');
    g.addColorStop(0.75, '#ffc85c');
    g.addColorStop(1, '#ff9f2e');

    o.fillStyle = g;
    o.fillText(TEXT, tw / 2, th / 2);

    o.shadowBlur = fontSize * 0.25;
    o.fillStyle = 'rgba(255, 255, 255, 0.55)';
    o.fillText(TEXT, tw / 2, th / 2);

    textImageData = o.getImageData(0, 0, tw, th);
    textBufferCanvas = off;
  }

  function draw(now, state) {
    resize();
    ctx.clearRect(0, 0, W, H);

    if (state.stage !== 'text' && state.stage !== 'cake' && state.stage !== 'done') return;
    if (!textImageData) renderBuffer();

    const screenW = TEXT_WIDTH * W;
    const screenH = TEXT_HEIGHT * H;
    const left = W * 0.5 + TEXT_CENTER_X * W * 0.5 - screenW / 2;
    const top = H * 0.5 - TEXT_CENTER_Y * H * 0.5 - screenH / 2;

    // 蛋糕和结束阶段：文字已经擦完，直接整张画
    if (state.stage === 'cake' || state.stage === 'done') {
      ctx.drawImage(textBufferCanvas, left, top, screenW, screenH);
      return;
    }

    const p = state.textProgress;
    const textT = Math.min(1, p / 0.85);
    const reveal = textT * textT * (3 - 2 * textT);

    const scanX = TEXT_SCAN_MIN + reveal * (TEXT_SCAN_MAX - TEXT_SCAN_MIN);

    const img = new ImageData(new Uint8ClampedArray(textImageData.data), tw, th);
    const d = img.data;

    for (let px = 0; px < tw; px++) {
      const worldX = TEXT_CENTER_X + (px / tw - 0.5) * TEXT_WIDTH;
      const r = smoothstep(scanX - SCAN_SOFTNESS, scanX + SCAN_SOFTNESS, worldX);
      const mult = 1 - r;
      if (mult <= 0.001) {
        for (let py = 0; py < th; py++) d[(py * tw + px) * 4 + 3] = 0;
      } else if (mult < 0.999) {
        for (let py = 0; py < th; py++) {
          const i = (py * tw + px) * 4 + 3;
          d[i] = Math.floor(d[i] * mult);
        }
      }
    }

    const tmp = document.createElement('canvas');
    tmp.width = tw;
    tmp.height = th;
    tmp.getContext('2d').putImageData(img, 0, 0);

    ctx.drawImage(tmp, left, top, screenW, screenH);
  }

  return { draw };
}