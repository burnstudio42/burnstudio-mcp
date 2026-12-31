import { PNG } from 'pngjs';

// Project the app's original textured quads using a per-pixel depth buffer.
export function preview({ vertices: v }, atlas, clay, four = false) {
  const size = four ? 320 : 480;
  const w = four ? size * 2 : size;
  const image = new PNG({ width: w, height: w });
  const depth = new Float32Array(w * w).fill(-Infinity);
  for (let i = 0; i < w * w; i++) image.data.set([225, 232, 241, 255], i * 4);
  const views = four ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0.55];
  for (const [view, angle] of views.entries()) {
    const s = Math.sin(angle),
      c = Math.cos(angle),
      a = four ? 0 : 0.31;
    const project = (x, y, z) => {
      const d = s * x + c * z;
      return [c * x - s * z, d * Math.sin(a) - y * Math.cos(a), d * Math.cos(a) + y * Math.sin(a)];
    };
    const faces = [];
    let radius = 0.01;
    for (let i = 0; i < v.length; i += 54) {
      const normal = project(v[i + 3], v[i + 4], v[i + 5]);
      if (normal[2] < 1e-6) continue;
      const pts = [i, i + 9, i + 45].map((j) => project(v[j], v[j + 1], v[j + 2]));
      for (const j of [i, i + 9, i + 18, i + 45]) {
        const [x, y] = project(v[j], v[j + 1], v[j + 2]);
        radius = Math.max(radius, Math.abs(x), Math.abs(y));
      }
      faces.push({ i, pts, light: 0.79 + 0.19 * normal[2] - 0.16 * normal[0] - 0.24 * normal[1] });
    }
    const scale = (size * 0.44) / radius;
    for (const { i, pts, light } of faces) {
      const [[x, y, z], [bx, by, bz], [cx, cy, cz]] = pts;
      const ox = ((view % 2) + 0.5) * size + x * scale,
        oy = (Math.floor(view / 2) + 0.5) * size + y * scale;
      const ux = (bx - x) * scale,
        uy = (by - y) * scale,
        vx = (cx - x) * scale,
        vy = (cy - y) * scale;
      const det = ux * vy - uy * vx;
      if (Math.abs(det) < 1e-7) continue;
      const minX = Math.floor(ox + Math.min(0, ux) + Math.min(0, vx)),
        maxX = ox + Math.max(0, ux) + Math.max(0, vx);
      const minY = Math.floor(oy + Math.min(0, uy) + Math.min(0, vy)),
        maxY = oy + Math.max(0, uy) + Math.max(0, vy);
      for (let py = minY; py < maxY; py++)
        for (let px = minX; px < maxX; px++) {
          const dx = px + 0.5 - ox,
            dy = py + 0.5 - oy;
          const u = (dx * vy - dy * vx) / det,
            t = (dy * ux - dx * uy) / det;
          if (u < 0 || u >= 1 || t < 0 || t >= 1) continue;
          const idx = py * w + px,
            d = z + u * (bz - z) + t * (cz - z);
          if (d <= depth[idx]) continue;
          const tx = Math.floor(v[i + 6] + (v[i + 15] - v[i + 6]) * u),
            ty = Math.floor(v[i + 7] + (v[i + 52] - v[i + 7]) * t);
          const src = (ty * atlas.width + tx) * 4;
          if (!clay && !atlas.data[src + 3]) continue;
          depth[idx] = d;
          for (let k = 0; k < 3; k++)
            image.data[idx * 4 + k] = Math.min(
              255,
              Math.round((clay ? 176 + k * 6 : atlas.data[src + k]) * light)
            );
        }
    }
  }
  return PNG.sync.write(image);
}
