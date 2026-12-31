/* Structural material matching for SchemBuild. Only interchangeable finishes are candidates. */
(() => {
  'use strict';
  const masonry = new Set(
    (
      'stone stone_bricks mossy_stone_bricks cracked_stone_bricks cobblestone mossy_cobblestone smooth_stone ' +
      'andesite polished_andesite tuff deepslate cobbled_deepslate polished_deepslate deepslate_bricks ' +
      'cracked_deepslate_bricks deepslate_tiles cracked_deepslate_tiles blackstone polished_blackstone ' +
      'polished_blackstone_bricks cracked_polished_blackstone_bricks bricks granite polished_granite ' +
      'mud_bricks packed_mud terracotta sandstone cut_sandstone smooth_sandstone red_sandstone ' +
      'cut_red_sandstone smooth_red_sandstone diorite polished_diorite quartz_block quartz_bricks smooth_quartz ' +
      'calcite end_stone end_stone_bricks nether_bricks cracked_nether_bricks red_nether_bricks ' +
      'prismarine prismarine_bricks dark_prismarine purpur_block'
    ).split(' ')
  );
  function family(id) {
    if (masonry.has(id) || (/_(concrete|terracotta|wool)$/.test(id) && !id.includes('glazed'))) return 'masonry';
    if (id.endsWith('_planks') || /^stripped_\w+_(wood|hyphae)$/.test(id)) return 'wood';
    if (/^(waxed_)?(exposed_|weathered_|oxidized_)?cut_copper$/.test(id)) return 'copper';
  }
  const shapedName = (id, shape) => id.replace(/_planks$/, '').replace(/(brick|tile)s$/, '$1') + '_' + shape;

  // Average the actual side texture in linear sRGB and compare colors in OKLab.
  function color(data, start) {
    const linear = (byte) => (byte <= 10 ? byte / 3294.6 : ((byte / 255 + 0.055) / 1.055) ** 2.4);
    let r = 0,
      g = 0,
      b = 0;
    for (let i = start; i < start + 1024; i += 4) {
      r += linear(data[i]) / 256;
      g += linear(data[i + 1]) / 256;
      b += linear(data[i + 2]) / 256;
    }
    const l = Math.cbrt(0.41222 * r + 0.53633 * g + 0.05145 * b);
    const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
    const s = Math.cbrt(0.0883 * r + 0.28172 * g + 0.62998 * b);
    return [
      0.21045 * l + 0.79362 * m - 0.00407 * s,
      1.978 * l - 2.42859 * m + 0.45059 * s,
      0.0259 * l + 0.78277 * m - 0.80867 * s
    ];
  }

  function create(atlas) {
    const ids = [...atlas.defs.keys()].filter(
      (id) =>
        family(id) &&
        Object.hasOwn(window.SchemBuildData.states, id) &&
        window.BurnStudioSceneRenderer.isOpaqueCube(atlas.defs.get(id))
    );
    const canvas = new OffscreenCanvas(16, 16 * Math.max(1, ids.length));
    const ctx = canvas.getContext('2d');
    ids.forEach((id, index) => {
      const face = atlas.defs.get(id).quads.find((q) => q.normal[2] === 1);
      const u = face.texels.map((t) => t[0]),
        v = face.texels.map((t) => t[1]);
      ctx.drawImage(
        atlas.image,
        Math.min(...u),
        Math.min(...v),
        Math.max(...u) - Math.min(...u),
        Math.max(...v) - Math.min(...v),
        0,
        index * 16,
        16,
        16
      );
    });
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return fromColors(ids, atlas.defs, index => color(pixels, index * 1024));
  }

  function fromColors(ids, defs, getColor) {
    const finishes = new Map();
    ids.forEach((id, index) => {
      const lab = getColor(index);
      finishes.set(id, { lab, group: family(id), base: id });
      for (const shape of ['stairs', 'slab']) {
        const name = shapedName(id, shape);
        const def = defs.get(name);
        if (def?.top && !def.companion && Object.hasOwn(window.SchemBuildData.states, name))
          finishes.set(name, { lab, group: family(id) + '_' + shape, base: id });
      }
    });
    return matcher(finishes);
  }

  function matcher(finishes) {
    const cache = new Map();
    function similar(id, aged = false) {
      const source = finishes.get(id);
      if (!source) return [];
      const key = id + aged;
      if (cache.has(key)) return cache.get(key);
      const [l, a, b] = source.lab;
      const candidates = [];
      for (const [other, { lab, group, base }] of finishes) {
        if (
          other === id ||
          group !== source.group ||
          base.replace(/^waxed_/, '') === source.base.replace(/^waxed_/, '')
        )
          continue;
        if (!aged && /mossy|cracked/.test(other)) continue;
        if (other.endsWith('_wool') && !id.endsWith('_wool')) continue;
        if (base.includes('copper') && base.startsWith('waxed_') !== source.base.startsWith('waxed_')) continue;
        const dl = lab[0] - l;
        const chroma = Math.hypot(lab[1] - a, lab[2] - b);
        const distance = Math.hypot(dl, 2 * chroma);
        if (distance > 0.135 || chroma > 0.047) continue;
        const weathered = base.replace(/^(mossy|cracked)_/, '') === source.base;
        const samePattern = /brick|tile/.test(id) === /brick|tile/.test(other);
        const flat = /concrete|terracotta/;
        const contrast = flat.test(base) !== flat.test(source.base) ? 0.045 : 0;
        const score = distance + contrast - (weathered ? 0.065 : 0) - (samePattern ? 0.022 : 0);
        candidates.push({ id: other, dl, score });
      }
      candidates.sort((x, y) => x.score - y.score);
      // Keep at least one visibly different value when the nearest matches are almost identical.
      const picks = candidates.slice(0, 3);
      if (picks.length === 3 && picks.every((p) => Math.abs(p.dl) < 0.025)) {
        const contrast = candidates.find(
          (p) => Math.abs(p.dl) >= 0.025 && Math.abs(p.dl) < 0.09 && p.score <= picks[2].score + 0.045
        );
        if (contrast) picks[2] = contrast;
      }
      const result = picks.length < 2 ? [] : picks.sort((x, y) => x.dl - y.dl).map((p) => p.id);
      cache.set(key, result);
      return result;
    }
    similar.accents = (id) => {
      const source = finishes.get(id);
      if (source?.group !== 'masonry') return [];
      const [l, a, b] = source.lab;
      const result = [];
      for (const suffix of ['_concrete', '_wool']) {
        const options = [];
        for (const [name, { lab }] of finishes) {
          if (!name.endsWith(suffix) || name === id) continue;
          const d = Math.hypot(lab[0] - l, (lab[1] - a) * 2, (lab[2] - b) * 2);
          if (d < 0.19) options.push({ name, d });
        }
        options.sort((x, y) => x.d - y.d);
        if (options.length) result.push(options[0].name);
      }
      return result;
    };
    return similar;
  }

  // Smooth lattice noise keeps wear in patches across adjoining faces, without repeating stripes.
  function noise(x, y, z, seed) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      iz = Math.floor(z);
    const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
    function row(j, k) {
      function sample(i) {
        const value = Math.sin(i * 17.17 + j * 71.91 + k * 139.37 + seed) * 43758.5453;
        return value - Math.floor(value);
      }
      return mix(sample(ix), sample(ix + 1), x - ix);
    }
    const layer = (k) => mix(row(iy, k), row(iy + 1, k), y - iy);
    return mix(layer(iz), layer(iz + 1), z - iz);
  }
  const offsets = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1]
  ];
  function finish(cells, eligible, explicit, excluded, similar, seed, accents) {
    const pending = new Map();
    const palettes = new Map();
    for (const [key, block] of cells) {
      const { id } = block;
      if (excluded.has(id) || !(explicit.has(id) || eligible.has(block))) continue;
      if (!palettes.has(id)) palettes.set(id, similar(id));
      if (palettes.get(id).length) pending.set(key, block);
    }
    for (const [key, first] of pending) {
      const variants = palettes.get(first.id);
      const accent = accents?.has(first.id);
      const region = [first],
        surface = [];
      pending.delete(key);
      let axes = 0;
      let bottom = Infinity,
        top = -Infinity;
      const stepped = first.id.endsWith('_stairs') || first.id.endsWith('_slab');
      for (const block of region) {
        const [x, y, z] = block.cell;
        bottom = Math.min(bottom, y);
        top = Math.max(top, y);
        let exposed = false,
          windowEdge = false,
          shelter = false,
          adjacent = 0;
        for (const [dx, dy, dz] of offsets) {
          const neighbor = [x + dx, y + dy, z + dz].join();
          const next = pending.get(neighbor);
          if (next?.id === first.id) {
            axes |= dx ? 1 : dy ? 2 : 4;
            region.push(next);
            pending.delete(neighbor);
          }
          const neighborId = cells.get(neighbor)?.id;
          if (neighborId === first.id) adjacent++;
          if (accent && dy && neighborId?.includes('glass')) windowEdge = true;
          if (cells.has(neighbor)) continue;
          exposed = true;
          if (!dy && cells.has([x + dx, y + 1, z + dz].join())) shelter = true;
        }
        // Adjacent rows of a pitched roof touch along an edge rather than a face.
        if (stepped)
          for (const [dx, dy, dz] of offsets) {
            if (dy) continue;
            for (const rise of [-1, 1]) {
              const neighbor = [x + dx, y + rise, z + dz].join();
              const next = pending.get(neighbor);
              if (next?.id === first.id && next.rot === block.rot) {
                axes |= 2;
                region.push(next);
                pending.delete(neighbor);
              }
            }
          }
        if ((exposed || stepped) && adjacent >= 2) surface.push({ block, shelter, windowEdge });
      }
      // Do not turn long straight cornices and beams into patchwork.
      if (!explicit.has(first.id) && [1, 2, 4].includes(axes)) continue;
      if (surface.length < (explicit.has(first.id) ? 8 : 20)) continue;
      for (const p of surface) {
        const [x, y, z] = p.block.cell;
        const height = (y - bottom) / Math.max(1, top - bottom);
        p.value =
          (p.windowEdge ? -0.5 : 0) +
          noise(x / 3.5, y / 2.7, z / 3.5, seed) +
          0.32 * noise(x / 1.4, y / 1.4, z / 1.4, seed + 7) +
          0.18 * height -
          (p.shelter ? 0.18 : 0) -
          (top > bottom + 3 && y <= bottom + 1 ? 0.14 : 0);
      }
      surface.sort((a, b) => a.value - b.value);
      // Dark patches at the base, sparse worn accents, lighter patches higher up.
      const n = surface.length;
      surface.forEach(({ block }, i) => {
        if (accent) {
          // Reserve the first finish for lintels and sills, then add a few matching patches.
          const trim = i < Math.ceil(n * (variants.length === 1 ? 0.14 : 0.1));
          if (trim || (variants.length === 2 && i >= n - Math.ceil(n * 0.07)))
            cells.set(block.cell.join(), { ...block, id: variants[trim ? 0 : 1] });
          return;
        }
        const replacement =
          i < n * 0.17
            ? variants[0]
            : i >= n * 0.88
              ? variants.at(-1)
              : variants.length === 3 && i < n * 0.25
                ? variants[1]
                : null;
        if (replacement) cells.set(block.cell.join(), { ...block, id: replacement });
      });
    }
  }
  // Headless adapter: use the bundled mean RGB values without a browser canvas.
  function fromRGB(defs, rgb) {
    const ids = [...defs.keys()].filter(id => family(id));
    const data = new Uint8Array(1024);
    return fromColors(ids, defs, i => {
      const pixel = rgb(ids[i]);
      for (let p = 0; p < 1024; p += 4) data.set(pixel, p);
      return color(data, 0);
    });
  }
  window.SchemBuildPalette = { create, finish, fromRGB };
})();
