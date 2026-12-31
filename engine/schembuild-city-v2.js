// CityPlanV2 compiler, sparse state-palette 16³ chunk world, A* terrain router,
// parametric style-independent architecture, fluid-safe basin builder, partial patcher,
// and multi-LOD state-aware section mesher. Shared by BurnStudio UI, worker, and MCP.
(function (root) {
  'use strict';

  const { abs, round, floor, ceil, max, min, hypot, sin, cos, PI } = Math;
  const DIRS = ['north', 'east', 'south', 'west'];
  const DIR_VEC = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
  ];

  const PALETTES = {
    japanese: {
      wall: 'white_concrete',
      wallAlt: 'calcite',
      plinth: 'stone_bricks',
      plinthAlt: 'polished_andesite',
      pillar: 'dark_oak_log',
      accentPillar: 'red_concrete',
      beam: 'dark_oak_log',
      roof: 'black_concrete',
      roofAlt: 'deepslate_tiles',
      roofStair: 'polished_blackstone_stairs',
      roofSlab: 'polished_blackstone_slab',
      roofEdge: 'deepslate_tile_stairs',
      roofEdgeSlab: 'deepslate_tile_slab',
      plank: 'spruce_planks',
      plankStair: 'spruce_stairs',
      plankSlab: 'spruce_slab',
      fence: 'dark_oak_fence',
      wallBlock: 'red_nether_brick_wall',
      glass: 'white_stained_glass',
      door: 'dark_oak_door',
      lantern: 'lantern',
      glow: 'shroomlight',
      tip: 'gold_block',
      road: 'polished_andesite',
      roadAlt: 'stone_bricks',
      roadEdge: 'cobblestone',
      bridgeDeck: 'dark_oak_planks',
      bridgeRail: 'red_concrete',
      bridgeTrim: 'gold_block',
      bed: 'gravel',
      bank: 'stone_bricks'
    },
    sakura: null, // alias to japanese
    medieval: {
      wall: 'white_terracotta',
      wallAlt: 'calcite',
      plinth: 'cobblestone',
      plinthAlt: 'stone_bricks',
      pillar: 'dark_oak_log',
      accentPillar: 'spruce_log',
      beam: 'dark_oak_log',
      roof: 'deepslate_tiles',
      roofAlt: 'deepslate_bricks',
      roofStair: 'deepslate_tile_stairs',
      roofSlab: 'deepslate_tile_slab',
      roofEdge: 'spruce_stairs',
      roofEdgeSlab: 'spruce_slab',
      plank: 'oak_planks',
      plankStair: 'oak_stairs',
      plankSlab: 'oak_slab',
      fence: 'spruce_fence',
      wallBlock: 'cobblestone_wall',
      glass: 'glass',
      door: 'spruce_door',
      lantern: 'lantern',
      glow: 'glowstone',
      tip: 'gold_block',
      road: 'cobblestone',
      roadAlt: 'andesite',
      roadEdge: 'stone_bricks',
      bridgeDeck: 'spruce_planks',
      bridgeRail: 'spruce_fence',
      bridgeTrim: 'stone_bricks',
      bed: 'gravel',
      bank: 'cobblestone'
    },
    alpine: {
      wall: 'calcite',
      wallAlt: 'white_terracotta',
      plinth: 'stone_bricks',
      plinthAlt: 'cobblestone',
      pillar: 'spruce_log',
      accentPillar: 'dark_oak_log',
      beam: 'spruce_log',
      roof: 'dark_prismarine',
      roofAlt: 'prismarine_bricks',
      roofStair: 'dark_prismarine_stairs',
      roofSlab: 'dark_prismarine_slab',
      roofEdge: 'spruce_stairs',
      roofEdgeSlab: 'spruce_slab',
      plank: 'spruce_planks',
      plankStair: 'spruce_stairs',
      plankSlab: 'spruce_slab',
      fence: 'spruce_fence',
      wallBlock: 'stone_brick_wall',
      glass: 'glass',
      door: 'spruce_door',
      lantern: 'lantern',
      glow: 'shroomlight',
      tip: 'gold_block',
      road: 'polished_andesite',
      roadAlt: 'stone_bricks',
      roadEdge: 'cobblestone',
      bridgeDeck: 'spruce_planks',
      bridgeRail: 'spruce_fence',
      bridgeTrim: 'stone_bricks',
      bed: 'gravel',
      bank: 'stone_bricks'
    },
    royal: {
      wall: 'smooth_sandstone',
      wallAlt: 'quartz_block',
      plinth: 'stone_bricks',
      plinthAlt: 'polished_andesite',
      pillar: 'quartz_pillar',
      accentPillar: 'gold_block',
      beam: 'stone_bricks',
      roof: 'warped_planks',
      roofAlt: 'oxidized_cut_copper',
      roofStair: 'warped_stairs',
      roofSlab: 'warped_slab',
      roofEdge: 'oxidized_cut_copper_stairs',
      roofEdgeSlab: 'oxidized_cut_copper_slab',
      plank: 'oak_planks',
      plankStair: 'oak_stairs',
      plankSlab: 'oak_slab',
      fence: 'oak_fence',
      wallBlock: 'stone_brick_wall',
      glass: 'light_blue_stained_glass',
      door: 'dark_oak_door',
      lantern: 'lantern',
      glow: 'sea_lantern',
      tip: 'gold_block',
      road: 'polished_andesite',
      roadAlt: 'calcite',
      roadEdge: 'stone_bricks',
      bridgeDeck: 'stone_bricks',
      bridgeRail: 'stone_brick_wall',
      bridgeTrim: 'gold_block',
      bed: 'sand',
      bank: 'stone_bricks'
    },
    desert: {
      wall: 'sandstone',
      wallAlt: 'smooth_sandstone',
      plinth: 'cut_sandstone',
      plinthAlt: 'terracotta',
      pillar: 'stripped_acacia_log',
      accentPillar: 'terracotta',
      beam: 'acacia_log',
      roof: 'smooth_sandstone',
      roofAlt: 'oxidized_copper',
      roofStair: 'sandstone_stairs',
      roofSlab: 'sandstone_slab',
      roofEdge: 'red_sandstone_stairs',
      roofEdgeSlab: 'red_sandstone_slab',
      plank: 'acacia_planks',
      plankStair: 'acacia_stairs',
      plankSlab: 'acacia_slab',
      fence: 'acacia_fence',
      wallBlock: 'sandstone_wall',
      glass: 'yellow_stained_glass',
      door: 'acacia_door',
      lantern: 'lantern',
      glow: 'glowstone',
      tip: 'gold_block',
      road: 'sandstone',
      roadAlt: 'smooth_sandstone',
      roadEdge: 'terracotta',
      bridgeDeck: 'sandstone',
      bridgeRail: 'sandstone_wall',
      bridgeTrim: 'terracotta',
      bed: 'sand',
      bank: 'sandstone'
    },
    gothic: {
      wall: 'deepslate_bricks',
      wallAlt: 'stone_bricks',
      plinth: 'cobbled_deepslate',
      plinthAlt: 'blackstone',
      pillar: 'polished_blackstone',
      accentPillar: 'red_nether_bricks',
      beam: 'dark_oak_log',
      roof: 'deepslate_tiles',
      roofAlt: 'blackstone',
      roofStair: 'deepslate_tile_stairs',
      roofSlab: 'deepslate_tile_slab',
      roofEdge: 'polished_blackstone_stairs',
      roofEdgeSlab: 'polished_blackstone_slab',
      plank: 'dark_oak_planks',
      plankStair: 'dark_oak_stairs',
      plankSlab: 'dark_oak_slab',
      fence: 'dark_oak_fence',
      wallBlock: 'deepslate_brick_wall',
      glass: 'purple_stained_glass',
      door: 'dark_oak_door',
      lantern: 'soul_lantern',
      glow: 'sea_lantern',
      tip: 'amethyst_block',
      road: 'deepslate_bricks',
      roadAlt: 'andesite',
      roadEdge: 'cobbled_deepslate',
      bridgeDeck: 'deepslate_bricks',
      bridgeRail: 'deepslate_brick_wall',
      bridgeTrim: 'polished_blackstone',
      bed: 'gravel',
      bank: 'cobbled_deepslate'
    },
    modern: {
      wall: 'white_concrete',
      wallAlt: 'gray_concrete',
      plinth: 'polished_andesite',
      plinthAlt: 'black_concrete',
      pillar: 'black_concrete',
      accentPillar: 'cyan_terracotta',
      beam: 'gray_concrete',
      roof: 'smooth_stone',
      roofAlt: 'gray_concrete',
      roofStair: 'smooth_quartz_stairs',
      roofSlab: 'smooth_stone_slab',
      roofEdge: 'polished_blackstone_slab',
      roofEdgeSlab: 'smooth_stone_slab',
      plank: 'birch_planks',
      plankStair: 'birch_stairs',
      plankSlab: 'birch_slab',
      fence: 'iron_bars',
      wallBlock: 'polished_andesite_wall',
      glass: 'cyan_stained_glass',
      door: 'iron_door',
      lantern: 'sea_lantern',
      glow: 'sea_lantern',
      tip: 'sea_lantern',
      road: 'gray_concrete',
      roadAlt: 'polished_andesite',
      roadEdge: 'white_concrete',
      bridgeDeck: 'smooth_stone',
      bridgeRail: 'iron_bars',
      bridgeTrim: 'black_concrete',
      bed: 'gravel',
      bank: 'polished_andesite'
    },
    brick: null,
    coastal: null
  };
  PALETTES.sakura = PALETTES.japanese;
  PALETTES.brick = { ...PALETTES.medieval, wall: 'bricks', wallAlt: 'terracotta', roof: 'deepslate_tiles' };
  PALETTES.coastal = { ...PALETTES.medieval, wall: 'white_terracotta', wallAlt: 'sandstone', roof: 'oxidized_cut_copper', roofStair: 'oxidized_cut_copper_stairs', roofSlab: 'oxidized_cut_copper_slab', plank: 'birch_planks', plankStair: 'birch_stairs', plankSlab: 'birch_slab' };

  function pal(theme, overrides) {
    const base = PALETTES[theme] || PALETTES.alpine;
    if (!overrides) return base;
    const out = { ...base };
    const states = root.SchemBuildData?.states || {};
    for (const [k, v] of Object.entries(overrides)) {
      if (typeof v === 'string' && Object.hasOwn(states, v)) out[k] = v;
    }
    return out;
  }

  function formatState(id, props) {
    const keys = Object.keys(props || {}).sort();
    if (!keys.length) return id;
    return id + '[' + keys.map((k) => k + '=' + props[k]).join(',') + ']';
  }

  function parseState(raw) {
    if (!raw || raw === 'air') return { id: 'air', props: {} };
    const s = String(raw).replace(/^minecraft:/, '');
    const i = s.indexOf('[');
    if (i < 0) return { id: s, props: {} };
    const id = s.slice(0, i);
    const body = s.slice(i + 1, s.endsWith(']') ? -1 : s.length);
    const props = {};
    if (body) {
      for (const pair of body.split(',')) {
        const eq = pair.indexOf('=');
        if (eq > 0) props[pair.slice(0, eq)] = pair.slice(eq + 1);
      }
    }
    return { id, props };
  }

  function defaultPropsFor(id) {
    const raw = root.SchemBuildData?.states?.[id];
    if (!raw) return {};
    const out = {};
    for (const pair of raw.split(',')) {
      const eq = pair.indexOf('=');
      if (eq > 0) out[pair.slice(0, eq)] = pair.slice(eq + 1);
    }
    if (id.endsWith('_leaves')) out.persistent = 'true';
    return out;
  }

  function rotateFacing(facing, deg) {
    const i = DIRS.indexOf(facing);
    if (i < 0) return facing;
    return DIRS[(i + ((deg / 90) & 3) + 4) & 3];
  }

  function rotateAxis(axis, deg) {
    if (((deg / 90) & 1) === 0) return axis;
    return axis === 'x' ? 'z' : axis === 'z' ? 'x' : axis;
  }

  function hash2(x, z, seed) {
    let n = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1274126177)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function smoothNoise(x, z, scale, seed) {
    const fx = x / scale,
      fz = z / scale;
    const ix = floor(fx),
      iz = floor(fz);
    const u = fx - ix,
      v = fz - iz;
    const su = u * u * (3 - 2 * u),
      sv = v * v * (3 - 2 * v);
    const a = hash2(ix, iz, seed),
      b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed),
      d = hash2(ix + 1, iz + 1, seed);
    return (a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv;
  }

  function quickHash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  // Sparse 16³ state-palette world supporting negative coords & odd sizes up to 1024.
  function createWorld(planV2) {
    const P = root.SchemCityPlanV2;
    const checked = P.validatePlan(planV2);
    if (!checked.ok) {
      throw Error('Invalid CityPlanV2: ' + checked.errors.map((e) => `${e.path}: ${e.reason}`).join('; '));
    }
    const p = checked.plan;
    const N = p.site.size;
    const r = p.site.r;
    const minY = p.site.minY;
    const maxY = p.site.maxY;
    const yBase = minY;
    const chunks = new Map();
    const palette = ['air'];
    const basePalette = ['air'];
    const propsPalette = [{}];
    const colors = [0];
    const totals = [0];
    const lookup = new Map([['air', 0]]);
    const attributes = new Map(); // backward-compat shim for SchemBuildView

    const M = root.SchemCityMaterials;
    const key = (x, y, z) => ((((y - yBase) >> 4) * 64 + ((z + r) >> 4)) * 64 + ((x + r) >> 4)) | 0;
    const idx = (x, y, z) => ((((y - yBase) & 15) << 8) | (((z + r) & 15) << 4) | ((x + r) & 15)) | 0;
    const inside = (x, y, z) => x >= -r && x < N - r && z >= -r && z < N - r && y >= minY && y < maxY;

    function register(id, props = {}) {
      if (!id || id === 'air' || id === 'cave_air' || id === 'void_air') return 0;
      // A theme may substitute concrete for logs or sea lanterns for lanterns.
      // Carry directional properties only when the replacement block supports them.
      const merged = defaultPropsFor(id);
      for (const key of Object.keys(props)) {
        if (Object.hasOwn(merged,key) || !Object.hasOwn(root.SchemBuildData?.states || {},id)) merged[key] = props[key];
      }
      if (id.endsWith('_leaves')) merged.persistent = 'true';
      const canonical = formatState(id, merged);
      if (lookup.has(canonical)) return lookup.get(canonical);
      if (palette.length >= 65535) throw Error('State palette limit exceeded');
      const code = palette.length;
      lookup.set(canonical, code);
      palette.push(canonical);
      basePalette.push(id);
      propsPalette.push(merged);
      const col = M ? M.colorInt(id, 'side', merged, 1) : 0x987b69;
      colors.push(col);
      totals.push(0);
      return code;
    }

    function get(x, y, z) {
      if (!inside(x, y, z)) return 0;
      return chunks.get(key(x, y, z))?.[idx(x, y, z)] || 0;
    }
    function getId(x, y, z) {
      return basePalette[get(x, y, z)] || 'air';
    }
    function getProps(x, y, z) {
      return propsPalette[get(x, y, z)] || {};
    }
    function getState(x, y, z) {
      return palette[get(x, y, z)] || 'air';
    }

    let count = 0;
    function setState(x, y, z, id, props = {}) {
      if (!inside(x, y, z)) return;
      const k = key(x, y, z),
        i = idx(x, y, z);
      const v = register(id, props);
      let a = chunks.get(k);
      if (!a) {
        if (!v) return;
        a = new Uint16Array(4096);
        chunks.set(k, a);
      }
      const prev = a[i];
      if (prev === v) return;
      if (prev) {
        totals[prev]--;
        count--;
      }
      if (v) {
        totals[v]++;
        count++;
      }
      a[i] = v;
    }

    // Legacy compatible set(x, y, z, id, rot, half)
    function set(x, y, z, rawId, rot = 0, half = 'bottom') {
      if (!inside(x, y, z)) return;
      const parsed = parseState(rawId);
      const id = parsed.id;
      if (id === 'air' || id === 'cave_air' || id === 'void_air') {
        setState(x, y, z, 'air');
        return;
      }
      const props = { ...defaultPropsFor(id), ...parsed.props };
      if (rot && props.facing && DIRS.includes(props.facing)) props.facing = DIRS[((rot / 90) & 3)];
      if (id.endsWith('_stairs')) props.half = half;
      if (id.endsWith('_slab') && props.type !== 'double') props.type = half;
      setState(x, y, z, id, props);
    }

    function each(fn, only) {
      for (const [k, a] of chunks) {
        if (only && !only.has(k)) continue;
        const bx = (k & 63) * 16 - r;
        const bz = ((k >> 6) & 63) * 16 - r;
        const by = (k >> 12) * 16 + yBase;
        for (let i = 0; i < 4096; i++) {
          const c = a[i];
          if (c) fn(bx + (i & 15), by + (i >> 8), bz + ((i >> 4) & 15), c, k);
        }
      }
    }

    function info() {
      let lo = maxY,
        hi = minY;
      each((x, y) => {
        if (y < lo) lo = y;
        if (y > hi) hi = y;
      });
      if (lo > hi) {
        lo = 0;
        hi = 0;
      }
      return {
        min: [-r, lo, -r],
        max: [N - r - 1, hi, N - r - 1],
        size: [N, hi - lo + 1, N],
        count,
        types: totals.reduce((s, n, i) => s + (i > 0 && n > 0 ? 1 : 0), 0)
      };
    }

    return {
      isV2: true,
      type: P.TYPE_V2,
      p,
      r,
      N,
      minY,
      maxY,
      yBase,
      chunks,
      palette,
      basePalette,
      propsPalette,
      colors,
      totals,
      attributes,
      get,
      getId,
      getProps,
      getState,
      set,
      setState,
      each,
      info,
      key,
      inside,
      sites: [],
      spawn: [0, 1, 0],
      spawnTarget: null,
      warnings: [],
      issues: [],
      waterZones: [],
      roads: new Uint8Array(N * N),
      ground: new Int16Array(N * N),
      completedStages: [],
      checkpoints: {}
    };
  }

  // Tiny binary min-heap for A* pathfinding
  class MinHeap {
    constructor() {
      this.a = [];
    }
    push(k, f) {
      const a = this.a;
      a.push([k, f]);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p][1] <= a[i][1]) break;
        const t = a[p];
        a[p] = a[i];
        a[i] = t;
        i = p;
      }
    }
    pop() {
      const a = this.a;
      if (!a.length) return null;
      const top = a[0];
      const last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        while (true) {
          const l = i * 2 + 1,
            ri = l + 1;
          let m = i;
          if (l < a.length && a[l][1] < a[m][1]) m = l;
          if (ri < a.length && a[ri][1] < a[m][1]) m = ri;
          if (m === i) break;
          const t = a[m];
          a[m] = a[i];
          a[i] = t;
          i = m;
        }
      }
      return top[0];
    }
    get size() {
      return this.a.length;
    }
  }

  function distToSeg(px, pz, ax, az, bx, bz) {
    const dx = bx - ax,
      dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 ? max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
    return hypot(px - (ax + t * dx), pz - (az + t * dz));
  }
  function distToPoly(px, pz, pts) {
    if (pts.length === 1) return hypot(px - pts[0][0], pz - pts[0][1]);
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) best = min(best, distToSeg(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    return best;
  }
  function pointInPoly(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0],
        zi = poly[i][1],
        xj = poly[j][0],
        zj = poly[j][1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
    }
    return inside;
  }

  // Generate full CityPlanV2 world with strict mode, real terrain, hydrology-first basins,
  // weighted A* routing to actual entrances, parametric state-rich architecture,
  // water fill after bridges/piers, fluid repair, and validation.
  function generate(rawPlan, progress = () => {}, opts = {}) {
    const P = root.SchemCityPlanV2;
    const W = createWorld(rawPlan);
    const { p, N, r, setState, getId, getProps, inside } = W;
    const enhanced = p.meta.generatorVersion !== '2.0.1';
    const cell = (x, z) => (z + r) * N + x + r;
    const shouldCancel = opts.shouldCancel || (() => false);
    const checkCancel = () => {
      if (shouldCancel()) throw Error('cancelled');
    };
    const stageOrder = ['terrain', 'hydrology', 'district', 'structure', 'connect', 'water', 'detail', 'validate'];
    const stopAfter = opts.stage ? stageOrder.indexOf(opts.stage) : stageOrder.length - 1;
    const stopIdx = stopAfter >= 0 ? stopAfter : stageOrder.length - 1;
    const inputHash = quickHash(JSON.stringify({ ...p, checkpoints: undefined }));
    W.inputHash = inputHash;

    const forbidden = new Set(p.rules.forbid);
    const noPlants = ['vegetation','decoration','plants','greenery'].some(k=>forbidden.has(k));
    const season = p.meta.season;
    const snow = season === 'winter';
    const autumn = season === 'autumn';
    const desert = p.meta.theme === 'desert';
    const surfaceBlock = desert ? 'sand' : snow ? 'snow_block' : 'grass_block';
    const subBlock = desert ? 'sandstone' : 'dirt';
    const themePal = pal(p.meta.theme);

    const ground = W.ground;
    const waterMask = new Uint8Array(N * N);
    const waterSurfaceY = new Int16Array(N * N).fill(-999);
    const blocked = new Uint8Array(N * N); // hard block for A* (buildings/locks)
    const roadMask = W.roads;

    const box = (x1, y1, z1, x2, y2, z2, id, props = {}) => {
      const lx = min(x1, x2), hx = max(x1, x2);
      const ly = min(y1, y2), hy = max(y1, y2);
      const lz = min(z1, z2), hz = max(z1, z2);
      for (let y = ly; y <= hy; y++)
        for (let z = lz; z <= hz; z++)
          for (let x = lx; x <= hx; x++) setState(x, y, z, id, props);
    };

    const connectWallsAndFences = (x1, y1, z1, x2, y2, z2) => {
      const lx = max(-r, min(x1, x2)), hx = min(N - r - 1, max(x1, x2));
      const ly = max(W.minY, min(y1, y2)), hy = min(W.maxY - 1, max(y1, y2));
      const lz = max(-r, min(z1, z2)), hz = min(N - r - 1, max(z1, z2));
      for (let y = ly; y <= hy; y++) {
        for (let z = lz; z <= hz; z++) {
          for (let x = lx; x <= hx; x++) {
            const id = getId(x, y, z);
            if (!/(_wall|_fence|_pane|^iron_bars)$/.test(id)) continue;
            const cur = { ...getProps(x, y, z) };
            for (let k = 0; k < 4; k++) {
              const nid = getId(x + DIR_VEC[k][0], y, z + DIR_VEC[k][1]);
              const solid = nid !== 'air' && nid !== 'water' && !/_leaves$|^poppy$|^dandelion$|^grass$/.test(nid);
              if (id.endsWith('_wall')) cur[DIRS[k]] = solid ? 'low' : 'none';
              else cur[DIRS[k]] = solid ? 'true' : 'false';
            }
            setState(x, y, z, id, cur);
          }
        }
      }
    };

    // === Stage 0: Terrain ===
    progress('terrain');
    checkCancel();
    const minBase = max(W.minY + 4, (p.meta.baseY || 0) - 10);
    const cache = opts.resume;
    const basinCells = [];
    const recipe = JSON.stringify({ ...p, checkpoints: undefined });
    if (cache?.recipe === recipe && cache.version === 2 && cache.ground?.length === ground.length) {
      ground.set(cache.ground);
      waterMask.set(cache.waterMask);
      waterSurfaceY.set(cache.waterSurfaceY);
      W.waterZones = cache.zones;
      W.warnings = cache.warnings;
      W.completedStages.push('terrain');
      W.resumed = true;
      for (const cell of cache.basins) basinCells.push(cell);
    } else {
    for (let z = -r; z < N - r; z++) {
      for (let x = -r; x < N - r; x++) {
        let h = p.meta.baseY || 0;
        const gentle = (smoothNoise(x, z, 28, p.meta.seed) - 0.5) * 2.2;
        h += gentle * (p.terrain.length ? 0.65 : 0.35);
        for (const t of p.terrain) {
          const rugged = enhanced && ['ridge','cliff','hill','gorge'].includes(t.kind);
          const inPoly = t.xz.length >= 3 && ['plateau', 'sea', 'terrace', 'basin'].includes(t.kind) && pointInPoly(x, z, t.xz);
          let d = inPoly ? 0 : distToPoly(x, z, t.xz);
          if (rugged && d < t.width + t.falloff + 18) {
            // Warp the ridge on two spatial scales. Keep engineered terraces level.
            const warp = min(16, t.width * .55);
            d = distToPoly(x + warp * (smoothNoise(x,z,38,p.meta.seed+61)-.5),
              z + warp * (smoothNoise(x,z,28,p.meta.seed+83)-.5), t.xz);
          }
          const inf = max(0, 1 - max(0, d - t.width * 0.5) / max(1, t.falloff));
          if (inf <= 0) continue;
          let sm = inf * inf * (3 - 2 * inf);
          if (rugged) {
            const coarse = smoothNoise(x,z,34,p.meta.seed+12);
            const spur = 1 - abs(2*smoothNoise(x,z,13,p.meta.seed+43)-1);
            const crag = smoothNoise(x,z,5,p.meta.seed+22);
            sm *= .53 + .77*coarse + .24*spur + .16*crag;
          }
          if (t.kind === 'valley' || t.kind === 'gorge' || t.kind === 'basin' || t.kind === 'sea') {
            h += (t.rise < 0 ? t.rise : -abs(t.rise || 6)) * sm;
          } else if (t.kind === 'slope') {
            const p0 = t.xz[0],
              p1 = t.xz[t.xz.length - 1];
            const vx = p1[0] - p0[0],
              vz = p1[1] - p0[1];
            const l2 = vx * vx + vz * vz || 1;
            const proj = max(0, min(1, ((x - p0[0]) * vx + (z - p0[1]) * vz) / l2));
            h += proj * (t.rise || 10) * sm;
          } else if (t.kind === 'terrace') {
            const stepH = t.stepHeight || 3;
            const rawRise = (t.rise || 8) * sm;
            h += round(rawRise / stepH) * stepH;
          } else {
            h += (t.rise || 8) * sm;
          }
        }
        ground[cell(x, z)] = clampHeight(round(h), minBase + 2, W.maxY - 40);
      }
    }
    W.completedStages.push('terrain');

    // === Stage 1: Hydrology (carve continuous bed & bank BEFORE structures and water fill) ===
    progress('hydrology');
    for (const h of p.hydrology) {
      if (p.rules.forbid.includes('water')) {
        W.warnings.push('Hydrology skipped due to forbid:water: ' + h.id);
        continue;
      }
      if (h.kind === 'fountain') continue; // fountains built in structure stage with catch basin
      const isArea = h.xz.length >= 3 && ['lake', 'pond', 'sea', 'basin'].includes(h.kind);
      let minX = r, maxX = -r, minZ = r, maxZ = -r;
      const samplePts = [];
      for (let z = -r; z < N - r; z++) {
        for (let x = -r; x < N - r; x++) {
          const hit = isArea ? pointInPoly(x, z, h.xz) : distToPoly(x, z, h.xz) <= h.width * 0.5;
          if (hit) {
            samplePts.push(cell(x, z));
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (z < minZ) minZ = z;
            if (z > maxZ) maxZ = z;
          }
        }
      }
      if (!samplePts.length) continue;
      // Pick waterY slightly below the median rim height so banks naturally contain the water!
      let wy = h.waterY;
      if (wy === null) {
        // A tributary must not infer its surface from an already excavated
        // riverbed. Join the existing surface unless a drop was requested.
        const joins = new Map();
        const rimYs = [];
        for (const k of samplePts) {
          const px = (k % N) - r, pz = floor(k / N) - r;
          for (const [dx, dz] of DIR_VEC) {
            if (!inside(px + dx, 0, pz + dz)) continue;
            const adjacent = cell(px + dx, pz + dz);
            if (waterMask[adjacent]) {
              const level = waterSurfaceY[adjacent];
              joins.set(level, (joins.get(level) || 0) + 1);
            } else rimYs.push(ground[adjacent]);
          }
        }
        rimYs.sort((a, b) => a - b);
        wy = rimYs.length ? max(W.minY + 4, rimYs[floor(rimYs.length * 0.25)] - 1) : -1;
        if (!h.allowFall && joins.size) wy = [...joins].sort((a,b)=>b[1]-a[1])[0][0];
      }
      // Keep water 1 block inside map boundaries so NBT edges never spill to void.
      for (let z = max(-r + 1, minZ - 2); z <= min(N - r - 2, maxZ + 2); z++) {
        for (let x = max(-r + 1, minX - 2); x <= min(N - r - 2, maxX + 2); x++) {
          const d = isArea ? (pointInPoly(x, z, h.xz) ? 0 : distToPoly(x, z, h.xz)) : distToPoly(x, z, h.xz);
          const half = isArea ? 0 : h.width * 0.5;
          const k = cell(x, z);
          if (d <= half) {
            // Margin 1 block from border becomes retaining bank
            if (x === -r + 1 || x === N - r - 2 || z === -r + 1 || z === N - r - 2) {
              ground[k] = max(ground[k], wy + 1);
              continue;
            }
            const t = isArea ? 1 : max(0.3, 1 - (d / max(1, half)) * 0.45);
            const bedY = max(W.minY + 2, wy - max(1, round(h.depth * t)));
            ground[k] = min(ground[k], bedY);
            waterMask[k] = 1;
            waterSurfaceY[k] = max(waterSurfaceY[k], wy);
            basinCells.push([x, z, wy, bedY, h.bedMaterial || themePal.bed, h.bankMaterial || themePal.bank]);
          } else if (d <= half + 2.1 && !waterMask[k]) {
            // Retaining bank rim at or above waterY!
            if (ground[k] < wy + 1) ground[k] = wy + 1;
          }
        }
      }
      W.waterZones.push({
        id: h.id,
        kind: h.kind,
        min: [max(-r + 1, minX - 1), wy - h.depth - 1, max(-r + 1, minZ - 1)],
        max: [min(N - r - 2, maxX + 1), wy + 1, min(N - r - 2, maxZ + 1)],
        waterY: wy,
        allowFall: !!h.allowFall
      });
    }

    // Cache only height fields, not meshes or expanded block arrays.
    if (opts.checkpoint && basinCells.length <= 150000) opts.checkpoint({
      version:2, recipe, ground, waterMask, waterSurfaceY, zones:W.waterZones,
      warnings:W.warnings, basins:basinCells.map(row=>row.slice(0,4))
    });
    }
    progress('hydrology',1,1);
    // Write terrain solid mass (bed + dirt + stone + caves)
    const caveFeats = p.terrain.filter((t) => t.kind === 'cave');
    for (let z = -r; z < N - r; z++) {
      for (let x = -r; x < N - r; x++) {
        const k = cell(x, z);
        const y = ground[k];
        const isW = waterMask[k] === 1;
        const floorBot = max(W.minY, min(minBase, y - 4));
        // Expose strata on cut faces. Derive slope from the finished height field,
        // so resumed checkpoints and fresh worlds select the same surfaces.
        let top = surfaceBlock, under = subBlock, rock = null;
        if (enhanced && !isW && p.terrain.length && x > -r && x < N-r-1 && z > -r && z < N-r-1) {
          const slope = max(abs(ground[k+1]-ground[k-1]),abs(ground[k+N]-ground[k-N]));
          const drop = y - min(ground[k+1],ground[k-1],ground[k+N],ground[k-N]);
          if (slope >= 2 || drop >= 2) {
            const grain = smoothNoise(x,z,7,p.meta.seed+17);
            if (slope >= 3 || drop >= 2 || grain > .67) {
              rock = desert ? ['sandstone','smooth_sandstone','cut_sandstone'] :
                ['tuff','stone','andesite','cobblestone'];
              const band = floor((y + grain*9)/4);
              top = rock[((band % rock.length)+rock.length)%rock.length];
              under = grain < .34 ? rock[0] : rock[1];
            } else if (!desert && !snow && grain < .37) {
              top = grain < .23 ? 'coarse_dirt' : 'moss_block';
            }
          }
        }
        for (let j = floorBot; j <= y; j++) {
          let carve = false;
          if (!isW && j < y - 2 && j > floorBot + 1 && caveFeats.length) {
            for (const cf of caveFeats) {
              if (distToPoly(x, z, cf.xz) < cf.width * 0.45 && sin(x * 0.16 + j * 0.25) + cos(z * 0.15 - j * 0.22) > 0.35) {
                carve = true;
                break;
              }
            }
          }
          if (carve) continue;
          const mat =
            j === y
              ? isW
                ? themePal.bed
                : top
              : j >= y - 2
                ? isW
                  ? 'stone'
                  : under
                : rock && j >= y-8 ? rock[abs(floor(j/3)) % rock.length] : 'stone';
          setState(x, j, z, mat);
        }
      }
    }
    W.completedStages.push('hydrology');
    if (stopIdx <= 1) {
      progress('hydrology');
      return W;
    }

    // === Stage 2: Districts & Parcels & Landmarks resolution ===
    progress('district');
    checkCancel();
    const parcelMap = new Map(p.parcels.map((q) => [q.id, q]));
    const siteList = [];
    const nodePos = new Map(); // id -> [x, y, z]

    // Helper to terrace a pad cleanly without bulldozing the entire map to Y=0.
    const padFoundation = (cx, cz, hw, hd, targetY, mat, wallMat) => {
      for (let z = cz - hd; z <= cz + hd; z++) {
        for (let x = cx - hw; x <= cx + hw; x++) {
          if (!inside(x, targetY, z)) continue;
          const gy = ground[cell(x, z)];
          // Clear space above pad
          for (let y = targetY + 1; y <= max(gy, targetY + 1); y++) setState(x, y, z, 'air');
          // Retain downward to original terrain so nothing floats on slopes!
          const bot = min(gy, targetY - 1);
          for (let y = bot; y <= targetY; y++) {
            const border = x === cx - hw || x === cx + hw || z === cz - hd || z === cz + hd;
            setState(x, y, z, y === targetY ? mat : border ? wallMat : 'dirt');
          }
          ground[cell(x, z)] = targetY;
          if (waterMask[cell(x, z)]) {
            // Pier/terrace displaces water only where explicitly paved; avoid cutting river unless small pad.
            waterMask[cell(x, z)] = 0;
          }
        }
      }
    };

    const resolveGroundY = (x, z, hw = 4, hd = 4) => {
      const ys = [];
      for (let dz = -hd; dz <= hd; dz += max(1, floor(hd / 2))) {
        for (let dx = -hw; dx <= hw; dx += max(1, floor(hw / 2))) {
          const px = x + dx,
            pz = z + dz;
          if (inside(px, 0, pz) && !waterMask[cell(px, pz)]) ys.push(ground[cell(px, pz)]);
        }
      }
      if (!ys.length) return p.meta.baseY || 0;
      ys.sort((a, b) => a - b);
      return ys[floor(ys.length * 0.55)];
    };

    // Place buildings defined in planV2
    const entrances = new Map();
    const isHouse = kind => !['gate_torii','torii','pagoda','market','portal','tower','skyscraper','fountain','dock','garden','park','custom'].includes(kind);
    for (const b of p.buildings) {
      if (p.rules.forbid.includes(b.archetype)) {
        W.warnings.push('Building skipped due to forbid:' + b.archetype + ' (' + b.id + ')');
        continue;
      }
      const parcel = b.parcel ? parcelMap.get(b.parcel) : null;
      const xz = b.xz || parcel?.xz || [0, 0];
      const bx = xz[0], bz = xz[1];
      const house = isHouse(b.archetype);
      const side = house ? DIRS.indexOf(b.entrance?.side) : -1;
      const turn = side < 0 ? 0 : (side + 2) % 4;
      const rot = ((b.rot ?? parcel?.rot ?? 0) + turn * 90) % 360;
      const extent = n => house ? max(3, min(14, floor(n / 2))) : floor(n / 2);
      const hw = extent(turn % 2 ? b.d : b.w), hd = extent(turn % 2 ? b.w : b.d);
      const wx = rot % 180 ? hd : hw, wz = rot % 180 ? hw : hd;
      const by = b.y !== null ? b.y : parcel?.elevation ?? resolveGroundY(bx, bz, wx, wz);
      const doorU = house ? max(2-hw, min(hw-2, round(Number(b.entrance?.offset) || 0))) : 0;
      const [dx,dz] = DIR_VEC[(2 + rot / 90) % 4];
      const lateral = b.mirror ? -doorU : doorU;
      const entranceXZ = [bx + dx * (hd+1) + dz*lateral, bz + dz * (hd+1) - dx*lateral];
      if (house) entrances.set(cell(...entranceXZ), by);
      const entry = {
        ...b,
        id: b.id,
        kind: b.archetype,
        x: bx,
        y: by,
        z: bz,
        a: max(hw, hd),
        hw,
        hd,
        rot,
        entranceXZ, doorU, house
      };
      siteList.push(entry);
      nodePos.set(b.id, [bx, by, bz]);
      nodePos.set(b.id + '.entrance', [entranceXZ[0], by, entranceXZ[1]]);
      // Also support aliases like pagoda.south
      nodePos.set(b.id + '.south', [bx, by, bz + hd + 1]);
      nodePos.set(b.id + '.north', [bx, by, bz - hd - 1]);
      nodePos.set(b.id + '.east', [bx + hw + 1, by, bz]);
      nodePos.set(b.id + '.west', [bx - hw - 1, by, bz]);
      // Mark footprint as blocked for A* routing (except open gates like torii, where only pillars block!).
      if (['gate_torii', 'torii'].includes(b.archetype)) {
        const phw = max(4, min(7, hw));
        for (const s of [-1, 1]) {
          for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
              const px = b.rot % 180 === 0 ? bx + s * (phw - 1) + dx : bx + dx;
              const pz = b.rot % 180 === 0 ? bz + dz : bz + s * (phw - 1) + dz;
              if (inside(px, 0, pz)) blocked[cell(px, pz)] = 1;
            }
          }
        }
      } else if (!['park', 'garden'].includes(b.archetype)) {
        const margin = 0;
        for (let z = bz - wz - margin; z <= bz + wz + margin; z++) {
          for (let x = bx - wx - margin; x <= bx + wx + margin; x++) {
            if (inside(x, 0, z)) blocked[cell(x, z)] = 1;
          }
        }
      }
    }

    // Register landmark nodes
    for (const lm of p.landmarks) {
      if (!nodePos.has(lm.id)) {
        const ly = resolveGroundY(lm.xz[0], lm.xz[1], 3, 3);
        nodePos.set(lm.id, [lm.xz[0], ly, lm.xz[1]]);
      }
    }

    // Spawn registration (NEVER randomly picks first fountain or forces [93, 1, 4]!)
    if (p.spawn) {
      const sx = p.spawn.xz[0], sz = p.spawn.xz[1];
      const sy = p.spawn.y !== null ? p.spawn.y : resolveGroundY(sx, sz, 2, 2) + 1;
      W.spawn = [sx, sy, sz];
      nodePos.set(p.spawn.id, [sx, sy - 1, sz]);
      if (p.spawn.lookAt) {
        const t = nodePos.get(p.spawn.lookAt) || null;
        if (t) W.spawnTarget = { id: p.spawn.lookAt, x: t[0], y: t[1], z: t[2], xz: [t[0], t[2]] };
      }
    } else if (siteList.length) {
      const first = siteList[0];
      const ex = first.entranceXZ[0], ez = first.entranceXZ[1] + 10;
      const sy = resolveGroundY(ex, ez, 2, 2) + 1;
      W.spawn = [ex, sy, ez];
      W.spawnTarget = { id: first.id, x: first.x, y: first.y, z: first.z, xz: [first.x, first.z] };
    } else {
      W.spawn = [0, ground[cell(0, 0)] + 1, 0];
    }

    W.sites = siteList;
    W.completedStages.push('district');
    if (stopIdx <= 2) return W;

    // === Stage 3: Parametric State-Rich Architecture ===
    progress('structure');
    checkCancel();

    const makeLocal = (b) => {
      const turn = b.rot || 0;
      const tx = (u, w) => {
        if (b.mirror) u = -u;
        const [rx, rz] = [
          [u, w],
          [-w, u],
          [-u, -w],
          [w, -u]
        ][(turn / 90) & 3];
        return [b.x + rx, b.z + rz];
      };
      return {
        tx,
        put(u, v, w, id, props = {}) {
          if (!id) return;
          if (!enhanced && b.house && b.footprint.toUpperCase() === 'L' && u > 0 && w < 0) return;
          const [wx, wz] = tx(u, w);
          const wy = b.y + v;
          if (!inside(wx, wy, wz)) return;
          const rp = { ...props };
          if (b.mirror) {
            if (rp.facing === 'east' || rp.facing === 'west') rp.facing = rp.facing === 'east' ? 'west' : 'east';
            if (rp.hinge) rp.hinge = rp.hinge === 'left' ? 'right' : 'left';
          }
          if (rp.facing) rp.facing = rotateFacing(rp.facing, turn);
          if (rp.axis) rp.axis = rotateAxis(rp.axis, turn);
          setState(wx, wy, wz, id, rp);
        },
        box(u1, v1, w1, u2, v2, w2, id, props = {}) {
          const lu = min(u1, u2), hu = max(u1, u2);
          const lv = min(v1, v2), hv = max(v1, v2);
          const lw = min(w1, w2), hw = max(w1, w2);
          for (let v = lv; v <= hv; v++)
            for (let w = lw; w <= hw; w++)
              for (let u = lu; u <= hu; u++) this.put(u, v, w, id, props);
        },
        stairs(u, v, w, id, localFacing = 'north', half = 'bottom') {
          this.put(u, v, w, id, { facing: localFacing, half, shape: 'straight' });
        },
        slab(u, v, w, id, type = 'bottom') {
          this.put(u, v, w, id, { type });
        },
        door(u, v, w, id, localFacing = 'north', hinge = 'left') {
          this.put(u, v, w, id, { facing: localFacing, half: 'lower', open: 'false', hinge });
          this.put(u, v + 1, w, id, { facing: localFacing, half: 'upper', open: 'false', hinge });
        },
        hangingLantern(u, v, w, id = 'lantern') {
          this.put(u, v, w, id, { hanging: 'true' });
        }
      };
    };

    const buildTorii = (b, bp, L) => {
      const hw = max(4, min(7, b.hw));
      const H = max(9, b.floors * 3 + 3);
      // Stone pedestals grounded cleanly into terrain
      for (const s of [-1, 1]) {
        const px = s * (hw - 1);
        L.box(px - 1, -4, -1, px + 1, 0, 1, bp.plinth);
        L.box(px - 1, 1, -1, px + 1, 1, 1, bp.roofAlt);
        L.box(px, 2, 0, px, H - 1, 0, bp.accentPillar);
        L.box(px, 1, 0, px, 2, 0, bp.roof); // dark collar base
        // Side buttress props (chigo-bashira style)
        L.put(px, 3, -1, bp.accentPillar);
        L.put(px, 3, 1, bp.accentPillar);
      }
      // Lower tie beam (nuki) extending past pillars
      L.box(-hw - 1, H - 3, 0, hw + 1, H - 3, 0, bp.accentPillar);
      L.put(-hw - 1, H - 3, 0, bp.roofEdgeSlab || bp.roofSlab, { type: 'top' });
      L.put(hw + 1, H - 3, 0, bp.roofEdgeSlab || bp.roofSlab, { type: 'top' });
      // Strut tablet (gakuzuka)
      L.box(-1, H - 2, 0, 1, H - 1, 0, bp.roof);
      L.put(0, H - 2, 1, bp.tip);
      L.put(0, H - 2, -1, bp.tip);
      // Upper sweeping lintel (kasagi + shimaki) with upturned ends!
      L.box(-hw - 1, H, -1, hw + 1, H, 1, bp.accentPillar);
      L.box(-hw - 1, H + 1, -1, hw + 1, H + 1, 1, bp.roof);
      for (const s of [-1, 1]) {
        L.box(s * (hw + 2), H + 1, -1, s * (hw + 2), H + 1, 1, bp.accentPillar);
        L.box(s * (hw + 2), H + 2, -1, s * (hw + 2), H + 2, 1, bp.roof);
        L.stairs(s * (hw + 3), H + 2, 0, bp.roofStair, s > 0 ? 'west' : 'east', 'bottom');
        L.hangingLantern(s * (hw - 2), H - 4, 0, bp.lantern);
      }
      // Ensure wide clear walkthrough beneath the gate
      L.box(-hw + 2, 1, -1, hw - 2, H - 4, 1, 'air');
      // Pave stone threshold directly between the pedestals so path connects seamlessly
      L.box(-hw + 2, 0, -1, hw - 2, 0, 1, bp.roadAlt);
    };

    const buildPagoda = (b, bp, L) => {
      const tiers = max(3, min(6, b.floors));
      const baseW = max(5, min(11, b.hw));
      const baseD = max(5, min(11, b.hd));
      // Raised stone platform with stairs on all front/cardinal sides
      padFoundation(b.x, b.z, baseW + 2, baseD + 2, b.y, bp.plinthAlt, bp.plinth);
      L.box(-baseW - 1, 1, -baseD - 1, baseW + 1, 1, baseD + 1, bp.plinth);
      L.box(-baseW, 1, -baseD, baseW, 1, baseD, bp.plank);
      for (let i = -2; i <= 2; i++) {
        L.stairs(i, 1, baseD + 2, 'stone_brick_stairs', 'north', 'bottom');
        L.stairs(i, 1, baseD + 1, 'stone_brick_stairs', 'north', 'bottom');
      }
      let curY = 2;
      for (let t = 0; t < tiers; t++) {
        const hw = max(2, baseW - t - 1);
        const hd = max(2, baseD - t - 1);
        const th = t === 0 ? 5 : 4;
        // Walls & pillars (hollow interior!)
        for (let y = 0; y < th; y++) {
          for (let u = -hw; u <= hw; u++) {
            for (let w = -hd; w <= hd; w++) {
              const edgeU = abs(u) === hw, edgeW = abs(w) === hd;
              if (!edgeU && !edgeW) {
                L.put(u, curY + y, w, y === 0 && t > 0 ? bp.plank : 'air');
                continue;
              }
              if (edgeU && edgeW) L.put(u, curY + y, w, bp.accentPillar);
              else if (y === th - 1) L.put(u, curY + y, w, bp.beam, { axis: edgeW ? 'x' : 'z' });
              else if (t === 0 && w === hd && abs(u) <= 1 && y < 3) L.put(u, curY + y, w, 'air');
              else if (y >= 1 && y <= th - 2 && (u === 0 || w === 0)) L.put(u, curY + y, w, bp.glow);
              else L.put(u, curY + y, w, y === 0 ? bp.accentPillar : bp.wall);
            }
          }
        }
        // Interior walkable stairs to next tier
        if (t < tiers - 1) {
          for (let s = 0; s < th; s++) {
            L.stairs(-hw + 1, curY + s, -1 + s, bp.plankStair, 'south', 'bottom');
            L.put(-hw + 1, curY + s + 1, -1 + s, 'air');
            L.put(-hw + 1, curY + s + 2, -1 + s, 'air');
          }
          // Balcony railing
          if (hw >= 3) {
            for (let u = -hw - 1; u <= hw + 1; u++) {
              L.put(u, curY, -hd - 1, bp.plankSlab, { type: 'bottom' });
              L.put(u, curY, hd + 1, bp.plankSlab, { type: 'bottom' });
            }
          }
        }
        // Tier curved upturned roof built from stairs & slabs!
        const rOutW = hw + 3, rOutD = hd + 3;
        for (let w = -rOutD; w <= rOutD; w++) {
          for (let u = -rOutW; u <= rOutW; u++) {
            const du = max(0, abs(u) - hw);
            const dw = max(0, abs(w) - hd);
            const ring = max(du, dw);
            if (ring === 0 && t < tiers - 1) continue;
            const isCorner = abs(u) === rOutW && abs(w) === rOutD;
            const ry = curY + th + (isCorner ? 1 : ring === 1 ? 1 : 0);
            if (ring === 3) {
              if (isCorner) L.slab(u, ry, w, bp.roofSlab, 'bottom');
              else if (abs(u) === rOutW) L.stairs(u, ry, w, bp.roofStair, u > 0 ? 'west' : 'east', 'bottom');
              else L.stairs(u, ry, w, bp.roofStair, w > 0 ? 'north' : 'south', 'bottom');
            } else if (ring === 2) {
              L.slab(u, ry, w, bp.roofSlab, 'top');
            } else {
              L.put(u, ry, w, bp.roof);
            }
          }
        }
        // Hanging corner lanterns on every tier!
        for (const su of [-1, 1]) {
          for (const sw of [-1, 1]) {
            L.hangingLantern(su * rOutW, curY + th - 1, sw * rOutD, bp.lantern);
          }
        }
        curY += th + 1;
      }
      // Top pyramid cap + golden sorin spire
      L.box(-2, curY, -2, 2, curY, 2, bp.roof);
      L.box(-1, curY + 1, -1, 1, curY + 1, 1, bp.roofAlt);
      L.put(0, curY + 2, 0, bp.roofSlab, { type: 'bottom' });
      for (let i = 2; i <= 8; i++) L.put(0, curY + i, 0, i % 2 === 0 ? bp.tip : 'iron_bars');
      L.put(0, curY + 9, 0, bp.tip);
      // Warm ground floor interior lanterns
      L.put(0, 5, 0, bp.glow);
      L.put(-baseW + 2, 2, -baseD + 2, bp.lantern);
      L.put(baseW - 2, 2, -baseD + 2, bp.lantern);
    };

    // Geometry is local to the parcel. The front edge and door stay fixed even
    // when the rear wings step back or the upper storeys project over the shop.
    function buildResidence(b, bp, L) {
      const { hw:X, hd:Z, doorU:door, theme, seed } = b;
      const side = b.rot % 180, facade = b.facade || {};
      const roll = n => hash2(n, 17, seed);
      const modern = theme === 'modern', eastern = theme === 'japanese' || theme === 'sakura';
      const historic = !modern && !eastern && theme !== 'desert';
      const levels = min(4,b.floors), story = max(4,b.floorHeight), eaves = levels*story+1;
      const form = X >= 6 && Z >= 6 ? b.footprint.toUpperCase() : 'RECT';
      const cut = max(2, floor(X*.42));
      const contains = (x,z) => abs(x)<=X && abs(z)<=Z &&
        !(z < -1 && (form==='L' && x>1 || form==='T' && abs(x)>cut || form==='U' && abs(x)<cut));
      const pitch = b.pitch || (roll(1)<.27?'low':roll(1)<.70?'regular':'steep');
      const roof = b.roof || (modern || theme==='desert'?'flat':eastern?'curved':
        ['gable','hip','mansard','gambrel','cross_gable'][floor(roll(2)*5)]);
      const style = ['timber','stone','plaster','shop'].includes(facade.style) ? facade.style :
        historic ? ['timber','stone','shop','plaster'][floor(roll(3)*4)] : 'plaster';
      const bays = 3+floor(roll(4)*3);
      const accent = ['cyan_wool','red_wool','green_wool','blue_wool','orange_wool'][floor(roll(5)*5)];
      const masonry = ['tuff','cobblestone','andesite','stone_bricks','stone'];
      const plaster = {
        coastal:['terracotta','white_terracotta','smooth_sandstone','sandstone'],
        brick:['granite','bricks','polished_granite','bricks'],
        medieval:['white_terracotta','smooth_sandstone','calcite','white_concrete'],
        alpine:['light_gray_concrete','calcite','diorite','white_concrete'],
        gothic:['deepslate_bricks','polished_deepslate','deepslate_tiles','deepslate'],
        royal:['sandstone','smooth_sandstone','cut_sandstone','smooth_quartz']
      };
      const ramp = b.materials?.wall || !plaster[theme] ? [bp.wall,bp.wall,bp.wall,bp.wallAlt] : plaster[theme];
      function finish(x,y,z,base) {
        const a = base && !b.materials?.plinth && historic ? masonry : base ? [bp.plinth,bp.plinthAlt] : ramp;
        const t = smoothNoise(x+z*2,y,4,seed)*.72 + hash2(x-z,y,seed)*.12 + min(1,y/9)*.16;
        return a[min(a.length-1, floor(t*a.length))];
      }
      const glass = b.materials?.glass || (modern ? bp.glass : roll(8)<.4?'light_gray_stained_glass':'light_blue_stained_glass');
      const balcony = facade.balcony ?? (historic && roll(6)>.43);
      const awning = facade.awning ?? (style==='shop');
      const chimney = facade.chimney ?? (historic && roll(7)>.24);
      const isEdge = (x,z) => !contains(x-1,z)||!contains(x+1,z)||!contains(x,z-1)||!contains(x,z+1);
      const cells = [];
      for(let z=-Z;z<=Z;z++) for(let x=-X;x<=X;x++) if(contains(x,z)) cells.push([x,z,isEdge(x,z)]);
      padFoundation(b.x,b.z,side?Z:X,side?X:Z,b.y,bp.plinthAlt,bp.plinth);
      for(let f=0;f<levels;f++){
        const fy=1+f*story;
        for(const [x,z,edge] of cells){
          L.put(x,fy,z,edge && f ? bp.beam : f ? bp.plank : bp.plinth);
          if(!edge) continue;
          const front=z===Z, axis=(!contains(x-1,z)||!contains(x+1,z))?'z':'x';
          const u=axis==='x'?x:z;
          const corner=axis==='z'&&(!contains(x,z-1)||!contains(x,z+1));
          const post=corner || (u % bays===0 && style==='timber');
          const entry=!f && front && x===door;
          const shop=!f && awning;
          const win=!post && !entry && !(front && !f && abs(x-door)<2) &&
            (shop ? abs(u)%bays!==0 : abs(u)%bays===1 || bays>=4 && abs(u)%bays===2);
          for(let j=1;j<story;j++){
            const light=win && j>=2 && j<story-1;
            const beam=j===story-1 && (style==='timber'||eastern);
            const mat=post?bp.pillar:beam?bp.beam:light?glass:finish(x,fy+j,z,!f&&(j===1||style==='stone'));
            L.put(x,fy+j,z,mat,beam&&!post?{axis}:{});
          }
          if(win && front && abs(x)<X){
            L.slab(x,fy+1,Z+1,bp.plankSlab,'top');
            if(historic && !shop && (f+abs(x))%4===0) L.put(x,fy+2,Z+1,'azalea_leaves',{persistent:'true'});
          }
          if((corner||post)&&front && abs(x-door)>1) {
            L.box(x,fy+1,Z+1,x,fy+story-1,Z+1,bp.pillar);
            L.stairs(x,fy+story,Z+1,bp.plankStair,'north','top');
          }
        }
        if(b.interior){
          L.put(0,fy+story-1,1,bp.glow);
          if(X>=5 && Z>=5){
            const sx=X-2, sz=Z-2;
            L.put(sx,fy+1,sz,'barrel');
            L.put(sx,fy+1,sz-1,f?'bookshelf':'crafting_table');
            if(b.archetype==='library') L.box(-X+1,fy+1,0,-X+1,fy+3,Z-2,'bookshelf');
            if(f || !awning){
              L.put(-2,fy+1,1,bp.fence);
              L.put(-2,fy+2,1,'spruce_pressure_plate');
              L.stairs(-2,fy+1,2,bp.plankStair,'south');
            }
          }
        }
      }
      // A continuous vertical service shaft is usable even on narrow plots.
      if(b.interior && levels>1){
        const x=door>0?-X+1:X-1;
        for(let y=2;y<=eaves-story+2;y++) {
          L.put(x,y,Z,bp.pillar);
          L.put(x,y,Z-1,'ladder',{facing:'north'});
        }
      }
      L.door(door,2,Z,bp.door,'north','left');
      L.box(door-1,0,Z+1,door+1,0,Z+1,bp.plinthAlt);
      L.box(door,1,Z+1,door,3,Z+1,'air');
      for(const s of [-1,1]){
        L.put(door+s,5,Z+1,bp.beam);
        L.hangingLantern(door+s,4,Z+1,bp.lantern);
      }
      for(let x=-X+1;x<X;x++){
        if(awning) L.slab(x,story,Z+1,bp.plankSlab,'top');
        else if(abs(x-door)<=2) L.stairs(x,5,Z+1,bp.roofStair,'north');
        if(awning && abs(x-door)>1) L.put(x,story-1,Z+1,(x&1)?accent:'white_wool');
      }
      if(balcony && levels>1 && X>=5){
        const center = round((roll(11)-.5)*(X-3));
        for(let x=center-3;x<=center+3;x++){
          L.slab(x,story+1,Z+1,bp.plankSlab,'top');
          L.put(x,story+2,Z+1,bp.fence);
          if(abs(x-center)===3)L.put(x,story+3,Z+1,bp.lantern);
        }
        L.door(center,story+2,Z,bp.door,'north','right');
      }
      b.design={form,roof,pitch,style,bays};
      if(roof==='none') return;
      for(const [x,z] of cells) L.put(x,eaves,z,roof==='flat'?bp.roof:bp.plank);
      if(roof==='flat'){
        for(const [x,z,edge] of cells) if(edge) L.slab(x,eaves+1,z,bp.roofSlab);
        if(modern && X>=5 && Z>=5) {
          L.box(-3,eaves+1,0,0,eaves+2,2,'smooth_stone');
          L.box(-3,eaves+3,0,0,eaves+3,2,'iron_trapdoor');
        }
        return;
      }
      // Distance to eaves determines the rise, in half blocks. The max of two
      // profiles creates a cross ridge. Min closes the hips at the short ends.
      const cross=roof==='cross_gable';
      const hip=roof==='hip'||roof==='mansard'||roof==='pagoda';
      const axisZ=!cross && !hip && roof==='gable' && roll(10)<.35;
      function profile(x,z) {
        const a=X+1-abs(x), c=Z+1-abs(z);
        let d=hip?min(a,c):axisZ?c:a;
        if(cross)d=max(a,min(X,Z)+1-abs(z));
        if(form==='L' && z<1) d=min(d,max(1,2-x));
        if(form==='T' && z<1) d=min(d,max(1,cut+1-abs(x)));
        if(form==='U' && z<1) d=min(d,max(1,abs(x)-cut+1));
        if(roof==='shed')return Z+1-z;
        if(roof==='dome')return round(2*min(X,Z)*Math.sqrt(max(0,1-(x/(X+1))**2-(z/(Z+1))**2)));
        if(roof==='spire')return 4*min(a,c);
        if(roof==='mansard'||roof==='gambrel')return min(d,3)*3+max(0,d-3);
        if(roof==='curved'||roof==='pagoda')return max(0,2*d-2)+(d===0?2:0)+(a<=1&&c<=1?2:0);
        return max(0,round(d*(pitch==='low'?1:pitch==='steep'?2.7:2)));
      }
      const dirs=[[1,0,'east'],[-1,0,'west'],[0,1,'south'],[0,-1,'north']];
      const lip = (x,z) => contains(x,z)||dirs.some(([dx,dz])=>contains(x+dx,z+dz));
      const weather = {'oxidized_cut_copper_stairs':'weathered_cut_copper_stairs',
        'deepslate_tile_stairs':'deepslate_brick_stairs','dark_prismarine_stairs':'prismarine_brick_stairs',
        'spruce_stairs':'dark_oak_stairs','stone_brick_stairs':'andesite_stairs'};
      for(let z=-Z-1;z<=Z+1;z++)for(let x=-X-1;x<=X+1;x++){
        if(!lip(x,z))continue;
        const h=profile(x,z), y=eaves+1+floor(h/2);
        let low=h, high=h, facing=null;
        for(const [dx,dz,dir] of dirs) {
          if(!lip(x+dx,z+dz))continue;
          const nh=profile(x+dx,z+dz);
          low=min(low,nh);
          if(nh>high){ high=nh; facing=dir; }
        }
        const outer=!contains(x,z);
        const gable=!outer&&isEdge(x,z);
        if(gable){
          for(let j=eaves+1;j<y;j++){
            const beam=(axisZ?z:x)===0;
            L.put(x,j,z,beam?bp.beam:finish(x,j,z,false));
          }
        }
        const trim=outer&&(axisZ?abs(x)>X:abs(z)>Z);
        for(let j=eaves+1+floor(low/2);j<y;j++)L.put(x,j,z,trim?bp.beam:bp.roof);
        const patina=!b.materials?.roofStair && smoothNoise(x,z,4,seed+7)>.61;
        const stair=trim?bp.roofEdge:patina?weather[bp.roofStair]||bp.roofStair:bp.roofStair;
        if(!facing){
          L.put(x,y,z,trim?bp.beam:bp.roof);
          if(h>0) L.slab(x,y+1,z,bp.roofEdgeSlab);
        } else if(high-h===1) L.slab(x,y,z,trim?bp.roofEdgeSlab:bp.roofSlab,h%2?'top':'bottom');
        else L.stairs(x,y,z,stair,facing);
      }
      if(chimney && X>=4 && Z>=4){
        const x=(roll(9)<.5?-1:1)*floor(X*.55), z=2;
        const y=eaves+5+floor(profile(x,z)/2);
        L.box(x,eaves+1,z,x+1,y,z,'bricks');
        L.box(x,y+1,z,x+1,y+1,z,'polished_andesite');
        for(let i=0;i<2;i++)L.put(x+i,y+2,z,'brick_wall');
      }
      if((facade.dormers??(hip||axisZ)) && X>=6 && Z>=5 && !eastern){
        for(const mid of [-floor(X/2),floor(X/2)]) {
          const y=eaves+2+floor(profile(mid,Z-1)/2);
          for(let t=-2;t<=2;t++){
            const h=y+3-abs(t);
            L.box(mid+t,eaves+1,Z-1,mid+t,h-1,Z-1,abs(t)===2?bp.pillar:bp.wall);
            for(let w=Z-3;w<=Z;w++) {
              if(t===0)L.slab(mid,h,w,bp.roofEdgeSlab);
              else L.stairs(mid+t,h,w,bp.roofEdge,t<0?'east':'west');
            }
          }
          L.box(mid,y,Z-1,mid,y+1,Z-1,glass);
        }
      }
    }

    function buildFortress(b,bp,L){
      // Gatehouse with an accessible central hall, four bastions and parapets.
      const {hw:X,hd:Z,doorU:d}=b;
      const r=min(4,floor(min(X,Z)/3)), h=7+min(4,b.floors)*3;
      buildResidence({...b,roof:'flat',footprint:'rect',facade:{style:'stone',awning:false,balcony:false}},bp,L);
      const walk=2+min(4,b.floors)*max(4,b.floorHeight);
      // Recessed gate between two buttresses. Keep the centre clear for paths.
      if(abs(d)+4<X){
        for(const s of [-1,1]){
          const u=d+s*3;
          L.box(u,1,Z,u,walk+2,Z+1,bp.plinth);
          for(let y=3;y<walk;y+=5){
            L.stairs(u,y,Z+1,'stone_brick_stairs','north','top');
            L.put(u,y+1,Z+1,bp.accentPillar);
          }
          L.box(u,walk+3,Z,u,walk+3,Z+1,bp.tip);
          L.box(d+s*2,1,Z+1,d+s*2,5,Z+1,bp.plinthAlt);
          L.stairs(d+s,5,Z+1,'stone_brick_stairs',s<0?'west':'east','top');
        }
        L.box(d-2,6,Z+1,d+2,7,Z+1,bp.plinth);
        L.put(d,7,Z+1,bp.tip);
        for(let i=-1;i<=1;i++) L.put(d+i,8,Z+1,'stone_brick_wall');
      }
      for(let x=-X;x<=X;x+=2)for(const z of [-Z,Z])L.put(x,walk,z,bp.plinth);
      for(let z=-Z;z<=Z;z+=2)for(const x of [-X,X])L.put(x,walk,z,bp.plinth);
      for(const sx of [-1,1]) for(const sz of [-1,1]){
        const cx=sx*(X-r),cz=sz*(Z-r),top=max(walk+4,h)+(sz<0?4:0);
        if(sz>0 && abs(cx-d)<=r+1)continue;
        // Solid masonry base and staggered stone ribs around the four towers.
        for(let x=-r;x<=r;x++) for(let z=-r;z<=r;z++){
          const dist=max(abs(x),abs(z));
          if(abs(x)+abs(z)>2*r-1)continue;
          if(dist===r||abs(x)+abs(z)===2*r-1){
            for(let y=1;y<=top;y++){
              const slit=(x===0||z===0)&&y%6>=4;
              const grain=smoothNoise(cx+x+cz+z,y,4,b.seed);
              const rib = abs(x)+abs(z)===2*r-1;
              L.put(cx+x,y,cz+z,slit?'black_stained_glass':rib?'polished_andesite':y%6===0?bp.plinthAlt:
                grain<.28?'andesite':grain>.73?'cracked_stone_bricks':bp.plinth);
              if(z===sz*r && abs(x)<=1 || x===sx*r && abs(z)<=1){
                const ox=cx+x+(x===sx*r?sx:0),oz=cz+z+(z===sz*r?sz:0);
                if(y===top||y===top-1)L.put(ox,y,oz,bp.plinthAlt);
                else if(y%6===3)L.slab(ox,y,oz,'stone_brick_slab','top');
              }
            }
          }
          L.put(cx+x,top,cz+z,bp.plank);
          const cap=top+1+(r-dist)*2;
          L.box(cx+x,cap,cz+z,cx+x,cap+1,cz+z,bp.roof);
          if(dist===r)L.put(cx+x,top+1,cz+z,bp.beam);
        }
        L.box(cx,top+2*r+3,cz,cx,top+2*r+6,cz,bp.fence);
        L.box(cx+1,top+2*r+5,cz,cx+3,top+2*r+6,cz,'red_wool');
      }
    }

    const buildHouse = (b, bp, L) => {
      const hw = max(3, min(14, b.hw));
      const hd = max(3, min(14, b.hd));
      const floors = max(1, min(b.archetype === 'skyscraper' ? 18 : 4, b.floors));
      const fh = max(4, b.floorHeight || 4);
      const totalH = floors * fh;
      const roofType = b.roof || (b.theme === 'japanese' ? 'curved' : b.theme === 'modern' ? 'flat' : 'gable');
      const door = b.doorU;
      const wing = b.footprint.toUpperCase() === 'L';
      const sideways = b.rot % 180;
      padFoundation(b.x, b.z, sideways ? hd : hw, sideways ? hw : hd, b.y, bp.plinthAlt, bp.plinth);

      for (let f = 0; f < floors; f++) {
        const fy = 1 + f * fh;
        // Floor slab
        L.box(-hw, fy, -hd, hw, fy, hd, f === 0 ? bp.plinth : bp.plank);
        // Hollow interior air
        L.box(-hw + 1, fy + 1, -hd + 1, hw - 1, fy + fh - 1, hd - 1, 'air');
        // Walls with corner pillars, recessed windows, and beams
        for (let y = 1; y <= fh - 1; y++) {
          for (let u = -hw; u <= hw; u++) {
            for (let w = -hd; w <= hd; w++) {
              const onU = abs(u) === hw || (wing && u === 0 && w < 0);
              const onW = abs(w) === hd || (wing && w === 0 && u > 0);
              if (!onU && !onW) continue;
              const isCorner = onU && onW;
              const isBayPost = (onU && w % 4 === 0) || (onW && u % 4 === 0);
              const isDoorSpot = f === 0 && w === hd && u === door && y <= 2;
              const isWin = y >= 2 && y <= fh - 2 && !isBayPost && !isCorner && !(f === 0 && w === hd && abs(u-door) <= 1);
              if (isDoorSpot) continue;
              if (isCorner) L.put(u, fy + y, w, bp.pillar);
              else if (y === fh - 1) L.put(u, fy + y, w, bp.beam, { axis: onW ? 'x' : 'z' });
              else if (isBayPost) L.put(u, fy + y, w, bp.pillar);
              else if (isWin && ((onU && abs(w) % 2 === 1) || (onW && abs(u) % 2 === 1))) {
                L.put(u, fy + y, w, bp.glass);
              } else {
                L.put(u, fy + y, w, y === 1 && f === 0 ? bp.plinth : b.seed % 2 && (u + w) % 5 === 0 ? bp.wallAlt : bp.wall);
              }
            }
          }
        }
        // Entrance door & lantern on ground floor
        if (f === 0) {
          L.door(door, fy + 1, hd, bp.door, 'north', 'left');
          L.box(door-1, fy-1, hd+1, door+1, fy-1, hd+1, bp.plinthAlt);
          L.box(door, fy, hd+1, door, fy+2, hd+1, 'air');
          for (const s of [-1,1]) {
            L.hangingLantern(door+s, fy+3, hd+1, bp.lantern);
            L.put(door+s, fy+4, hd+1, bp.beam);
          }
          for (const u of [-2,0,2]) L.stairs(door+u, fy+4, hd+1, bp.roofStair, 'north', 'bottom');
        }
        // Interior furnishings + stairs between floors
        if (b.interior) {
          if (f < floors - 1) {
            for (let s = 1; s <= fh; s++) {
              L.stairs(-hw + 1, fy + s, -hd + 1 + s, bp.plankStair, 'south', 'bottom');
              L.put(-hw + 1, fy + s + 1, -hd + 1 + s, 'air');
              L.put(-hw + 1, fy + s + 2, -hd + 1 + s, 'air');
            }
          }
          if (b.archetype === 'library') L.box(1, fy + 1, -hd + 1, hw - 1, fy + 2, -hd + 1, 'bookshelf');
          else L.put(hw - 1, fy + 1, -hd + 1, 'crafting_table');
          L.put(0, fy + fh - 1, 0, bp.glow);
        }
      }

      // Real stepped roofs using stairs & slabs!
      const ry0 = 1 + totalH;
      if (roofType === 'flat') {
        L.box(-hw, ry0, -hd, hw, ry0, hd, bp.roof);
        for (let u = -hw; u <= hw; u++) {
          L.slab(u, ry0 + 1, -hd, bp.roofSlab, 'bottom');
          L.slab(u, ry0 + 1, hd, bp.roofSlab, 'bottom');
        }
        for (let w = -hd; w <= hd; w++) {
          L.slab(-hw, ry0 + 1, w, bp.roofSlab, 'bottom');
          L.slab(hw, ry0 + 1, w, bp.roofSlab, 'bottom');
        }
      } else if (roofType === 'hip' || roofType === 'pagoda') {
        const layers = max(hw, hd) + 1;
        for (let l = 0; l <= layers; l++) {
          const w0 = hw + 1 - l, d0 = hd + 1 - l;
          if (w0 < 0 || d0 < 0) break;
          for (let u = -w0; u <= w0; u++) {
            for (let w = -d0; w <= d0; w++) {
              if (abs(u) < w0 && abs(w) < d0 && l < layers) continue;
              if (abs(u) === w0 && abs(w) === d0) L.slab(u, ry0 + l, w, bp.roofSlab, 'bottom');
              else if (abs(u) === w0) L.stairs(u, ry0 + l, w, bp.roofStair, u > 0 ? 'west' : 'east', 'bottom');
              else L.stairs(u, ry0 + l, w, bp.roofStair, w > 0 ? 'north' : 'south', 'bottom');
            }
          }
        }
      } else {
        // Gable or curved Japanese eaves!
        const curved = roofType === 'curved';
        for (let h = 0; h <= hw + 1; h++) {
          const u = hw + 1 - h;
          const lift = curved && h === 0 ? 1 : 0;
          for (let w = -hd - 1; w <= hd + 1; w++) {
            const cornerLift = curved && abs(w) >= hd && h <= 1 ? 1 : 0;
            const y = ry0 + h + lift + cornerLift;
            if (u === 0) {
              L.put(0, y, w, bp.roofAlt);
              L.slab(0, y + 1, w, bp.roofSlab, 'bottom');
            } else {
              L.stairs(-u, y, w, bp.roofStair, 'east', 'bottom');
              L.stairs(u, y, w, bp.roofStair, 'west', 'bottom');
              if (h > 0 && abs(w) === hd) {
                for (let x = -u + 1; x < u; x++) L.put(x, ry0 + h, w, x === 0 ? bp.pillar : bp.wall);
              }
            }
          }
        }
        // Corner upturned finials
        if (curved) {
          for (const su of [-1, 1]) {
            for (const sw of [-1, 1]) {
              L.slab(su * (hw + 2), ry0 + 2, sw * (hd + 1), bp.roofSlab, 'bottom');
            }
          }
        }
      }
    };

    const buildMarket = (b, bp, L) => {
      const hw = max(4, b.hw), hd = max(3, b.hd);
      padFoundation(b.x, b.z, hw, hd, b.y, bp.road, bp.plinth);
      const stallCount = max(1, min(3, floor(hw / 2)));
      for (let i = 0; i < stallCount; i++) {
        const cx = stallCount === 1 ? 0 : round(-hw + 3 + (i * (2 * hw - 6)) / max(1, stallCount - 1));
        const stripe = i % 2 === 0 ? 'red_wool' : 'orange_wool';
        for (const u of [-2, 2]) for (const w of [-2, 2]) L.box(cx + u, 1, w, cx + u, 3, w, bp.fence);
        for (let u = -2; u <= 2; u++) {
          for (let w = -2; w <= 2; w++) {
            const mat = u % 2 === 0 ? stripe : 'white_wool';
            L.put(cx + u, 4 + (w < 0 ? 1 : 0), w, mat);
          }
        }
        L.put(cx - 1, 1, 0, 'barrel');
        L.put(cx, 1, 0, 'crafting_table');
        L.put(cx + 1, 1, 0, 'barrel');
        L.hangingLantern(cx, 3, 1, bp.lantern);
      }
    };

    const buildPortal = (b, bp, L) => {
      const hw = max(4, b.hw), hd = max(3, b.hd);
      padFoundation(b.x, b.z, hw, hd, b.y, bp.plinthAlt, bp.plinth);
      // Obsidian frame + active nether_portal
      L.box(-3, 1, 0, 3, 8, 0, 'obsidian');
      L.box(-2, 2, 0, 2, 7, 0, 'air');
      L.box(-2, 2, 0, 2, 7, 0, 'nether_portal', { axis: 'x' });
      // Theme surround (torii-inspired cap for japanese, gothic spires otherwise)
      for (const s of [-1, 1]) {
        L.box(s * 4, 1, -1, s * 4, 9, 1, b.theme === 'japanese' ? bp.accentPillar : bp.pillar);
        L.put(s * 3, 1, 1, 'crying_obsidian');
        L.hangingLantern(s * 3, 7, 1, 'soul_lantern');
      }
      L.box(-5, 9, -1, 5, 9, 1, bp.roof);
      L.box(-4, 10, -1, 4, 10, 1, bp.roofAlt);
      L.stairs(0, 1, 2, 'stone_brick_stairs', 'north', 'bottom');
      L.stairs(-1, 1, 2, 'stone_brick_stairs', 'north', 'bottom');
      L.stairs(1, 1, 2, 'stone_brick_stairs', 'north', 'bottom');
      L.put(0, 1, 1, 'polished_blackstone');
    };

    // Rectangular modern buildings: glass bays, floor bands, recessed lobby,
    // a lit shop sign on the street and a mechanical penthouse.
    function highrise(b, L) {
      const a = min(16,max(3,b.hw)), d = min(16,max(3,b.hd));
      const story = max(3,min(6,b.floorHeight || 4));
      const height = min(W.maxY-b.y-6, b.floors*story+1);
      const side = b.rot%180;
      padFoundation(b.x,b.z,side?d:a,side?a:d,b.y,'smooth_stone','polished_andesite');
      const pick = arr => arr[abs(b.seed) % arr.length];
      const frame = pick(['gray_concrete','smooth_quartz','light_gray_concrete','polished_andesite','black_concrete']);
      const glass = pick(['blue_stained_glass','light_blue_stained_glass','gray_stained_glass','cyan_stained_glass']);
      const sign = pick(['red_concrete','yellow_concrete','blue_concrete','lime_concrete','magenta_concrete','orange_concrete']);
      const styles = ['ribbon','setback','fins','balconies'];
      const style = enhanced ? (styles.includes(b.facade?.style) ? b.facade.style : pick(styles)) : null;
      const module = style==='ribbon' ? 8 : style==='fins' ? 3 : 5;
      for (let y=1;y<=height;y++) {
        const band = y%story===0 || y===height;
        const level = floor((y-1)/story);
        const setbacks = style==='setback' && level>1 ? min(a-3,d-3,floor(level/3)+1) : 0;
        const ax=a-setbacks, az=d-setbacks;
        if (band) {
          L.box(-ax,y,-az,ax,y,az,frame);
          if (style==='balconies' && y>4 && y<height) {
            for(let u=1-ax;u<ax;u++) {
              L.slab(u,y,az+1,'smooth_stone_slab','top');
              L.put(u,y+1,az+1,'light_gray_stained_glass_pane');
            }
          }
        }
        else {
          const bay = (u,z,i) => {
            const post = abs(u)===ax && abs(z)===az || i%module===0;
            if(style==='fins' && post && y>4 && abs(z)===az)
              L.put(u,y,z+Math.sign(z),'polished_andesite');
            const lit = y%story===2 && hash2(i,y,b.seed)>0.88;
            L.put(u,y,z,post?frame:lit?'sea_lantern':glass);
          };
          for(const s of [-1,1]) {
            for(let u=-ax;u<=ax;u++) bay(u,s*az,u);
            for(let z=1-az;z<az;z++) bay(s*ax,z,z);
          }
        }
      }
      L.box(-1,1,d,1,3,d,'air');
      L.box(-a+1,4,d+1,a-1,4,d+1,sign);
      for(let u=2-a;u<a;u+=3) L.put(u,4,d+1,'sea_lantern');
      L.box(-2,height+1,-2,2,height+2,1,'smooth_stone');
      if (b.seed%3===0) L.box(0,height+3,0,0,height+5,0,'iron_bars');
    }

    const buildTower = (b, bp, L) => {
      if (b.archetype === 'skyscraper' && b.theme === 'modern') return highrise(b,L);
      const rad = max(3, min(7, b.hw));
      const H = max(12, min(42, b.floors * 5));
      padFoundation(b.x, b.z, rad + 1, rad + 1, b.y, bp.plinth, bp.plinth);
      for (let y = 1; y <= H; y++) {
        const belt = y <= 2 || y % 6 === 0 || y >= H - 1;
        for (let u = -rad; u <= rad; u++) {
          for (let w = -rad; w <= rad; w++) {
            const d = b.theme === 'modern' ? max(abs(u), abs(w)) : round(hypot(u, w));
            if (d > rad) continue;
            if (d < rad) {
              if (y % 6 === 0 && abs(u) + abs(w) > 2) L.put(u, y, w, bp.plank);
              else L.put(u, y, w, 'air');
              continue;
            }
            if (w === rad && abs(u) <= 1 && y <= 3) continue;
            const masonry = enhanced && b.theme!=='modern' && !b.materials?.wall;
            const face = masonry && smoothNoise(u+2*w,y,4,b.seed)>.64 ? bp.wallAlt : bp.wall;
            L.put(u, y, w, belt ? bp.pillar : (!u || !w) && y % 6 >= 2 && y % 6 <= 4 ? bp.glass : face);
          }
        }
      }
      L.door(0, 1, rad, bp.door, 'north', 'left');
      if(enhanced && b.theme!=='modern'){
        for(let u=-rad-1;u<=rad+1;u++) for(let w=-rad-1;w<=rad+1;w++){
          if(round(hypot(u,w))!==rad+1)continue;
          L.slab(u,H-2,w,bp.plankSlab,'top');
          L.put(u,H-1,w,bp.fence);
          if(!u||!w) L.put(u,H,w,bp.lantern);
          if((u+w)%3===0 && !(w>0 && abs(u)<2)) {
            L.box(u,1,w,u,3,w,bp.plinth);
            L.box(u,4,w,u,H-3,w,bp.beam);
          }
        }
      }
      if (b.theme === 'modern' || b.roof === 'flat') {
        L.box(-rad, H, -rad, rad, H, rad, bp.roof);
      } else {
        for (let j = 0; j <= rad + 3; j++) {
          const rr = max(0, rad + 1 - j);
          for (let u = -rr; u <= rr; u++)
            for (let w = -rr; w <= rr; w++)
              if (hypot(u, w) <= rr + 0.3 && (hypot(u, w) >= rr - 1 || j === rad + 3))
                L.put(u, H + j, w, j === 0 ? bp.roofAlt : bp.roof);
        }
        L.box(0, H + rad + 4, 0, 0, H + rad + 6, 0, bp.tip);
      }
    };

    const buildFountain = (b, bp, L) => {
      const rad = max(5, min(9, b.hw));
      padFoundation(b.x, b.z, rad + 1, rad + 1, b.y, bp.plinthAlt, bp.plinth);
      // Sealed basin floor & retaining outer rim (height 2 above bed)
      for (let u = -rad; u <= rad; u++) {
        for (let w = -rad; w <= rad; w++) {
          const d = hypot(u, w);
          if (d <= rad + 0.35 && d >= rad - 0.8) {
            L.put(u, 1, w, bp.plinth);
            L.slab(u, 2, w, 'stone_brick_slab', 'bottom');
          } else if (d < rad - 0.8) {
            L.put(u, 0, w, bp.plinthAlt);
            L.put(u, 1, w, 'water', { level: '0' });
          }
        }
      }
      // Center pedestal + upper bowl
      L.box(-1, 1, -1, 1, 4, 1, bp.plinth);
      L.box(-2, 4, -2, 2, 4, 2, bp.plinth);
      L.box(-1, 5, -1, 1, 5, 1, 'water', { level: '0' });
      L.put(0, 6, 0, 'water', { level: '0' });
      L.put(0, 5, 0, 'sea_lantern');
      W.waterZones.push({
        id: b.id || 'fountain',
        kind: 'fountain',
        min: [b.x - rad + 1, b.y, b.z - rad + 1],
        max: [b.x + rad - 1, b.y + 7, b.z + rad - 1],
        waterY: b.y + 1,
        allowFall: true,
        catchBasin: true
      });
    };

    const buildDock = (b, bp, L) => {
      const hw = max(3, b.hw), hd = max(6, b.hd);
      for (let w = -hd; w <= hd; w++) {
        for (let u = -hw; u <= hw; u++) {
          L.put(u, 1, w, bp.bridgeDeck);
          if (abs(u) === hw && w % 4 === 0) {
            L.box(u, -5, w, u, 2, w, bp.pillar);
            if (w === hd || w === -hd) L.put(u, 3, w, bp.lantern);
          }
        }
      }
    };

    const buildGarden = (b, bp, L) => {
      const hw = max(5, b.hw), hd = max(5, b.hd);
      for (let w = -hd; w <= hd; w++) {
        for (let u = -hw; u <= hw; u++) {
          L.put(u, 0, w, (u + w) % 3 === 0 ? 'moss_block' : surfaceBlock);
          if (abs(u) <= 1 && w % 2 === 0) L.put(u, 0, w, 'polished_andesite');
        }
      }
      // Stone lantern (toro)
      L.put(2, 1, 2, 'cobblestone_wall');
      L.put(2, 2, 2, bp.lantern);
      L.slab(2, 3, 2, 'stone_brick_slab', 'bottom');
      plantTree(W, b.x - 3, b.y, b.z - 2, autumn ? 'maple' : 'cherry', b.seed);
    };

    const buildCustom = (b, L) => {
      const side = b.rot % 180;
      padFoundation(b.x,b.z,side?b.hd:b.hw,side?b.hw:b.hd,b.y,pal(b.theme).plinth,'stone');
      if (b.blocks && b.blocks.length) {
        for (const item of b.blocks) {
          const [u, v, w, id, rot = 0, half = 'bottom', extraProps] = item;
          const props = { ...defaultPropsFor(id), ...(extraProps || {}) };
          if (rot && props.facing && DIRS.includes(props.facing)) props.facing = rotateFacing(props.facing, rot);
          if (id.endsWith('_stairs')) props.half = half;
          if (id.endsWith('_slab') && props.type !== 'double') props.type = half;
          L.put(u, v, w, id, props);
        }
        return;
      }
      if (b.steps && b.steps.length) {
        const normalized = [];
        for (let i = 0; i < b.steps.length; i++) {
          const n = P.normalizeStep(b.steps[i], i, b.id);
          if (!n.ok) {
            throw Error(n.error);
          }
          normalized.push(n.step);
        }
        const blocks = P.compileLandmark(b, normalized);
        const bd = root.SchemBuildPlan.bounds(blocks);
        if (!bd) throw Error('Empty custom landmark: '+b.id);
        const midX = floor(bd.size[0] / 2) + bd.min[0];
        const midZ = floor(bd.size[2] / 2) + bd.min[2];
        for (const blk of blocks) {
          const props = defaultPropsFor(blk.id);
          if (props.facing && DIRS.includes(props.facing)) props.facing = DIRS[((blk.rot / 90) & 3)];
          if (blk.id.endsWith('_stairs')) props.half = blk.half || 'bottom';
          if (blk.id.endsWith('_slab') && props.type !== 'double') props.type = blk.half || 'bottom';
          L.put(blk.cell[0] - midX, blk.cell[1] - bd.min[1] + 1, blk.cell[2] - midZ, blk.id, props);
        }
      }
    };

    for (const b of siteList) {
      checkCancel();
      const bp = pal(b.theme, b.materials);
      const L = makeLocal(b);
      if (b.archetype === 'gate_torii' || b.archetype === 'torii') buildTorii(b, bp, L);
      else if (b.archetype === 'pagoda') buildPagoda(b, bp, L);
      else if (b.archetype === 'market') buildMarket(b, bp, L);
      else if (b.archetype === 'portal') buildPortal(b, bp, L);
      else if (b.archetype === 'tower' || b.archetype === 'skyscraper') buildTower(b, bp, L);
      else if (b.archetype === 'fountain') buildFountain(b, bp, L);
      else if (b.archetype === 'dock') buildDock(b, bp, L);
      else if (b.archetype === 'garden' || b.archetype === 'park') buildGarden(b, bp, L);
      else if (b.archetype === 'custom') buildCustom(b, L);
      else if (enhanced && ['castle','keep'].includes(b.archetype) && min(b.hw,b.hd)>=6) buildFortress(b,bp,L);
      else if (enhanced) buildResidence(b,bp,L);
      else buildHouse(b, bp, L);
      connectWallsAndFences(b.x - b.hw - 4, b.y - 2, b.z - b.hd - 4, b.x + b.hw + 4, b.y + 40, b.z + b.hd + 4);
    }
    W.completedStages.push('structure');
    if (stopIdx <= 3) return W;

    // === Stage 4: Weighted A* Routing & Arched/Suspension Bridges ===
    progress('connect');
    checkCancel();
    const resolveNode = (ref) => {
      if (Array.isArray(ref) && ref.length === 2) return [round(ref[0]), round(ref[1])];
      const n = nodePos.get(ref);
      return n ? [n[0], n[2]] : null;
    };

    function routeAStar(start, goal, rt) {
      const [sx, sz] = start, [gx, gz] = goal;
      const open = new MinHeap();
      const gScore = new Float64Array(N * N).fill(Infinity);
      const prev = new Int32Array(N * N).fill(-1);
      const sk = cell(sx, sz), gk = cell(gx, gz);
      gScore[sk] = 0;
      open.push(sk, hypot(gx - sx, gz - sz));
      let iters = 0;
      const maxIters = min(N * N, 85000);
      while (open.size && iters++ < maxIters) {
        const k = open.pop();
        if (k === gk) break;
        const cx = (k % N) - r, cz = floor(k / N) - r;
        const cy = ground[k];
        const curG = gScore[k];
        const pk = prev[k];
        const pdx = pk >= 0 ? cx - ((pk % N) - r) : 0;
        const pdz = pk >= 0 ? cz - (floor(pk / N) - r) : 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, nz = cz + dz;
          if (!inside(nx, 0, nz)) continue;
          const nk = cell(nx, nz);
          if (blocked[nk] && nk !== gk && nk !== sk) continue;
          const ny = ground[nk];
          const slope = abs(ny - cy);
          const isW = waterMask[nk] === 1;
          const turnPen = pk >= 0 && (dx !== pdx || dz !== pdz) ? 0.45 : 0;
          const waterCost = isW ? (rt.kind.includes('bridge') || rt.crosses ? 3.5 : 18) : 0;
          const cost = 1 + (roadMask[nk] ? -0.35 : 0) + slope * (rt.kind === 'stairs' ? 0.9 : 2.2) + turnPen + waterCost;
          const ng = curG + max(0.5, cost);
          if (ng < gScore[nk]) {
            gScore[nk] = ng;
            prev[nk] = k;
            open.push(nk, ng + hypot(gx - nx, gz - nz) * 1.05);
          }
        }
      }
      if (!isFinite(gScore[gk])) return null;
      const path = [];
      let k = gk;
      while (k !== -1) {
        path.push([(k % N) - r, floor(k / N) - r]);
        k = prev[k];
      }
      return path.reverse();
    }

    const builtBridges = [];
    for (const rt of p.routes) {
      checkCancel();
      const waypoints = [];
      if (rt.via?.length) {
        for (const v of rt.via) {
          const pt = resolveNode(v);
          if (pt) waypoints.push(pt);
        }
      }
      if (!waypoints.length && rt.xz?.length) waypoints.push(...rt.xz);
      if (waypoints.length < 2) continue;

      const fullPath = [];
      for (let i = 0; i < waypoints.length - 1; i++) {
        const seg = routeAStar(waypoints[i], waypoints[i + 1], rt);
        if (!seg) {
          W.warnings.push('No walkable route for ' + rt.id + ' segment ' + i);
          continue;
        }
        if (fullPath.length) seg.shift();
        fullPath.push(...seg);
      }
      const hw = max(0, floor(rt.width / 2));
      const deckMat = rt.material || themePal.road;
      const bridgeDeck = rt.kind === 'suspension_bridge' ? 'spruce_planks' : themePal.bridgeDeck;
      const railMat = rt.railMaterial || (rt.kind === 'suspension_bridge' ? 'spruce_fence' : themePal.bridgeRail);

      // Smooth heights across dry segments; keep bridges elevated over water with clearance!
      const rawYs = fullPath.map(([x, z]) => {
        const k = cell(x, z);
        return waterMask[k] ? waterSurfaceY[k] + rt.rise : ground[k];
      });
      const smoothYs = rawYs.map((_, i) => {
        let sum = 0, n = 0;
        for (let j = max(0, i - 3); j <= min(rawYs.length - 1, i + 3); j++) {
          sum += rawYs[j];
          n++;
        }
        return round(sum / n);
      });

      // Keep consecutive steps walkable, including high bridge approaches.
      for (let i=0; i<fullPath.length; i++) {
        const k = cell(...fullPath[i]);
        if (waterMask[k]) smoothYs[i] = max(smoothYs[i], waterSurfaceY[k]+max(2,rt.rise));
        if (entrances.has(k)) smoothYs[i] = entrances.get(k);
      }
      for (let i=1;i<smoothYs.length;i++) smoothYs[i] = max(smoothYs[i],smoothYs[i-1]-1);
      for (let i=smoothYs.length-2;i>=0;i--) smoothYs[i] = max(smoothYs[i],smoothYs[i+1]-1);

      // Identify contiguous water spans for bridge arches & piers
      for (let i = 0; i < fullPath.length; i++) {
        const [px, pz] = fullPath[i];
        const prevPt = fullPath[max(0, i - 1)], nextPt = fullPath[min(fullPath.length - 1, i + 1)];
        const tx = nextPt[0] - prevPt[0], tz = nextPt[1] - prevPt[1];
        const perpX = abs(tx) >= abs(tz) ? 0 : 1;
        const perpZ = abs(tx) >= abs(tz) ? 1 : 0;
        const k = cell(px, pz);
        const overWater = waterMask[k] === 1 || rt.kind.includes('bridge');
        const py = overWater ? max(smoothYs[i], (waterSurfaceY[k] > -900 ? waterSurfaceY[k] + max(2, rt.rise) : smoothYs[i])) : smoothYs[i];
        const isSpan = waterMask[k] === 1;
        if (isSpan) builtBridges.push([px, py, pz]);
        for (let w = -hw; w <= hw; w++) {
          const x = px + perpX * w, z = pz + perpZ * w;
          if (entrances.has(cell(x,z))) continue;
          if (!inside(x, py, z)) continue;
          const ck = cell(x, z);
          if (blocked[ck]) continue;
          roadMask[ck] = rt.kind === 'boulevard' ? 2 : 1;
          const isEdge = abs(w) === hw && hw >= 1;
          if (isSpan) {
            setState(x, py, z, bridgeDeck);
            // Leave clear airspace underneath bridge above water!
            const wy = waterSurfaceY[ck];
            if (wy > -900) {
              for (let yy = wy + 1; yy < py; yy++) setState(x, yy, z, 'air');
            }
            if (isEdge) {
              setState(x, py + 1, z, railMat);
              if (i % 5 === 0) {
                setState(x, py + 2, z, themePal.lantern);
                if (rt.kind === 'suspension_bridge') {
                  for (let yy = py + 2; yy <= py + 6; yy++) setState(x, yy, z, 'spruce_log', { axis: 'y' });
                }
                // Bridge pier down into riverbed (water fills around it later!)
                if (wy > -900) {
                  for (let yy = ground[ck]; yy < py; yy++) setState(x, yy, z, themePal.pillar, { axis: 'y' });
                }
              }
            }
          } else {
            // Normal terrain road — terraced retaining fill underneath, never flat Y=0!
            const gy = ground[ck];
            for (let yy = py + 1; yy <= max(gy, py + 2); yy++) setState(x, yy, z, 'air');
            for (let yy = min(gy, py - 1); yy <= py; yy++) {
              const wear = enhanced && !rt.material && yy===py
                ? smoothNoise(x,z,5,p.meta.seed+47)*.76 + hash2(x,z,p.meta.seed)*.24
                : hash2(x,z,p.meta.seed);
              const paving = isEdge ? themePal.roadEdge : wear < (enhanced && !rt.material ? .38 : .2)
                ? themePal.roadAlt : deckMat;
              setState(x, yy, z, yy === py ? paving : 'cobblestone');
            }
            ground[ck] = py;
          }
        }
      }
    }
    // Fill only polygons selected by the architect. Reserve roads, open spaces,
    // waterways, the spawn view and all hand-planned sites before building.
    const filled = p.districts.filter(q => q.autoFill && q.theme==='modern' && q.density>0 &&
      !/park|plaza|garden|water|open|square|green/i.test(q.role));
    if (filled.length && !p.rules.forbid.includes('skyscraper')) {
      const reserved = blocked.slice();
      const reserve = (x,z,rx,rz) => {
        for(let i=max(-r,z-rz);i<=min(N-r-1,z+rz);i++)
          reserved.fill(1,cell(max(-r,x-rx),i),cell(min(N-r-1,x+rx),i)+1);
      };
      for (const b of siteList) reserve(b.x,b.z,b.a+3,b.a+3);
      for (const lock of p.locks) if (lock.min && lock.max) {
        const [x,,z] = lock.min, [ex,,ez] = lock.max;
        if (ex>=-r && x<N-r && ez>=-r && z<N-r)
          reserve(floor((x+ex)/2),floor((z+ez)/2),Math.ceil((ex-x)/2),Math.ceil((ez-z)/2));
      }
      const [sx,,sz] = W.spawn;
      reserve(sx,sz,10,10);
      if (W.spawnTarget) for(let i=0;i<=N;i++)
        reserve(round(sx+(W.spawnTarget.x-sx)*i/N),round(sz+(W.spawnTarget.z-sz)*i/N),4,4);
      for (const q of filled) {
        const xs=q.xz.map(pt=>pt[0]), zs=q.xz.map(pt=>pt[1]);
        const step=max(20,round(29/Math.sqrt(q.density)));
        const seed=P.hashSeed(p.meta.seed,q.id);
        const left=min(...xs), right=max(...xs), north=min(...zs), south=max(...zs);
        const firstX=left+floor(step/2), firstZ=north+floor(step/2);
        // Local streets are fitted to the parcel spacing. Arterial roads and
        // water keep their existing height, material and bridge supports.
        const street = step*2;
        for (let z=max(-r,north); z<=min(N-r-1,south);z++) {
          checkCancel();
          for (let x=max(-r,left); x<=min(N-r-1,right);x++) {
            const k=cell(x,z);
            if (reserved[k] || waterMask[k] || roadMask[k] || !pointInPoly(x,z,q.xz)) continue;
            const u=(x-left)%street, v=(z-north)%street;
            const lane=min(u,v,street-u,street-v);
            const stripe=lane===0 && (u+v)%6<3;
            const paving=lane<=2 ? stripe?'white_concrete':'gray_concrete'
              : lane===3?'smooth_stone':hash2(x,z,seed)>0.88?'andesite':'polished_andesite';
            setState(x,ground[k],z,paving);
            if (lane<=2) roadMask[k]=1;
          }
        }
        for(let z=firstZ;z<=south && siteList.length<400;z+=step) {
          checkCancel();
          for(let x=firstX;x<=right && siteList.length<400;x+=step) {
            const h=hash2(x,z,seed);
            const radius=min(floor(step/2)-5,5+floor(h*6)), pad=radius+2;
            if (!inside(x-pad,0,z-pad) || !inside(x+pad,0,z+pad)) continue;
            if (![[-pad,-pad],[pad,-pad],[-pad,pad],[pad,pad],[0,0]].every(([u,v])=>pointInPoly(x+u,z+v,q.xz))) continue;
            let free=true;
            const y=ground[cell(x,z)];
            for(let i=x-pad;i<=x+pad && free;i++) for(let j=z-pad;j<=z+pad;j++) {
              const k=cell(i,j);
              if (reserved[k] || waterMask[k] || roadMask[k] || abs(ground[k]-y)>3) { free=false; break; }
            }
            if (!free) continue;
            const rot=90*((round(q.orientation/90)+floor(hash2(z,x,seed)*4))&3);
            const [dx,dz]=DIR_VEC[(rot/90+2)%4];
            const floors=3+floor(hash2(x,z,seed+7)*(/business|office|financial|core|highrise/i.test(q.role)?19:9));
            const b={id:q.id+'_'+x+'_'+z,theme:'modern',kind:'skyscraper',archetype:'skyscraper',
              x,z,y,hw:radius,hd:radius,a:radius,rot,floors,floorHeight:4,seed:floor(h*1e8),
              entranceXZ:[x+dx*(radius+1),z+dz*(radius+1)]};
            highrise(b,makeLocal(b));
            reserve(x,z,radius+2,radius+2);
            for (let j=z-pad;j<=z+pad;j++) blocked.fill(1,cell(x-pad,j),cell(x+pad,j)+1);
            siteList.push(b);
          }
        }
      }
    }
    W.completedStages.push('connect');
    if (stopIdx <= 4) return W;

    // === Stage 5: Fill Water LAST (after beds, banks, piers, and bridges!) ===
    progress('water');
    checkCancel();
    for (const [x, z, wy, bedY] of basinCells) {
      if (!inside(x, wy, z)) continue;
      // Preserve bridge piers & building foundations that stand below wy
      for (let y = min(ground[cell(x,z)], bedY) + 1; y <= wy; y++) {
        if (getId(x, y, z) === 'air') setState(x, y, z, 'water', { level: '0' });
      }
    }
    // Auto-repair any remaining accidental breach on generated banks/beds (never deletes water!)
    if (root.SchemCityFluids) {
      const rep = root.SchemCityFluids.repair(W, { bankBlock: themePal.bank, bedBlock: themePal.bed });
      W.fluidRepair = { changesCount: rep.changesCount, remaining: rep.after.breaches.length };
    }
    W.completedStages.push('water');
    if (stopIdx <= 5) return W;

    // === Stage 6: Decoration (Trees, Maple Groves, Lantern Routes, Bamboo, Rocks) ===
    progress('detail');
    checkCancel();
    function plantTree(world, x, y, z, species, seed) {
      if (noPlants || forbidden.has('trees')) return;
      const h = 5 + floor(hash2(x, z, seed + 17) * 4);
      const isPine = species === 'spruce' || snow;
      const isMaple = species === 'maple' || (autumn && species !== 'spruce' && species !== 'cherry');
      const isCherry = species === 'cherry';
      const trunk = isPine ? 'spruce_log' : isCherry ? 'cherry_log' : 'dark_oak_log';
      for (let dy = 1; dy <= h; dy++) world.setState(x, y + dy, z, trunk, { axis: 'y' });
      const mapleMats = ['orange_wool', 'red_terracotta', 'yellow_wool', 'yellow_terracotta', 'red_concrete'];
      for (let j = -2; j <= 3; j++) {
        const rad = isPine ? max(0, (3 - j) * 0.55 + (j % 2 === 0 ? 0.5 : 0)) : 2.9 - j * j * 0.28;
        for (let u = -3; u <= 3; u++) {
          for (let v = -3; v <= 3; v++) {
            if (hypot(u, v) > rad + hash2(x + u, z + v, seed + j) * 0.7) continue;
            if (world.getId(x + u, y + h + j, z + v) !== 'air') continue;
            const leaf = isPine
              ? 'spruce_leaves'
              : isCherry
                ? 'cherry_leaves'
                : isMaple
                  ? mapleMats[floor(hash2(x + u, z + v, seed + 4) * mapleMats.length)]
                  : 'oak_leaves';
            world.setState(x + u, y + h + j, z + v, leaf, leaf.endsWith('_leaves') ? { persistent: 'true' } : {});
          }
        }
      }
    }

    for (const dc of p.decoration) {
      if (dc.kind === 'empty_zone' || (noPlants && dc.kind!=='lantern_route')) continue;
      if (dc.kind === 'maple_grove' || dc.kind === 'grove' || dc.kind === 'trees' || dc.kind === 'bamboo') {
        const pts = Array.isArray(dc.xz) && dc.xz.length
          ? Array.isArray(dc.xz[0]) ? dc.xz : [dc.xz]
          : [[0, 0]];
        const rad = dc.radius || 22;
        const step = max(5, dc.spacing || 8);
        for (const [cx, cz] of pts) {
          for (let dz = -rad; dz <= rad; dz += step) {
            for (let dx = -rad; dx <= rad; dx += step) {
              if (hypot(dx, dz) > rad) continue;
              const tx = round(cx + dx + (hash2(dx, dz, p.meta.seed) - 0.5) * 3);
              const tz = round(cz + dz + (hash2(dz, dx, p.meta.seed + 9) - 0.5) * 3);
              if (!inside(tx, 0, tz)) continue;
              const k = cell(tx, tz);
              if (waterMask[k] || roadMask[k] || blocked[k]) continue;
              if (hash2(tx, tz, p.meta.seed + 3) > dc.density) continue;
              const ty = ground[k];
              if (dc.kind === 'bamboo') {
                const bh = 4 + floor(hash2(tx, tz, p.meta.seed) * 6);
                for (let j = 1; j <= bh; j++) setState(tx, ty + j, tz, 'bamboo');
              } else {
                const sp = dc.kind === 'maple_grove' ? 'maple' : dc.species?.[0] || (autumn ? 'maple' : 'oak');
                plantTree(W, tx, ty, tz, sp, p.meta.seed);
              }
            }
          }
        }
      } else if (dc.kind === 'lantern_route') {
        const pts = Array.isArray(dc.xz) && dc.xz.length ? (Array.isArray(dc.xz[0]) ? dc.xz : [dc.xz]) : [];
        for (const [lx, lz] of pts) {
          if (!inside(lx, 0, lz)) continue;
          const k = cell(lx, lz);
          if (waterMask[k]) continue;
          const ly = ground[k];
          setState(lx, ly + 1, lz, 'stone_brick_wall');
          setState(lx, ly + 2, lz, themePal.fence);
          setState(lx, ly + 3, lz, themePal.lantern, { hanging: 'false' });
        }
      }
    }

    // Furnish the strip between a house and its street. Never replace a
    // building, lane, water cell, protected plot or the arrival sightline.
    if(enhanced && !desert && !snow && !noPlants && !p.rules.forbid.some(k=>['garden','trees','vegetation','decoration'].includes(k))){
      const [sx,,sz]=W.spawn;
      const vista = W.spawnTarget ? [[sx,sz],[W.spawnTarget.x,W.spawnTarget.z]] : null;
      const vacant = (x,z) => {
        if(!inside(x,0,z) || hypot(x-sx,z-sz)<5 || (vista && distToPoly(x,z,vista)<3))return false;
        const k=cell(x,z), y=ground[k];
        if(blocked[k] || waterMask[k] || roadMask[k] || getId(x,y,z)!=='grass_block' || W.get(x,y+1,z))return false;
        return !p.locks.some(lock=>x>=lock.min[0]&&x<=lock.max[0]&&z>=lock.min[2]&&z<=lock.max[2]);
      };
      for(const b of siteList){
        if(!b.design || b.facade?.yard===false || b.hw<5)continue;
        const {tx}=makeLocal(b);
        for(const s of [-1,1]){
          const start=b.doorU+s*3;
          for(let u=start;abs(u)<=b.hw;u+=s){
            const [x,z]=tx(u,b.hd+3);
            if(!vacant(x,z))continue;
            const y=ground[cell(x,z)];
            if(u===start){
              setState(x,y+1,z,'stone_brick_wall');
              setState(x,y+2,z,'lantern');
            }else if(b.design.style==='shop' && abs(u-start)<3){
              setState(x,y+1,z,'barrel',{facing:'up'});
            }else if(!forbidden.has('bushes') && hash2(x,z,b.seed)>.18){
              setState(x,y+1,z,!forbidden.has('flowers') && hash2(z,x,b.seed)>.8?'flowering_azalea_leaves':'oak_leaves',{persistent:'true'});
            }
          }
          if(hash2(s,b.x,b.seed)<.58){
            const [x,z]=tx(s*(b.hw+4),b.hd-2);
            let free=true;
            for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)if(!vacant(x+u,z+v))free=false;
            const y=ground[cell(x,z)];
            if(free && Array.from({length:9},(_,j)=>W.get(x,y+j+1,z)).every(c=>!c))
              plantTree(W,x,y,z,b.theme==='alpine'?'spruce':b.theme==='japanese'?'cherry':'oak',b.seed);
          }
        }
      }
    }

    // Ground cover runs after buildings, routes, water and trees. A byte per
    // column stores local intensity. 255 always wins for protected clearings.
    function landscape() {
      const mode = p.rules.greenery;
      if (p.meta.generatorVersion !== '2.2.0' || mode === 'off' || noPlants || snow || desert) return;
      const seed = p.meta.seed + 8191;
      const green = new Set(['grove','maple_grove','trees','bamboo','meadow','garden']);
      const bare = new Set(['empty_zone','plaza','rock_garden','stalls','rail_track']);
      const urban = p.meta.theme === 'modern';
      const natural = p.decoration.some(d => green.has(d.kind) && d.density > 0) ||
        siteList.some(b => ['garden','park'].includes(b.archetype)) ||
        (siteList.length > 1 && !urban) || (!p.rules.strict && p.terrain.length);
      const local = new Uint8Array(N*N);
      const mark = (x,z,value) => {
        if (x < -r || z < -r || x >= N-r || z >= N-r) return;
        const k=cell(x,z);
        local[k]=max(local[k],value);
      };
      for (const dc of p.decoration) {
        if (!bare.has(dc.kind) && !green.has(dc.kind)) continue;
        const rad=dc.radius;
        const pts=dc.xz?.length ? (Array.isArray(dc.xz[0]) ? dc.xz : [dc.xz]) : [[0,0]];
        for (const [cx,cz] of pts) {
          checkCancel();
          for (let z=max(-r,cz-rad);z<=min(N-r-1,cz+rad);z++) {
            for (let x=max(-r,cx-rad);x<=min(N-r-1,cx+rad);x++) {
              const dist=hypot(x-cx,z-cz)/rad;
              if (dist>1) continue;
              mark(x,z,bare.has(dc.kind) || !dc.density ? 255 : round(245*dc.density*min(1,(1-dist)*4)));
            }
          }
        }
      }
      for (const d of p.districts) {
        const value=/park|garden|green|meadow|forest|парк|сад/i.test(d.role) ? 148 :
          /industrial|plaza|square|rail|airport|port|factory|площад|промыш/i.test(d.role) ? 255 : 0;
        if (!value) continue;
        const xs=d.xz.map(pt=>pt[0]), zs=d.xz.map(pt=>pt[1]);
        for(let z=min(...zs);z<=max(...zs);z++){
          checkCancel();
          for(let x=min(...xs);x<=max(...xs);x++) if(pointInPoly(x,z,d.xz)) mark(x,z,value);
        }
      }
      for(const b of siteList){
        const {tx}=makeLocal(b);
        if(['garden','park'].includes(b.archetype)){
          for(let u=-b.hw;u<=b.hw;u++)for(let v=-b.hd;v<=b.hd;v++)
            mark(...tx(u,v),abs(u)<=1 ? 255 : 145);
        }
        for(let v=1;v<=5;v++)for(let u=-2;u<=2;u++)mark(...tx((b.doorU||0)+u,b.hd+v),255);
      }
      for(const [x,,z] of p.edits) mark(x,z,255);
      const [sx,,sz]=W.spawn;
      const vista=W.spawnTarget ? [[sx,sz],[W.spawnTarget.x,W.spawnTarget.z]] : null;
      const plants=root.SchemBuildData.states;
      const grass=Object.hasOwn(plants,'grass')?'grass':'short_grass';
      const flowers=(autumn ? ['dandelion','poppy','orange_tulip','oxeye_daisy'] :
        season==='spring' ? ['pink_tulip','white_tulip','allium','azure_bluet','oxeye_daisy'] :
        ['oxeye_daisy','dandelion','cornflower','poppy']).filter(id=>Object.hasOwn(plants,id));
      const canFlower=flowers.length && !forbidden.has('flowers');
      const canGrass=!forbidden.has('grass');
      const canShrub=!forbidden.has('bushes');
      const strength=mode==='lush'?1.85:mode==='sparse' ? .42:1;
      const open=mode!=='auto' || (natural && !urban);
      const near=[1,-1,N,-N];
      for(let z=1-r;z<N-r-1;z++){
        checkCancel();
        for(let x=1-r;x<N-r-1;x++){
          const k=cell(x,z), garden=local[k];
          if (garden===255 || (!open && !garden) || blocked[k] || waterMask[k] || roadMask[k]) continue;
          const y=ground[k];
          if(!inside(x,y+2,z) || W.get(x,y+1,z) || W.get(x,y+2,z)) continue;
          const soil=getId(x,y,z);
          if(soil!=='grass_block' && soil!=='moss_block') continue;
          if(abs(x-sx)<=5 && abs(z-sz)<=5 || (vista && distToPoly(x,z,vista)<3))continue;
          if(p.locks.some(l=>x>=l.min[0]&&x<=l.max[0]&&z>=l.min[2]&&z<=l.max[2]))continue;
          let shore=false, edge=false, steep=false;
          for(const d of near){
            if(waterMask[k+d]) shore=true;
            if(roadMask[k+d] || blocked[k+d]) edge=true;
            if(abs(ground[k+d]-y)>1) steep=true;
          }
          if(edge) continue;
          const patch=smoothNoise(x,z,7,seed);
          const chance=(.025 + max(0,patch-.32)*.46 + garden/810 + (shore ? .21:0))*strength*(steep ? .35:1);
          if(hash2(x,z,seed+1)>=min(.82,chance))continue;
          // Use coherent patches for shrubs and for each flower species.
          const cluster=smoothNoise(x,z,3.8,seed+2);
          const pick=hash2(x,z,seed+3);
          let id;
          if(canShrub && !steep && cluster>.71 && pick<.77){
            id=canFlower && season==='spring' && pick<.16 ? 'flowering_azalea_leaves' :
              p.meta.theme==='alpine' ? 'spruce_leaves' : 'oak_leaves';
          }else if(canFlower && cluster<.44 && pick<(autumn ? .27:season==='spring' ? .69:.48)){
            id=flowers[floor(hash2(floor(x/6),floor(z/6),seed+4)*flowers.length)];
          }else if(canGrass){
            id=(shore || garden || p.meta.theme==='alpine') && pick<.34 ? 'fern' : grass;
          }
          if(id && Object.hasOwn(plants,id)) setState(x,y+1,z,id);
        }
      }
    }
    landscape();


    // Anchor generated lanterns before manual edits. Use chains under overhangs.
    const lights = [];
    W.each((x,y,z,c) => {
      if (['lantern','soul_lantern'].includes(W.basePalette[c]) && W.propsPalette[c]?.hanging === 'true') lights.push([x,y,z]);
    });
    for (const [x,y,z] of lights) {
      let top = y+1;
      while (top <= y+6 && !W.get(x,top,z)) top++;
      if (top <= y+6) {
        for (let yy=y+1; yy<top; yy++) setState(x,yy,z,'chain',{axis:'y'});
      } else if (W.get(x,y-1,z)) setState(x,y,z,getId(x,y,z),{hanging:'false'});
      else setState(x,y,z,'air');
    }
    for (const patch of p.patches) {
      const result = applyPatch(W,patch);
      if (!result.ok) throw Error(result.error);
    }
    // Apply user edits LAST (highest priority!)
    for (const e of p.edits) {
      const [ex, ey, ez, eid, erot = 0, ehalf = 'bottom', eprops] = e;
      if (!inside(ex, ey, ez)) continue;
      if (eprops && typeof eprops === 'object') setState(ex, ey, ez, eid, eprops);
      else W.set(ex, ey, ez, eid, erot, ehalf);
    }

    // Connect walls/fences globally along generated roads/lanterns cleanly
    W.completedStages.push('detail');

    // === Stage 7: Final Validation ===
    progress('validate');
    const report = P.validateWorld(W, p);
    W.issues = report.issues;
    W.warnings = [...W.warnings, ...report.issues.filter((i) => i.severity === 'error').map((i) => `${i.code}@${i.x},${i.y},${i.z}`)];
    W.spawnMeta = report.spawnMeta;
    W.validation = report;
    W.completedStages.push('validate');
    return W;
  }

  function clampHeight(v, lo, hi) {
    return max(lo, min(hi, v));
  }

  // Step 18: Scoped partial patch with lock conflict check & untouched-block hash verification.
  function hashOutsideArea(w, minC, maxC) {
    let h = 0x811c9dc5;
    w.each((x, y, z, c) => {
      if (x >= minC[0] && x <= maxC[0] && y >= minC[1] && y <= maxC[1] && z >= minC[2] && z <= maxC[2]) return;
      const line = x ^ (y << 10) ^ (z << 20) ^ (c << 4);
      h ^= line;
      h = Math.imul(h, 0x01000193);
    });
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  function applyPatch(world, patch) {
    const P = root.SchemCityPlanV2;
    if (!['restyle','roof','replace'].includes(patch.op)) return {ok:false,error:'Unsupported patch operation: '+patch.op};
    if (!(patch.min && patch.max) && !(Number.isInteger(patch.x) && Number.isInteger(patch.z)))
      return {ok:false,error:'Patch requires explicit bounds'};
    const minC = patch.min || (patch.x !== undefined ? [patch.x, world.minY, patch.z] : [-world.r, world.minY, -world.r]);
    const maxC = patch.max || (patch.x !== undefined ? [patch.x + (patch.w || 1) - 1, world.maxY - 1, patch.z + (patch.d || 1) - 1] : [world.r, world.maxY - 1, world.r]);
    // Lock conflict check
    for (const lk of world.p.locks || []) {
      if (lk.min && lk.max) {
        const overlap =
          minC[0] <= lk.max[0] && maxC[0] >= lk.min[0] &&
          minC[1] <= lk.max[1] && maxC[1] >= lk.min[1] &&
          minC[2] <= lk.max[2] && maxC[2] >= lk.min[2];
        if (overlap) {
          return { ok: false, error: `Patch overlaps lock '${lk.id}' (${lk.reason})`, conflict: lk.id };
        }
      }
    }
    const beforeHash = hashOutsideArea(world, minC, maxC);
    const manualSet = new Set(
      (patch.preserveManual !== false ? world.p.edits || [] : []).map((e) => e[0] + ',' + e[1] + ',' + e[2])
    );
    const tp = pal(patch.theme || world.p.meta.theme, patch.materials);
    const changedKeys = new Set();
    let changedCount = 0;

    world.each((x, y, z, code) => {
      if (x < minC[0] || x > maxC[0] || y < minC[1] || y > maxC[1] || z < minC[2] || z > maxC[2]) return;
      if (manualSet.has(x + ',' + y + ',' + z)) return;
      const id = world.basePalette[code];
      const props = world.propsPalette[code];
      let nextId = null;
      if (patch.op === 'roof' || patch.op === 'restyle') {
        if (id.endsWith('_stairs') && /roof|tile|slate|prismarine|blackstone|oak|spruce|brick/.test(id)) nextId = tp.roofStair;
        else if (id.endsWith('_slab') && /roof|tile|slate|prismarine|blackstone|brick/.test(id)) nextId = tp.roofSlab;
        else if (patch.op === 'restyle' && ['white_concrete', 'calcite', 'sandstone', 'white_terracotta'].includes(id)) nextId = tp.wall;
      } else if (patch.op === 'replace' && patch.materials?.[id]) {
        nextId = patch.materials[id];
      }
      if (nextId && nextId !== id) {
        world.setState(x, y, z, nextId, props);
        changedKeys.add(world.key(x, y, z));
        changedCount++;
      }
    });

    const afterHash = hashOutsideArea(world, minC, maxC);
    if (beforeHash !== afterHash) {
      throw Error('Patch integrity failure: blocks outside bounds changed');
    }
    return { ok: true, changedCount, changedChunks: changedKeys, outsideHash: afterHash };
  }

  // Export volume preserving ALL block states & water levels!
  function volume(w) {
    const { size, min: minC, count } = w.info();
    const [W0, H0, L0] = size;
    const indices = w.palette.length < 129 ? new Uint8Array(W0 * H0 * L0) : new Uint16Array(W0 * H0 * L0);
    const palette = w.palette.map((raw, i) => {
      if (i === 0) return { id: 'air', props: {} };
      const id = w.basePalette[i];
      const props = { ...w.propsPalette[i] };
      if (id.endsWith('_leaves')) props.persistent = 'true';
      return { id, props };
    });
    const names = palette.map(({ id, props }) => {
      const keys = Object.keys(props).sort();
      return 'minecraft:' + id + (keys.length ? '[' + keys.map((k) => k + '=' + props[k]).join(',') + ']' : '');
    });
    w.each((x, y, z, c) => {
      indices[((y - minC[1]) * L0 + (z + w.r)) * W0 + (x + w.r)] = c;
    });
    return { size, indices, palette, names, count };
  }

  // === Steps 04 & 05: Multi-LOD State-Aware Section Mesher ===
  // Returns { opaque: Float32Array, translucent: Float32Array } per chunk when dual=true,
  // or a merged Float32Array for backward compatibility.
  // Vertex layout: 6 floats [px, py, pz, u, v, light]
  // Color encoding (negative u): u = -1 - ((r<<8)|g), v = b  (solid/fallback/LOD)
  // Tiled atlas encoding (positive u >= 0): standard UV inside tile (for near cube/part quads)
  function meshSections(w, only, opts = {}) {
    const lod = opts.lod ?? 'near'; // 'near' | 'mid' | 'far'
    const step = opts.step ?? (lod === 'far' ? (w.N > 768 ? 4 : 2) : lod === 'mid' ? 2 : 1);
    const atlas = opts.atlas || null;
    const tools = atlas ? root.BurnStudioSceneBlocks : null;
    const M = root.SchemCityMaterials;
    const { get, r, palette, yBase } = w;
    const basePal = w.basePalette || palette.map((s) => String(s).replace(/^minecraft:/, '').split('[')[0]);
    const propsPal = w.propsPalette || null;
    const parts = new Map();
    const translucentParts = new Map();

    const getPropsAt = (x, y, z, code) => {
      if (propsPal) return propsPal[code] || {};
      if (w.attributes?.size) {
        const at = ((y + 32) * w.N + z + w.r) * w.N + x + w.r;
        const a = w.attributes.get(at);
        if (a) {
          return {
            facing: ['north', 'east', 'south', 'west'][(a.rot / 90) & 3],
            half: a.half,
            type: a.half
          };
        }
      }
      return {};
    };

    const getColorForFace = (code, id, props, d, sign) => {
      if (M) return M.colorInt(id, d, props, sign);
      return w.colors[code] || 0xd946ef;
    };

    const isFullOpaque = (code) => {
      if (!code) return false;
      const id = basePal[code];
      return M ? M.isOpaqueFull(id) : id !== 'air' && id !== 'water';
    };

    const isFluidOrTrans = (code) => {
      if (!code) return false;
      const id = basePal[code];
      if (!M) return id === 'water';
      const k = M.renderKind(id);
      return k === 'fluid' || k === 'translucent';
    };

    // Cache classification per palette, not per face. Glass cubes and foliage also
    // use tiled geometry. Only shaped blocks need an extra detail layer.
    const opaque = basePal.map((_, i) => isFullOpaque(i));
    const trans = basePal.map((_, i) => isFluidOrTrans(i));
    const plant = basePal.map(id=>!!M?.isPlant(id));
    const tiles = opts.tiles && basePal.map(id => opts.tiles.get(id) || (id==='grass' ? opts.tiles.get('short_grass') : undefined));
    const shaped = tiles && basePal.map((id,i) => !!i && !opaque[i] && !tiles[i]?.cube);
    const targetKeys = only ? Array.from(only, (k) => [k, w.chunks.get(k)]) : w.chunks;
    for (const [k, a] of targetKeys) {
      if (!a) {
        if (tiles) parts.set(k, []);
        continue;
      }
      const cx = k & 63;
      const cz = (k >> 6) & 63;
      const cy = k >> 12;
      const base = [cx * 16 - r, cy * 16 + (yBase ?? -32), cz * 16 - r];
      const out = [];
      const outTrans = [];
      const simple = [], simpleTrans = [];

      if (step > 1 && lod === 'far') {
        // Aggregated height/coverage/color columns — preserves thin objects, water edges, and bridges!
        for (let z = 0; z < 16; z += step) {
          for (let x = 0; x < 16; x += step) {
            let maxY = -1, minYCol = 16, topCode = 0, waterCode = 0, bridgeCode = 0;
            let rSum = 0, gSum = 0, bSum = 0, colCount = 0;
            for (let dz = 0; dz < step; dz++) {
              for (let dx = 0; dx < step; dx++) {
                let topFound = false;
                for (let y = 15; y >= 0; y--) {
                  const c = a[(y << 8) | ((z + dz) << 4) | (x + dx)];
                  if (!c || plant[c]) continue;
                  if (y < minYCol) minYCol = y;
                  if (topFound) continue;
                  topFound = true;
                  const id = basePal[c];
                  if (id === 'water') waterCode ||= c;
                  if (/planks|concrete|terracotta|stairs|slab|lantern|gold/.test(id)) bridgeCode ||= c;
                  if (y >= maxY) {
                    maxY = y;
                    topCode = c;
                  }
                  const col = getColorForFace(c, id, getPropsAt(base[0] + x + dx, base[1] + y, base[2] + z + dz, c), 1, 1);
                  rSum += (col >> 16) & 255;
                  gSum += (col >> 8) & 255;
                  bSum += col & 255;
                  colCount++;
                }
              }
            }
            if (!colCount) continue;
            const repCode = bridgeCode && maxY >= 0 ? bridgeCode : topCode || waterCode;
            const repId = basePal[repCode];
            const packed = M?.isEmissive(repId) || bridgeCode
              ? getColorForFace(repCode, repId, {}, 1, 1)
              : (((round(rSum / colCount) << 16) | (round(gSum / colCount) << 8) | round(bSum / colCount)) >>> 0);
            const target = waterCode && !bridgeCode ? outTrans : out;
            const wx0 = base[0] + x, wy0 = base[1] + minYCol, wz0 = base[2] + z;
            const wx1 = wx0 + step, wy1 = base[1] + maxY + 1, wz1 = wz0 + step;
            const u = -1 - (packed >> 8), v = packed & 255;
            // Top face
            for (const [px, py, pz] of [
              [wx0, wy1, wz0], [wx1, wy1, wz0], [wx1, wy1, wz1],
              [wx0, wy1, wz0], [wx1, wy1, wz1], [wx0, wy1, wz1]
            ]) target.push(px * 16, py * 16, pz * 16, u, v, 1.06);
            // Side skirts so cliffs/towers/bridges never turn into flat floating tiles
            for (const [corners, sh] of [
              [[[wx0, wy0, wz1], [wx1, wy0, wz1], [wx1, wy1, wz1], [wx0, wy1, wz1]], 0.88],
              [[[wx1, wy0, wz0], [wx0, wy0, wz0], [wx0, wy1, wz0], [wx1, wy1, wz0]], 0.68],
              [[[wx1, wy0, wz1], [wx1, wy0, wz0], [wx1, wy1, wz0], [wx1, wy1, wz1]], 0.65],
              [[[wx0, wy0, wz0], [wx0, wy0, wz1], [wx0, wy1, wz1], [wx0, wy1, wz0]], 0.92]
            ]) {
              for (const idxC of [0, 1, 2, 0, 2, 3]) {
                const pt = corners[idxC];
                target.push(pt[0] * 16, pt[1] * 16, pt[2] * 16, u, v, sh);
              }
            }
          }
        }
        parts.set(k, new Float32Array(out));
        if (opts.dual) translucentParts.set(k, new Float32Array(outTrans));
        continue;
      }

      // Near (full state-aware model parts + greedy cube faces) or Mid (simplified opaque faces)
      const mask = new Int32Array(256); // packed palette code + 100000*face-variant
      const atlasW = atlas?.image?.width || 1, atlasH = atlas?.image?.height || 1;
      const pushAtlasFace = (target, corners, texels, shade) => {
        for (const i of [0, 1, 2, 0, 2, 3]) {
          target.push(corners[i][0], corners[i][1], corners[i][2], texels[i][0] / atlasW, texels[i][1] / atlasH, shade);
        }
      };

      // Emit exact model quads for non-full-cube blocks in Near mode!
      if (lod === 'near' && tools && atlas?.defs) {
        const occupied = w.occupied;
        for (let i = 0; i < 4096; i++) {
          const c = a[i];
          if (!c) continue;
          const id = basePal[c];
          if (plant[c] && tiles) continue;
          if ((shaped ? !shaped[c] : opaque[c]) || id === 'air') continue;
          const def = atlas.defs.get(id) || (id==='grass' && atlas.defs.get('short_grass'));
          if (!def) continue;
          const x = base[0] + (i & 15), y = base[1] + (i >> 8), z = base[2] + ((i >> 4) & 15);
          const props = getPropsAt(x, y, z, c);
          const rot = DIRS.includes(props.facing) ? DIRS.indexOf(props.facing) * 90 : 0;
          const half = props.half === 'top' || props.type === 'top' ? 'top' : 'bottom';
          const target = isFluidOrTrans(c) ? outTrans : out;
          const glow = M?.isEmissive(id);
          if (id === 'water' || id === 'lava') {
            const col = getColorForFace(c, id, props, 1, 1);
            const u = -1 - (col >> 8), v = col & 255;
            const aboveId = basePal[get(x, y + 1, z)];
            const topY = aboveId === id ? 16 : 14;
            for (const [d, s] of [[1, 1], [1, -1], [0, 1], [0, -1], [2, 1], [2, -1]]) {
              const adj = [x + (d === 0 ? s : 0), y + (d === 1 ? s : 0), z + (d === 2 ? s : 0)];
              if (basePal[get(...adj)] === id || isFullOpaque(get(...adj))) continue;
              const x0 = x * 16, y0 = y * 16, z0 = z * 16, x1 = x0 + 16, y1 = y0 + topY, z1 = z0 + 16;
              const quad =
                d === 1 && s > 0 ? [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]
                : d === 1 ? [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]]
                : d === 2 && s > 0 ? [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
                : d === 2 ? [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]
                : d === 0 && s > 0 ? [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]
                : [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]];
              const sh = glow ? 1.12 : d === 1 ? 1.05 : 0.85;
              for (const idxC of [0, 1, 2, 0, 2, 3]) {
                target.push(quad[idxC][0], quad[idxC][1], quad[idxC][2], u, v, sh);
              }
            }
            continue;
          }
          const blk = { id, cell: [x, y, z], rot, half };
          if (id==='grass' && !atlas.defs.has(id)) blk.id='short_grass';
          const cellKey = x + ',' + y + ',' + z;
          const compOffset = atlas.defs.get(id)?.companion?.offset;
          let compKey = null;
          if (compOffset) {
            const co = tools.rotateXZ(compOffset, rot);
            compKey = (x + Math.round(co[0])) + ',' + (y + Math.round(co[1])) + ',' + (z + Math.round(co[2]));
          }
          const proxyOcc = {
            get: (k) => (k === cellKey || (compKey && k === compKey) ? blk : undefined),
            has: (k) => {
              if (k === cellKey || (compKey && k === compKey)) return true;
              const p = k.split(',');
              return !!get(+p[0], +p[1], +p[2]);
            }
          };
          for (const part of tools.blockParts(blk, atlas.defs, proxyOcc)) {
            for (const q of part.quads) {
              const n = tools.rotateXZ(q.normal, part.rot);
              const shade = glow ? 1.12 : 0.82 + 0.18 * n[1] + 0.08 * n[2] - 0.1 * n[0];
              const corners = q.corners.map((pt) => tools.rotateXZ(pt, part.rot).map((v, j) => v + part.origin[j]));
              pushAtlasFace(target, corners, q.texels, shade);
            }
          }
        }
      }

      if (opts.detailOnly) {
        parts.set(k, new Float32Array(out));
        translucentParts.set(k, new Float32Array(outTrans));
        continue;
      }

      // Textured double-sided crosses stay in the shared layer at both distances.
      if (tiles) {
        for(let i=0;i<4096;i++){
          const c=a[i];
          if (!plant[c]) continue;
          const uv=tiles[c]?.faces[4];
          if(!uv) continue;
          const x=base[0]+(i&15), y=base[1]+(i>>8), z=base[2]+((i>>4)&15);
          for(const flip of [0,1]){
            for(const j of [0,1,3,0,3,2,3,1,0,2,3,0]){
              const u=j&1;
              out.push((x+u)*16,(y+(j>>1))*16,(z+(u^flip))*16,uv[0],uv[1],flip ? .91 : 1);
            }
          }
        }
      }
      // Greedy merge compatible opaque full cubes (and mid/non-atlas blocks)!
      const b = [1, 256, 16], pos = [0, 0, 0];
      for (let d = 0; d < 3; d++) {
        for (const sign of [-1, 1]) {
          const u = (d + 1) % 3, v = (d + 2) % 3;
          for (let j = 0; j < 16; j++) {
            const edge = j + sign < 0 || j + sign > 15;
            mask.fill(0);
            for (let i = 0; i < 256; i++) {
              const l = j * b[d] + (i & 15) * b[u] + (i >> 4) * b[v];
              const c = a[l];
              if (!c) continue;
              const id = basePal[c];
              if (plant[c] && (tiles || lod!=='near' || !tools)) continue;
              if (lod === 'near' && tools && atlas?.defs && !isFullOpaque(c)) continue;
              let adj;
              if (edge) {
                pos[d] = base[d] + j + sign;
                pos[u] = base[u] + (i & 15);
                pos[v] = base[v] + (i >> 4);
                adj = get(...pos);
              } else {
                adj = a[l + sign * b[d]];
              }
              if (opaque[adj] || (!opaque[c] && adj === c)) continue;
              mask[i] = c;
            }
            for (let i = 0; i < 256; i++) {
              const c = mask[i];
              if (!c) continue;
              const x = i & 15, y = i >> 4;
              let width = 1, height = 1;
              while (x + width < 16 && mask[i + width] === c) width++;
              outer: while (y + height < 16) {
                for (let h = 0; h < width; h++) if (mask[i + height * 16 + h] !== c) break outer;
                height++;
              }
              for (let h = 0; h < height; h++) mask.fill(0, i + h * 16, i + h * 16 + width);
              const id = basePal[c];
              const wx = base[0] + (d === 0 ? j : d === 1 ? y : x);
              const wy = base[1] + (d === 1 ? j : d === 0 ? x : y);
              const wz = base[2] + (d === 2 ? j : d === 0 ? y : x);
              const props = getPropsAt(wx, wy, wz, c);
              // The catalog's standalone water proxy is glass. Keep the fluid
              // colour in both passes instead of swapping the lake for glass.
              const tile = id !== 'water' && id !== 'lava' && tiles?.[c]?.faces[d * 2 + Number(sign > 0)];
              const col = tile ? 0 : getColorForFace(c, id, props, d, sign);
              const glow = M?.isEmissive(id) || id === 'gold_block';
              const shade = glow
                ? 1.12
                : d === 1
                  ? sign > 0 ? 1.06 : 0.48
                  : d === 2
                    ? sign > 0 ? 0.88 : 0.68
                    : sign > 0 ? 0.65 : 0.92;
              const target = shaped?.[c] ? (trans[c] ? simpleTrans : simple) : trans[c] ? outTrans : out;
              pos[d] = base[d] + j + (sign > 0 ? 1 : 0);
              const uvU = tile ? tile[0] : -1 - (col >> 8), uvV = tile ? tile[1] : col & 255;
              // For near opaque cubes with atlas, emit per-block real atlas quads OR repeating tile quads
              // (zero stretching, zero bleed into neighbor atlas tile!)
              const def = lod === 'near' && atlas?.defs ? atlas.defs.get(id) : null;
              const axisNorm = [d === 0 ? sign : 0, d === 1 ? sign : 0, d === 2 ? sign : 0];
              const faceQuad = def && isFullOpaque(c) ? def.quads.find((q) => q.normal[d] * sign > 0.7) : null;
              if (faceQuad) {
                // Emit tiled individual block quads inside merged region so atlas textures repeat crisply with ZERO stretch/bleed!
                for (let h = 0; h < height; h++) {
                  for (let wd = 0; wd < width; wd++) {
                    const bx = x + wd, by = y + h;
                    const tex = faceQuad.texels;
                    const pCorners = [0, 1, 3, 2].map((m) => {
                      const pt = [0, 0, 0];
                      pt[d] = pos[d] * 16;
                      pt[u] = (base[u] + bx + (m & 1)) * 16;
                      pt[v] = (base[v] + by + ((m >> 1) & 1)) * 16;
                      return pt;
                    });
                    // Map texels cleanly matching face orientation
                    const u0 = min(...tex.map((t) => t[0])) / atlasW;
                    const u1 = max(...tex.map((t) => t[0])) / atlasW;
                    const v0 = min(...tex.map((t) => t[1])) / atlasH;
                    const v1 = max(...tex.map((t) => t[1])) / atlasH;
                    const tq = d === 1
                      ? [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
                      : [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
                    for (const ci of [0, 1, 2, 0, 2, 3]) {
                      target.push(pCorners[ci][0], pCorners[ci][1], pCorners[ci][2], tq[ci][0], tq[ci][1], shade);
                    }
                  }
                }
              } else {
                for (const m of [0, 1, 3, 0, 3, 2]) {
                  pos[u] = base[u] + (x + (m & 1 ? width : 0));
                  pos[v] = base[v] + (y + (m & 2 ? height : 0));
                  target.push(pos[0] * 16, pos[1] * 16, pos[2] * 16, uvU, uvV, shade);
                }
              }
            }
          }
        }
      }
      if (tiles) {
        parts.set(k, [out, outTrans, simple, simpleTrans].map(a => new Float32Array(a)));
        continue;
      }
      parts.set(k, new Float32Array(out));
      if (opts.dual) translucentParts.set(k, new Float32Array(outTrans));
    }

    if (opts.dual) return { opaque: parts, translucent: translucentParts };
    return parts;
  }

  function revive(data) {
    const w = createWorld(data.p);
    for (let i = 1; i < data.palette.length; i++) {
      const { id, props } = parseState(data.palette[i]);
      w.setState(0, 0, 0, id, props);
    }
    w.setState(0, 0, 0, 'air');
    w.chunks.clear();
    for (const [k, a] of data.chunks) w.chunks.set(k, a);
    w.totals.fill(0);
    w.each((x, y, z, c) => w.totals[c]++);
    const stats = w.info;
    w.info = () => ({ ...stats(), count: w.totals.reduce((a, b) => a + b, 0) });
    return Object.assign(w, {
      warnings: data.warnings || [],
      issues: data.issues || [],
      sites: data.sites || [],
      spawn: data.spawn || [0, 1, 0],
      spawnTarget: data.spawnTarget || null,
      spawnMeta: data.spawnMeta || null,
      waterZones: data.waterZones || [],
      fluidRepair: data.fluidRepair || null,
      validation: data.validation || null,
      completedStages: data.completedStages || [],
      parts: data.parts || null,
      inputHash: data.inputHash || null
    });
  }

  // Build prompt instructions for CityPlanV2 (pure structured JSON, NO nested JSON in steps!)
  const instructions = `Return ONLY a compact JSON object {"message":"short reply in user's language","mode":"replace","steps":[],"plan":{...CityPlanV2...}}. Never emit code or nested JSON inside steps.
Read the complete request and reference images first. Preserve the requested scale (current.constraints.size), subject, silhouette and distinctive materials. Use the user's language. For real places create a recognizable Minecraft interpretation, never claim geographic accuracy. Do not substitute generic houses for named landmarks.
For a contemporary city center (including Tokyo), choose modern, design the street network across the full site, add several locally distinctive landmarks, intersections, pedestrian spaces and transit. For density use districts, not thousands of blocks or individual towers. Use 3-8 large non-overlapping polygons spanning most of the site, in addition to key buildings and routes. Use a compact plan; no nested calls for routine architecture.
For a monument or statue use archetype "custom" with local steps directly in that building. Model the pedestal, silhouette, figure, arms, symbols and accents in 3D. A standalone sculpture needs only one building, no background city unless requested. For a plaza put the custom monument at its center, with an unobstructed view from spawn. For unusual objects use custom modules rather than unrelated templates. Follow attached photos if present.
Custom steps are strings: "box x1 y1 z1 x2 y2 z2 block_id", "shell x1 y1 z1 x2 y2 z2 block_id", "line x1 y1 z1 x2 y2 z2 block_id", "cylinder x y z radius height block_id", "sphere x y z radius block_id". Integer LOCAL coordinates -64..64, bare Java 1.20.1 IDs, 24000 occupied cells per custom object. Keep each object inside its w,d. Never build terrain or city-wide roads in custom steps.
Landscape outdoor settlements: use rules.greenery auto for ordinary villages, lush for overgrown nature, sparse for manicured lawns and off for bare, indoor or technical scenes. A meadow or garden decoration with xz centers, radius and density paints local groups of grass, ferns, flowering patches and low shrubs. Use these in parks, along water and under groves. Keep open space via empty_zone. For modern cities designate park districts instead of covering the city. Respect forbid entries vegetation, trees, bushes, grass, flowers. Never enumerate individual plants.
CityPlanV2 schema (centered XZ integers, +Z south, Y up, origin [-size/2, minY, -size/2]):
- meta: {name, theme (japanese/medieval/alpine/royal/desert/gothic/modern/brick/coastal), season (spring/summer/autumn/winter), seed}
- site: {size (96..1024)}
- rules: {greenery (auto/sparse/lush/off), autoFill:false, strict:true, preserve:[], forbid:[], walls:false, river:false}
- spawn: {id:"arrival", xz:[x,z], lookAt:"landmarkId"} (clear sightline straight toward primary landmark!)
- terrain: [{id, kind (ridge/valley/plateau/terrace/slope/hill/basin/gorge/cliff/sea/coast/cave), xz:[[x,z],...], rise, width, falloff}]
- hydrology: [{id, kind (river/stream/pond/lake/sea/waterfall/basin/fountain/canal), xz:[[x,z],...], width, depth, waterY?, allowFall?}]
- districts: [{id,role:"office"|"residential"|"park",theme:"modern",autoFill:true,density:1.4,xz:[[x1,z1],[x2,z2],[x3,z3],[x4,z4]]}] autoFill places varied modern towers inside the polygon avoiding existing buildings, sightlines, roads and water. Use density 1..2.
- buildings: [{id, archetype (gate_torii/pagoda/house/hall/tower/market/portal/castle/keep/station/skyscraper/dock/pavilion/garden/shrine/fountain/park/library/custom), xz:[x,z], w, d, floors, rot:0|90|180|270, roof (gable/hip/curved/pagoda/spire/dome/flat/shed/mansard/gambrel/cross_gable/none)}]
- Plan districts around related materials and local functions. Along each street vary height, ridge direction, footprint ("rect", "L", "T", "U"; wings need 13x13), pitch ("low", "regular", "steep") and facade:{style:"timber"|"stone"|"shop"|"plaster",balcony:boolean,awning:boolean,dormers:boolean,chimney:boolean,yard:boolean}. For modern skyscrapers choose facade.style from ribbon, setback, fins, balconies. Turn doors toward actual routes. Vary silhouettes before materials. Use castles or keeps for fortified sites. Leave optional features unspecified for seeded variation. For mountains draw overlapping irregular ridge spines with different widths and shorter hill spurs; leave flatter saddles for routes and settlements.
- Give houses mirror:boolean, entrance:{side:"south",offset:0}. Rot 0 faces south, 90 west, 180 north, 270 east. Place entrances toward streets. Keep at least 5 blocks between footprints. Connect each entrance via routes. Keep spawn on level dry ground and leave the main vista clear. Preserve edits and existing building IDs on edits.
- routes: [{id, kind (road/path/bridge/suspension_bridge/stairs/boulevard/rail/dock/pier), via:["spawnId","buildingId.entrance",...], width, crosses?, rise}]
- decoration: [{id, kind (lantern_route/grove/maple_grove/bamboo/garden/rock_garden/plaza/stalls/banners/boats/rail_track/empty_zone/trees/meadow), xz:[[x,z],...], radius, density, spacing}]
- locks: [{id, min:[x,y,z], max:[x,y,z], reason}]
- edits: [[x,y,z,blockId,rot?,half?]]
Always include at least one actual building for a built environment. Landmark nodes alone do not place blocks. Roads reference building IDs, entrances or [x,z] points. Use a new layout appropriate to the user's subject.`;

  root.SchemCityV2 = {
    type: root.SchemCityPlanV2?.TYPE_V2 || 'burnstudio-city-v2',
    PALETTES,
    createWorld,
    generate,
    applyPatch,
    volume,
    meshSections,
    revive,
    hashOutsideArea,
    parseState,
    formatState,
    instructions
  };
})(typeof window !== 'undefined' ? window : globalThis);

