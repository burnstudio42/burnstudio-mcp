// Shared by the studio worker and MCP. Plans contain data only, never executable code.
(function (root) {
  'use strict';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const { abs, round, floor, max, min, hypot, sin, cos, PI } = Math;
  const swatches = {
    air: '000000',
    grass_block: '749546',
    dirt: '865938',
    moss_block: '517239',
    stone: '888789',
    cobblestone: '716f71',
    stone_bricks: '98969a',
    andesite: '909195',
    polished_andesite: 'aaa7a0',
    mossy_stone_bricks: '778260',
    deepslate_bricks: '474756',
    deepslate_tiles: '30303d',
    blackstone: '292431',
    chiseled_stone_bricks: '88868a',
    calcite: 'ebe4d9',
    smooth_sandstone: 'edd59e',
    sandstone: 'dab87e',
    bricks: 'aa5e49',
    white_concrete: 'e8edf1',
    dark_oak_log: '43281f',
    spruce_log: '65432d',
    spruce_planks: '955f38',
    oak_planks: 'bf8c52',
    dark_oak_planks: '573327',
    dark_prismarine: '186366',
    prismarine_bricks: '3c9992',
    oxidized_copper: '45b19a',
    warped_planks: '28777c',
    red_terracotta: 'ab4433',
    red_nether_bricks: '682334',
    yellow_terracotta: 'd58c35',
    gold_block: 'ffca51',
    oak_leaves: '547632',
    spruce_leaves: '244d39',
    azalea_leaves: '6d953a',
    flowering_azalea_leaves: '9caa54',
    orange_wool: 'ee7c1d',
    red_wool: 'bc302a',
    yellow_wool: 'f4b827',
    white_wool: 'fff4d8',
    cyan_wool: '18818d',
    water: '378cb2',
    blue_stained_glass: '4287ca',
    light_blue_stained_glass: '79c8df',
    cyan_stained_glass: '245874',
    sea_lantern: 'cdffff',
    glowstone: 'ffae42',
    shroomlight: 'ff9137',
    obsidian: '201937',
    nether_portal: 'a449ef',
    purple_stained_glass: 'a449ef',
    amethyst_block: '9363dc',
    snow_block: 'eff6ff',
    bookshelf: '916343',
    crafting_table: '996238',
    barrel: '986438',
    copper_block: 'd17654',
    quartz_block: 'f6eee3',
    sand: 'e3c88a',
    terracotta: 'ad694e'
  };
  const themes = {
    alpine: ['calcite', 'spruce_log', 'dark_prismarine', 'prismarine_bricks', 'gold_block'],
    royal: ['smooth_sandstone', 'stone_bricks', 'warped_planks', 'oxidized_copper', 'gold_block'],
    sakura: ['white_concrete', 'red_terracotta', 'deepslate_tiles', 'deepslate_bricks', 'gold_block'],
    desert: ['sandstone', 'terracotta', 'oxidized_copper', 'prismarine_bricks', 'smooth_sandstone'],
    gothic: ['stone_bricks', 'deepslate_bricks', 'blackstone', 'deepslate_tiles', 'red_terracotta'],
    modern: ['white_concrete', 'blackstone', 'cyan_stained_glass', 'light_blue_stained_glass', 'sea_lantern'],
    brick: ['bricks', 'dark_oak_log', 'red_nether_bricks', 'red_terracotta', 'sandstone']
  };
  const kinds = [
    'house',
    'tower',
    'castle',
    'market',
    'park',
    'portal',
    'fountain',
    'hall',
    'gate',
    'library',
    'custom'
  ];
  const scales = { large: 128, complex: 192, city: 320 };
  const type = 'burnstudio-city-v1';
  function wants(s) {
    const scale = root.SchemCityPlanV2?.requestScale(s);
    if (scale?.size || scale?.urban || scale?.landmark) return true;
    return /город|спавн|деревн|поселен|мегаполис|квартал|больш.{0,14}(замок|собор|дворец)|city|spawn|town|village|large castle|\bSMP\b/i.test(
      s
    );
  }
  function plan(prompt = '', input = {}) {
    const size = Number(
      input.size ||
        prompt.match(/(\d{3,4})\s*[xх×*на]+\s*\d+/i)?.[1] ||
        scales[input.scale] ||
        (/город|city/i.test(prompt) ? 320 : 192)
    );
    if (!Number.isInteger(size) || size < 96 || size > 1024) throw Error('96–1024');
    const seed = Number(input.seed ?? 42);
    if (!Number.isSafeInteger(seed)) throw Error('seed');
    const theme =
      input.theme ||
      (/япон|sakura|japan/i.test(prompt)
        ? 'sakura'
        : /современ|modern/i.test(prompt)
          ? 'modern'
          : /готич|gothic/i.test(prompt)
            ? 'gothic'
            : /пустын|desert/i.test(prompt)
              ? 'desert'
              : 'alpine');
    if (typeof theme !== 'string' || !Object.hasOwn(themes, theme)) throw Error('theme');
    const layout =
      input.layout ||
      (/деревн|village/i.test(prompt)
        ? 'village'
        : /город|city/i.test(prompt)
          ? 'city'
          : /спавн|spawn|smp/i.test(prompt)
            ? 'spawn'
            : /замок|дворец|castle|palace/i.test(prompt)
              ? 'castle'
              : 'spawn');
    if (!['village', 'city', 'spawn', 'castle'].includes(layout)) throw Error('layout');
    const season =
      input.season ||
      (/зим|snow|winter/i.test(prompt) ? 'winter' : /осен|fall|autumn/i.test(prompt) ? 'autumn' : 'summer');
    if (!['winter', 'autumn', 'summer'].includes(season)) throw Error('season');
    const sketch = input.sketch || '';
    if (typeof sketch !== 'string' || (sketch && !/^[0-7]{4096}$/.test(sketch))) throw Error('64×64 sketch');
    let lots = input.lots || [];
    const edits = input.edits || [],
      patches = input.patches || [];
    if (
      !Array.isArray(lots) ||
      lots.length > 1200 ||
      !Array.isArray(edits) ||
      edits.length > 100000 ||
      !Array.isArray(patches) ||
      patches.length > 128
    )
      throw Error('Invalid plan');
    if (
      (input.river !== undefined && typeof input.river !== 'boolean') ||
      (input.walls !== undefined && typeof input.walls !== 'boolean')
    )
      throw Error('river/walls');
    const r = size >> 1;
    let commands = 0;
    lots = lots.map((q) => {
      if (q.kind !== 'custom' || !q.steps) return q;
      if (
        !Array.isArray(q.steps) ||
        !q.steps.length ||
        (commands += q.steps.length) > 720 ||
        q.steps.some((s) => typeof s !== 'string' || s.length > 180)
      )
        throw Error('Invalid building steps');
      const blocks = root.SchemBuildPlan.build(q.steps, [], seed);
      const { min, size } = root.SchemBuildPlan.bounds(blocks);
      return {
        kind: 'custom',
        x: q.x,
        z: q.z,
        blocks: blocks.map((b) => [
          ...b.cell.map((v, i) => v - min[i] - (i === 1 ? -1 : floor(size[i] / 2))),
          b.id,
          b.rot
        ])
      };
    });
    for (const p of lots) {
      if (
        typeof p.kind !== 'string' ||
        !kinds.includes(p.kind) ||
        ![p.x, p.z].every((n) => Number.isInteger(n) && abs(n) < r) ||
        (p.theme && !Object.hasOwn(themes, p.theme))
      )
        throw Error('Invalid lot');
      if (p.kind === 'custom' && (!Array.isArray(p.blocks) || !p.blocks.length || p.blocks.length > 24000))
        throw Error('Invalid module');
    }
    for (const p of patches)
      if (
        ![p.x, p.z, p.w, p.d].every(Number.isInteger) ||
        p.w < 1 ||
        p.d < 1 ||
        p.w > size ||
        p.d > size ||
        !Object.hasOwn(themes, p.theme)
      )
        throw Error('District');
    if (JSON.stringify({ lots, edits, patches }).length > 6000000) throw Error('Project too large');
    return {
      size,
      seed,
      layout,
      theme,
      season,
      sketch,
      lots,
      edits,
      patches,
      river: input.river ?? !/без (воды|реки)|no river/i.test(prompt),
      walls: input.walls ?? (layout !== 'village' && theme !== 'modern'),
      ...(input.landscape === 1 ? {
        landscape: 1, exact: input.exact === true,
        relief: Number.isFinite(input.relief) ? clamp(input.relief, 0, 2) : 1,
        forest: Number.isFinite(input.forest) ? clamp(input.forest, 0, 2) : 1
      } : {}),
      density: clamp(Number(input.density) || 1, 0.25, 1.5),
      stage: ['terrain', 'district', 'structure', 'connect', 'detail'].includes(input.stage) ? input.stage : 'detail'
    };
  }
  function world(raw) {
    const p = plan('', raw),
      r = p.size >> 1,
      N = p.size;
    const chunks = new Map(),
      palette = ['air'],
      lookup = new Map([['air', 0]]),
      colors = [0],
      totals = [0];
    const valid = (id) =>
      typeof id === 'string' && (Object.hasOwn(swatches, id) || Object.hasOwn(root.SchemBuildData?.states || {}, id));
    function code(id) {
      if (lookup.has(id)) return lookup.get(id);
      if (!valid(id) || palette.length >= 4096) throw Error('Invalid material ' + id);
      const c = palette.length;
      lookup.set(id, c);
      palette.push(id);
      // Display fix for v1 via shared material resolver (never alters block IDs or exported geometry).
      const resolvedColor = root.SchemCityMaterials
        ? root.SchemCityMaterials.colorInt(id, 'side')
        : parseInt(swatches[id] || 'd946ef', 16);
      colors.push(resolvedColor);
      totals.push(0);
      return c;
    }
    const attributes = new Map();
    const key = (x, y, z) => (((y + 32) >> 4) * 64 + ((z + r) >> 4)) * 64 + ((x + r) >> 4);
    const index = (x, y, z) => ((y & 15) << 8) | (((z + r) & 15) << 4) | ((x + r) & 15);
    const inside = (x, y, z) => x >= -r && z >= -r && x < N - r && z < N - r && y >= -32 && y < 160;
    function get(x, y, z) {
      return inside(x, y, z) ? chunks.get(key(x, y, z))?.[index(x, y, z)] || 0 : 0;
    }
    let count = 0;
    function set(x, y, z, id, rot = 0, half = 'bottom') {
      if (!inside(x, y, z)) return;
      if (![0, 90, 180, 270].includes(rot) || !['top', 'bottom'].includes(half)) throw Error('Rotation or half');
      const at = ((y + 32) * N + z + r) * N + x + r;
      if (rot || half === 'top') attributes.set(at, { rot, half });
      else if (attributes.size) attributes.delete(at);
      const k = key(x, y, z),
        i = index(x, y, z),
        v = code(id);
      let a = chunks.get(k);
      if (!a) {
        if (!v) return;
        chunks.set(k, (a = new Uint16Array(4096)));
      }
      if (a[i] === v) return;
      if (a[i]) {
        totals[a[i]]--;
        count--;
      }
      if (v) {
        totals[v]++;
        count++;
      }
      a[i] = v;
    }
    function each(fn, only) {
      for (const [k, a] of chunks) {
        if (only && !only.has(k)) continue;
        const x = (k % 64) * 16 - r,
          z = ((k >> 6) % 64) * 16 - r,
          y = (k >> 12) * 16 - 32;
        for (let i = 0; i < 4096; i++) if (a[i]) fn(x + (i & 15), y + (i >> 8), z + ((i >> 4) & 15), a[i], k);
      }
    }
    function info() {
      let lo = 160,
        hi = -32;
      each((x, y) => {
        if (y < lo) lo = y;
        if (y > hi) hi = y;
      });
      return {
        min: [-r, lo, -r],
        max: [N - r - 1, hi, N - r - 1],
        size: [N, hi - lo + 1, N],
        count,
        types: totals.filter((n) => n > 0).length
      };
    }
    return { p, r, N, chunks, palette, colors, get, set, each, info, key, inside, totals, attributes };
  }
  function generate(raw, progress = () => {}, opts = {}) {
    if (raw?.type === 'burnstudio-city-v2' && root.SchemCityV2) {
      return root.SchemCityV2.generate(raw, progress, opts);
    }
    const W = world(raw),
      { p, N, r, get, set, inside } = W;
    const rnd = (x, z, a = 0) => {
      let n = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(p.seed + a, 1274126177)) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };
    const cell = (x, z) => (z + r) * N + x + r;
    const paint = (x, z) => +(p.sketch[floor(((z + r) * 64) / N) * 64 + floor(((x + r) * 64) / N)] || 0);
    const ground = new Int16Array(N * N),
      mask = new Uint8Array(N * N),
      roads = new Uint8Array(N * N);
    const sites = [],
      warnings = [],
      outer = min(r - 10, round(r * 0.78)),
      span = min(65, round(r * 0.62));
    const level = ['terrain', 'district', 'structure', 'connect', 'detail'].indexOf(p.stage);
    const autumn = p.season === 'autumn',
      snow = p.season === 'winter',
      desert = p.theme === 'desert';
    const grass = desert ? 'sand' : snow ? 'snow_block' : 'grass_block';
    const stone = (x, z) => (rnd(x, z) < 0.18 ? 'andesite' : rnd(x, z) < 0.3 ? 'cobblestone' : 'stone_bricks');
    const box = (x, y, z, X, Y, Z, id) => {
      for (let j = y; j <= Y; j++) for (let k = z; k <= Z; k++) for (let i = x; i <= X; i++) set(i, j, k, id);
    };
    const disk = (x, y, z, R, id) => {
      for (let a = -R; a <= R; a++)
        for (let b = -R; b <= R; b++)
          if (a * a + b * b <= R * R) set(x + a, y, z + b, typeof id === 'function' ? id(x + a, z + b) : id);
    };
    const ring = (x, y, z, R, id) => {
      for (let a = -R; a <= R; a++)
        for (let b = -R; b <= R; b++) if (abs(hypot(a, b) - R) < 0.54) set(x + a, y, z + b, id);
    };
    const lamp = (x, y, z) => {
      set(x, y + 1, z, 'stone_bricks');
      box(x, y + 2, z, x, y + 4, z, 'dark_oak_log');
      set(x, y + 5, z, 'shroomlight');
      set(x, y + 6, z, 'dark_prismarine');
    };
    progress('terrain');
    const special = new Set(p.sketch);
    // Distance inside the painted ridge, in blocks. Two passes keep this linear on large maps.
    const inset = p.landscape && special.has('7') ? new Uint16Array(N*N) : null;
    if(inset) {
      for(let j=1;j<N-1;j++) for(let i=1;i<N-1;i++){
        const k=j*N+i;
        if(paint(i-r,j-r)===7) inset[k]=1+min(inset[k-1],inset[k-N]);
      }
      for(let j=N-2;j>0;j--) for(let i=N-2;i>0;i--){
        const k=j*N+i;
        inset[k]=min(inset[k],1+min(inset[k+1],inset[k+N]));
      }
    }
    for (let z = -r; z < N - r; z++)
      for (let x = -r; x < N - r; x++) {
        const k = cell(x, z),
          d = hypot(x, z),
          b = paint(x, z);
        const wave =
          sin(x * 0.073 + p.seed) * cos(z * 0.057) + sin((z + x) * 0.093) * 0.51 + sin(z * 0.23 + x * 0.16) * 0.16;
        const bank = p.landscape && (x===-r || z===-r || x===N-r-1 || z===N-r-1);
        const water = !bank && (b === 1 || (!p.exact && !b && p.river && !special.has('1') && abs(d - outer - wave * 2) < 5));
        const hill =
          b === 7
            ? (inset ? min(1,inset[k]/12) : 1)*(10 + wave * 3)
            : clamp((d - outer - 6) * 0.31, 0, 9) * (1.2 + wave * 0.54) + clamp((d - 24) * 0.04, 0, 2) * wave;
        const y = (ground[k] = water ? -4 : b && b !== 7 ? 0 : max(-1, round((p.exact && !b ? 0 : hill) * (p.relief ?? 1))));
        mask[k] = water ? 1 : b === 2 || b === 7 ? 2 : b === 3 || b === 5 ? 3 : 0;
        if (opts.preview) continue;
        for (let j = min(-4, y - 3); j <= y; j++) {
          // Hollows in high ridges, with a solid cap under the surface.
          if (y > 6 && j > 0 && j < y - 2 && sin(x * 0.16) + cos(z * 0.15) + sin(j * 0.37 + p.seed) > 1.65) continue;
          set(x, j, z, j === y ? (water ? 'sand' : grass) : j === y - 1 ? 'dirt' : 'stone');
        }
        if (water) box(x, y + 1, z, x, -1, z, 'water');
        if (b === 3 || b === 5) roads[k] = b === 5 ? 2 : 1;
      }
    function tree(x, y, z, a) {
      const h = 5 + floor(rnd(x, z, 17) * 5),
        pine = a || snow;
      const leaf = pine
        ? 'spruce_leaves'
        : autumn
          ? ['orange_wool', 'red_terracotta', 'yellow_wool', 'yellow_terracotta'][floor(rnd(x, z, 4) * 4)]
          : 'oak_leaves';
      if (p.landscape) {
        if (!p.forest) return;
        const log = pine ? 'spruce_log' : 'dark_oak_log';
        const place = (u, j, v, id) => {
          const X = x + u, Z = z + v, k = cell(X, Z);
          if (!inside(X, y+j, Z) || roads[k] || mask[k] === 1 || (mask[k] === 4 && mask[cell(x,z)] !== 4)) return;
          if (!get(X,y+j,Z)) set(X,y+j,Z,id);
        };
        // Build the woody skeleton first so leaf clusters cannot interrupt a branch.
        const top = pine ? h+2 : h;
        for (let j=1; j<=top; j++) place(0,j,0,log);
        if (pine) {
          for (let j=3; j<=top+1; j++) {
            const width = (top+1-j) * 0.32 + (j%2 ? 0.85 : 0.15);
            for (let u=-4; u<=4; u++) for (let v=-4; v<=4; v++)
              if (hypot(u,v) <= width + rnd(x+u,z+v,j)*0.55)
                place(u,j,v,snow && (j>top || hypot(u,v)>width-0.25) ? 'snow_block' : leaf);
          }
          return;
        }
        const crowns = [[0,h,0]];
        for (const dir of [-1,1]) {
          const side = rnd(x,z,dir+33) < 0.5 ? -1 : 1;
          const j = h-2-floor(rnd(x,z,dir+73)*2);
          for (const [u,k,v] of [[dir,j,0],[dir,j+1,0],[2*dir,j+1,0],[2*dir,j+1,side]])
            place(u,k,v,log);
          crowns.push([2*dir,j+2,side]);
        }
        for (const [cx,cy,cz] of crowns)
          for (let u=-2;u<=2;u++) for(let v=-2;v<=2;v++) for(let j=-1;j<=2;j++) {
            const noise = rnd(x+cx+u,z+cz+v,cy+j);
            if (u*u+v*v+1.5*j*j > 4+noise*3) continue;
            const accent = autumn ? 'yellow_terracotta' : p.theme==='sakura' ? 'flowering_azalea_leaves' : 'azalea_leaves';
            place(cx+u,cy+j,cz+v,noise<0.24 ? accent : leaf);
          }
        return;
      }
      box(x, y + 1, z, x, y + h, z, 'spruce_log');
      for (let j = -3; j <= 3; j++)
        for (let u = -3; u <= 3; u++)
          for (let v = -3; v <= 3; v++) {
            const radius = pine ? (3 - j) * 0.43 + 0.4 + (j % 2 === 0 ? 0.45 : 0) : 3.1 - j * j * 0.23;
            if (hypot(u, v) > radius + rnd(x + u, z + v, j) * 0.8) continue;
            if (!get(x + u, y + h + j, z + v)) set(x + u, y + h + j, z + v, snow && j >= 1 ? 'snow_block' : leaf);
          }
    }
    const street = (x, z) => min(abs(x), abs(z)) <= 3;
    function reserve(kind, x, z, theme, blocks, explicit = false) {
      let a = { castle: 18, tower: 6, fountain: 8, portal: 7, hall: 10, market: 7, gate: 8, park: 6 }[kind] || 6;
      if (kind === 'custom') {
        a = 1;
        for (const b of blocks) {
          if (
            !Array.isArray(b) ||
            b.length < 4 ||
            b.length > 6 ||
            !b.slice(0, 3).every((n) => Number.isInteger(n) && abs(n) <= 128)
          )
            throw Error('Custom XYZ');
          a = max(a, abs(b[0]), abs(b[2]));
        }
      }
      if (abs(x) + a + 1 >= r || abs(z) + a + 1 >= r) return false;
      for (let i = x - a - 1; i <= x + a + 1; i++)
        for (let j = z - a - 1; j <= z + a + 1; j++) {
          const m = mask[cell(i, j)];
          if (
            m === 4 || (p.exact && m === 1) ||
            (!explicit && (m || street(i, j) || hypot(i, j) < 17 || (p.walls && abs(hypot(i, j) - outer + 9) < 3)))
          )
            return false;
        }
      const patch = p.patches.findLast((q) => x >= q.x && x < q.x + q.w && z >= q.z && z < q.z + q.d);
      const site = { kind, x, z, a, theme: patch?.theme || theme || p.theme, blocks };
      sites.push(site);
      for (let i = x - a; i <= x + a; i++) for (let j = z - a; j <= z + a; j++) mask[cell(i, j)] = 4;
      return true;
    }
    for (const q of p.lots)
      if (!reserve(q.kind, q.x, q.z, q.theme, q.blocks, true))
        warnings.push('Overlap or boundary: ' + q.kind + ' ' + q.x + ',' + q.z);
    if (!p.exact && !special.has('5') && !special.has('6') && !p.lots.some((q) => q.kind !== 'custom')) {
      reserve(p.layout === 'castle' ? 'castle' : 'fountain', 0, 0, p.theme, null, true);
      if (r >= 75 && !['castle', 'village'].includes(p.layout))
        reserve(
          p.theme === 'modern' ? 'tower' : 'castle',
          0,
          -span + 5,
          p.theme === 'alpine' ? 'royal' : p.theme,
          null,
          true
        );
      if (r >= 75 && p.layout === 'spawn') {
        reserve('portal', span - 8, 0, 'gothic', null, true);
        reserve('market', 8 - span, 0, p.theme, null, true);
      }
    }
    // A standalone keep gets linked wings, an inner court and a gatehouse.
    if (!p.exact && p.layout === 'castle' && !p.lots.length && !p.sketch) {
      const wing = min(45, round(r * 0.5));
      for (const u of [-1, 1]) {
        reserve('hall', u * wing, 0, p.theme);
        for (const v of [-1, 1]) reserve('tower', u * wing, v * wing, p.theme);
      }
      reserve('gate', 0, wing, p.theme, null, true);
      if (wing >= 40) reserve('fountain', 0, 25, p.theme, null, true);
    }
    if (p.sketch) {
      const seen = new Set();
      for (let i = 0; i < 4096; i++) {
        const v = p.sketch[i];
        if (!(p.landscape ? '46' : '456').includes(v) || seen.has(i)) continue;
        let sx = 0,
          sz = 0;
        const q = [i];
        seen.add(i);
        for (const k of q) {
          sx += k % 64;
          sz += floor(k / 64);
          for (const n of [k - 1, k + 1, k - 64, k + 64])
            if (!seen.has(n) && p.sketch[n] === v && abs((n % 64) - (k % 64)) <= 1) {
              seen.add(n);
              q.push(n);
            }
        }
        const x = floor(((sx / q.length + 0.5) * N) / 64) - r,
          z = floor(((sz / q.length + 0.5) * N) / 64) - r;
        const kind = v === '6' ? 'castle' : v === '5' ? 'fountain' : 'house';
        if (!reserve(kind, x, z, p.theme, null, true)) warnings.push('Sketch overlap: ' + x + ',' + z);
      }
    }
    if (!p.exact && !special.has('4') && p.layout !== 'castle') {
      const spacing = round(21 / Math.sqrt(p.density));
      for (let z = 10; z < r - 6; z += spacing)
        for (let x = 10; x < r - 6; x += spacing)
          for (const u of [-1, 1])
            for (const v of [-1, 1]) {
              const X = u * (x + floor(5 * rnd(u * x, z))),
                Z = v * (z + floor(5 * rnd(x, v * z, 2))),
                a = rnd(X, Z, 1);
              if (hypot(X, Z) > outer - 10 && p.layout !== 'city') continue;
              reserve(
                a < 0.11 ? 'park' : a < 0.21 ? 'tower' : a < 0.31 ? 'market' : a < 0.4 ? 'library' : 'house',
                X,
                Z,
                p.theme === 'alpine' && a > 0.78 ? 'brick' : p.theme
              );
            }
    }
    if (opts.preview) return { sites, warnings, ground, mask, N, outer };
    progress('district');

    function tower(x, z, R, H, t) {
      const [wall, trim, roof, edge, tip] = themes[t],
        modern = t === 'modern';
      for (let y = 1; y <= H; y++) {
        const belt = y < 3 || y % 6 === 0 || y >= H - 1;
        const a = R + (y === H || y === H - 2 ? 1 : 0);
        for (let i = -a; i <= a; i++)
          for (let j = -a; j <= a; j++) {
            const d = modern ? max(abs(i), abs(j)) : round(hypot(i, j));
            if (d > a) continue;
            if (d < a) {
              if (y % 6 === 0 && abs(i) > 1) set(x + i, y, z + j, 'spruce_planks');
              continue;
            }
            const window = (!i || !j || abs(i) === abs(j)) && y % 6 > 1;
            set(
              x + i,
              y,
              z + j,
              belt
                ? y === H - 2
                  ? tip
                  : trim
                : modern
                  ? 'cyan_stained_glass'
                  : window
                    ? y % 6 === 2
                      ? 'shroomlight'
                      : 'cyan_stained_glass'
                    : wall
            );
          }
        if (y > 3) {
          const path = [
            [-1, 1],
            [-1, 0],
            [-1, -1],
            [0, -1],
            [1, -1],
            [1, 0],
            [1, 1],
            [0, 1]
          ];
          const [u, v] = path[(y - 4) % 8];
          set(x + u, y - 3, z + v, 'oak_planks');
        }
      }
      box(x - 1, 1, z + R - 1, x + 1, 3, z + R, 'air');
      if (modern) {
        box(x - R, H, z - R, x + R, H, z + R, 'white_concrete');
        return;
      }
      for (let j = 0; j <= R * 3; j++) {
        const a = max(0, round((R + 2) * (1 - j / (R * 3)) ** 1.5));
        disk(x, H + 1 + j, z, a, (i, k) => (!j || ((i === x || k === z) && j < R * 2) ? edge : roof));
      }
      const y = H + R * 3 + 2;
      box(x, y, z, x, y + 3, z, tip);
      box(x + 1, y + 2, z, x + 3, y + 3, z, 'red_wool');
      set(x + 4, y + 2, z, 'red_wool');
    }
    function house(s) {
      const { x, z, theme: t, kind } = s,
        [wall, trim, roof, edge, tip] = themes[t];
      const a = kind === 'hall' ? 8 : 5,
        b = a - 1,
        F = t === 'modern' ? 3 + floor(rnd(x, z) * 8) : kind === 'hall' ? 3 : 1 + floor(rnd(x, z) * 2),
        H = F * 5;
      for (let y = 0; y <= H; y++)
        for (let i = -a; i <= a; i++)
          for (let j = -b; j <= b; j++) {
            const outside = abs(i) === a || abs(j) === b,
              window = abs(i) === a ? abs(j) === 2 : abs(i) === 3;
            let id;
            if (y % 5 === 0) id = outside ? trim : 'oak_planks';
            else if (outside) {
              id = (abs(i) === a && abs(j) === b) || (abs(i) === 1 && abs(j) === b) ? trim : wall;
              if ((window || t === 'modern') && y % 5 >= 2 && y % 5 <= 4)
                id = y % 5 === 2 && t !== 'modern' ? 'glowstone' : 'cyan_stained_glass';
              if (j === b && abs(i) <= 1 && y <= 3) continue;
            }
            if (id) set(x + i, y, z + j, id);
          }
      for (let f = 0; f < F; f++) {
        const y = f * 5 + 1;
        if (f < F - 1)
          for (let j = 0; j < 5; j++) {
            const dz = (2 - j) * (f % 2 ? -1 : 1);
            box(x - a + 1, y + j, z + dz, x - a + 2, y + 5, z + dz, 'air');
            box(x - a + 1, y + j, z + dz, x - a + 2, y + j, z + dz, 'spruce_planks');
          }
        box(x + 2, y, z - b + 1, x + a - 1, y + (kind === 'library' ? 3 : 1), z - b + 1, 'bookshelf');
        box(x + 2, y, z, x + 3, y, z, 'spruce_planks');
        set(x + 2, y + 1, z, 'shroomlight');
        set(x + 1, y, z - 1, 'crafting_table');
        set(x, y + 3, z, 'glowstone');
      }
      if (p.landscape) {
        // Recess windows between projecting piers and floor bands.
        for (const side of [-1,1]) {
          const face = z + side*(b+1);
          for (const i of [-a,a]) box(x+i,1,face,x+i,H,face,trim);
          for (let floorY=5;floorY<=H;floorY+=5) {
            box(x-a,floorY,face,x+a,floorY,face,edge);
            if (t !== 'modern') for (const i of [-3,3]) {
              box(x+i-1,floorY-4,face,x+i+1,floorY-4,face,trim);
              if (!snow && rnd(x+i,face,floorY)<0.55)
                set(x+i,floorY-3,face,'flowering_azalea_leaves');
            }
          }
        }
      }
      if (t === 'modern') {
        box(x - a, H, z - b, x + a, H, z + b, wall);
        return;
      }
      const hip = p.landscape && rnd(x,z,87)<0.45;
      for (let h = 0; h <= a + 1; h++) {
        if (hip) {
          const w = a+1-h, depth = max(0,b+1-h);
          for(let i=-w;i<=w;i++) for(let j=-depth;j<=depth;j++)
            if(abs(i)===w || abs(j)===depth)
              set(x+i,H+1+h,z+j,abs(i)===w && abs(j)===depth ? edge : roof);
          continue;
        }
        const w = a + 1 - h;
        for (const u of [-1, 1]) {
          for (let j = -b - 1; j <= b + 1; j++)
            set(x + u * w, H + h + 1 + (t === 'sakura' && abs(j) > b ? 1 : 0), z + j, abs(j) > b || !w ? edge : roof);
          for (let i = 1 - w; i < w; i++) set(x + i, H + 1 + h, z + u * b, i === 0 || h === 2 ? trim : wall);
        }
      }
      box(x - 2, H + 1, z - 2, x - 1, H + a + 2, z - 1, 'bricks');
      box(x - 2, 4, z + b + 1, x + 2, 4, z + b + 2, roof);
      for (const i of [-2, 2]) {
        box(x + i, 1, z + b + 1, x + i, 3, z + b + 1, trim);
        set(x + i, 3, z + b + 2, 'shroomlight');
      }
    }
    function build(s) {
      const { kind, x, z, a, theme: t } = s;
      const [wall, trim, roof, edge, tip] = themes[t];
      for (let i = x - a; i <= x + a; i++)
        for (let j = z - a; j <= z + a; j++) {
          const y = ground[cell(i, j)];
          if (y > 0) box(i, 1, j, i, y, j, 'air');
          if (y < 0) box(i, y, j, i, -1, j, 'cobblestone');
          set(i, 0, j, kind === 'park' ? grass : stone(i, j));
          ground[cell(i, j)] = 0;
        }
      if (level === 1) return;
      if (kind === 'custom') {
        for (const [i, y, j, id, rot, half] of s.blocks) set(x + i, y, z + j, id, rot, half);
        return;
      }
      if (kind === 'tower') tower(x, z, 4, t === 'modern' ? 38 + floor(rnd(x, z) * 42) : 14 + floor(rnd(x, z) * 8), t);
      if (kind === 'castle') {
        for (const u of [-1, 1]) {
          box(x + u * 14, 1, z - 13, x + u * 14, 8, z + 13, wall);
          for (let i = -14; i <= 14; i++) {
            box(x + i, 1, z + u * 13, x + i, 8, z + u * 13, wall);
            if (!(i % 2)) {
              set(x + i, 9, z + u * 13, trim);
              set(x + u * 14, 9, z + i, trim);
            }
          }
        }
        for (const i of [-14, 14]) for (const j of [-13, 13]) tower(x + i, z + j, 3, j < 0 ? 24 : 16, t);
        house({ ...s, kind: 'hall', z: z - 1 });
        for (const u of [-1, 1]) tower(x + u * 8, z - 7, 4, 30, t);
        tower(x, z - 12, 4, 41, t);
        box(x - 3, 1, z + 12, x + 3, 6, z + 14, 'air');
        box(x - 4, 7, z + 12, x + 4, 8, z + 14, roof);
        box(x - 2, 7, z + 12, x + 2, 7, z + 14, 'air');
        for (const u of [-4, 4]) {
          box(x + u, 1, z + 14, x + u, 8, z + 14, trim);
          set(x + u, 6, z + 15, 'glowstone');
          box(x + u, 9, z + 13, x + u, 11, z + 13, tip);
        }
      }
      if (kind === 'fountain') {
        disk(x, 1, z, 7, edge);
        disk(x, 1, z, 6, 'water');
        disk(x, 1, z, 2, tip);
        for (let j = 2; j <= 9; j++) disk(x, j, z, j === 5 ? 3 : j === 2 ? 2 : 1, j === 5 || j === 9 ? tip : edge);
        for (const [u, v] of [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1]
        ])
          box(x + u * 3, 2, z + v * 3, x + u * 3, 6, z + v * 3, 'water');
        disk(x, 6, z, 3, 'water');
        disk(x, 10, z, 2, 'light_blue_stained_glass');
        disk(x, 11, z, 1, 'sea_lantern');
        set(x, 12, z, tip);
      }
      if (kind === 'portal' || kind === 'gate') {
        box(x - 5, 0, z - 1, x + 5, 10, z + 1, 'obsidian');
        box(x - 3, 1, z - 1, x + 3, 9, z + 1, 'air');
        if (kind === 'portal') box(x - 3, 1, z, x + 3, 9, z, 'nether_portal');
        for (const i of [-5, 5]) {
          box(x + i, 1, z - 2, x + i, 11, z + 2, trim);
          set(x + i, 11, z, tip);
          set(x + i, 6, z + 3, 'amethyst_block');
        }
        for (let i = 0; i < 4; i++) box(x - 6 + i, 11 + i, z - 2, x + 6 - i, 11 + i, z + 2, i === 3 ? tip : roof);
      }
      if (kind === 'park') {
        tree(x, 0, z, false);
        for (const i of [-4, 4]) box(x + i, 1, z - 2, x + i, 1, z + 2, 'spruce_planks');
      }
      if (kind === 'market')
        for (const i of [-4, 4])
          for (const j of [-4, 4]) {
            for (const u of [-2, 2])
              for (const v of [-2, 2]) box(x + i + u, 1, z + j + v, x + i + u, 4, z + j + v, 'dark_oak_log');
            for (let u = -2; u <= 2; u++)
              for (let v = -2; v <= 2; v++)
                set(
                  x + i + u,
                  5 - floor(abs(v) / 2),
                  z + j + v,
                  u % 2 ? 'white_wool' : i * j > 0 ? 'red_wool' : 'cyan_wool'
                );
            box(x + i - 1, 1, z + j, x + i + 1, 1, z + j, 'barrel');
            set(x + i, 2, z + j, 'shroomlight');
          }
      if (['house', 'library', 'hall'].includes(kind)) house(s);
    }
    if (level) {
      const districts = new Map();
      for (const s of sites) {
        const key = ((s.x + r) >> 6) + ',' + ((s.z + r) >> 6);
        if (!districts.has(key)) districts.set(key, []);
        districts.get(key).push(s);
      }
      let done = 0;
      for (const district of districts.values()) {
        district.forEach(build);
        progress('structure', ++done, districts.size);
      }
    }
    progress('structure');
    // One weighted flood from the hub serves all entrances, sharing paths through the terrain.
    const hub = sites.find((s) => s.kind === 'fountain') || sites[0];
    const init = hub ? [hub.x, hub.z + hub.a + 1] : [0, 0];
    const spawn = [init[0], 1, init[1]];
    if (level >= 3 && !p.exact) {
      const dist = new Float64Array(N * N).fill(Infinity),
        prev = new Int32Array(N * N).fill(-1);
      const buckets = [[cell(...init)]];
      dist[buckets[0][0]] = 0;
      if (!special.has('3'))
        for (let i = -r; i < N - r; i++)
          for (let j = -2; j <= 2; j++) {
            for (const k of [cell(i, j), cell(j, i)]) if (mask[k] !== 4 && mask[k] !== 2) roads[k] = 2;
          }
      for (let d = 0; d < buckets.length; d++) {
        for (const k of buckets[d] || []) {
          if (dist[k] !== d) continue;
          for (const n of [k - 1, k + 1, k - N, k + N]) {
            if (n < 0 || n >= N * N || mask[n] === 4 || abs((n % N) - (k % N)) > 1) continue;
            const v = d + (roads[n] ? 1 : mask[n] === 1 ? 10 : mask[n] === 2 ? 15 : 3) + abs(ground[k] - ground[n]) * 2;
            if (dist[n] <= v) continue;
            prev[n] = k;
            dist[n] = v;
            (buckets[v] ??= []).push(n);
          }
        }
      }
      for (const s of sites) {
        let k = cell(s.x, s.z + s.a + 1);
        if (!isFinite(dist[k])) {
          warnings.push('No route: ' + s.x + ',' + s.z);
          continue;
        }
        while (k !== -1) {
          const x = (k % N) - r,
            z = floor(k / N) - r;
          for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++)
              if (inside(x + i, 0, z + j) && mask[cell(x + i, z + j)] !== 4) roads[cell(x + i, z + j)] ||= 1;
          k = prev[k];
        }
      }
    }
    if (level >= 3) {
      for (let z = -r; z < N - r; z++)
        for (let x = -r; x < N - r; x++) {
          const k = cell(x, z),
            d = hypot(x, z);
          if (mask[k] === 4) continue;
          if (hub?.kind === 'fountain' && hypot(x - hub.x, z - hub.z) < 16) roads[k] = 2;
          if (roads[k]) {
            const water = mask[k] === 1,
              y = ground[k];
            if (y > 0) box(x, 1, z, x, y, z, 'air');
            if (!water && y < 0) box(x, y, z, x, -1, z, 'stone');
            let mat = water ? (street(x, z) && min(abs(x), abs(z)) === 2 ? 'dark_oak_log' : 'oak_planks') : stone(x, z);
            if (!water && roads[k] === 2) {
              const u = min(abs(x), abs(z));
              mat = u === 2 ? 'deepslate_bricks' : (x + z) % 8 === 0 ? 'calcite' : 'polished_andesite';
              if (hub?.kind === 'fountain') {
                const rad = round(hypot(x - hub.x, z - hub.z));
                if (rad < 16)
                  mat = [10, 14].includes(rad) ? 'dark_prismarine' : rad === 11 ? 'gold_block' : stone(x, z);
              }
            }
            if (water && ((x % 5 === 0 && abs(z) === 2) || (z % 5 === 0 && abs(x) === 2)))
              box(x, -4, z, x, -1, z, 'spruce_log');
            if (p.landscape && paint(x,z) === 5) {
              const rim = x===-r || z===-r || x===N-r-1 || z===N-r-1 ||
                paint(x-1,z)!==5 || paint(x+1,z)!==5 || paint(x,z-1)!==5 || paint(x,z+1)!==5;
              mat = rim ? 'deepslate_bricks' : x%8===0 && z%8===0 ? 'gold_block'
                : (x+z)%8===0 || (x-z)%8===0 ? 'calcite' : 'polished_andesite';
            }
            set(x, 0, z, mat);
            ground[k] = 0;
          } else if (!p.exact && p.walls && abs(d - outer + 9) < 1.1 && !street(x, z) && mask[k] !== 1) {
            const h = 4 + (round(Math.atan2(z, x) * (outer - 9)) % 3 === 0 ? 1 : 0);
            box(x, ground[k], z, x, h, z, stone(x, z));
            set(x, h, z, 'deepslate_bricks');
          }
        }
    }
    progress('connect');
    if (level === 4) {
      if (hub?.kind === 'fountain') {
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            const x = hub.x + i * 9,
              z = hub.z + j * 9;
            if (abs(x) + 4 >= r || abs(z) + 4 >= r) continue;
            if (mask[cell(x, z)] === 4 || !roads[cell(x, z)]) continue;
            box(x, 1, z, x, 6, z, 'dark_oak_log');
            set(x, 7, z, 'gold_block');
            for (let u = 1; u <= 2; u++) {
              set(x + i * u, 6, z, 'dark_oak_log');
              box(x + i * u, 3, z, x + i * u, 5, z, i * j > 0 ? 'red_wool' : 'cyan_wool');
              set(x + i * u, 3, z, 'yellow_wool');
            }
            for (let u = -2; u <= 2; u++) {
              const X = x + i * u,
                Z = z + j * 3;
              if (mask[cell(X, Z)] === 4 || !roads[cell(X, Z)] || get(X, 1, Z)) continue;
              set(X, 1, Z, abs(u) === 2 ? 'stone_bricks' : 'spruce_planks');
              if (abs(u) === 2) set(X, 2, Z, 'flowering_azalea_leaves');
            }
          }
      }
      if (!p.exact && p.walls && outer > 50 && !special.has('3')) {
        for (let f = 0; f < 4; f++) {
          const dx = [0, 1, 0, -1][f],
            dz = [1, 0, -1, 0][f];
          const gate = (u, v) => [dx * (outer - 9 + v) + dz * u, dz * (outer - 9 + v) - dx * u];
          for (const u of [-7, 7]) {
            const [x, z] = gate(u, 0);
            let room = true;
            for (let i = -4; i <= 4; i++)
              for (let j = -4; j <= 4; j++)
                if (mask[cell(x + i, z + j)] === 4 || roads[cell(x + i, z + j)]) room = false;
            if (!room) continue;
            box(x - 3, -2, z - 3, x + 3, 0, z + 3, 'stone_bricks');
            tower(x, z, 3, 11, p.theme);
          }
          for (let i = -5; i <= 5; i++)
            for (let j = -1; j <= 1; j++) {
              const [x, z] = gate(i, j);
              if (mask[cell(x, z)] === 4) continue;
              const h = 7 - floor(abs(i) * 0.45);
              box(x, h, z, x, 8, z, 'stone_bricks');
              set(x, 9, z, themes[p.theme][2]);
              if (abs(i) === 3) set(x, h - 1, z, 'shroomlight');
            }
        }
      }
      const safe = (x, z, a) => {
        for (let i = x - a; i <= x + a; i++)
          for (let j = z - a; j <= z + a; j++) {
            const k = cell(i, j);
            if (!inside(i, 0, j) || roads[k] || mask[k] === 4 || mask[k] === 1 || get(i, ground[k] + 1, j))
              return false;
          }
        return true;
      };
      if (!p.exact) for (let i = 8; i < r - 4; i += 12)
        for (const u of [-1, 1])
          for (const v of [-1, 1])
            for (const [x, z] of [
              [u * i, v * 3],
              [v * 3, u * i]
            ]) {
              const k = cell(x, z);
              if (!special.has('3') && mask[k] !== 4 && !roads[k] && !get(x, 1, z)) {
                box(x, min(ground[k], 0), z, x, 0, z, 'stone_bricks');
                lamp(x, 0, z);
              }
            }
      const step = p.forest > 1.5 ? 4 : 5;
      for (let z = 4 - r; z < r - 4; z += step)
        for (let x = 4 - r; x < r - 4; x += step) {
          const X = x + floor(rnd(x, z) * 3),
            Z = z + floor(rnd(x, z, 12) * 3),
            k = cell(X, Z);
          if (p.exact && paint(X,Z)!==2) continue;
          if (rnd(X, Z) < (p.forest ?? 1) * (mask[k] === 2 ? 0.99 : hypot(X, Z) > outer ? 0.72 : 0.32) && safe(X, Z, 2))
            tree(X, ground[k], Z, rnd(X, Z, 3) < 0.32);
          else if (p.forest !== 0 && safe(X, Z, 1) && rnd(X, Z, 9) < 0.6) set(X, ground[k] + 1, Z, 'azalea_leaves');
        }
    }
    // Clear only generated obstructions along the designated approach. User edits win last.
    if (level >= 3)
      for (const s of sites) {
        const door = { house: 4, hall: 7, library: 4, castle: 13, tower: 4, gate: 0, portal: 1 }[s.kind];
        if (door === undefined) continue;
        for (let dz = door; dz <= s.a + 1; dz++) {
          if (!get(s.x, 0, s.z + dz)) set(s.x, 0, s.z + dz, 'stone_bricks');
          box(s.x, 1, s.z + dz, s.x, 2, s.z + dz, 'air');
        }
      }
    for (const [x, y, z, id, rot, half] of p.edits) {
      if (![x, y, z].every(Number.isInteger) || !inside(x, y, z)) throw Error('Edit outside city');
      set(x, y, z, id, rot, half);
    }
    if (p.exact) {
      let best = Infinity;
      for(let z=-r;z<N-r;z++) for(let x=-r;x<N-r;x++){
        const k=cell(x,z), score=x*x+z*z+(roads[k]?0:N*N);
        if(score>=best || mask[k]===1 || mask[k]===4 || !get(x,0,z) || get(x,1,z) || get(x,2,z)) continue;
        best=score;
        spawn[0]=x;
        spawn[2]=z;
      }
    }
    W.sites = sites;
    W.spawn = spawn;
    W.warnings = warnings;
    W.roads = roads;
    if (level >= 3) validate(W);
    progress('detail');
    return W;
  }
  function validate(w) {
    const {
      get,
      spawn: [x, y, z],
      N,
      r,
      sites,
      warnings
    } = w;
    const ok = (x, z) => get(x, 0, z) && !get(x, 1, z) && !get(x, 2, z);
    const queue = [z * N + r * N + x + r],
      seen = new Uint8Array(N * N);
    seen[queue[0]] = 1;
    if (!ok(x, z)) warnings.push('Blocked spawn');
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i];
      for (const j of [k - 1, k + 1, k - N, k + N])
        if (j >= 0 && j < N * N && !seen[j] && abs((j % N) - (k % N)) <= 1 && ok((j % N) - r, floor(j / N) - r)) {
          queue.push(j);
          seen[j] = 1;
        }
    }
    for (const s of sites) {
      const door = { house: 4, hall: 7, library: 4, castle: 13, tower: 4, gate: 0, portal: 1 }[s.kind] ?? s.a + 1;
      if (!seen[(s.z + door + r) * N + s.x + r]) warnings.push('Unreachable entrance: ' + s.x + ',' + s.z);
    }
    return warnings;
  }

  // Greedy faces are merged only inside a section so edits invalidate at most seven meshes.
  function mesh(w, only, step = 1, opts = {}) {
    if ((w.isV2 || opts.atlas || opts.dual || opts.lod) && root.SchemCityV2) {
      return root.SchemCityV2.meshSections(w, only, { ...opts, step });
    }
    const { get, colors, r, palette } = w,
      parts = new Map(),
      mask = new Uint16Array(256);
    for (const [k, a] of only ? Array.from(only, (k) => [k, w.chunks.get(k)]) : w.chunks) {
      if (!a) continue;
      const base = [(k % 64) * 16 - r, (k >> 12) * 16 - 32, ((k >> 6) % 64) * 16 - r],
        out = [];
      const side = 16 / step;
      for (let d = 0; d < 3; d++)
        for (const sign of [-1, 1]) {
          const u = (d + 1) % 3,
            v = (d + 2) % 3,
            b = [1, 256, 16],
            pos = [0, 0, 0];
          for (let j = 0; j < 16; j += step) {
            const edge = j + sign * step < 0 || j + sign * step > 15;
            for (let i = 0; i < side * 16; i++) {
              if ((i & 15) >= side) continue;
              const l = j * b[d] + step * ((i & 15) * b[u] + (i >> 4) * b[v]),
                c = a[l];
              if (!c) continue;
              let adj;
              if (edge) {
                pos[d] = base[d] + j + sign * step;
                pos[u] = base[u] + step * (i & 15);
                pos[v] = base[v] + step * (i >> 4);
                adj = get(...pos);
              } else adj = a[l + sign * step * b[d]];
              if (!adj) mask[i] = c;
            }
            for (let i = 0; i < 256; i++) {
              const c = mask[i];
              if (!c) continue;
              const x = i & 15,
                y = i >> 4;
              let width = 1,
                height = 1;
              while (x + width < 16 && mask[i + width] === c) width++;
              outer: while (y + height < 16) {
                for (let h = 0; h < width; h++) if (mask[i + height * 16 + h] !== c) break outer;
                height++;
              }
              for (let h = 0; h < height; h++) mask.fill(0, i + h * 16, i + h * 16 + width);
              const color = colors[c],
                glow = /light|glowstone|lantern|gold_block/.test(palette[c]);
              const shade = glow
                ? 1.12
                : d === 1
                  ? sign > 0
                    ? 1.06
                    : 0.45
                  : d === 2
                    ? sign > 0
                      ? 0.88
                      : 0.68
                    : sign > 0
                      ? 0.65
                      : 0.92;
              pos[d] = base[d] + j + (sign > 0 ? step : 0);
              for (const m of [0, 1, 3, 0, 3, 2]) {
                pos[u] = base[u] + step * (x + (m & 1 ? width : 0));
                pos[v] = base[v] + step * (y + (m & 2 ? height : 0));
                out.push(pos[0] * 16, pos[1] * 16, pos[2] * 16, -1 - (color >> 8), color & 255, shade);
              }
            }
          }
        }
      parts.set(k, new Float32Array(out));
    }
    return parts;
  }
  function volume(w) {
    if (w?.isV2 && root.SchemCityV2) return root.SchemCityV2.volume(w);
    const { size, min, count } = w.info(),
      [n, h] = size;
    let indices = w.palette.length < 129 ? new Uint8Array(n * h * n) : new Uint16Array(n * h * n);
    const palette = w.palette.map((id) => {
      const state = root.SchemBuildData.states[id];
      if (id !== 'air' && state === undefined) throw Error('Missing Minecraft state: ' + id);
      const props = Object.fromEntries(state ? state.split(',').map((p) => p.split('=')) : []);
      if (id.endsWith('_leaves')) props.persistent = 'true';
      return { id, props };
    });
    const names = palette.map(({ id, props }) => {
      const s = Object.entries(props)
        .map((p) => p.join('='))
        .join(',');
      return 'minecraft:' + id + (s ? '[' + s + ']' : '');
    });
    w.each((x, y, z, c) => (indices[((y - min[1]) * n + z + w.r) * n + x + w.r] = c));
    for (const [at, { rot, half }] of w.attributes) {
      const pos = at - (min[1] + 32) * n * n,
        c = indices[pos];
      if (!c) continue;
      const { id, props: base } = palette[c],
        props = { ...base };
      if (['north', 'east', 'south', 'west'].includes(props.facing))
        props.facing = ['north', 'east', 'south', 'west'][rot / 90];
      if (id.endsWith('_stairs')) props.half = half;
      if (id.endsWith('_slab')) props.type = half;
      const suffix = Object.entries(props)
        .map((p) => p.join('='))
        .join(',');
      const name = 'minecraft:' + id + (suffix ? '[' + suffix + ']' : '');
      if (!names.includes(name)) {
        names.push(name);
        palette.push({ id, props });
      }
      if (names.length > 128 && indices instanceof Uint8Array) indices = new Uint16Array(indices);
      indices[pos] = names.indexOf(name);
    }
    return { size, indices, palette, names, count };
  }
  function revive(data) {
    if (data?.isV2 || data?.p?.type === 'burnstudio-city-v2') return root.SchemCityV2.revive(data);
    const w = world(data.p);
    // Re-register materials to preserve the code table before any manual edits.
    for (let i = 1; i < data.palette.length; i++) w.set(0, 0, 0, data.palette[i]);
    w.set(0, 0, 0, 'air');
    w.chunks.clear();
    for (const [k, a] of data.chunks) w.chunks.set(k, a);
    for (const [k, a] of data.attributes) w.attributes.set(k, a);
    w.each((x, y, z, c) => w.totals[c]++);
    const stats = w.info;
    w.info = () => ({ ...stats(), count: w.totals.reduce((a, b) => a + b, 0) });
    return Object.assign(w, { warnings: data.warnings, sites: data.sites, spawn: data.spawn, parts: data.parts });
  }
  const instructions =
    'For large cities, spawn, village or castle use steps with ONE string starting with city followed by a JSON object. The engine builds terrain, foundations, roads and decoration. Fields: size (96..1024), seed, layout (spawn/city/village/castle), season (summer/autumn/winter), theme (' +
    Object.keys(themes).join('/') +
    '), river, walls, density (0.25..1.5). Optional lots array of {kind,x,z,theme} in centered XZ, south positive Z, kinds ' +
    kinds.slice(0, -1).join('/') +
    '. If specifying lots include the hub and separate sites by at least 22 (castle 34). For local restyling use patches:[{x,z,w,d,theme}] instead of replacing existing lots. For manual edits use edits:[[x,y,z,blockId]]; air removes. For a unique landmark provide a lot {kind:"custom",x,z,steps:[...]} using local SchemBuild commands centered on 0,0. Omitted fields retained on edits.';
  function repairCopy(sourceWorld, opts = {}) {
    // Explicit "Repair in copy" action for v1 worlds: clones chunks, fixes accidental water breaches,
    // returns diff summary without modifying the original v1 world or seed.
    const clone = world(sourceWorld.p);
    for (let i = 1; i < sourceWorld.palette.length; i++) clone.set(0, 0, 0, sourceWorld.palette[i]);
    clone.set(0, 0, 0, 'air');
    clone.chunks.clear();
    for (const [k, a] of sourceWorld.chunks) clone.chunks.set(k, new Uint16Array(a));
    for (const [k, a] of sourceWorld.attributes) clone.attributes.set(k, { ...a });
    clone.totals.fill(0);
    clone.each((x, y, z, c) => clone.totals[c]++);
    const stats = clone.info;
    clone.info = () => ({ ...stats(), count: clone.totals.reduce((a, b) => a + b, 0) });
    clone.sites = sourceWorld.sites;
    clone.spawn = [...sourceWorld.spawn];
    clone.warnings = [...(sourceWorld.warnings || [])];
    clone.roads = sourceWorld.roads;
    const repairResult = root.SchemCityFluids
      ? root.SchemCityFluids.repair(clone, { bankBlock: opts.bankBlock || 'stone_bricks', bedBlock: opts.bedBlock || 'sand' })
      : { changes: [], changesCount: 0, before: { breaches: [] }, after: { breaches: [] } };
    const edits = [...(clone.p.edits || [])];
    for (const [x, y, z, id] of repairResult.changes) {
      edits.push([x, y, z, id, 0, 'bottom']);
    }
    clone.p = { ...clone.p, edits };
    return { world: clone, repair: repairResult };
  }

  const overview = (w, only, opts = {}) =>
    opts.tiles ? root.SchemCityV2.meshSections(w, only, { tiles: opts.tiles, lod: 'mid', step: 1 }) :
    w?.isV2 && root.SchemCityV2
      ? root.SchemCityV2.meshSections(w, only, { ...opts, lod: opts.lod || (w.N > 384 ? 'far' : 'mid'), step: w.N > 768 ? 4 : w.N > 384 ? 2 : 1 })
      : mesh(w, only, w.N > 768 ? 4 : w.N > 384 ? 2 : 1, opts);
  const typeV2 = 'burnstudio-city-v2';
  root.SchemCity = {
    plan,
    generate,
    wants,
    world,
    mesh,
    overview,
    revive,
    volume,
    repairCopy,
    type,
    typeV2,
    schemaVersion: 2,
    generatorVersion: '2.0.0',
    catalogVersion: '1.20.1',
    instructions,
    themes,
    kinds,
    scales,
    swatches: root.SchemCityMaterials ? { ...swatches, ...root.SchemCityMaterials.swatchesCompat() } : swatches
  };
})(typeof window !== 'undefined' ? window : globalThis);
