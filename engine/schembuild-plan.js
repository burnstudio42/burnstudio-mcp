/* SchemBuild's bounded construction language. All dimensions are Minecraft cells. */
(() => {
  'use strict';
  const styles = {
    alpine:
      'stone_bricks andesite cobblestone spruce_log spruce_planks oak_planks stripped_spruce_log deepslate_tile_stairs deepslate_tiles dark_oak_stairs spruce_fence',
    tudor:
      'cobblestone mossy_cobblestone stone_bricks dark_oak_log white_terracotta calcite mushroom_stem spruce_stairs spruce_planks dark_oak_stairs dark_oak_fence',
    coastal:
      'sandstone cut_sandstone smooth_sandstone stripped_oak_log birch_planks smooth_sandstone stripped_birch_log oxidized_cut_copper_stairs oxidized_cut_copper warped_stairs oak_fence',
    desert:
      'red_sandstone cut_red_sandstone terracotta stripped_acacia_log sandstone smooth_sandstone cut_sandstone red_sandstone_stairs red_sandstone smooth_red_sandstone_stairs acacia_fence',
    gothic:
      'cobbled_deepslate tuff deepslate_bricks polished_blackstone stone_bricks cracked_stone_bricks andesite dark_prismarine_stairs dark_prismarine deepslate_tile_stairs iron_bars',
    sakura:
      'stone_bricks polished_andesite stone stripped_mangrove_log white_concrete white_terracotta calcite deepslate_brick_stairs deepslate_bricks polished_blackstone_stairs mangrove_fence',
    modern:
      'smooth_stone polished_andesite gray_concrete black_concrete white_concrete smooth_quartz quartz_block polished_blackstone_stairs gray_concrete quartz_stairs iron_bars',
    brick:
      'stone_bricks smooth_stone cobblestone dark_oak_log bricks terracotta granite deepslate_tile_stairs deepslate_tiles stone_brick_stairs iron_bars',
    copper:
      'tuff andesite stone_bricks stripped_dark_oak_log mud_bricks packed_mud brown_mushroom_block weathered_cut_copper_stairs weathered_cut_copper oxidized_cut_copper_stairs dark_oak_fence'
  };
  const sample = [
    'house 0 0 0 11 6 9 tudor gable 0',
    'tower -6 0 -3 3 10 gothic spire',
    'tree 9 0 -4 6 spruce',
    'tree -10 0 4 4 oak',
    'box -11 -1 -7 10 -1 10 grass_block,moss_block,grass_block',
    'box -7 0 5 -4 0 6 oak_leaves',
    'box -6 1 5 -5 1 5 oak_leaves',
    'box -1 -1 7 1 -1 10 gravel,andesite,coarse_dirt',
    'box 4 0 6 7 0 7 moss_block,grass_block',
    'box 5 1 6 6 1 6 poppy'
  ];
  const examples = [
    sample,
    [
      'box -12 -1 -10 12 -1 10 moss_block,grass_block,grass_block',
      'house 0 0 0 13 5 11 sakura pagoda 0',
      'house 0 9 0 7 4 7 sakura pagoda 0',
      'line 0 18 0 0 21 0 gold_block',
      'tree -10 0 5 5 cherry',
      'tree 10 0 -4 7 cherry',
      'box -1 -1 8 1 -1 10 stone_bricks,andesite'
    ],
    [
      'box -12 -1 -8 12 -1 9 sand,sandstone',
      'house 0 0 -2 17 5 9 modern flat 0',
      'house -4 7 -2 9 4 7 modern flat 0',
      'box 2 6 -4 6 6 0 light_blue_stained_glass',
      'box 4 0 6 10 0 9 quartz_block',
      'box 5 0 7 9 0 8 water',
      'box -6 0 5 -3 0 6 dark_oak_leaves',
      'tree -10 0 5 6 birch'
    ],
    [
      'tower -9 0 0 4 12 gothic battlement',
      'tower 9 0 0 4 12 gothic battlement',
      'box -5 0 -1 5 7 1 stone_bricks,andesite,cracked_stone_bricks',
      'box -2 0 -1 2 3 1 air',
      'box -1 4 -1 1 4 1 air',
      'line -4 8 1 4 8 1 cobblestone_wall',
      'line -4 8 -1 4 8 -1 cobblestone_wall',
      'line -4 8 0 4 8 0 spruce_planks',
      'box -1 6 2 1 6 2 red_wool',
      'box 0 5 2 0 7 2 gold_block'
    ]
  ];
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['message', 'mode', 'steps'],
    properties: {
      message: { type: 'string' },
      mode: { type: 'string', enum: ['replace', 'edit', 'answer'] },
      steps: { type: 'array', items: { type: 'string' } }
    }
  };
  const prompt = `You are SchemBuild, a Minecraft Java 1.20.1 architect. Return ONLY JSON {"message":"brief description in the user's language","mode":"replace","steps":["..."]}. Use replace for a new build, edit to modify existing blocks in place, answer with [] for questions. Respect exact style, count, scale and exclusions. Previous steps and current bounds follow. Output ONLY new steps for edits. Never emit code.
Design like a builder. First plan footprint, entrances and paths. Compose a dominant mass, lower off-axis volumes and one distinctive landmark. Vary plan, ridge direction, skyline and proportions across requests. Build recognizable features of the specific subject, including the rear. Keep usable interiors hollow and 2+ blocks of clear headroom. Connect offset wings, cut passages last, align supports with beams. Avoid clipping towers through doors. Test the plan mentally from the street, side and above.
Use a 60/30/10 facade balance, deliberate shadow at the footing, lighter middle courses and a dark lip under eaves. Mix 2–3 close values per broad surface in coherent patches. Project ribs every 4–6 blocks, recess glazing, add sill, cornice, gables or parapets, porch, lit entry, planters and a path when appropriate. Create physical depth and light sources. Avoid random confetti, empty cubes, cloning one cottage, gratuitous terrain pads or adding a garden to a ship. Aim for 10–24 meaningful materials and 8–40 purposeful operations for a full building. Use macros as structural cores, then customize with primitives (dormers, buttresses, canopy, shop sign, furniture, landscape). Use primitives for bridges, statues, vehicles, landscaping and unusual silhouettes.
For EACH large surface independently (nave wall, tower, plinth, roof), choose one dominant construction block and 2–3 close color variants. A high count of trim, plants and glass cannot compensate for a flat wall. The local matcher reads Minecraft texture colors. current.matches lists compatible companions for common and existing bases. Prefer a single base ID on broad primitives and let the matcher distribute patches automatically, including across adjacent commands. Keep roughly 65% base. Put darker wear near the ground and under ledges, sparse highlights higher up. Keep trim legible. Never substitute ore, bars, machines, glass, gravity blocks or differently shaped pieces into masonry. Preserve the user's explicit material and color restrictions.
shade base_id [aged] — finish all connected surfaces of that base in place, including existing blocks in edit mode. Use aged for weathered, ruined or abandoned structures. To retexture an existing building, use edit with shade, preserve all geometry and do not rebuild. Example for an old church: ["shade stone_bricks aged","shade deepslate_tiles aged"]. Use only supported bases with matches. Other edits only auto-shade new surfaces. solid base_id disables matching for this material. solid all disables it for exact palettes, intentional single-material builds, pixel art and diagrams. These directives apply after construction. Explicit comma palettes and paint are exact. Do not promise specific automatic variants in the message.
For improvements, preserve the identity of the building. When current.base or current.geometry.selection is present use edit, never replace. current.geometry is the actual player-built geometry and takes precedence over old steps. Use absolute inclusive world coordinates. Stay within selection min..max; connectedOnly means only existing cells of that connected structure are editable. A one-block-deep selection is a facade, not a request for a new building. Never erase to start over. Omitted boxes are unknown, not empty. Keep windows, doors, roofline, floors and visible style intact unless explicitly asked to change them.
For a material refinement use "accent base_id" for sparse close-color concrete and wool from current.accents. "accent base_id wool" or "accent base_id concrete" restricts the finish. Example: ["accent white_terracotta","accent stone_bricks"]. Prefer two dominant existing facade hues and a single restrained accent. Material names are NOT color requests. Never add rainbow stripes, glazed terracotta, ornamental gold, loud outlines, random rooftop ornaments or cover windows unless asked. Repeat subtle lintels, mullions and recessed bays in rhythm with the existing openings. On new buildings design the two side elevations and back too: repeat floor lines, window bays and material breaks on every exposed wall; keep roofs and landscaping supported.
Space separated commands. Coordinates are integers -64..64, y up, +z toward viewer. Stay within 24000 occupied cells and 180 commands. Later steps overwrite earlier cells. Use bare vanilla IDs, no brackets. Valid styles: ${Object.keys(styles).join(', ')}.
house x y z width height depth style roof degrees — x,z are FLOOR CENTER, y floor level, odd width/depth 7..29, wall height 4..16. roof gable|hip|flat|pagoda. Front +z at 0, -x at 90, -z at 180, +x at 270. Includes floor, raised framing, glazing, entry, lanterns and 1-block overhang. Ridge along local z. For gable apex y+height+floor(width/2)+2.
tower x y z radius height style roof — center base, radius 2..12, height 5..36, roof spire|battlement|dome.
On outdoor planted builds, finish with small asymmetric patches of fern, poppy, dandelion and low oak_leaves shrubs on exposed grass_block or moss_block near trees and water. Leave entrances, paths, interiors and requested empty spaces clear. Skip greenery on snow, bare sand and technical builds.
tree x y z height species — trunk base, height 4..12, oak|birch|spruce|cherry.
bridge x y z length width rise style degrees — centered arched footbridge along x, y at bank level, half-turns or quarter-turns, length 9..41 width 3..9 (odd), rise 1..6. Includes rails and lighted abutments.
windows x y z face span floors pitch glass sill — fit repeated 2-wide windows on a solid wall AFTER building it. Start at the lowest horizontal coordinate on the wall at floor height. front (+z) or back (-z) extends along increasing x, left (-x) or right (+x) extends along increasing z. Span 5..129 includes corner margins, floors 1..24, pitch 4..8 is floor spacing. Use a full glass ID and a slab ID or none. Example: after "shell -8 0 -6 8 15 6 white_terracotta" use "windows -8 0 -6 left 13 3 5 gray_stained_glass smooth_stone_slab" and "windows 8 0 -6 right 13 3 5 gray_stained_glass smooth_stone_slab". Use on plain side and rear elevations of apartments and urban buildings. Avoid blank side walls unless intentional.
box x1 y1 z1 x2 y2 z2 block — inclusive corners, e.g. stone_bricks for automatic texture matching, or up to 4 comma-separated compatible IDs for a custom palette. air carves. Use shell instead of box for hollow. line for a straight segment. Optional last argument rotation 0/90/180/270 (stairs rise north at 0).
cylinder x y z radius height block — base center. sphere x y z radius block. paint old_id new_id — swap material in place. No comments.
Examples of small fragments, not complete plans:
Courtyard wings: ["house -8 0 0 9 6 13 alpine gable 270","house 0 0 -10 15 5 7 brick hip 0","box -6 1 -7 -5 3 -5 air"].
Temple: ["house 0 0 0 17 6 15 sakura pagoda 0","house 0 9 0 11 5 9 sakura pagoda 0","line 0 20 0 0 24 0 gold_block"].
Canal crossing: ["box -9 0 -12 9 0 12 water","bridge 0 1 0 23 5 3 alpine 0","tree 14 1 5 6 spruce"].
Compose a fresh layout. Do not copy previous steps when replacing. Use the user's language in message. If an image is supplied study its silhouette, elevation ratios, palette and motifs.`;

  const limit = 24000;
  function bounds(blocks) {
    const min = [Infinity, Infinity, Infinity],
      max = min.map((n) => -n);
    for (const { cell } of blocks)
      cell.forEach((v, i) => {
        min[i] = Math.min(v, min[i]);
        max[i] = Math.max(v, max[i]);
      });
    return blocks.length ? { min, max, size: max.map((v, i) => v - min[i] + 1) } : null;
  }

  function build(
    steps,
    previous = [],
    seed = 1,
    { similar, aged = false, plain = false, allows, allowEmpty = false } = {}
  ) {
    if (!Array.isArray(steps) || steps.length > 180 || !steps.length) throw Error('Expected 1–180 steps');
    const cells = new Map(previous.map((b) => [b.cell.join(), b]));
    const valid = (id) => Object.hasOwn(window.SchemBuildData.states, id);
    const accents = new Map();
    const eligible = new WeakSet(),
      explicit = new Set(),
      excluded = new Set(),
      weathered = new Set();
    let work = 0,
      auto = true;
    function put(x, y, z, id, rot = 0) {
      if (++work > 240000 || cells.size > limit) throw Error('Build too large');
      const cell = [x, y, z],
        key = cell.join();
      if (allows && !allows(cell)) return;
      if (!cell.every((v) => Number.isInteger(v) && Math.abs(v) <= 64)) throw Error('Outside grid ' + key);
      if (id === 'air') return cells.delete(key);
      if (!valid(id)) throw Error('Unknown block ' + id);
      const block = { cell, id, rot: (rot + 360) % 360 };
      if (similar && auto) eligible.add(block);
      cells.set(key, block);
    }
    function shade(ids, x, y, z) {
      const field =
        Math.sin(x * 0.81 + y * 0.47 + seed) +
        Math.cos(z * 0.93 - y * 0.61 + seed * 3) +
        0.45 * Math.sin(5 * x + 11 * y + 3 * z);
      if (ids.length === 4 && field < -1.65) return ids[3];
      return ids[field > 1.16 ? 2 : field < -0.66 ? 1 : 0] || ids[0];
    }
    function range(n, min, max) {
      if (!Number.isInteger(n) || n < min || n > max) throw Error('Expected integer ' + min + '..' + max);
      return n;
    }
    function direction(v = '0') {
      if (!['0', '90', '180', '270'].includes(v)) throw Error('Invalid rotation');
      return +v;
    }
    function palette(style) {
      if (!Object.hasOwn(styles, style)) throw Error('Unknown style ' + style);
      return styles[style].split(' ');
    }
    function house(x, y, z, [width, height, depth, style, roof, angle]) {
      const a = Math.floor(range(+width, 7, 29) / 2),
        b = Math.floor(range(+depth, 7, 29) / 2);
      const h = range(+height, 4, 16),
        turn = direction(angle);
      if (+width % 2 === 0 || +depth % 2 === 0) throw Error('Use odd house dimensions');
      const [base, dark, worn, post, wall, mid, light, stair, cap, edge, rail] = palette(style);
      const at = (u, v, w, id, rot = 0) => {
        const [dx, dz] = [
          [u, w],
          [-w, u],
          [-u, -w],
          [w, -u]
        ][turn / 90];
        put(x + dx, y + v, z + dz, id, turn + rot);
      };
      if (!['gable', 'hip', 'pagoda', 'flat'].includes(roof)) throw Error('Unknown roof');
      const modern = style === 'modern',
        eastern = style === 'sakura',
        desert = style === 'desert';
      const trim = modern ? 'quartz_slab' : desert ? 'red_sandstone_slab' : eastern ? 'mangrove_slab' : 'spruce_slab';
      const floor = modern ? 'smooth_stone' : desert ? 'smooth_sandstone' : 'oak_planks';
      for (let u = -a; u <= a; u++)
        for (let w = -b; w <= b; w++) {
          const border = Math.abs(u) === a || Math.abs(w) === b;
          at(u, 0, w, border ? shade([base, dark, worn], u, 0, w) : floor);
          for (let v = 1; v < h; v++) at(u, v, w, 'air');
          if (!border) continue;
          const along = Math.abs(w) === b ? u : w,
            span = Math.abs(w) === b ? a : b;
          const corner = Math.abs(along) === span;
          for (let v = 1; v <= h; v++) {
            const band = v === h || (h >= 9 && v === Math.floor(h / 2));
            const id =
              corner || band
                ? post
                : v === 1
                  ? shade([base, worn, dark], u, v, w)
                  : shade(v === h - 1 ? [mid, wall, mid] : [wall, mid, light], u, v, w);
            at(u, v, w, id);
          }
        }
      // Every opening, lintel and support is anchored to its own facade.
      for (let side = 0; side < 4; side++) {
        const span = side % 2 ? b : a;
        const face = (s, v, out, id, rot = 0) => {
          const q = side % 2 ? a + out : b + out;
          const [u, w] = [
            [s, q],
            [q, -s],
            [-s, -q],
            [-q, s]
          ][side];
          at(u, v, w, id, rot + 360 - side * 90);
        };
        const bays = Math.max(2, Math.round((2 * span) / (modern ? 7 : eastern ? 4 : 5)));
        for (let j = 0; j <= bays; j++) {
          const s = Math.round(-span + (2 * span * j) / bays);
          if (side === 0 && Math.abs(s) < 2) continue;
          for (let v = 0; v <= h; v++) {
            if (modern && v < h && j > 0 && j < bays) continue;
            face(s, v, 1, v === 0 ? dark : post);
          }
          if (!modern && !eastern && span >= 5) {
            face(s, 1, 1, worn);
            face(s, h - 1, 1, edge, 180);
          }
        }
        for (let j = 0; j < bays; j++) {
          const s = Math.round(-span + (2 * span * (j + 0.5)) / bays);
          if (!side && Math.abs(s) < 2) continue;
          for (const low of h >= 9 ? [2, Math.floor(h / 2) + 2] : [2]) {
            const high = Math.min(low + (modern ? 3 : 2), h - 1, low === 2 && h >= 9 ? Math.floor(h / 2) - 1 : h);
            const radius = modern || eastern || style === 'coastal' ? 1 : 0;
            for (let p = s - radius; p <= s + radius; p++) {
              if (Math.abs(p) >= span || (!side && Math.abs(p) < 2)) continue;
              for (let v = low; v <= high; v++)
                face(p, v, 0, modern ? 'light_blue_stained_glass' : eastern && p === s ? post : 'glass');
              face(p, low - 1, 1, trim);
              if (modern || desert) face(p, high + 1, 1, trim);
            }
            if (!radius && span >= 5) {
              face(s, low - 1, 1, 'spruce_planks');
              face(s, low, 1, 'flower_pot');
              face(s, high + 1, 1, edge);
            }
          }
        }
      }
      // Door is a single two-cell anchor in Scene Creator.
      at(0, 1, b, modern ? 'birch_door' : eastern ? 'mangrove_door' : 'spruce_door', 180);
      at(0, 2, b, 'air');
      at(0, 3, b, post);
      for (let s = -1; s <= 1; s++) {
        at(s, 0, b + 1, base);
        at(s, 3, b + 1, edge, 0);
        if (s) {
          at(s, 1, b + 1, post);
          at(s, 2, b + 1, post);
          at(s, 0, b + 2, base);
          at(s, 1, b + 2, 'lantern');
        }
      }
      at(0, 0, b + 2, 'stone_brick_stairs');
      at(-a + 1, 1, -b + 1, 'bookshelf');
      at(-a + 1, 2, -b + 1, 'lantern');
      at(a - 1, 1, -b + 1, 'crafting_table');
      if (h >= 9) {
        const deck = Math.floor(h / 2);
        for (let i = 1 - a; i < a; i++) for (let j = 1 - b; j < b; j++) at(i, deck, j, floor);
        for (let v = 1; v <= deck + 1; v++) {
          at(0, v, -b, post);
          at(0, v, 1 - b, 'ladder', 180);
        }
        at(a - 1, deck + 1, 1 - b, 'bookshelf');
        at(a - 1, deck + 2, 1 - b, 'lantern');
      }
      if (roof === 'flat') {
        for (let u = -a - 1; u <= a + 1; u++)
          for (let w = -b - 1; w <= b + 1; w++) {
            at(u, h + 1, w, Math.abs(u) > a || Math.abs(w) > b ? cap : wall);
            if ((Math.abs(u) === a || Math.abs(w) === b) && Math.abs(u) <= a && Math.abs(w) <= b)
              at(u, h + 2, w, modern ? 'tinted_glass' : desert ? ((u + w) % 2 === 0 ? base : trim) : rail);
          }
      } else {
        const hip = roof !== 'gable';
        for (let u = -a - 1; u <= a + 1; u++)
          for (let w = -b - 1; w <= b + 1; w++) {
            const dx = a + 1 - Math.abs(u),
              dz = b + 1 - Math.abs(w);
            const rise = hip ? Math.min(dx, dz) : dx;
            const v = h + 1 + rise;
            const ridge = hip ? rise === Math.min(a, b) + 1 : u === 0;
            const rim = hip ? dx === dz : dz === 0;
            const turnZ = hip && dz < dx;
            const facing = turnZ ? (w > 0 ? 0 : 180) : u > 0 ? 270 : 90;
            at(u, v, w, ridge ? cap : rim ? edge : stair, facing);
            if (!hip && Math.abs(w) === b && Math.abs(u) <= a)
              for (let k = h + 1; k < v; k++)
                at(
                  u,
                  k,
                  w,
                  u === 0 || k === h + 1
                    ? post
                    : Math.abs(u) === 1 && k === h + 2
                      ? 'glass'
                      : shade([wall, light, mid], u, k, w)
                );
            if (roof === 'pagoda' && Math.min(dx, dz) === 0) {
              const ou = u + Math.sign(u) * Number(dx === 0),
                ow = w + Math.sign(w) * Number(dz === 0);
              at(ou, v, ow, edge, facing);
              if (dx + dz <= 1) at(ou, v + 1, ow, cap);
              if (!dx && !dz) at(ou, v + 2, ow, 'lantern');
            }
            if (!rise && (Math.abs(u) === a || Math.abs(w) === b)) at(u, h, w, post);
          }
        if (['alpine', 'tudor', 'brick'].includes(style) && a >= 4 && b >= 4) {
          const top = h + (hip ? Math.min(a, b) : a) + 3;
          for (let k = 1; k <= top; k++) at(a - 2, k, -b + 2, shade(['bricks', 'granite', 'bricks'], a, k, b));
          at(a - 2, top + 1, -b + 2, 'stone_brick_slab');
        }
      }
    }

    function tower(x, y, z, [radius, height, style, roof]) {
      const r = range(+radius, 2, 12),
        h = range(+height, 5, 36);
      const [base, dark, worn, post, wall, mid, light, , cap, , rail] = palette(style);
      if (!['battlement', 'dome', 'spire'].includes(roof)) throw Error('Unknown tower roof');
      for (let i = -r - 1; i <= r + 1; i++)
        for (let j = -r - 1; j <= r + 1; j++) {
          const d = Math.hypot(i, j),
            at = (k, id) => put(x + i, y + k, z + j, id);
          if (d <= r + 0.4) {
            at(0, base);
            for (let k = 1; k < h; k++) {
              const rib = !i || !j;
              let block =
                d < r - 0.85
                  ? 'air'
                  : k < 3
                    ? shade([base, dark, worn], i, k, j)
                    : k % 5 === 0
                      ? post
                      : rib && k % 5 >= 3
                        ? 'glass'
                        : shade([wall, mid, light], i, k, j);
              if (!i && j === r && k <= 2) block = 'air';
              at(k, block);
            }
          }
          if (d > r + 1.4) continue;
          at(h, base);
          if (roof === 'battlement') {
            if (d >= r + 0.25) {
              at(h + 1, dark);
              if ((i + j) % 2 === 0) at(h + 2, base);
            }
          } else {
            const top =
              roof === 'spire' ? Math.round(2 * (r + 1 - d)) : Math.round(Math.sqrt(Math.max(0, (r + 1) ** 2 - d * d)));
            for (let k = 0; k <= top; k++) at(h + 1 + k, k === top ? cap : post);
          }
          if (d === r + 1) {
            at(h - 1, rail);
            at(h - 2, base);
          }
        }
    }
    function bridge(x, y, z, [length, width, height, style, angle]) {
      const a = (range(+length, 9, 41) - 1) / 2,
        b = (range(+width, 3, 9) - 1) / 2;
      if (!Number.isInteger(a) || !Number.isInteger(b)) throw Error('Use odd bridge dimensions');
      const rise = range(+height, 1, Math.min(6, Math.floor(a / 2))),
        turn = direction(angle);
      const [base, dark, worn, post, , , , stair, cap, , rail] = palette(style);
      for (let u = -a; u <= a; u++) {
        const level = (i) => Math.round(rise * (1 - (i / a) ** 2));
        const v = level(u),
          step = level(Math.max(0, Math.abs(u) - 1)) > v;
        for (let w = -b; w <= b; w++) {
          const [dx, dz] = [
            [u, w],
            [-w, u],
            [-u, -w],
            [w, -u]
          ][turn / 90];
          const set = (k, id, r = 0) => put(x + dx, y + k, z + dz, id, turn + r);
          const edge = Math.abs(w) === b;
          set(v, edge ? cap : shade([base, worn, dark], u, v, w));
          if (Math.abs(u) >= a - 1) for (let k = -2; k < v; k++) set(k, dark);
          if (edge) {
            const pier = Math.abs(u) === a || u === 0;
            set(v + 1, pier ? post : rail);
            if (pier) set(v + 2, 'lantern');
          } else if (step) set(v + 1, stair, u < 0 ? 90 : 270);
        }
      }
    }
    function windows(x, y, z, [face, width, levels, spacing, glass, sill, ...extra]) {
      const span = range(+width, 5, 129),
        floors = range(+levels, 1, 24),
        pitch = range(+spacing, 4, 8);
      const side = face === 'left' || face === 'right';
      if (!side && face !== 'front' && face !== 'back') throw Error('Expected front, back, left or right');
      if (
        extra.length ||
        !valid(glass) ||
        !/^(?:glass|\w+_stained_glass)$/.test(glass) ||
        (sill !== 'none' && (!valid(sill) || !sill.endsWith('_slab')))
      )
        throw Error('Expected full glass and a slab or none');
      const sign = face === 'right' || face === 'front' ? 1 : -1;
      const at = (u, v, out = 0) => [x + (side ? sign * out : u), y + v, z + (side ? u : sign * out)];
      const bays = Math.max(1, Math.floor(span / 5));
      const height = pitch >= 5 ? 3 : 2;
      let installed = 0;
      auto = false;
      for (let f = 0; f < floors; f++)
        for (let i = 0; i < bays; i++) {
          const start = Math.floor(((i + 0.5) * span) / bays) - 1;
          const row = f * pitch;
          const opening = [];
          for (let u = start; u <= start + 1; u++)
            for (let v = 1; v <= height; v++) {
              const pos = at(u, row + v);
              const block = cells.get(pos.join());
              if (
                block &&
                /(?:stone|bricks|tiles|planks|concrete|terracotta|wool|diorite|andesite|granite|quartz_block|quartz|calcite|tuff|deepslate)$/.test(
                  block.id
                ) &&
                !cells.has(at(u, row + v, 1).join())
              )
                opening.push(pos);
            }
          if (opening.length !== height * 2) continue;
          for (const pos of opening) put(...pos, glass);
          installed++;
          if (sill !== 'none')
            for (let u = start; u <= start + 1; u++) {
              const pos = at(u, row, 1);
              if (!cells.has(pos.join()) && pos.every((n) => Math.abs(n) <= 64)) put(...pos, sill);
            }
        }
      if (!installed) throw Error('No matching solid wall. Check facade coordinates and selection.');
    }
    function step(line) {
      if (typeof line !== 'string' || line.length > 180) throw Error('Invalid step');
      const [cmd, ...args] = line.trim().replaceAll('minecraft:', '').split(/\s+/);
      auto = true;
      if (cmd === 'accent') {
        const [id, kind] = args;
        if (args.length > 2 || (kind && !['wool', 'concrete'].includes(kind)))
          throw Error('Expected accent base_id [concrete|wool]');
        const options = (similar?.accents?.(id) || []).filter((name) => !kind || name.endsWith('_' + kind));
        if (!options.length) throw Error('No matching accent. Use a base ID from current.accents.');
        accents.set(id, options);
        explicit.add(id);
        return;
      }
      if (cmd === 'shade' || cmd === 'solid') {
        const [id, finish] = args;
        if (cmd === 'solid' && id === 'all' && args.length === 1) {
          plain = true;
          return;
        }
        if (!valid(id) || args.length > 2 || (finish && (cmd !== 'shade' || finish !== 'aged')))
          throw Error('Expected shade base_id [aged] or solid base_id');
        if (cmd === 'solid') excluded.add(id);
        else {
          if (!similar?.(id, aged || !!finish).length) throw Error('No compatible shades for ' + id);
          explicit.add(id);
          if (finish) weathered.add(id);
        }
        return;
      }
      if (cmd === 'paint') {
        auto = false;
        const [from, to] = args;
        if (!valid(from) || !valid(to) || args.length !== 2) throw Error('Unknown paint material');
        for (const b of cells.values())
          if (b.id === from) {
            put(...b.cell, to, b.rot);
            if (b.half && /_(stairs|slab)$/.test(to)) cells.get(b.cell.join()).half = b.half;
          }
        return;
      }
      const [x, y, z] = args.splice(0, 3).map((v) => range(Number(v), -64, 64));
      if (z === undefined) throw Error('Missing coordinates');
      if (cmd === 'house') return house(x, y, z, args);
      if (cmd === 'tower') return tower(x, y, z, args);
      if (cmd === 'bridge') return bridge(x, y, z, args);
      if (cmd === 'windows') return windows(x, y, z, args);
      if (cmd === 'tree') {
        const h = range(+args[0], 4, 12),
          kind = args[1];
        if (!['oak', 'birch', 'spruce', 'cherry'].includes(kind)) throw Error('Tree species');
        for (let v = 2; v <= h + 1; v++) {
          const r = kind === 'spruce' ? Math.min(3, Math.floor((h + 2 - v) / 2)) : v < h - 2 ? 0 : v > h ? 1 : 2;
          for (let i = -r; i <= r; i++)
            for (let j = -r; j <= r; j++) if (Math.hypot(i, j) <= r + 0.2) put(x + i, y + v, z + j, kind + '_leaves');
        }
        for (let v = 0; v < h; v++) put(x, y + v, z, kind + '_log');
        return;
      }
      const round = cmd === 'sphere' || cmd === 'cylinder';
      const n = round ? (cmd === 'sphere' ? 1 : 2) : 3;
      const [a, b, c] = args.splice(0, n).map((v) => range(+v, round ? 1 : -64, 64));
      const ids = (args[0] || '').split(','),
        rot = direction(args[1]);
      if (args.length > 2 || ids.length > 4 || ids.some((id) => !valid(id))) throw Error('Invalid material ' + args[0]);
      auto = ids.length === 1;
      const fill = (i, j, k) => put(i, j, k, shade(ids, i, j, k), rot);
      if (round) {
        const ball = cmd === 'sphere';
        if (!a || (!ball && !b)) throw Error('Missing radius or height');
        for (let i = -a; i <= a; i++)
          for (let j = ball ? -a : 0; j <= (ball ? a : b - 1); j++)
            for (let k = -a; k <= a; k++) if (i * i + k * k + (ball ? j * j : 0) <= a * a) fill(x + i, y + j, z + k);
      } else if (c === undefined) throw Error('Missing endpoint');
      else if (cmd === 'line') {
        const m = Math.max(1, Math.abs(a - x), Math.abs(b - y), Math.abs(c - z));
        for (let i = 0; i <= m; i++)
          fill(Math.round(x + ((a - x) * i) / m), Math.round(y + ((b - y) * i) / m), Math.round(z + ((c - z) * i) / m));
      } else if (cmd === 'box' || cmd === 'shell') {
        for (let i = Math.min(x, a); i <= Math.max(x, a); i++)
          for (let j = Math.min(y, b); j <= Math.max(y, b); j++)
            for (let k = Math.min(z, c); k <= Math.max(z, c); k++)
              if (cmd === 'box' || i === x || i === a || j === y || j === b || k === z || k === c) fill(i, j, k);
      } else throw Error('Unknown command ' + cmd);
    }
    steps.forEach((line, i) => {
      try {
        step(line);
      } catch (e) {
        throw Error('#' + (i + 1) + ' ' + e.message);
      }
    });
    if ((!cells.size && !allowEmpty) || cells.size > limit) throw Error('Build must contain 1–24000 blocks');
    if (similar && !plain) {
      window.SchemBuildPalette.finish(
        cells,
        eligible,
        explicit,
        excluded,
        (id) => accents.get(id) || similar(id, aged || weathered.has(id)),
        seed,
        accents
      );
    }
    if (
      steps.every((line) => /^\s*(shade|solid|accent)\s/.test(line)) &&
      previous.every((block) => cells.get(block.cell.join()) === block)
    )
      throw Error('No matching surface. Choose a base present in current.materials with at least 8 exposed blocks.');
    return [...cells.values()];
  }
  window.SchemBuildPlan = { build, bounds, schema, prompt, sample, examples, limit };
})();
