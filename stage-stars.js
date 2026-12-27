export function createStarsStage(renderer) {
  const COUNT = 700;
  const data = new Float32Array(COUNT * 8);
  const seeds = new Float32Array(COUNT);

  for (let i = 0; i < COUNT; i++) {
    const x = (Math.random() - 0.5) * 26;
    const y = (Math.random() - 0.5) * 16;
    const z = -6 - Math.random() * 10;
    data[i * 8 + 0] = x;
    data[i * 8 + 1] = y;
    data[i * 8 + 2] = z;
    data[i * 8 + 3] = 0.06 + Math.random() * 0.10;
    const t = Math.random();
    data[i * 8 + 4] = 0.65 + t * 0.35;
    data[i * 8 + 5] = 0.78 + t * 0.22;
    data[i * 8 + 6] = 1.0;
    data[i * 8 + 7] = 0.25 + Math.random() * 0.45;
    seeds[i] = Math.random();
  }

  const buffer = renderer.createBuffer();
  renderer.upload(buffer, data);

  return {
    draw(now, state, viewProj, pointScale) {
      for (let i = 0; i < COUNT; i++) {
        const tw = 0.6 + 0.4 * Math.sin(now * 0.0025 + seeds[i] * 20);
        data[i * 8 + 7] = (0.25 + 0.35 * tw);
      }
      renderer.upload(buffer, data);
      renderer.drawBuffer(buffer, COUNT, viewProj, pointScale, 1.0);
    }
  };
}