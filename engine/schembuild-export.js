/* Java Edition NBT writers. The same occupied cells drive preview, picking and export. */
(() => {
  'use strict';
  const { states, legacy } = window.SchemBuildData;
  const directions = ['north', 'east', 'south', 'west'];
  const offsets = [
    [0, 0, -1],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0]
  ];
  const woods = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak'];
  function oldBlock(id, props, changes) {
    const d = directions.indexOf(props.facing);
    const top = props.half === 'top' || props.type === 'top';
    const wood = woods.findIndex((w) => id.startsWith(w + '_'));
    const w = wood < 0 ? 0 : wood;
    if (id.endsWith('_stairs')) {
      if (!legacy[id]) changes.add(id);
      return [legacy[id]?.[0] || 109, [3, 0, 2, 1][d] + (top ? 4 : 0)];
    }
    if (id.endsWith('_door')) {
      if (!legacy[id]) changes.add(id);
      return [legacy[id]?.[0] || 64, props.half === 'upper' ? 8 : [3, 0, 1, 2][d]];
    }
    if (id.endsWith('_slab')) {
      if (wood >= 0) return [126, w + (top ? 8 : 0)];
      const meta = [
        'smooth_stone',
        'sandstone',
        'petrified_oak',
        'cobblestone',
        'brick',
        'stone_brick',
        'nether_brick',
        'quartz'
      ].indexOf(id.slice(0, -5));
      if (meta < 0) changes.add(id);
      return [44, Math.max(0, meta) + (top ? 8 : 0)];
    }
    if (id.endsWith('_leaves') || id.endsWith('_log') || id.endsWith('_wood')) {
      if (wood < 0 || id.startsWith('stripped_')) changes.add(id);
      const leaf = id.endsWith('_leaves');
      return [(w >= 4 ? 162 : 17) + (leaf ? (w >= 4 ? -1 : 1) : 0), (w % 4) + (leaf ? 4 : 0)];
    }
    if (id.endsWith('_planks')) {
      if (wood < 0) changes.add(id);
      return [5, w];
    }
    if (id.endsWith('_bed')) return [26, [2, 3, 0, 1][d] + (props.part === 'head' ? 8 : 0)];
    if (id === 'torch') return [50, 5];
    if (id === 'grass' || id === 'short_grass') return [31, 1];
    if (id === 'fern') return [31, 2];
    if (id === 'cornflower') { changes.add(id); return [38, 3]; }
    if (id === 'poppy') return [38, 0];
    if (id === 'allium') return [38, 2];
    if (id === 'azure_bluet') return [38, 3];
    if (id === 'orange_tulip') return [38, 5];
    if (id === 'white_tulip') return [38, 6];
    if (id === 'pink_tulip') return [38, 7];
    if (id === 'oxeye_daisy') return [38, 8];
    if (id === 'dandelion') return [37, 0];
    if (id === 'coarse_dirt') return [3, 1];
    if (id === 'dark_prismarine') return [168, 2];
    if (['chest', 'furnace', 'ladder', 'trapped_chest'].includes(id)) return [legacy[id][0], [2, 5, 3, 4][d]];
    if (
      legacy[id] &&
      ![
        'lantern',
        'soul_lantern',
        'deepslate',
        'calcite',
        'tuff',
        'smooth_stone',
        'grass',
        'snow',
        'water',
        'lava'
      ].includes(id)
    )
      return legacy[id];
    changes.add(id);
    if (id.includes('lantern')) return [89, 0];
    if (id.includes('deepslate') || id.includes('blackstone')) return [98, 0];
    if (id.includes('copper')) return [168, 2];
    if (id.includes('glass')) return [20, 0];
    if (id.includes('moss')) return [2, 0];
    if (id.includes('quartz')) return [155, 0];
    if (id === 'snow') return [78, 0];
    if (id === 'water' || id === 'lava') return [id === 'water' ? 9 : 11, 0];
    return legacy[id] || [1, 0];
  }

  function volume(blocks, defs) {
    if (blocks?.chunks) return blocks.isV2 && window.SchemCityV2 ? window.SchemCityV2.volume(blocks) : window.SchemCity.volume(blocks);
    const occupied = window.BurnStudioSceneBlocks.occupiedCells(blocks, defs);
    const cells = [...occupied].map(([key, b]) => ({ cell: key.split(',').map(Number), b }));
    if (!cells.length) throw Error('Empty build');
    const { size, min } = window.SchemBuildPlan.bounds(cells);
    const [w, h, l] = size,
      indices = new Uint16Array(w * h * l);
    const palette = [{ id: 'air', props: {} }],
      byName = new Map([['minecraft:air', 0]]);
    for (const { cell, b } of cells) {
      const { id, rot } = b;
      if (!Object.hasOwn(states, id)) throw Error(id);
      const props = Object.fromEntries(states[id] ? states[id].split(',').map((pair) => pair.split('=')) : []);
      if (props.facing && directions.includes(props.facing)) props.facing = directions[rot / 90];
      if (props.axis) props.axis = 'y';
      if (id.endsWith('_leaves')) props.persistent = 'true';
      if (id.endsWith('_stairs')) props.half = b.half || 'bottom';
      if (id.endsWith('_slab')) props.type = b.half || 'bottom';
      if (props.half === 'lower' && cell[1] !== b.cell[1]) props.half = 'upper';
      if (props.part === 'foot' && cell.join() !== b.cell.join()) props.part = 'head';
      if (defs.get(id)?.connect.size)
        directions.forEach((dir, k) => {
          const adjacent = occupied.has(cell.map((v, i) => v + offsets[k][i]).join());
          if (['true', 'false'].includes(props[dir])) props[dir] = String(adjacent);
          else if (props[dir] === 'none' && adjacent) props[dir] = 'low';
        });
      const suffix = Object.entries(props)
        .map((p) => p.join('='))
        .join(',');
      const key = 'minecraft:' + id + (suffix ? '[' + suffix + ']' : '');
      if (!byName.has(key)) {
        byName.set(key, palette.length);
        palette.push({ id, props });
      }
      const [x, y, z] = cell.map((v, i) => v - min[i]);
      indices[(y * l + z) * w + x] = byName.get(key);
    }
    return { size, indices, palette, names: [...byName.keys()], count: cells.length };
  }

  async function encode(blocks, defs, format) {
    const { size, indices, palette, names, count } = volume(blocks, defs);
    const [w, h, l] = size,
      changes = new Set(),
      segments = [],
      bytes = [],
      encoder = new TextEncoder();
    const u16 = (v) => bytes.push((v >>> 8) & 255, v & 255);
    const i32 = (v) => {
      u16(v >>> 16);
      u16(v);
    };
    const i64 = (v) => {
      const n = BigInt(v);
      i32(Number(n >> 32n));
      i32(Number(n & 0xffffffffn));
    };
    const string = (s) => {
      const b = encoder.encode(s);
      u16(b.length);
      bytes.push(...b);
    };
    const tag = (type, name) => {
      bytes.push(type);
      string(name);
    };
    const int = (k, v) => {
      tag(3, k);
      i32(v);
    };
    const text = (k, v) => {
      tag(8, k);
      string(v);
    };
    const end = () => bytes.push(0);
    const compound = (name, body) => {
      tag(10, name);
      body();
      end();
    };
    const list = (key, n = 0, type = 10) => {
      tag(9, key);
      bytes.push(type);
      i32(n);
    };
    const array = (k, data) => {
      tag(7, k);
      i32(data.length);
      segments.push(Uint8Array.from(bytes), data instanceof Uint8Array ? data : Uint8Array.from(data));
      bytes.length = 0;
    };
    const vec = (name, values) => compound(name, () => ['x', 'y', 'z'].forEach((a, i) => int(a, values[i])));
    const dataVersion = 3465; // Java 1.20.1 catalog, including when a newer client reads the file.
    function writePalette(key) {
      list(key, palette.length);
      for (const { id, props } of palette) {
        text('Name', 'minecraft:' + id);
        if (Object.keys(props).length)
          compound('Properties', () => Object.entries(props).forEach(([k, v]) => text(k, v)));
        end();
      }
    }
    if (format === 'nbt') {
      if (size.some((axis) => axis > 48)) throw Error('Structure block limit: 48 × 48 × 48');
      compound('', () => {
        int('DataVersion', dataVersion);
        list('size', 3, 3);
        size.forEach(i32);
        writePalette('palette');
        list('blocks', indices.length);
        indices.forEach((state, i) => {
          list('pos', 3, 3);
          i32(i % w);
          i32(Math.floor(i / (w * l)));
          i32(Math.floor(i / w) % l);
          int('state', state);
          end();
        });
        list('entities');
      });
    } else if (format === 'litematic') {
      compound('', () => {
        int('Version', 6);
        int('SubVersion', 1);
        int('MinecraftDataVersion', dataVersion);
        compound('Metadata', () => {
          text('Name', 'SchemBuild');
          text('Author', 'BurnStudio');
          text('Description', '');
          int('RegionCount', 1);
          int('TotalBlocks', count);
          int('TotalVolume', indices.length);
          vec('EnclosingSize', size);
          for (const k of ['TimeCreated', 'TimeModified']) {
            tag(4, k);
            i64(Date.now());
          }
        });
        compound('Regions', () =>
          compound('Main', () => {
            vec('Position', [0, 0, 0]);
            vec('Size', size);
            writePalette('BlockStatePalette');
            const bits = Math.max(2, Math.ceil(Math.log2(palette.length)));
            const words = new BigUint64Array(Math.ceil((bits * indices.length) / 64));
            indices.forEach((v, i) => {
              if (!v) return;
              const offset = i * bits,
                word = Math.floor(offset / 64),
                shift = offset % 64;
              words[word] |= BigInt(v) << BigInt(shift);
              if (shift + bits > 64) words[word + 1] |= BigInt(v) >> BigInt(64 - shift);
            });
            tag(12, 'BlockStates');
            i32(words.length);
            words.forEach(i64);
            for (const k of ['Entities', 'TileEntities', 'PendingBlockTicks', 'PendingFluidTicks']) list(k);
          })
        );
      });
    } else {
      const v3 = format === 'schem3';
      const schematic = () =>
        compound('Schematic', () => {
          for (const [k, v] of [
            ['Width', w],
            ['Height', h],
            ['Length', l]
          ]) {
            tag(2, k);
            u16(v);
          }
          if (format === 'schematic') {
            text('Materials', 'Alpha');
            const mapping = palette.map((p) => oldBlock(p.id, p.props, changes));
            array(
              'Blocks',
              indices.map((i) => mapping[i][0])
            );
            array(
              'Data',
              indices.map((i) => mapping[i][1])
            );
            list('Entities');
            list('TileEntities');
          } else {
            int('Version', v3 ? 3 : 2);
            int('DataVersion', dataVersion);
            if (!v3) int('PaletteMax', palette.length);
            const data = indices instanceof Uint8Array ? indices : [];
            if (data !== indices)
              for (let v of indices) {
                while (v >= 128) {
                  data.push((v & 127) | 128);
                  v >>>= 7;
                }
                data.push(v);
              }
            const writeBlocks = () => {
              compound('Palette', () => names.forEach((name, i) => int(name, i)));
              array(v3 ? 'Data' : 'BlockData', data);
              list('BlockEntities');
            };
            if (v3) compound('Blocks', writeBlocks);
            else writeBlocks();
            tag(11, 'Offset');
            i32(3);
            i32(0);
            i32(0);
            i32(0);
            list('Entities');
          }
        });
      if (v3) compound('', schematic);
      else schematic();
    }
    const output = new Blob([...segments, Uint8Array.from(bytes)]).stream().pipeThrough(new CompressionStream('gzip'));
    return { bytes: new Uint8Array(await new Response(output).arrayBuffer()), changes: [...changes] };
  }
  window.SchemBuildExport = { encode, volume };
})();
