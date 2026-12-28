import { createCake3dStage } from './cake3d.js';

export const CAKE_DURATION = 8.0;
export const LAYER_SPAWN = [0.05, 0.10, 0.15];
export const CANDLE_SPAWN = 0.21;
export const IGNITE_START = 0.36;
export const NUMBER_START = 0.36;
export const CAKE_BLOW_READY = 0.62;

// 蛋糕在屏幕上的布局（供浮岛、特效层等定位对齐使用）
export function computeCakeLayout(W, H) {
  const S = Math.min(W * 0.46, H * 0.50) / 300;
  const cx = W * 0.5;
  const bottomY = H * 0.86;
  const tiers = [];
  const defs = [
    { hw: 150, h: 86 },
    { hw: 110, h: 78 },
    { hw: 74, h: 68 }
  ];

  for (let i = 0; i < 3; i++) {
    const hw = defs[i].hw * S;
    const ry = hw * 0.27;
    const yBot = i === 0 ? bottomY - ry : tiers[i - 1].yTop + 3 * S;
    const yTop = yBot - defs[i].h * S;
    tiers.push({ x: cx, hw, ry, yTop, yBot, spawn: LAYER_SPAWN[i], idx: i });
  }

  const topTier = tiers[2];
  const numSize = 64 * S;
  const baseY = topTier.yTop + 4 * S;
  const numXs = [cx - 27 * S, cx + 27 * S];
  const numbers = numXs.map((x, i) => ({ x, baseY, text: i === 0 ? '2' : '0' }));
  const flames = numXs.map((x) => ({ x, y: baseY - numSize * 0.78 }));

  return {
    S,
    cx,
    bottomY,
    tiers,
    numbers,
    flames,
    numSize,
    topY: topTier.yTop,
    center: { x: cx, y: (topTier.yTop + bottomY) * 0.5 }
  };
}

// 3D 蛋糕（WebGL 真实光照渲染，实现在 cake3d.js）
export function createCakeStage() {
  return createCake3dStage();
}
