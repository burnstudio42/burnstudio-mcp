/* TextureRecipe v2 (PXL-enhanced): deterministic pixel-art DSL with mnemonic palettes, ramps, auto-outline, mirroring, dithering, and stepped shading. */
(function () {
  'use strict';
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const operations = ['rect', 'ellipse', 'line', 'polygon', 'grid', 'points', 'pattern', 'dither', 'grad', 'shade', 'light', 'outline'];
  const scalar = type => ({ type });
  const array = items => ({ type: 'array', items });
  const object = properties => ({ type: 'object', additionalProperties: false, properties, required: Object.keys(properties) });
  const schema = object({
    message: scalar('string'),
    variants: array(object({
      name: scalar('string'),
      palette: array(scalar('string')),
      outline: scalar('string'),
      mx: scalar('boolean'),
      commands: array(object({
        op: { type: 'string', enum: operations }, args: array(scalar('integer')), rows: array(scalar('string'))
      }))
    }))
  });

  const instructions = `You are an expert Minecraft pixel-art artist inside BurnStudio TexGen.
Reply ONLY with valid JSON matching TextureRecipe v2 (or answer in "message" with "variants": [] if the user only asked a question):
{"message":"concise reply in the user's language","variants":[{"name":"short title","palette":["k:#1B2230","d:#42526B","m:#7A8CA6","l:#BAC9DC","h:#EDF5FF"],"outline":"k","mx":false,"commands":[{"op":"grid","args":[0,0],"rows":["..."]}]}]}

CRAFT, COLOR & SILHOUETTE RULES (PXL + MINECRAFT PIXEL ART):
1. STRICT SUBJECT, CONCEPT & MATERIAL FIDELITY (CRITICAL):
   - EVERY variant MUST depict the EXACT same requested object, material, concept idea, and base colors!
   - If the user includes a creative concept or motif (runes, vines, frost core, leather wrap, golden collar), weave 1-2 unmistakable focal storytelling details into the silhouette and trim without changing the core material!
   - Never switch metals/woods (e.g. iron must stay cool steel/silver/dark-iron across all variants, varying only bevels, silhouette accents, collar proportions, and glint placement).
2. 60-30-10 COLOR HIERARCHY + HUE-SHIFTED RAMPS (5-10 COLORS):
   - Balance ~60% calm midtones, ~30% rich shadow/frame structure, and ~10% bright focal highlight/accent so the sprite reads sharply at 16x16.
   - Format palette entries as "k:#RRGGBB" (single mnemonic char + hex): "k" dark tinted outline, "d" deep shadow, "m" midtone, "l" light body, "h" specular highlight, plus secondary keys ("g" grip, "v" accent).
   - Hue-shift ramps: shadows shift cooler/deeper with richer saturation (into deep indigo/plum/teal rather than muddy grey/black); highlights shift slightly warmer/brighter. Avoid flat #000000 or #FFFFFF cores.
3. HAND-CRAFTED SILHOUETTES & CLEAN CLUSTERS (NO FILLER NOISE):
   - Use "op":"grid" over the canvas ("." = transparent, "~" = skip). Leave at least 1px transparent outer margin on items so outlines stay sharp and unclipped.
   - NO random 1px confetti noise! NEVER scatter stray dark dots inside bright metal/coin/gem faces! Keep broad smooth 2-4px tonal clusters, clean beveled diagonal strokes, and crisp contact-crease pixels separating sub-materials (blade vs guard vs hilt, glass vs cork).
   - Use "outline":"k" to wrap solid sprites in a crisp dark tinted contour using key "k" (use "" for 100% opaque blocks or manual outlines).
   - Set "mx":true ONLY for left-right symmetrical icons/gems/flasks/spears.
4. DIRECTIONAL 3D VOLUME SHADING (NEVER 50/50 SPLIT HALVES):
   - Light comes from TOP-LEFT. Use curved highlight arcs ("l","h") along top-left ridges, bounced rim hints on edges, and shadow crescents ("d","k") along bottom-right — NEVER split an object vertically 50% light / 50% dark.
   - You can also apply post-pass shading ops after base shapes: "light":[0,1], "shade":[0,1], "dither":[x,y,w,h,cA,cB,kind(0..2)], "grad":[x,y,w,h,cA,cB,dir(0..2),dither(0..1)].
5. BLOCK TEXTURES (SEAMLESS):
   - Blocks MUST be 100% opaque across every pixel and tile cleanly across left/right and top/bottom (no border cutoffs). Group stone strata, bricks, planks, or moss into readable layered clusters with top-left lip highlights and contact shadows under ledges.

COMMAND REFERENCE (0-based top-left origin, integers):
- "grid": args=[x,y], rows=["equal-length rows using palette keys or '${alphabet}', '.'=transparent, '~'=skip"] (PREFERRED)
- "rect" / "ellipse": args=[x,y,width,height,colorIndex], rows=[]
- "line": args=[x0,y0,x1,y1,colorIndex], rows=[]
- "polygon": args=[colorIndex,x0,y0,x1,y1,x2,y2,...], rows=[]
- "points": args=[x,y,colorIndex,...], rows=[]
- "pattern": args=[x,y,width,height,kind(0..3),colorA,colorB,period,density(0..100),seed], rows=[]
- "dither": args=[x,y,w,h,colorA,colorB,kind(0=50%,1=25%,2=75%)], rows=[]
- "grad": args=[x,y,w,h,colorA,colorB,dir(0=V,1=H,2=Diag),dither(0|1)], rows=[]
- "light" / "shade": args=[dir(0=TopLeft/BotRight,1=V,2=H),step(1|2)], rows=[]
- "outline": args=[colorIndex], rows=[]

GOOD 16×16 MNEMONIC EXAMPLE (Metal Rod with collar & bevel, same material variations only):
"palette":["k:#19202B","d:#4A586E","m:#7F91AB","l:#B9CBE0","h:#EDF5FF"], "outline":"k", "mx":false,
"rows":["................","............lh..","...........mlh..","..........dml...",".........dmld...","........dmld....",".......dmld.....","......dmld......",".....ddld.......","....dmlk........","...dmld.........","..dlmd..........",".klmd...........",".kdd............","................","................"]`;

  function parseColor(color) {
    if (typeof color !== 'string') throw Error('palette');
    let hex = color.trim().replace(/^0x/i, '');
    if (!hex.startsWith('#')) hex = '#' + hex;
    if (/^#[0-9a-f]{3}$/i.test(hex)) {
      hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] + 'FF';
    } else if (/^#[0-9a-f]{4}$/i.test(hex)) {
      hex = '#' + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3] + hex[4] + hex[4];
    } else if (/^#[0-9a-f]{6}$/i.test(hex)) {
      hex += 'FF';
    } else if (!/^#[0-9a-f]{8}$/i.test(hex)) {
      throw Error('palette');
    }
    return hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
  }

  function luminance(rgba) {
    return 0.2126 * rgba[0] + 0.7152 * rgba[1] + 0.0722 * rgba[2];
  }

  function clampByte(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
  }

  function buildPalette(recipe) {
    const palette = [];
    const keyMap = new Map();
    const rawList = Array.isArray(recipe.palette) ? recipe.palette : [];
    const palObj = recipe.pal && typeof recipe.pal === 'object' && !Array.isArray(recipe.pal) ? recipe.pal : null;
    for (const entry of rawList) {
      if (typeof entry !== 'string') throw Error('palette');
      const named = /^([^\s.:~]):\s*(.+)$/.exec(entry.trim());
      if (named) {
        const rgba = parseColor(named[2]);
        palette.push(rgba);
        keyMap.set(named[1], rgba);
      } else {
        palette.push(parseColor(entry));
      }
    }
    if (palObj) {
      for (const [key, value] of Object.entries(palObj)) {
        if (key.length !== 1 || key === '.' || key === '~') continue;
        const rgba = parseColor(String(value));
        if (!keyMap.has(key)) palette.push(rgba);
        keyMap.set(key, rgba);
      }
    }
    if (!palette.length || palette.length > 64) throw Error('palette');
    return { palette, keyMap };
  }

  function applyOutline(pixels, width, height, rgba) {
    const snap = new Uint8Array(pixels);
    const opaqueAt = (x, y) => x >= 0 && x < width && y >= 0 && y < height && snap[(y * width + x) * 4 + 3] > 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (snap[i + 3] > 0) continue;
        if (opaqueAt(x - 1, y) || opaqueAt(x + 1, y) || opaqueAt(x, y - 1) || opaqueAt(x, y + 1)) {
          pixels.set(rgba, i);
        }
      }
    }
  }

  function applyMirror(pixels, width, height, mx, my) {
    if (mx) {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < Math.floor(width / 2); x++) {
          const rx = width - 1 - x;
          const li = (y * width + x) * 4;
          const ri = (y * width + rx) * 4;
          if (pixels[li + 3] > 0 && pixels[ri + 3] === 0) {
            pixels.set(pixels.subarray(li, li + 4), ri);
          } else if (pixels[ri + 3] > 0 && pixels[li + 3] === 0) {
            pixels.set(pixels.subarray(ri, ri + 4), li);
          }
        }
      }
    }
    if (my) {
      for (let y = 0; y < Math.floor(height / 2); y++) {
        const by = height - 1 - y;
        for (let x = 0; x < width; x++) {
          const ti = (y * width + x) * 4;
          const bi = (by * width + x) * 4;
          if (pixels[ti + 3] > 0 && pixels[bi + 3] === 0) {
            pixels.set(pixels.subarray(ti, ti + 4), bi);
          } else if (pixels[bi + 3] > 0 && pixels[ti + 3] === 0) {
            pixels.set(pixels.subarray(bi, bi + 4), ti);
          }
        }
      }
    }
  }

  function render(recipe, width, height, block = false) {
    const maxSize = window.BurnStudioTexGen.maxSize;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 16 || height < 16 || width > maxSize || height > maxSize ||
        typeof recipe?.name !== 'string' || !recipe.name.trim() || recipe.name.length > 160 ||
        !Array.isArray(recipe.commands) || !recipe.commands.length || recipe.commands.length > 2048) throw Error('recipe');
    const { palette, keyMap } = buildPalette(recipe);
    const rampSorted = [...palette].sort((a, b) => luminance(a) - luminance(b));
    const output = new ImageData(width, height);
    const pixels = output.data;
    const transparent = [0, 0, 0, 0];
    let budget = 2_000_000;
    const coordinate = (x, y) => x >= 0 && x < width && y >= 0 && y < height;

    function color(index) {
      if (typeof index === 'string') {
        const mapped = keyMap.get(index.trim());
        if (mapped) return mapped;
        const idx = alphabet.indexOf(index.trim());
        if (idx >= 0) return color(idx);
      }
      if (index === -1) return transparent;
      const num = Number(index);
      const idx = Math.max(0, Math.min(palette.length - 1, Math.round(num)));
      if (!Number.isFinite(num) || !palette[idx]) throw Error('color');
      return palette[idx];
    }

    function put(x, y, rgba) {
      if (--budget < 0) throw Error('bounds');
      const ix = Math.round(x), iy = Math.round(y);
      if (!coordinate(ix, iy)) return;
      pixels.set(rgba, (iy * width + ix) * 4);
    }

    function fill(x, y, w, h, getColor) {
      const x0 = Math.max(0, Math.round(x));
      const y0 = Math.max(0, Math.round(y));
      const x1 = Math.min(width, Math.round(x + w));
      const y1 = Math.min(height, Math.round(y + h));
      if (x1 <= x0 || y1 <= y0 || w < 1 || h < 1) return;
      for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
        const rgba = getColor(px - Math.round(x), py - Math.round(y), px, py);
        if (rgba) put(px, py, rgba);
      }
    }

    function stepPixel(rgba, delta) {
      if (rgba[3] === 0) return rgba;
      let bestIdx = 0, bestDist = Infinity;
      for (let i = 0; i < rampSorted.length; i++) {
        const c = rampSorted[i];
        const d = (c[0] - rgba[0]) ** 2 + (c[1] - rgba[1]) ** 2 + (c[2] - rgba[2]) ** 2;
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      const nextIdx = Math.max(0, Math.min(rampSorted.length - 1, bestIdx + delta));
      if (nextIdx !== bestIdx && rampSorted.length > 2) return rampSorted[nextIdx];
      const shift = delta > 0 ? 34 * delta : 28 * delta;
      const cool = delta < 0 ? 8 : -4;
      return [clampByte(rgba[0] + shift - cool), clampByte(rgba[1] + shift), clampByte(rgba[2] + shift + cool), rgba[3]];
    }

    const bayer4 = [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5]
    ];

    for (const command of recipe.commands) {
      if (!command || !operations.includes(command.op) || !Array.isArray(command.args) || command.args.length > 8192) throw Error('command');
      const op = command.op;
      const rawArgs = command.args;
      const args = rawArgs.map(n => {
        if (typeof n === 'string' && keyMap.has(n.trim())) return palette.indexOf(keyMap.get(n.trim()));
        const num = Number(n);
        if (!Number.isFinite(num) || Math.abs(num) > 2147483647) throw Error('command');
        return Math.round(num);
      });
      const rows = Array.isArray(command.rows) ? command.rows : [];
      if (op !== 'grid' && rows.length) throw Error('command');
      const [x, y, w, h, c, a, b, period, density, seed] = args;
      if (op === 'rect' || op === 'ellipse') {
        if (args.length < 5) throw Error('shape');
        const rgba = color(rawArgs[4]);
        fill(x, y, w, h, (dx, dy) => op === 'rect' ||
          ((2 * dx + 1 - w) / w) ** 2 + ((2 * dy + 1 - h) / h) ** 2 <= 1 ? rgba : null);
      } else if (op === 'line') {
        if (args.length < 5) throw Error('line');
        const rgba = color(rawArgs[4]);
        let px = x, py = y;
        const dx = Math.abs(w - x), dy = -Math.abs(h - y);
        let error = dx + dy;
        let guard = width * height * 4;
        while (guard-- > 0) {
          put(px, py, rgba);
          if (px === w && py === h) break;
          const twice = 2 * error;
          if (twice >= dy) { error += dy; px += Math.sign(w - x); }
          if (twice <= dx) { error += dx; py += Math.sign(h - y); }
        }
      } else if (op === 'polygon') {
        if (args.length < 7 || args.length % 2 !== 1) throw Error('polygon');
        const rgba = color(rawArgs[0]);
        const xs = [], ys = [];
        for (let i = 1; i < args.length; i += 2) {
          xs.push(args[i]); ys.push(args[i + 1]);
        }
        const left = Math.min(...xs), top = Math.min(...ys);
        fill(left, top, Math.max(...xs) - left + 1, Math.max(...ys) - top + 1, (dx, dy) => {
          const px = left + dx + 0.5, py = top + dy + 0.5;
          let inside = false;
          for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
            if ((ys[i] > py) !== (ys[j] > py) &&
                px < (xs[j] - xs[i]) * (py - ys[i]) / (ys[j] - ys[i]) + xs[i]) inside = !inside;
          }
          return inside ? rgba : null;
        });
      } else if (op === 'points') {
        if (!args.length || args.length % 3) throw Error('points');
        for (let i = 0; i < args.length; i += 3) put(args[i], args[i + 1], color(rawArgs[i + 2]));
      } else if (op === 'grid') {
        if (!rows.length) throw Error('grid');
        const gx = args[0] ?? 0, gy = args[1] ?? 0;
        const rowH = Math.min(height, rows.length);
        const rowW = Math.max(1, ...rows.slice(0, rowH).map(r => (typeof r === 'string' ? r.length : 0)));
        fill(gx, gy, rowW, rowH, (dx, dy) => {
          const row = typeof rows[dy] === 'string' ? rows[dy] : '';
          const token = row[dx];
          if (!token || token === '~') return null;
          if (token === '.') return transparent;
          if (keyMap.has(token)) return keyMap.get(token);
          const index = alphabet.indexOf(token);
          if (index < 0) return null;
          return color(index);
        });
      } else if (op === 'dither') {
        if (args.length < 6) throw Error('dither');
        const colA = color(rawArgs[4]), colB = color(rawArgs[5]);
        const kind = Math.max(0, Math.min(2, a || 0));
        fill(x, y, w, h, (_dx, _dy, px, py) => {
          const threshold = bayer4[py & 3][px & 3] / 16;
          const cutoff = kind === 1 ? 0.25 : kind === 2 ? 0.75 : 0.5;
          return threshold < cutoff ? colB : colA;
        });
      } else if (op === 'grad') {
        if (args.length < 6) throw Error('grad');
        const colA = color(rawArgs[4]), colB = color(rawArgs[5]);
        const dir = Math.max(0, Math.min(2, a || 0));
        const ditherMode = b ? 1 : 0;
        fill(x, y, w, h, (dx, dy, px, py) => {
          const tVal = dir === 1 ? dx / Math.max(1, w - 1)
            : dir === 2 ? (dx / Math.max(1, w - 1) + dy / Math.max(1, h - 1)) * 0.5
              : dy / Math.max(1, h - 1);
          const tClamped = Math.max(0, Math.min(1, tVal));
          if (ditherMode) {
            return (bayer4[py & 3][px & 3] + 0.5) / 16 < tClamped ? colB : colA;
          }
          return [
            clampByte(colA[0] + (colB[0] - colA[0]) * tClamped),
            clampByte(colA[1] + (colB[1] - colA[1]) * tClamped),
            clampByte(colA[2] + (colB[2] - colA[2]) * tClamped),
            clampByte(colA[3] + (colB[3] - colA[3]) * tClamped)
          ];
        });
      } else if (op === 'shade' || op === 'light') {
        const dir = Math.max(0, Math.min(2, x || 0));
        const step = Math.max(1, Math.min(2, y || 1)) * (op === 'light' ? 1 : -1);
        const snap = new Uint8Array(pixels);
        const isEmpty = (px, py) => px < 0 || px >= width || py < 0 || py >= height || snap[(py * width + px) * 4 + 3] === 0;
        for (let py = 0; py < height; py++) {
          for (let px = 0; px < width; px++) {
            const idx = (py * width + px) * 4;
            if (snap[idx + 3] === 0) continue;
            const cur = snap.subarray(idx, idx + 4);
            // Skip darkest outline pixels when lighting/shading interior surface.
            if (luminance(cur) <= luminance(rampSorted[0]) + 4 && rampSorted.length > 2) continue;
            const hit = op === 'light'
              ? (dir === 1 ? isEmpty(px, py - 1) : dir === 2 ? isEmpty(px - 1, py) : isEmpty(px - 1, py) || isEmpty(px, py - 1))
              : (dir === 1 ? isEmpty(px, py + 1) : dir === 2 ? isEmpty(px + 1, py) : isEmpty(px + 1, py) || isEmpty(px, py + 1));
            if (hit) pixels.set(stepPixel(cur, step), idx);
          }
        }
      } else if (op === 'outline') {
        if (!block) applyOutline(pixels, width, height, color(rawArgs[0] ?? 0));
      } else {
        const pKind = Math.max(0, Math.min(3, c || 0));
        const pPeriod = Math.max(1, Math.min(128, period || 1));
        const pDensity = Math.max(0, Math.min(100, density ?? 50));
        const pSeed = Number.isFinite(seed) ? seed : 1;
        if (args.length < 7) throw Error('pattern');
        const base = color(rawArgs[5]), detail = color(rawArgs[6]);
        const hash = (px, py) => {
          let value = Math.imul(px + 1, 0x9e3779b1) ^ Math.imul(py + 1, 0x85ebca77) ^ pSeed;
          value = Math.imul(value ^ value >>> 16, 0x7feb352d);
          return ((value ^ value >>> 15) >>> 0) % 100;
        };
        fill(x, y, w, h, (dx, dy) => {
          const threshold = Math.max(1, Math.round(pPeriod * pDensity / 100));
          const offset = Math.floor(dy / pPeriod) % 2 * Math.floor(pPeriod / 2);
          const marked = pKind === 0 ? hash(Math.floor(dx / pPeriod), Math.floor(dy / pPeriod)) < pDensity
            : pKind === 1 ? hash(dx, dy) < pDensity
              : pKind === 2 ? dy % pPeriod < threshold
                : dy % pPeriod < threshold || (dx + offset) % pPeriod < threshold;
          if (pKind === 0 && marked) return detail.map((v, i) => Math.round((v + base[i]) / 2));
          return marked ? detail : base;
        });
      }
    }

    if (recipe.mx || recipe.my) applyMirror(pixels, width, height, Boolean(recipe.mx), Boolean(recipe.my));
    if (!block && typeof recipe.outline === 'string' && recipe.outline.trim()) {
      applyOutline(pixels, width, height, color(recipe.outline.trim()));
    }

    let opaque = 0;
    const fallback = palette[0];
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3]) opaque++;
      if (block && pixels[i + 3] !== 255) {
        if (pixels[i + 3] === 0) pixels.set(fallback, i);
        else pixels[i + 3] = 255;
      }
    }
    if (!opaque && !block) throw Error('empty');
    return output;
  }

  function pack(image) {
    const palette = [];
    const indices = new Map();
    const rows = [];
    const { data, width, height } = image;
    for (let y = 0; y < height; y++) {
      let row = '';
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (!data[i + 3]) { row += '.'; continue; }
        const hex = '#' + Array.from(data.subarray(i, i + 4), c => c.toString(16).padStart(2, '0')).join('');
        if (!indices.has(hex)) {
          if (palette.length === 64) {
            let best = 0, distance = Infinity;
            for (let j = 0; j < palette.length; j++) {
              const rgba = parseColor(palette[j]);
              const next = rgba.reduce((sum, channel, k) => sum + (channel - data[i + k]) ** 2, 0);
              if (next < distance) { distance = next; best = j; }
            }
            indices.set(hex, best);
          } else {
            indices.set(hex, palette.length);
            palette.push(hex);
          }
        }
        row += alphabet[indices.get(hex)];
      }
      rows.push(row);
    }
    return { width, height, palette, rows };
  }

  function packPxl(image, maxColors = 14) {
    const counts = new Map();
    const { data, width, height } = image;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 24) continue;
      const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
      const entry = counts.get(key) || { count: 0, r: 0, g: 0, b: 0 };
      entry.count++;
      entry.r += data[i];
      entry.g += data[i + 1];
      entry.b += data[i + 2];
      counts.set(key, entry);
    }
    const buckets = [...counts.values()].map(b => {
      const rgb = [Math.round(b.r / b.count), Math.round(b.g / b.count), Math.round(b.b / b.count), 255];
      return { count: b.count, rgb, lum: luminance(rgb) };
    }).sort((a, b) => b.count - a.count).slice(0, Math.min(maxColors, 18)).sort((a, b) => a.lum - b.lum);
    if (!buckets.length) return null;
    const glyphPool = 'kdmhlwgsabcrvyoput';
    const swatches = buckets.map((bucket, idx) => ({
      char: glyphPool[idx] || alphabet[idx],
      rgb: bucket.rgb,
      hex: '#' + bucket.rgb.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('')
    }));
    let minX = width, minY = height, maxX = -1, maxY = -1;
    const grid = [];
    for (let y = 0; y < height; y++) {
      let row = '';
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 24) { row += '.'; continue; }
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        let best = swatches[0], bestDist = Infinity;
        for (const sw of swatches) {
          const d = (sw.rgb[0] - data[i]) ** 2 + (sw.rgb[1] - data[i + 1]) ** 2 + (sw.rgb[2] - data[i + 2]) ** 2;
          if (d < bestDist) { bestDist = d; best = sw; }
        }
        row += best.char;
      }
      grid.push(row);
    }
    if (maxX < minX || maxY < minY) return { width, height, palette: swatches.map(s => `${s.char}:${s.hex}`), rows: grid };
    const rows = grid.slice(minY, maxY + 1).map(r => r.slice(minX, maxX + 1));
    return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, palette: swatches.map(s => `${s.char}:${s.hex}`), rows };
  }

  window.BurnStudioTextureRecipe = { schema, instructions, render, pack, packPxl };
})();
