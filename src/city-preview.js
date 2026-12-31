import { PNG } from 'pngjs';
import { materials as sharedMaterials } from './build-engine.js';

// Shared-material parallel projection preview with terrain shadows, AO, and shape awareness.
// Uses the exact same SchemCityMaterials lookup as BurnStudio UI and worker.
export function cityPreview(
  w,
  { width = 1000, height = 760, yaw = 0.48, pitch = 0.65, span = w.N * 1.39, target = [0, 5, 0], matResolver = sharedMaterials } = {}
) {
  const { get, palette, r, N } = w;
  const basePal = w.basePalette || palette.map((s) => String(s).replace(/^minecraft:/, '').split('[')[0]);
  const propsPal = w.propsPalette || null;
  const img = new PNG({ width, height }),
    buf = img.data;
  const scale = width / span,
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    h = Math.cos(pitch),
    v = Math.sin(pitch);
  const depth = new Float32Array(width * height).fill(-Infinity);
  const top = new Int16Array(N * N).fill(-32);
  w.each((x, y, z) => {
    const k = (z + r) * N + x + r;
    if (y > top[k]) top[k] = y;
  });
  const dir = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ];
  const ux = [c * scale, 0, -s * scale],
    uy = [s * v * scale, -h * scale, c * v * scale],
    uz = [s * h, v, c * h];
  const faces = [];
  for (let d = 0; d < 3; d++) {
    if (Math.abs(uz[d]) < 1e-5) continue;
    const a = (d + 1) % 3,
      b = (d + 2) % 3,
      sign = Math.sign(uz[d]),
      det = ux[a] * uy[b] - ux[b] * uy[a];
    faces.push({
      d,
      sign,
      normal: dir[d].map((n) => n * sign),
      dx: ux[d] * (sign > 0),
      dy: uy[d] * (sign > 0),
      dz: uz[d] * (sign > 0),
      l: Math.min(0, ux[a]) + Math.min(0, ux[b]),
      t: Math.min(0, uy[a]) + Math.min(0, uy[b]),
      width: Math.abs(ux[a]) + Math.abs(ux[b]),
      height: Math.abs(uy[a]) + Math.abs(uy[b]),
      u: uy[b] / det,
      f: -ux[b] / det,
      j: -uy[a] / det,
      k: ux[a] / det,
      za: uz[a],
      zb: uz[b]
    });
  }
  const colorCache = new Map();
  const faceColor = (code, d, sign) => {
    const ck = (code << 3) | (d << 1) | (sign > 0 ? 1 : 0);
    let col = colorCache.get(ck);
    if (col !== undefined) return col;
    const id = basePal[code] || 'air';
    const props = propsPal ? propsPal[code] : {};
    col = matResolver ? matResolver.colorInt(id, d, props, sign) : w.colors[code] || 0xd946ef;
    colorCache.set(ck, col);
    return col;
  };
  const isSolidNeighbor = (x, y, z) => {
    const nc = get(x, y, z);
    if (!nc) return false;
    const nid = basePal[nc];
    if (nid === 'water' || nid === 'glass' || nid.includes('stained_glass') || nid === 'nether_portal') return false;
    return matResolver ? matResolver.isOpaqueFull(nid) : true;
  };

  w.each((x, y, z, code) => {
    const X = x - target[0],
      Y = y - target[1],
      Z = z - target[2];
    const px = width / 2 + X * ux[0] + Z * ux[2],
      py = height / 2 + X * uy[0] + Y * uy[1] + Z * uy[2];
    if (px < -scale * 3 || px > width + scale * 3 || py < -scale * 3 || py > height + scale * 3) return;
    const pz = X * uz[0] + Y * uz[1] + Z * uz[2];
    const id = basePal[code];
    const lit = matResolver ? matResolver.isEmissive(id) || id === 'gold_block' : /light|glowstone|lantern|gold_block/.test(id);
    const isFluid = id === 'water' || id === 'lava';
    const isGlass = id === 'glass' || id.includes('stained_glass') || id === 'nether_portal';
    let light = 0;
    for (const a of faces) {
      const [i, j, k] = a.normal;
      if (!isFluid && !isGlass && isSolidNeighbor(x + i, y + j, z + k)) continue;
      if ((isFluid || isGlass) && basePal[get(x + i, y + j, z + k)] === id) continue;
      if (!light) {
        light = 1 + ((((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 63) / 63 - 0.5) * 0.095;
        for (let n = 1; n < 32 && x - n >= -r && z + n * 0.5 < r; n++)
          if (top[(z + r + (n >> 1)) * N + x + r] > y + n * 0.8) {
            light *= 0.74;
            break;
          }
      }
      const color = faceColor(code, a.d, a.sign);
      const X0 = px + a.dx,
        Y0 = py + a.dy;
      let shade = lit ? 1.13 : light * [i > 0 ? 0.68 : 0.91, 1.08, k > 0 ? 0.93 : 0.69][a.d];
      if (!lit && get(x + i, y + j + 1, z + k)) shade *= 0.84;
      const red = Math.min(255, ((color >> 16) & 255) * shade),
        green = Math.min(255, ((color >> 8) & 255) * shade),
        blue = Math.min(255, (color & 255) * shade + (1 - shade) * 24);
      for (let b = Math.max(0, Math.ceil(Y0 + a.t)); b <= Math.min(height - 1, Y0 + a.t + a.height); b++)
        for (let q = Math.max(0, Math.ceil(X0 + a.l)); q <= Math.min(width - 1, X0 + a.l + a.width); q++) {
          const U = (q - X0) * a.u + (b - Y0) * a.f,
            V = (q - X0) * a.j + (b - Y0) * a.k;
          if (U < -0.00001 || V < -0.00001 || U > 1.00001 || V > 1.00001) continue;
          const n = b * width + q,
            D = pz + a.dz + U * a.za + V * a.zb;
          if (depth[n] > D) continue;
          if (isFluid && id === 'water' && buf[n * 4 + 3] === 255) {
            buf[n * 4] = buf[n * 4] * 0.35 + red * 0.65;
            buf[n * 4 + 1] = buf[n * 4 + 1] * 0.35 + green * 0.65;
            buf[n * 4 + 2] = buf[n * 4 + 2] * 0.35 + blue * 0.65;
            depth[n] = D;
            continue;
          }
          depth[n] = D;
          buf[n * 4] = red;
          buf[n * 4 + 1] = green;
          buf[n * 4 + 2] = blue;
          buf[n * 4 + 3] = 255;
        }
    }
  });
  for (let i = 0; i < depth.length; i++)
    if (!buf[4 * i + 3]) {
      const t = i / depth.length;
      buf.set([171 + 61 * t, 204 + 34 * t, 230 + 12 * t, 255], i * 4);
    }
  return PNG.sync.write(img);
}
