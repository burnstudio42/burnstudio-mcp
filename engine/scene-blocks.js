/* Full Minecraft Java block catalog, model geometry compiler, and atlas builder. */
(function () {
  'use strict';

  const size = 16;
  const maxBlocks = 2048;
  const cellLimit = 64;
  const defaultAreaRadius = 12;
  const scriptUrl = typeof document === 'undefined' ? null : document.currentScript.src;

  function buildKeywords(id, en, ru) {
    const extra = [];
    if (id.endsWith('_slab')) extra.push('полублок', 'полублоки', 'плита');
    if (id.endsWith('_fence_gate')) extra.push('калитка', 'ворота', 'забор');
    if (id.endsWith('_fence')) extra.push('забор', 'изгородь');
    if (id.endsWith('_wall')) extra.push('ограда', 'стена', 'забор');
    if (id.endsWith('_stairs')) extra.push('ступеньки', 'лестница', 'ступени');
    if (id.endsWith('_door')) extra.push('дверь', 'двери');
    if (id.endsWith('_trapdoor')) extra.push('люк');
    if (id.endsWith('_carpet')) extra.push('ковёр', 'ковер');
    if (id.endsWith('_button')) extra.push('кнопка');
    if (id.endsWith('_pressure_plate')) extra.push('плита', 'нажимная');
    if (id.includes('torch')) extra.push('факел');
    if (id.includes('lantern')) extra.push('фонарь');
    if (id.includes('glass')) extra.push('стекло', 'панель');
    if (id.includes('leaves')) extra.push('листва', 'листья');
    return `${id} ${en} ${ru} ${extra.join(' ')}`.toLowerCase().replaceAll('ё', 'е');
  }

  function classify(id, parts) {
    if (id.endsWith('_slab')) return 'slab';
    if (id.endsWith('_stairs')) return 'stairs';
    if (id.endsWith('_fence_gate') || id.endsWith('_fence') || id.endsWith('_wall') || id === 'iron_bars') return 'fence';
    if (id.endsWith('_door') || id.endsWith('_trapdoor') || id.endsWith('_button') || id.endsWith('_pressure_plate')) return 'door';
    const isFullCube = parts.length === 1 && parts[0].elems.length <= 2 && parts[0].elems.every(el =>
      !el.rot &&
      el.from[0] === 0 && el.from[1] === 0 && el.from[2] === 0 &&
      el.to[0] === 16 && el.to[1] === 16 && el.to[2] === 16
    );
    return isFullCube ? 'full' : 'decor';
  }

  const ids = new Set();
  const validId = id => typeof id === 'string' && (ids.size ? ids.has(id) : /^[a-z0-9_]+$/.test(id));
  const cellOrigin = ([x, y, z]) => [x * size, y * size, z * size];
  const centerBase = cell => cellOrigin(cell).map((value, i) => value + (i === 1 ? 0 : size / 2));
  const validCell = (cell, radius = cellLimit) => Array.isArray(cell) && cell.length === 3 && cell.every((n, i) =>
    Number.isInteger(n) && n >= -cellLimit && n <= cellLimit && (i === 1 || (n >= -radius && n <= radius))
  );
  const sameCell = (a, b) => a.every((value, i) => value === b[i]);

  function loadImage(url) {
    const encoded = url.slice('data:image/png;base64,'.length);
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(encoded)
      : Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    return createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  }

  function rotatePoint(p, origin, axis, angleDeg, rescale) {
    if (!angleDeg) return p;
    const rad = angleDeg * Math.PI / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    let dx = p[0] - origin[0];
    let dy = p[1] - origin[1];
    let dz = p[2] - origin[2];
    let x = dx, y = dy, z = dz;
    if (axis === 0) {
      y = dy * c - dz * s;
      z = dy * s + dz * c;
      if (rescale) { const sc = 1 / Math.max(0.5, Math.abs(c)); y *= sc; z *= sc; }
    } else if (axis === 1) {
      x = dx * c + dz * s;
      z = -dx * s + dz * c;
      if (rescale) { const sc = 1 / Math.max(0.5, Math.abs(c)); x *= sc; z *= sc; }
    } else {
      x = dx * c - dy * s;
      y = dx * s + dy * c;
      if (rescale) { const sc = 1 / Math.max(0.5, Math.abs(c)); x *= sc; y *= sc; }
    }
    return [origin[0] + x, origin[1] + y, origin[2] + z];
  }

  function rotateVec(v, axis, angleDeg) {
    if (!angleDeg) return v;
    const rad = angleDeg * Math.PI / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const [dx, dy, dz] = v;
    if (axis === 0) return [dx, dy * c - dz * s, dy * s + dz * c];
    if (axis === 1) return [dx * c + dz * s, dy, -dx * s + dz * c];
    return [dx * c - dy * s, dx * s + dy * c, dz];
  }

  function faceCornersAndNormal(from, to, dir) {
    const [x1, y1, z1] = from;
    const [x2, y2, z2] = to;
    switch (dir) {
      case 0: return [[[x1, y2, z2], [x2, y2, z2], [x2, y1, z2], [x1, y1, z2]], [0, 0, 1]];  // south +Z
      case 1: return [[[x2, y2, z1], [x1, y2, z1], [x1, y1, z1], [x2, y1, z1]], [0, 0, -1]]; // north -Z
      case 2: return [[[x1, y2, z1], [x1, y2, z2], [x1, y1, z2], [x1, y1, z1]], [-1, 0, 0]]; // west -X
      case 3: return [[[x2, y2, z2], [x2, y2, z1], [x2, y1, z1], [x2, y1, z2]], [1, 0, 0]];  // east +X
      case 4: return [[[x1, y2, z1], [x2, y2, z1], [x2, y2, z2], [x1, y2, z2]], [0, 1, 0]];  // up +Y
      default: return [[[x1, y1, z2], [x2, y1, z2], [x2, y1, z1], [x1, y1, z1]], [0, -1, 0]]; // down -Y
    }
  }

  function compileModelPart(part, getTileCoords) {
    const quads = [];
    for (const el of part.elems) {
      for (const face of el.faces) {
        const tile = getTileCoords(face.tex, face.tint);
        if (!tile) continue;
        const [ax, ay, width] = tile;
        let [corners, normal] = faceCornersAndNormal(el.from, el.to, face.dir);
        if (el.rot) {
          const [ox, oy, oz, axis, angle, rescale] = el.rot;
          const origin = [ox, oy, oz];
          corners = corners.map(pt => rotatePoint(pt, origin, axis, angle, rescale > 0.5));
          normal = rotateVec(normal, axis, angle);
        }
        if (part.rx) {
          corners = corners.map(pt => rotatePoint(pt, [8, 8, 8], 0, -part.rx, false));
          normal = rotateVec(normal, 0, -part.rx);
        }
        if (part.ry) {
          corners = corners.map(pt => rotatePoint(pt, [8, 8, 8], 1, -part.ry, false));
          normal = rotateVec(normal, 1, -part.ry);
        }
        // Shift from Minecraft [0..16] to BurnStudio centerBase [-8..8, 0..16, -8..8]
        const localCorners = corners.map(([x, y, z]) => [x - 8, y, z - 8]);
        const [u1, v1, u2, v2] = face.uv.map(value => value * width / size);
        let texels = [
          [ax + u1, ay + v1],
          [ax + u2, ay + v1],
          [ax + u2, ay + v2],
          [ax + u1, ay + v2]
        ];
        const steps = ((face.rot || 0) / 90) & 3;
        if (steps === 1) texels = [texels[3], texels[0], texels[1], texels[2]];
        else if (steps === 2) texels = [texels[2], texels[3], texels[0], texels[1]];
        else if (steps === 3) texels = [texels[1], texels[2], texels[3], texels[0]];
        quads.push({ corners: localCorners, normal, texels });
      }
    }
    return quads;
  }

  // Orthographic inventory view. Sample the model UVs and depth-test each pixel
  // so cutouts, legs, and intersecting plant planes keep their silhouettes.
  function modelIcon(quads, texture, width) {
    const project = ([x, y, z]) => [(x - z) * 0.866, (x + z) * 0.25 - y * 0.866, (x + z) * 0.5 + y * 0.5];
    const projected = quads.map(q => q.corners.map(project));
    const points = projected.flat();
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
    const scale = (width - 2) / Math.max(xmax - xmin, ymax - ymin, 1);
    const output = new ImageData(width, width);
    const depth = new Float32Array(width * width).fill(-Infinity);
    projected.forEach((face, i) => {
      const points = face.map(([x, y, z]) => [(x - (xmin + xmax) / 2) * scale + width / 2,
        (y - (ymin + ymax) / 2) * scale + width / 2, z]);
      const [a, b, , d] = points;
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - a[0], vy = d[1] - a[1];
      const det = ux * vy - uy * vx;
      if (Math.abs(det) < 1e-6) return;
      const { texels: [t, u, , v], normal } = quads[i];
      const light = 0.8 + 0.18 * normal[1] + 0.08 * normal[2];
      const loX = Math.max(0, Math.floor(Math.min(...points.map(p => p[0]))));
      const hiX = Math.min(width, Math.ceil(Math.max(...points.map(p => p[0]))));
      const loY = Math.max(0, Math.floor(Math.min(...points.map(p => p[1]))));
      const hiY = Math.min(width, Math.ceil(Math.max(...points.map(p => p[1]))));
      for (let y = loY; y < hiY; y++) for (let x = loX; x < hiX; x++) {
        const dx = x + 0.5 - a[0], dy = y + 0.5 - a[1];
        const s = (dx * vy - dy * vx) / det, r = (ux * dy - uy * dx) / det;
        if (s < 0 || s >= 1 || r < 0 || r >= 1) continue;
        const z = a[2] + s * (b[2] - a[2]) + r * (d[2] - a[2]);
        const dst = y * width + x;
        if (z <= depth[dst]) continue;
        const tx = Math.floor(t[0] + (u[0] - t[0]) * s + (v[0] - t[0]) * r);
        const ty = Math.floor(t[1] + (u[1] - t[1]) * s + (v[1] - t[1]) * r);
        const src = (ty * texture.width + tx) * 4;
        if (texture.data[src + 3] < 64) continue;
        depth[dst] = z;
        for (let c = 0; c < 3; c++) output.data[dst * 4 + c] = texture.data[src + c] * light;
        output.data[dst * 4 + 3] = texture.data[src + 3];
      }
    });
    return output;
  }

  function modelBounds(quads, pixels) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let fbMinX = Infinity, fbMinY = Infinity, fbMinZ = Infinity;
    let fbMaxX = -Infinity, fbMaxY = -Infinity, fbMaxZ = -Infinity;
    let hasOpaque = false;
    let hasTransparent = false;

    const addPt = (x, y, z, solid) => {
      if (x < fbMinX) fbMinX = x; if (x > fbMaxX) fbMaxX = x;
      if (y < fbMinY) fbMinY = y; if (y > fbMaxY) fbMaxY = y;
      if (z < fbMinZ) fbMinZ = z; if (z > fbMaxZ) fbMaxZ = z;
      if (solid) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        hasOpaque = true;
      }
    };

    for (const q of quads) {
      const [c0, c1, , c3] = q.corners;
      for (const pt of q.corners) addPt(pt[0], pt[1], pt[2], false);
      if (!pixels) continue;

      const [t0, t1, t2, t3] = q.texels;
      const du0 = t1[0] - t0[0], du1 = t1[1] - t0[1];
      const dv0 = t3[0] - t0[0], dv1 = t3[1] - t0[1];
      const det = du0 * dv1 - du1 * dv0;
      if (Math.abs(det) < 1e-6) {
        for (const pt of q.corners) addPt(pt[0], pt[1], pt[2], true);
        continue;
      }
      const xMin = Math.max(0, Math.floor(Math.min(t0[0], t1[0], t2[0], t3[0])));
      const xMax = Math.min(pixels.width, Math.ceil(Math.max(t0[0], t1[0], t2[0], t3[0])));
      const yMin = Math.max(0, Math.floor(Math.min(t0[1], t1[1], t2[1], t3[1])));
      const yMax = Math.min(pixels.height, Math.ceil(Math.max(t0[1], t1[1], t2[1], t3[1])));

      let sMin = Infinity, sMax = -Infinity, rMin = Infinity, rMax = -Infinity;
      let qOpaque = false;
      for (let py = yMin; py < yMax; py++) {
        for (let px = xMin; px < xMax; px++) {
          const rx = px + 0.5 - t0[0], ry = py + 0.5 - t0[1];
          const s = (rx * dv1 - ry * dv0) / det;
          const r = (du0 * ry - du1 * rx) / det;
          if (s < -0.05 || s > 1.05 || r < -0.05 || r > 1.05) continue;
          const alpha = pixels.data[(py * pixels.width + px) * 4 + 3];
          if (alpha < 64) {
            hasTransparent = true;
            continue;
          }
          qOpaque = true;
          const cs = Math.min(1, Math.max(0, s));
          const cr = Math.min(1, Math.max(0, r));
          if (cs < sMin) sMin = cs; if (cs > sMax) sMax = cs;
          if (cr < rMin) rMin = cr; if (cr > rMax) rMax = cr;
        }
      }
      if (!qOpaque) continue;
      const stepS = 0.5 / Math.max(1, Math.hypot(du0, du1));
      const stepR = 0.5 / Math.max(1, Math.hypot(dv0, dv1));
      sMin = Math.max(0, sMin - stepS); sMax = Math.min(1, sMax + stepS);
      rMin = Math.max(0, rMin - stepR); rMax = Math.min(1, rMax + stepR);
      for (const [s, r] of [[sMin, rMin], [sMax, rMin], [sMax, rMax], [sMin, rMax]]) {
        const px = c0[0] + (c1[0] - c0[0]) * s + (c3[0] - c0[0]) * r;
        const py = c0[1] + (c1[1] - c0[1]) * s + (c3[1] - c0[1]) * r;
        const pz = c0[2] + (c1[2] - c0[2]) * s + (c3[2] - c0[2]) * r;
        addPt(px, py, pz, true);
      }
    }

    const bounds = hasOpaque ? [[minX, minY, minZ], [maxX, maxY, maxZ]] : [[fbMinX, fbMinY, fbMinZ], [fbMaxX, fbMaxY, fbMaxZ]];
    // Keep crops (e.g. crop.json y=-1) seated flush at y=0 instead of dipping underground
    if (bounds[0][1] < 0 && bounds[0][1] >= -1.5 && bounds[1][1] > 0) {
      bounds[0][1] = 0;
      if (bounds[1][1] < 2) bounds[1][1] = 2;
    }
    return { bounds, cutout: hasTransparent || !hasOpaque };
  }

  function customAtlas(id, label, image) {
    const { width, height } = image;
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height);
    const alpha = new Uint8Array(width * height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels.data[i * 4 + 3];
    const texels = [[0, 0], [width, 0], [width, height], [0, height]];
    const quads = Array.from({ length: 6 }, (_, dir) => {
      const [corners, normal] = faceCornersAndNormal([0, 0, 0], [size, size, size], dir);
      return { corners: corners.map(([x, y, z]) => [x - size / 2, y, z - size / 2]), normal, texels };
    });
    const def = { label, quads, bounds: [[-size / 2, 0, -size / 2], [size / 2, size, size / 2]],
      cutout: alpha.some(value => value < 64), connect: new Map() };
    return { image, alpha, defs: new Map([[id, def]]) };
  }

  async function load(source = null) {
    const invoke = window.__TAURI__?.core?.invoke;
    if (!invoke) throw new Error('Minecraft client access requires the desktop app');
    const bytes = await invoke('load_all_blocks', source ? { source } : {});
    const catalog = await new Promise((resolve, reject) => {
      const worker = new Worker(scriptUrl);
      function finish(callback, result) {
        worker.terminate();
        callback(result);
      }
      worker.onmessage = ({ data }) => {
        if (data.error) finish(reject, new Error(data.error));
        else finish(resolve, data);
      };
      worker.onerror = event => finish(reject, new Error(event.message || 'Block catalog worker failed'));
      worker.onmessageerror = () => finish(reject, new Error('Could not read the block catalog'));
      worker.postMessage(bytes, [bytes]);
    });
    ids.clear();
    for (const material of catalog.materials) ids.add(material.id);
    return catalog;
  }

  async function compileCatalog(bytes) {
    const data = JSON.parse(new TextDecoder().decode(bytes));
    const decoded = new Map(await Promise.all(
      Object.entries(data.textures).map(async ([name, url]) => {
        try {
          return [name, await loadImage(url)];
        } catch {
          return null;
        }
      })
    ).then(list => list.filter(Boolean)));

    // Collect every unique (texIdx, tint) tile referenced across all blocks.
    const tileOrder = [];
    const tileLookup = new Map();
    function ensureTile(texIdx, tint) {
      const name = data.texture_names[texIdx];
      if (!name || !decoded.has(name)) return -1;
      const isWater = name.includes('water');
      const key = `${texIdx}:${tint ? (isWater ? 2 : 1) : 0}`;
      if (tileLookup.has(key)) return tileLookup.get(key);
      const id = tileOrder.length;
      tileOrder.push({ name, tint, isWater });
      tileLookup.set(key, id);
      return id;
    }

    for (const block of data.blocks) {
      if (block.icon != null) ensureTile(block.icon, block.icon_tint);
      for (const p of [...block.parts, block.companion?.part, block.top].filter(Boolean)) {
        for (const el of p.elems) {
          for (const f of el.faces) ensureTile(f.tex, f.tint);
        }
      }
      for (const c of block.connect || []) {
        for (const el of c.part.elems) {
          for (const f of el.faces) ensureTile(f.tex, f.tint);
        }
      }
    }

    const atlasWidth = 2048;
    const maxAtlasHeight = 4096;
    let tileCap = 256;
    let tileCoords = [];
    let atlasHeight = 1;
    for (const cap of [256, 128, 64, 32, 16]) {
      tileCap = cap;
      let left = 0, top = 0, rowHeight = 0;
      tileCoords = tileOrder.map(({ name }) => {
        const img = decoded.get(name);
        const srcSize = Math.min(img.width, img.height);
        const width = Math.max(1, Math.min(srcSize, tileCap));
        if (left + width > atlasWidth) { left = 0; top += rowHeight; rowHeight = 0; }
        const tile = [left, top, width, srcSize];
        left += width;
        rowHeight = Math.max(rowHeight, width);
        return tile;
      });
      atlasHeight = Math.max(1, top + rowHeight);
      if (atlasHeight <= maxAtlasHeight) break;
    }
    const image = new OffscreenCanvas(atlasWidth, atlasHeight);
    const ctx = image.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const tintCanvas = new OffscreenCanvas(size, size);
    const tintCtx = tintCanvas.getContext('2d');
    tintCtx.imageSmoothingEnabled = false;

    tileOrder.forEach((entry, idx) => {
      const img = decoded.get(entry.name);
      const [ax, ay, crop, srcSize] = tileCoords[idx];
      if (entry.tint) {
        tintCanvas.width = tintCanvas.height = crop;
        tintCtx.globalCompositeOperation = 'source-over';
        tintCtx.drawImage(img, 0, 0, srcSize, srcSize, 0, 0, crop, crop);
        tintCtx.globalCompositeOperation = 'multiply';
        tintCtx.fillStyle = entry.isWater ? '#3f76e4' : '#91bd59';
        tintCtx.fillRect(0, 0, crop, crop);
        tintCtx.globalCompositeOperation = 'destination-in';
        tintCtx.drawImage(img, 0, 0, srcSize, srcSize, 0, 0, crop, crop);
        tintCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(tintCanvas, ax, ay);
      } else {
        ctx.drawImage(img, 0, 0, srcSize, srcSize, ax, ay, crop, crop);
      }
    });
    for (const texture of decoded.values()) texture.close?.();

    const getTileCoords = (texIdx, tint) => {
      const name = data.texture_names[texIdx];
      if (!name) return null;
      const isWater = name.includes('water');
      const idx = tileLookup.get(`${texIdx}:${tint ? (isWater ? 2 : 1) : 0}`);
      return idx >= 0 ? tileCoords[idx] : null;
    };

    const defs = new Map();
    const materials = [];
    const iconCols = Math.ceil(Math.sqrt(data.blocks.length));
    const iconRows = Math.ceil(data.blocks.length / iconCols);
    const iconSize = 32;
    const icons = new OffscreenCanvas(iconCols * iconSize, iconRows * iconSize);
    const iconCtx = icons.getContext('2d');
    iconCtx.imageSmoothingEnabled = false;
    const pixels = ctx.getImageData(0, 0, image.width, image.height);

    for (const block of data.blocks) {
      const quads = [];
      for (const p of block.parts) quads.push(...compileModelPart(p, getTileCoords));
      if (!quads.length) continue;

      const connect = new Map();
      for (const c of block.connect || []) {
        const cQuads = compileModelPart(c.part, getTileCoords);
        if (cQuads.length) connect.set(c.dir, { quads: cQuads, ...modelBounds(cQuads, pixels) });
      }

      const companion = block.companion && {
        offset: block.companion.offset,
        quads: compileModelPart(block.companion.part, getTileCoords)
      };
      if (companion) Object.assign(companion, modelBounds(companion.quads, pixels));
      const index = materials.length;
      const col = index % iconCols, row = Math.floor(index / iconCols);
      const icon = block.icon != null && getTileCoords(block.icon, block.icon_tint);
      if (icon) {
        iconCtx.drawImage(image, icon[0], icon[1], icon[2], icon[2], col * iconSize, row * iconSize, iconSize, iconSize);
      } else {
        const model = companion ? quads.concat(companion.quads.map(q => ({
          ...q, corners: q.corners.map(pt => pt.map((v, i) => v + companion.offset[i] * size))
        }))) : quads;
        iconCtx.putImageData(modelIcon(model, pixels, iconSize), col * iconSize, row * iconSize);
      }
      const ru = block.ru || block.name;
      const cat = classify(block.id, block.parts);
      const topQuads = block.top && compileModelPart(block.top, getTileCoords);
      const top = topQuads?.length ? { quads: topQuads, ...modelBounds(topQuads, pixels) } : null;
      defs.set(block.id, { quads, connect, companion, top, ...modelBounds(quads, pixels) });
      materials.push({
        id: block.id,
        en: block.name,
        ru,
        cat,
        search: buildKeywords(block.id, block.name, ru),
        col, row
      });
    }

    if (!materials.length) throw new Error('No complete block materials');

    return {
      version: data.version,
      image: image.transferToImageBitmap(),
      iconBitmap: icons.transferToImageBitmap(),
      iconSize, iconCols, iconRows,
      alpha: new Uint8Array(pixels.width * pixels.height).map((_, i) => pixels.data[i * 4 + 3]),
      materials,
      defs
    };
  }

  function rotateXZ([x, y, z], degrees) {
    const d = ((Number(degrees) || 0) % 360 + 360) % 360;
    if (d === 0) return [x, y, z];
    if (d === 90) return [-z, y, x];
    if (d === 180) return [-x, y, -z];
    if (d === 270) return [z, y, -x];
    const r = d * Math.PI / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return [x * c - z * s, y, x * s + z * c];
  }

  function footprint(block, defs) {
    const cells = [block.cell];
    const other = defs?.get(block.id)?.companion;
    if (other) cells.push(rotateXZ(other.offset, block.rot).map((v, i) => block.cell[i] + Math.round(v)));
    return cells;
  }

  function occupiedCells(blocks, defs) {
    // Older scenes could place a separate block where a missing half now goes.
    // Give each saved anchor precedence and fill only free companion cells.
    const occupied = new Map();
    for (const block of blocks) {
      if (!block.hidden) occupied.set(block.cell.join(), block);
    }
    for (const block of blocks) {
      if (block.hidden) continue;
      const other = footprint(block, defs)[1];
      if (other && validCell(other) && !occupied.has(other.join())) occupied.set(other.join(), block);
    }
    return occupied;
  }

  function intersection(ray, low, high) {
    let entry = -Infinity, exit = Infinity, entryFace, exitFace;
    for (let i = 0; i < 3; i++) {
      const origin = ray.origin[i], dir = ray.dir[i];
      if (Math.abs(dir) < 1e-8) {
        if (origin < low[i] || origin > high[i]) return null;
        continue;
      }
      const a = (low[i] - origin) / dir, b = (high[i] - origin) / dir;
      if (Math.min(a, b) > entry) { entry = Math.min(a, b); entryFace = [i, -Math.sign(dir)]; }
      if (Math.max(a, b) < exit) { exit = Math.max(a, b); exitFace = [i, Math.sign(dir)]; }
      if (exit < entry) return null;
    }
    if (exit < 0) return null;
    return entry >= 0 ? { distance: entry, face: entryFace } : { distance: exit, face: exitFace };
  }

  const neighborOffsets = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const defaultTransform = { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };

  function blockFrame(block, defs) {
    const { position, rotation, scale } = block.transform ?? defaultTransform;
    const companion = defs.get(block.id)?.companion;
    const offset = companion ? rotateXZ(companion.offset, block.rot) : [0, 0, 0];
    const center = block.cell.map((v, i) => (v + offset[i] / 2) * size + size / 2);
    const pivot = center.map((v, i) => v + position[i]);
    const orient = window.BurnStudioSceneRenderer.joint(rotation);
    const localAxes = axes.map(orient);
    const forward = p => orient(p.map((v, i) => v * scale[i]));
    const inverse = p => localAxes.map((axis, i) => axis.reduce((sum, v, j) => sum + v * p[j], 0) / scale[i]);
    return {
      pivot,
      localAxes,
      point: p => forward(p.map((v, i) => v - center[i])).map((v, i) => v + pivot[i]),
      normal: n => orient(n.map((v, i) => v / scale[i])),
      ray: ray => ({
        origin: inverse(ray.origin.map((v, i) => v - pivot[i])).map((v, i) => v + center[i]),
        dir: inverse(ray.dir)
      })
    };
  }

  function blockParts(block, defs, occupied) {
    const def = defs.get(block.id);
    if (!def) return [];
    const parts = footprint(block, defs).flatMap((cell, i) => {
      if (occupied.get(cell.join()) !== block) return [];
      const part = i ? def.companion : block.half === 'top' && def.top || def;
      const base = centerBase(block.cell);
      const offset = i ? rotateXZ(def.companion.offset, block.rot) : [0, 0, 0];
      const origin = base.map((value, axis) => value + offset[axis] * size);
      return [{ cell, origin, quads: part.quads, bounds: part.bounds, cutout: part.cutout, rot: block.rot }];
    });
    for (const [dir, part] of def.connect) {
      const neighbor = neighborOffsets[dir].map((value, i) => block.cell[i] + value);
      if (occupied.has(neighbor.join())) parts.push({ cell: block.cell, origin: centerBase(block.cell), ...part, rot: 0 });
    }
    return parts;
  }

  function rotatedBounds([min, max], rotation, origin) {
    const mid = min.map((v, i) => (v + max[i]) / 2);
    const half = min.map((v, i) => (max[i] - v) / 2);
    const center = rotateXZ(mid, rotation).map((v, i) => v + origin[i]);
    const x = rotateXZ([half[0], 0, 0], rotation);
    const z = rotateXZ([0, 0, half[2]], rotation);
    const extent = [Math.abs(x[0]) + Math.abs(z[0]), half[1], Math.abs(x[2]) + Math.abs(z[2])];
    return [center.map((v, i) => v - extent[i]), center.map((v, i) => v + extent[i])];
  }

  function faceHit(ray, quad, origin, rotation, atlas) {
    const normal = rotateXZ(quad.normal, rotation);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const denominator = dot(ray.dir, normal);
    if (Math.abs(denominator) < 1e-8) return null;
    const [a, b, , d] = quad.corners.map(point => rotateXZ(point, rotation));
    const relative = a.map((v, i) => v + origin[i] - ray.origin[i]);
    const distance = dot(relative, normal) / denominator;
    if (distance < 0) return null;
    const point = relative.map((v, i) => distance * ray.dir[i] - v);
    const u = b.map((v, i) => v - a[i]), v = d.map((value, i) => value - a[i]);
    const s = dot(point, u) / dot(u, u), t = dot(point, v) / dot(v, v);
    if (!(s >= 0 && s < 1 && t >= 0 && t < 1)) return null;
    const [p, q, , r] = quad.texels;
    const [x, y] = p.map((c, i) => Math.floor(c + (q[i] - c) * s + (r[i] - c) * t));
    if (atlas.alpha[y * atlas.image.width + x] < 64) return null;
    return { distance, normal: denominator < 0 ? normal : normal.map(v => -v) };
  }

  const occupiedMetaCache = new WeakMap();

  function getOccupiedMeta(occupied) {
    let meta = occupiedMetaCache.get(occupied);
    if (meta) return meta;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const offGrid = [];
    const offSeen = new Set();
    for (const [key, block] of occupied) {
      if (block.hidden) continue;
      if ((block.transform || block.rot % 90) && !offSeen.has(block)) {
        offSeen.add(block);
        offGrid.push(block);
        continue;
      }
      const c0 = key.indexOf(','), c1 = key.indexOf(',', c0 + 1);
      const x = Number(key.slice(0, c0));
      const y = Number(key.slice(c0 + 1, c1));
      const z = Number(key.slice(c1 + 1));
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    meta = { minX, maxX, minY, maxY, minZ, maxZ, offGrid };
    occupiedMetaCache.set(occupied, meta);
    return meta;
  }

  function targets(ray, blocks, atlas, { inFloor = false, floorY = 0, radius = cellLimit, floorMax = radius - 1, variants, occupied = occupiedCells(blocks, atlas.defs) } = {}) {
    const { defs } = atlas;
    let nearest;

    function testBlock(block) {
      if (block.hidden) return;
      const frame = block.transform && blockFrame(block, defs);
      const localRay = frame ? frame.ray(ray) : ray;
      for (const { cell, origin, quads, rot, bounds, cutout } of blockParts(block, defs, occupied)) {
        const [low, high] = rotatedBounds(bounds, rot, origin);
        const hitLow = low.map((v, i) => (high[i] - v < 1 ? (i === 1 ? v : (v + high[i]) * 0.5 - 0.5) : v));
        const hitHigh = high.map((v, i) => (v - low[i] < 1 ? (i === 1 ? low[i] + 1 : (low[i] + v) * 0.5 + 0.5) : v));
        const boxHit = intersection(localRay, hitLow, hitHigh);
        if (!boxHit) continue;
        let partHit = null;
        for (const quad of quads) {
          const hit = faceHit(localRay, quad, origin, rot, variants?.get(block.id) || atlas);
          if (hit && (!partHit || hit.distance <= partHit.distance)) partHit = hit;
        }
        if (!partHit && cutout) {
          const normal = [0, 0, 0];
          normal[boxHit.face[0]] = boxHit.face[1];
          partHit = { distance: boxHit.distance, normal };
        }
        if (partHit && (!nearest || partHit.distance <= nearest.distance)) {
          nearest = { ...partHit, cell, block, normal: frame ? frame.normal(partHit.normal) : partHit.normal };
        }
      }
    }

    if (blocks.length <= 24) {
      for (let i = 0; i < blocks.length; i++) testBlock(blocks[i]);
    } else {
      const meta = getOccupiedMeta(occupied);
      for (let i = 0; i < meta.offGrid.length; i++) testBlock(meta.offGrid[i]);
      if (Number.isFinite(meta.minX)) {
        const bMin = [meta.minX * size - 0.5, meta.minY * size - 0.5, meta.minZ * size - 0.5];
        const bMax = [(meta.maxX + 1) * size + 0.5, (meta.maxY + 1) * size + 0.5, (meta.maxZ + 1) * size + 0.5];
        let tMin = 0, tMax = Infinity;
        for (let a = 0; a < 3; a++) {
          const o = ray.origin[a], d = ray.dir[a];
          if (Math.abs(d) < 1e-8) {
            if (o < bMin[a] || o > bMax[a]) { tMin = 1; tMax = 0; break; }
          } else {
            let t0 = (bMin[a] - o) / d, t1 = (bMax[a] - o) / d;
            if (t0 > t1) { const tmp = t0; t0 = t1; t1 = tmp; }
            if (t0 > tMin) tMin = t0;
            if (t1 < tMax) tMax = t1;
            if (tMax < tMin) break;
          }
        }
        if (tMin <= tMax && tMax >= 0) {
          const tEntry = Math.max(0, tMin);
          const clampCell = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
          const p0 = [
            ray.origin[0] + ray.dir[0] * (tEntry + 1e-4),
            ray.origin[1] + ray.dir[1] * (tEntry + 1e-4),
            ray.origin[2] + ray.dir[2] * (tEntry + 1e-4)
          ];
          let cx = clampCell(Math.floor(p0[0] / size), meta.minX, meta.maxX);
          let cy = clampCell(Math.floor(p0[1] / size), meta.minY, meta.maxY);
          let cz = clampCell(Math.floor(p0[2] / size), meta.minZ, meta.maxZ);
          const stepX = Math.abs(ray.dir[0]) < 1e-8 ? 0 : (ray.dir[0] > 0 ? 1 : -1);
          const stepY = Math.abs(ray.dir[1]) < 1e-8 ? 0 : (ray.dir[1] > 0 ? 1 : -1);
          const stepZ = Math.abs(ray.dir[2]) < 1e-8 ? 0 : (ray.dir[2] > 0 ? 1 : -1);
          const dtx = stepX ? Math.abs(size / ray.dir[0]) : Infinity;
          const dty = stepY ? Math.abs(size / ray.dir[1]) : Infinity;
          const dtz = stepZ ? Math.abs(size / ray.dir[2]) : Infinity;
          let tmx = stepX ? ((cx + (stepX > 0 ? 1 : 0)) * size - ray.origin[0]) / ray.dir[0] : Infinity;
          let tmy = stepY ? ((cy + (stepY > 0 ? 1 : 0)) * size - ray.origin[1]) / ray.dir[1] : Infinity;
          let tmz = stepZ ? ((cz + (stepZ > 0 ? 1 : 0)) * size - ray.origin[2]) / ray.dir[2] : Infinity;
          const visited = new Set();
          let tCurr = tEntry;
          for (let iter = 0; iter < 512; iter++) {
            const b = occupied.get(`${cx},${cy},${cz}`);
            if (b && !b.transform && !(b.rot % 90) && !visited.has(b)) {
              visited.add(b);
              testBlock(b);
            }
            if (tmx <= tmy && tmx <= tmz) {
              tCurr = tmx; cx += stepX; tmx += dtx;
              if (cx < meta.minX || cx > meta.maxX) break;
            } else if (tmy <= tmz) {
              tCurr = tmy; cy += stepY; tmy += dty;
              if (cy < meta.minY || cy > meta.maxY) break;
            } else {
              tCurr = tmz; cz += stepZ; tmz += dtz;
              if (cz < meta.minZ || cz > meta.maxZ) break;
            }
            if (tCurr > tMax + 1e-3 || (nearest && tCurr > nearest.distance + 1e-3)) break;
          }
        }
      }
    }
    let place = null;
    if (nearest) {
      const { normal, cell, distance, block } = nearest;
      const axis = normal.reduce((best, value, i) => Math.abs(value) > Math.abs(normal[best]) ? i : best, 0);
      const sign = Math.sign(normal[axis]);
      const next = block.transform || block.rot % 90
        ? ray.origin.map((value, i) => Math.floor((value + distance * ray.dir[i] + (i === axis ? sign * 0.001 : 0)) / size))
        : cell.map((value, i) => value + (i === axis ? sign : 0));
      if (validCell(next, radius) && !occupied.has(next.join())) place = next;
    } else if (ray.dir[1] < -1e-8) {
      const distance = (floorY * size - ray.origin[1]) / ray.dir[1];
      const cell = ray.origin.map((value, i) => i === 1 ? floorY - Number(inFloor) : Math.floor((value + distance * ray.dir[i]) / size));
      if (distance >= 0 && validCell(cell, radius) && cell[0] <= floorMax && cell[2] <= floorMax && !occupied.has(cell.join())) place = cell;
    }
    return { place, cell: nearest?.cell, block: nearest?.block, distance: nearest?.distance, normal: nearest?.normal };
  }

  function blockBoxBounds(block, defs, occupied) {
    let min = [Infinity, Infinity, Infinity];
    let max = [-Infinity, -Infinity, -Infinity];
    for (const { origin, bounds, rot } of blockParts(block, defs, occupied)) {
      const [low, high] = rotatedBounds(bounds, rot, origin);
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], low[i]);
        max[i] = Math.max(max[i], high[i]);
      }
    }
    return Number.isFinite(min[0]) ? [min, max] : null;
  }

  function blockView(camera, block, blocks, defs, occupied = occupiedCells(blocks, defs)) {
    const frame = blockFrame(block, defs);
    const box = blockBoxBounds(block, defs, occupied);
    const { projectBoxEdges, aabbCorners } = window.BurnStudioSceneRenderer;
    const boxEdges = box ? projectBoxEdges(camera, aabbCorners(box[0], box[1], frame.point)) : [];
    return { pivot3D: frame.pivot, pivot: camera.project(frame.pivot), positionAxes: axes, localAxes: frame.localAxes, outline: [], boxEdges };
  }

  function outline(camera, cell, frame, block = null, defs = null, blocks = null, occupied = null) {
    let min, max;
    if (block && defs) {
      occupied ??= occupiedCells(blocks || [block], defs);
      const box = blockBoxBounds(block, defs, occupied);
      if (box) [min, max] = box;
    }
    if (!min) {
      const origin = cellOrigin(cell);
      min = origin;
      max = origin.map(v => v + size);
    }
    const { projectBoxEdges, aabbCorners } = window.BurnStudioSceneRenderer;
    return projectBoxEdges(camera, aabbCorners(min, max, frame ? frame.point : pt => pt));
  }

  if (!scriptUrl) {
    self.onmessage = async ({ data }) => {
      try {
        const catalog = await compileCatalog(data);
        self.postMessage(catalog, [catalog.image, catalog.iconBitmap, catalog.alpha.buffer]);
      } catch (error) {
        self.postMessage({ error: error.message });
      }
    };
    return;
  }

  window.BurnStudioSceneBlocks = {
    size, maxBlocks, cellLimit, defaultAreaRadius, ids, validId, centerBase, validCell, sameCell, load, customAtlas, targets, outline,
    rotateXZ, footprint, occupiedCells, blockParts, blockFrame, blockView, defaultTransform
  };
})();
