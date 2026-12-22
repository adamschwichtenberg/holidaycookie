// Finished cookies for the menu, piped in advance by this same simulation and packed into small
// images: red = icing height, green = colour. Unpacked straight into the height field.
import { COLORS, rgbOf } from './design.js';
import { pack } from './sim.js';

export const H_MAX = 0.24;
const N = 768;
const cache = new Map();
export async function loadFinished(id) {
  const src = window.BAKED?.finished?.[id];
  if (!src) return null;
  if (cache.has(id)) return cache.get(id);
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, N, N).data,
    ids = Object.keys(COLORS),
    pal = ids.map((k) => pack(...rgbOf(COLORS[k][1])) >>> 0);
  let h = new Float32Array(N * N),
    o = new Float32Array(N * N);
  const color = new Uint32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    h[i] = (d[i * 4] / 255) * H_MAX;
    const g = Math.round(d[i * 4 + 1] / 6);
    if (g) color[i] = pal[g - 1];
  }
  // 8-bit steps would show as contour lines on a glossy flood: relax only step-sized differences
  const lim = (H_MAX / 255) * 1.6;
  for (let k = 0; k < 14; k++) {
    o.set(h);
    for (let y = 1; y < N - 1; y++)
      for (let i = y * N + 1, e = y * N + N - 1; i < e; i++) {
        const v = h[i];
        if (v === 0) continue;
        let s = 0,
          w;
        ((w = h[i - 1] - v), w < lim && w > -lim && (s += w));
        ((w = h[i + 1] - v), w < lim && w > -lim && (s += w));
        ((w = h[i - N] - v), w < lim && w > -lim && (s += w));
        ((w = h[i + N] - v), w < lim && w > -lim && (s += w));
        o[i] = v + s * 0.22;
      }
    [h, o] = [o, h];
  }
  const r = { height: h, color };
  cache.set(id, r);
  return r;
}
