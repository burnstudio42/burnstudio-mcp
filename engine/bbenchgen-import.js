/* Convert Blockbench cubes into editable BBenchGen steps and independent UV islands. */
(() => {
  'use strict';
  const text = (en, ru) => (document.documentElement.lang === 'ru' ? ru : en);
  const fail = (en, ru) => {
    throw Error(text(en, ru));
  };
  const faces = ['south', 'north', 'east', 'west', 'up', 'down'];
  const zero = [0, 0, 0];
  const vector = (v, n = 3) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
  const invalid = () =>
    fail('Invalid geometry or hierarchy in .bbmodel.', 'Некорректная геометрия или иерархия в .bbmodel.');
  const vec = (v) => (vector(v) ? v : invalid());
  const leaf = (path) =>
    String(path || '')
      .split(/[\\/]/)
      .pop()
      .toLowerCase();
  const round = (n) => Math.round(n * 1e6) / 1e6;
  function identifier(used, label, fallback) {
    const base =
      String(label || '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^[-_]+|[-_]+$/g, '')
        .slice(0, 30) || fallback;
    let key = base;
    for (let i = 2; used.has(key); i++) key = base + '_' + i;
    used.add(key);
    return key;
  }

  function boxUV([w, h, d], offset, mirror) {
    const map = {
      east: [0, d, d, d + h],
      north: [d, d, d + w, d + h],
      west: [d + w, d, 2 * d + w, d + h],
      south: [2 * d + w, d, 2 * d + 2 * w, d + h],
      up: [d + w, d, d, 0],
      down: [d + 2 * w, 0, d + w, d]
    };
    if (mirror) [map.east, map.west] = [map.west, map.east];
    for (const rect of Object.values(map)) {
      if (mirror) [rect[0], rect[2]] = [rect[2], rect[0]];
      for (let i = 0; i < 4; i++) rect[i] += offset[i % 2];
    }
    return map;
  }

  // Never fetch paths from an untrusted model. Only decode embedded bytes and files selected by the user.
  async function loadTextures(model, files, missing) {
    const images = new Map();
    const textures = model.textures || [];
    let budget = 16 * 1024 * 1024;
    for (const [i, t] of textures.entries()) {
      if (!t || typeof t !== 'object') invalid();
      const file = files.find((f) => [t.name, t.relative_path, t.path].some((p) => leaf(p) === leaf(f.name)));
      const embedded = /^data:image\/(?:png|webp|jpeg);base64,/i.test(t.source);
      let blob = file;
      if (embedded) {
        const raw = atob(t.source.slice(t.source.indexOf(',') + 1));
        blob = new Blob([Uint8Array.from(raw, (c) => c.charCodeAt(0))]);
      }
      if (!blob) {
        missing.add(String(t.name || i).slice(0, 96));
        continue;
      }
      const bitmap = await createImageBitmap(blob);
      try {
        const { width: w, height: h } = bitmap;
        budget -= w * h;
        if (budget < 0 || w > 4096 || h > 4096)
          fail(
            'Texture limit exceeded (16 megapixels total).',
            'Текстуры превышают лимит в 16 мегапикселей или 4096 пикселей по стороне.'
          );
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        const u = t.uv_width || model.resolution?.width || w,
          v = t.uv_height || model.resolution?.height || h;
        if (![u, v].every((n) => Number.isFinite(n) && n > 0)) invalid();
        images.set(t, { w, h, sx: w / u, sy: h / v, data: ctx.getImageData(0, 0, w, h).data });
      } finally {
        bitmap.close();
      }
    }
    return (ref) => images.get(textures[ref] ?? textures.find((t) => t.uuid === ref || t.id === ref));
  }

  function sample(tile, u, v) {
    const {
      tex,
      rect: [left, top, right, bottom],
      turns
    } = tile;
    for (let i = 0; i < turns; i++) [u, v] = [v, 1 - u];
    const x = Math.floor(left + (right - left) * u),
      y = Math.floor(top + (bottom - top) * v);
    return ((((y % tex.h) + tex.h) % tex.h) * tex.w + (((x % tex.w) + tex.w) % tex.w)) * 4;
  }
  function average(tiles, color) {
    const sum = [0, 0, 0];
    let count = 0;
    for (const tile of Object.values(tiles)) {
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const i = sample(tile, (x + 0.5) / 4, (y + 0.5) / 4);
          const pixels = tile.tex.data;
          if (pixels[i + 3] < 25) continue;
          for (let j = 0; j < 3; j++) sum[j] += pixels[i + j];
          count++;
        }
    }
    return count
      ? sum.map((n) => Math.round(n / count))
      : [190, 166, 135, 150, 180, 158].slice((color || 0) % 4, ((color || 0) % 4) + 3);
  }

  function convert(model, texture, missing) {
    const limits = window.BBenchPlan.limits();
    function overflow() {
      if (limits.cubes === 128)
        fail(
          'Enable “Up to 1024 cubes” in Settings → Applications → BBenchGen.',
          'Включите «До 1024 кубов» в разделе «Настройки → Приложения → BBenchGen».'
        );
      fail('Maximum 1024 cubes and 320 groups.', 'Допустимо до 1024 кубов и 320 групп.');
    }
    const centered = v => model.meta?.model_format === 'java_block' ? [v[0]-8,v[1],v[2]-8] : v;
    const entries = new Map((model.groups || []).map((g) => [g.uuid, g]));
    const groupIds = new Map();
    const owners = new Map(),
      groups = [],
      boxes = [],
      keys = new Set(),
      mats = [],
      steps = [];
    function group(node, parent) {
      if (groups.length >= limits.groups) overflow();
      const pivot = centered(vec(node.origin ?? zero)),
        rotation = vec(node.rotation ?? zero);
      const key = identifier(keys, node.name, 'group');
      if (node.uuid) groupIds.set(node.uuid, key);
      groups.push({ key, rotation, label: String(node.name || key).slice(0, 100) });
      steps.push(['group', key, parent, ...pivot].join(' '));
      return key;
    }
    function visit(nodes, parent, depth = 0) {
      if (depth > 80 || !Array.isArray(nodes)) invalid();
      for (const node of nodes) {
        if (typeof node === 'string') {
          owners.set(node, parent);
          continue;
        }
        if (!node || typeof node !== 'object') invalid();
        const key = group(entries.get(node.uuid) || node, parent);
        visit(node.children || [], key, depth + 1);
      }
    }
    visit(model.outliner || [], '-');
    let root;
    for (const el of model.elements) {
      if (el.type && el.type !== 'cube') continue;
      const from = centered(vec(el.from)),
        to = centered(vec(el.to)),
        rot = vec(el.rotation ?? zero);
      const center = from.map((v, i) => round((v + to[i]) / 2));
      const size = from.map((v, i) => round(to[i] - v));
      const inflate = el.inflate ?? 0;
      const stretch = vec(el.stretch ?? [1, 1, 1]);
      const dimensions = size.map((n, i) => round((n + 2 * inflate) * stretch[i]));
      if (
        !Number.isFinite(inflate) ||
        dimensions.some((n) => n < 0 || n > 128) ||
        dimensions.filter((n) => n > 0).length < 2
      )
        invalid();
      const parent = owners.get(el.uuid);
      const owner = parent && parent !== '-' ? parent : (root ??= group({ name: 'root' }, '-'));
      const key = identifier(keys, el.name, 'cube');
      const b = {
        key,
        label: String(el.name || key).slice(0, 100),
        origin: centered(vec(el.origin ?? zero)),
        center,
        tiles: {},
        sourceSizes: {},
        disabledFaces: []
      };
      const useBox = el.box_uv ?? model.meta?.box_uv ?? !!el.uv_offset;
      const offset = el.uv_offset ?? [0, 0];
      if (!vector(offset, 2)) invalid();
      const box = useBox ? boxUV(size, offset, el.mirror_uv) : null;
      for (const face of faces) {
        const f = el.faces?.[face];
        if (f?.texture === null || (!f && !useBox && Object.keys(el.faces || {}).length)) {
          b.disabledFaces.push(face);
          b.sourceSizes[face] = [1, 1];
          continue;
        }
        const tex = texture(f?.texture ?? 0);
        const uv = box?.[face] ?? f?.uv;
        if (!tex || !uv) {
          if (!tex && f?.texture != null && model.textures?.length && !missing.size)
            missing.add(String(f.texture).slice(0, 64));
          continue;
        }
        if (
          !vector(uv, 4) ||
          uv.some((n) => Math.abs(n) > 65536) ||
          !Number.isInteger((f?.rotation ?? 0) / 90)
        )
          invalid();
        const rect = uv.map((n, i) => n * (i % 2 ? tex.sy : tex.sx));
        const turns = ((((f?.rotation ?? 0) / 90) % 4) + 4) % 4;
        const dims = [Math.abs(rect[2] - rect[0]), Math.abs(rect[3] - rect[1])].map((n) =>
          Math.max(1, Math.round(n))
        );
        b.sourceSizes[face] = turns % 2 ? dims.reverse() : dims;
        b.tiles[face] = { tex, rect, turns };
      }
      if (b.disabledFaces.length === 6) continue;
      const rgb = average(b.tiles, Number.isInteger(el.color) && el.color >= 0 ? el.color : 0);
      const distance = (mat) => mat.reduce((sum, n, i) => sum + (n - rgb[i]) ** 2, 0);
      let index = mats.reduce(
        (best, m, i) => (best < 0 || distance(m) < distance(mats[best]) ? i : best),
        -1
      );
      if (index === -1 || (mats.length < 40 && distance(mats[index]) > 36)) {
        index = mats.push(rgb) - 1;
        steps.push(
          'mat m' + index + ' #' + rgb.map((n) => n.toString(16).padStart(2, '0')).join('') + ' plain'
        );
      }
      steps.push(['box', key, owner, 'm' + index, ...center, ...dimensions, ...rot].join(' '));
      boxes.push(b);
      if (boxes.length > limits.cubes) overflow();
    }
    if (!boxes.length)
      fail(
        'No editable cubes found. Mesh objects are not supported.',
        'Нет доступных кубов. Полигональные модели не поддерживаются.'
      );

    const { spec, atlas } = window.BBenchPlan.compile(steps, null, null, { groups, boxes });
    spec.noTexture = !model.textures?.length;
    const display = window.BBenchDisplay.read(model.display);
    if (Object.keys(display).length) spec.display = display;
    window.BBenchMotion.importClips(spec, model, groupIds);
    let reduced = false;
    for (const [i, b] of spec.boxes.entries()) {
      for (const [side, tile] of Object.entries(boxes[i].tiles)) {
        const [x, y, r, d] = b.uv[side],
          w = r - x,
          h = d - y;
        if (w < b.sourceSizes[side][0] || h < b.sourceSizes[side][1]) reduced = true;
        for (let j = 0; j < h; j++)
          for (let k = 0; k < w; k++) {
            const src = sample(tile, (k + 0.5) / w, (j + 0.5) / h);
            const dst = ((y + j) * atlas.width + x + k) * 4;
            for (let channel = 0; channel < 4; channel++)
              atlas.data[dst + channel] = tile.tex.data[src + channel];
          }
      }
    }
    return { spec, atlas, reduced };
  }

  window.BBenchImport = async (files) => {
    const models = files.filter((f) => /\.bbmodel$/i.test(f.name));
    if (models.length !== 1) throw Error(window.BBenchGen.t('importHint'));
    if (files.reduce((s, f) => s + f.size, 0) > 32 * 1024 * 1024)
      fail('Select up to 32 MB.', 'Можно выбрать до 32 МБ.');
    const file = models[0];
    const raw = await file.text();
    if (raw.startsWith('<lz>'))
      fail('Save an uncompressed copy in Blockbench.', 'Сохраните в Blockbench копию без сжатия.');
    let model;
    try {
      model = JSON.parse(raw);
    } catch {
      fail('Could not read the .bbmodel JSON.', 'Не удалось прочитать JSON в .bbmodel.');
    }
    if (
      !Array.isArray(model?.elements) ||
      !Array.isArray(model.textures || []) ||
      !Array.isArray(model.groups || [])
    )
      invalid();
    const unsupported = model.elements.filter(
      (el) => el?.type && !['cube', 'locator', 'null_object', 'camera'].includes(el.type)
    );
    if (unsupported.length)
      fail(
        'Only cuboid models are supported. Convert meshes to cubes before import.',
        'Поддерживаются модели из кубов. Перед импортом преобразуйте полигональные объекты в кубы.'
      );
    const missing = new Set();
    let texture;
    try {
      texture = await loadTextures(
        model,
        files.filter((f) => f !== file),
        missing
      );
    } catch (e) {
      if (e instanceof DOMException)
        fail(
          'Cannot decode a texture. Check the image files.',
          'Не удалось прочитать текстуру. Проверьте изображения.'
        );
      throw e;
    }
    let converted;
    try {
      converted = convert(model, texture, missing);
    } catch (e) {
      if (e instanceof TypeError || e instanceof RangeError) invalid();
      if (e.message.startsWith('Invalid instruction'))
        fail(
          'Check sizes, coordinates and rotations. ' + e.message,
          'Проверьте размеры, координаты и углы. ' + e.message
        );
      throw e;
    }
    const { spec, atlas, reduced } = converted;
    const info = [
      text('Cubes', 'Кубы') + ' · ' + spec.boxes.length + '    /    UV ' + atlas.width + ' × ' + atlas.height,
      text(
        'Creates a separate project with a single repacked atlas.',
        'Будет создан отдельный проект с общей UV-развёрткой.'
      )
    ];
    if (model.display) info.push(text('Display slots imported', 'Перенесено слотов') + ' · ' + Object.keys(spec.display || {}).length + ' / ' + Object.keys(model.display).length);
    if (model.animations?.length) info.push(text('Animations imported', 'Перенесено анимаций') + ' · ' + (spec.clips?.length || 0) + ' / ' + model.animations.length);
    if (
      model.animations?.length > (spec.clips?.length || 0) ||
      model.animation_controllers?.length ||
      model.elements.length !== spec.boxes.length
    )
      info.push(
        text(
          'Unsupported animations, helper objects and disabled cubes are omitted.',
          'Неподдерживаемые анимации, вспомогательные объекты и кубы без активных граней не переносятся.'
        )
      );
    if (model.elements.some((el) => el.visibility === false || el.export === false))
      info.push(text('Hidden cubes will be visible.', 'Скрытые кубы станут видимыми.'));
    if (!model.textures?.length)
      info.push(
        text('No textures. Geometry only mode will be enabled.', 'Модель откроется в режиме «Без текстуры».')
      );
    if (missing.size)
      info.push(
        text(
          'Missing textures will be replaced by flat colors. To keep them, cancel and select them with the .bbmodel.',
          'Отсутствующие текстуры заменятся заливкой. Чтобы сохранить их, отмените импорт и выберите файлы вместе с .bbmodel.'
        ) +
          ' ' +
          [...missing].slice(0, 5).join(', ')
      );
    if (reduced)
      info.push(
        text(
          'Face resolution reduced to fit the 512 px limit.',
          'Разрешение граней уменьшено для атласа до 512 пикселей.'
        )
      );
    const name = String(model.name || file.name.replace(/\.bbmodel$/i, ''))
      .trim()
      .slice(0, 80);
    return {
      name,
      info: info.join('\n'),
      data: {
        bbSpec: spec,
        width: atlas.width,
        height: atlas.height,
        pixels: atlas.data,
        preview: window.BBenchGen.thumbnail(spec, atlas)
      }
    };
  };
})();
