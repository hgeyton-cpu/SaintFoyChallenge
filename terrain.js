// Saint Foy Challenge v2: the base picture of the mountain.
// Drawn once from a height field, so the look is original art, not a copy of the published map.
(function (ns) {
  "use strict";
  const W = 1600, H = 1239;

  function hash(i, j) {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y);
    const fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) {
    return noise(x, y) * 0.6 + noise(x * 2.1 + 7.3, y * 2.1 - 3.1) * 0.3 + noise(x * 4.3 - 11, y * 4.3 + 5) * 0.1;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const BASE = 1560;
  // [x, y, summit height in metres, spread in map pixels]
  const PEAKS = [
    [710, 52, 2930, 170], [1262, 186, 2640, 150], [1402, 150, 2650, 115], [392, 232, 2425, 140],
    [150, 300, 2300, 170], [960, 230, 2380, 140], [560, 170, 2520, 110], [1140, 110, 2740, 130],
    [1500, 420, 2280, 170], [30, 640, 2000, 150]
  ];

  function height(x, y) {
    let h = BASE + (H - y) * 0.12;
    for (let k = 0; k < PEAKS.length; k++) {
      const p = PEAKS[k], dx = x - p[0], dy = y - p[1];
      h += (p[2] - BASE) * Math.exp(-(dx * dx + dy * dy) / (2 * p[3] * p[3]));
    }
    const vx = x - 1080, vy = y - 1100;
    h -= 70 * Math.exp(-(vx * vx + vy * vy) / 80000);
    return h + (fbm(x / 120, y / 120) - 0.5) * 320 + (noise(x / 36 + 17, y / 36 - 9) - 0.5) * 60;
  }

  function smoothPath(ctx, pts) {
    const n = pts.length;
    ctx.beginPath();
    ctx.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  }

  function renderTerrain(canvas) {
    const ctx = canvas.getContext("2d");
    const hg = new Float32Array(W * H);
    const fw = new Float32Array(W * H); // forest weight, 0..1
    const br = new Float32Array(W * H); // light level, for shading the trees
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hg[y * W + x] = height(x, y);

    const img = ctx.createImageData(W, H), d = img.data;
    const K = 0.22, Lx = -0.593, Ly = -0.593, Lz = 0.544; // sun from the north-west
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const xl = x > 0 ? i - 1 : i, xr = x < W - 1 ? i + 1 : i;
      const yu = y > 0 ? i - W : i, yd = y < H - 1 ? i + W : i;
      const gx = (hg[xr] - hg[xl]) * 0.5, gy = (hg[yd] - hg[yu]) * 0.5;
      const slope = Math.sqrt(gx * gx + gy * gy);
      const nx = -gx * K, ny = -gy * K, nl = Math.sqrt(nx * nx + ny * ny + 1);
      const dot = (nx * Lx + ny * Ly + Lz) / nl;
      const h = hg[i];
      const f = (1 - smooth(2010, 2190, h)) * (0.35 + 0.65 * smooth(0.3, 0.62, fbm(x / 240 + 40, y / 240 + 12))) * (slope < 4.2 ? 1 : 0.4);
      const rk = smooth(1.6, 3.0, slope) * smooth(1950, 2200, h);
      let r = 246 + (38 - 246) * f, g = 250 + (86 - 250) * f, b = 255 + (74 - 255) * f;
      r += (120 - r) * rk; g += (116 - g) * rk; b += (110 - b) * rk;
      const k = clamp(0.9 + (dot - 0.544) * 2.2, 0.42, 1.25);
      const sh = clamp(1 - k, 0, 0.6) * (1 - f) * (1 - rk); // blue cast in the snow shadows
      const o = i * 4;
      d[o] = r * k - sh * 25;
      d[o + 1] = g * k - sh * 5;
      d[o + 2] = b * k + sh * 40;
      d[o + 3] = 255;
      fw[i] = f;
      br[i] = k;
    }
    ctx.putImageData(img, 0, 0);

    // Trees: small dark triangles, thickest where the forest weight is high.
    const rnd = rng(20261229);
    const dark = new Path2D(), light = new Path2D();
    for (let y = 2; y < H - 2; y += 4) for (let x = 2; x < W - 2; x += 4) {
      const i = y * W + x, f = fw[i];
      if (f < 0.45 || rnd() > f * 0.8) continue;
      const s = 3 + rnd() * 2.6;
      const px = x + (rnd() - 0.5) * 3, py = y + (rnd() - 0.5) * 3;
      const p = br[i] > 0.85 ? light : dark;
      p.moveTo(px, py - s * 1.3);
      p.lineTo(px - s * 0.8, py + s * 0.5);
      p.lineTo(px + s * 0.8, py + s * 0.5);
      p.closePath();
    }
    ctx.fillStyle = "#0f2e2a"; ctx.fill(dark);
    ctx.fillStyle = "#3b7a6a"; ctx.fill(light);

    // Tan ungroomed areas.
    for (const z of ns.TAN) {
      smoothPath(ctx, z);
      ctx.fillStyle = "rgba(231,188,124,0.96)"; ctx.fill();
      ctx.strokeStyle = "rgba(160,108,48,0.85)"; ctx.lineWidth = 2; ctx.stroke();
    }

    // Villages: little chalets in clusters.
    const VIL = [[1090, 1045, 115, 70], [800, 1070, 60, 26], [1215, 1000, 55, 22]];
    for (const v of VIL) for (let k = 0; k < v[3]; k++) {
      const a = rnd() * Math.PI * 2, m = Math.sqrt(rnd()) * v[2];
      const x = Math.round(v[0] + Math.cos(a) * m * 1.6), y = Math.round(v[1] + Math.sin(a) * m * 0.7);
      const w = 5 + rnd() * 3, hh = 4 + rnd() * 2;
      ctx.fillStyle = "#f3efe7"; ctx.fillRect(x, y, w, hh);
      ctx.fillStyle = rnd() < 0.5 ? "#3f3a3c" : "#6b4a3e"; ctx.fillRect(x - 1, y - 2, w + 2, 2.5);
    }
  }

  ns.renderTerrain = renderTerrain;
  ns.heightAt = height;
})(window.SF = window.SF || {});
