// Display transforms are evaluated above the original hierarchy. Helpers exist only in this preview.
(() => {
  'use strict';
  const zero = [0, 0, 0];
  const sides = ['south', 'north', 'west', 'east', 'up', 'down'];
  const scene = window.BurnStudioSceneRenderer;
  const round = (x) => +x.toFixed(4) || 0;
  const forwardYaw = { '+x': 90, '-x': -90, '+z': 180, '-z': 0 };
  const wrap = (degrees) => ((degrees + 540) % 360) - 180;
  function findGrip(spec, hold) {
    // IDs are a fallback for providers that omit hold and for the manual Fit button.
    const find = (pattern) => spec.boxes.findIndex((b) => pattern.test(b.key));
    let index = hold ? spec.boxes.findIndex((b) => b.key === hold.box) : find(/^(?:grip|hilt)$/i);
    if (index < 0)
      index = find(
        /^(?:main|pistol|rear|gun|sword|tool|weapon)?[_-]?(?:grip|hilt|handle|handpiece)(?:[_-]?(?:main|handle|\d+))?$/i
      );
    if (index < 0) return null;
    const frames = window.BBenchGeometry.frames(spec);
    const center = frames[index].center;
    let direction = hold?.direction;
    if (!direction) {
      const muzzle = find(/muzzle/i);
      const end = muzzle >= 0 ? muzzle : find(/barrel/i);
      if (end >= 0) {
        const [dx, , dz] = frames[end].center.map((n, i) => n - center[i]);
        if (Math.max(Math.abs(dx), Math.abs(dz)) > 0.01)
          direction = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? '+x' : '-x') : dz > 0 ? '+z' : '-z';
      }
      if (!direction && (/hilt/i.test(spec.boxes[index].key) || find(/blade|axe_head|hammer_head/i) >= 0))
        direction = 'up';
    }
    return { center: center.map((n, i) => n - (i === 1 ? 8 : 0)), direction: direction || 'carry' };
  }

  // Limit the projected bounding box around the palm, including the stock behind it.
  function firstPersonScale(lo, hi, anchor, turn, sign, scale) {
    for (const x of [lo[0], hi[0]])
      for (const y of [lo[1], hi[1]])
        for (const z of [lo[2], hi[2]]) {
          const p = turn([x - anchor[0], y - 8 - anchor[1], z - anchor[2]]);
          // The first-person preview has radius 14 with 78% framing. Leave a margin on both axes.
          for (const [i, origin] of [sign * 9, -8].entries()) {
            const room = 16 - Math.sign(p[i]) * origin;
            if (p[i]) scale = Math.min(scale, room / Math.abs(p[i]));
          }
        }
    return scale;
  }

  function fit(spec, slot, grip = findGrip(spec), { lo, hi } = window.BBenchMotion.extent(spec)) {
    const size = hi.map((n, i) => n - lo[i]);
    const middle = hi.map((n, i) => (n + lo[i]) / 2 - (i === 1 ? 8 : 0));
    const hand = slot.startsWith('third'),
      first = slot.startsWith('first');
    const sign = slot.endsWith('lefthand') ? -1 : 1;
    const held = (hand || first) && grip;
    const span = Math.max(...size, 0.01);
    let target = hand ? 9 : first ? 12 : { head: 16, on_shelf: 15, ground: 10 }[slot] || 14;
    let rotation = hand
      ? [90, 180, 0]
      : first
        ? [0, 30, 0]
        : slot === 'ground'
          ? [-90, 0, 0]
          : slot === 'head' || slot === 'on_shelf'
            ? [0, 180, 0]
            : [0, 0, 0];
    if (held && Object.hasOwn(forwardYaw, grip.direction)) {
      // Turn the forward axis toward -Z first. Then tilt into the player's default 22.5° arm pose
      // or point slightly toward the crosshair. Left display slots mirror yaw again in the preview.
      const yaw = forwardYaw[grip.direction] + (first ? sign * 24 : 0);
      rotation = [first ? 18 : 73.5, wrap(sign * yaw), 0];
      target = first ? Math.min(21, Math.max(13, span * 1.25)) : Math.min(18, Math.max(10, span));
    } else if (held && grip.direction === 'up') {
      rotation = first ? [-16, 0, 11] : [36, 0, 0];
      target = first ? 15 : 14;
    }
    const [x, y, z] = rotation.map((n, i) => (i ? sign * n : n));
    const turn = (v) => scene.joint([x, 0, 0])(scene.joint([0, y, 0])(scene.joint([0, 0, z])(v)));
    const anchor = held ? grip.center : middle;
    let scale = Math.min(target / span, 4);
    if (first) scale = firstPersonScale(lo, hi, anchor, turn, sign, scale);
    const rotated = turn(anchor);
    // Keep an off-center pivot within the display translation limits without losing the grip.
    const s = round(Math.min(scale, 80 / Math.max(1, ...rotated.map(Math.abs))));
    const shift = rotated.map((n) => -n * s);
    // The slot pivot is the lower front edge of the arm. Seat the grip inside the palm
    // in arm-local coordinates, so it follows the wrist as the preview angle changes.
    if (hand && held) {
      shift[1] -= 1.25;
      shift[2] += 1.25;
    } else if (hand) shift[2] += size[1] * s * 0.22;
    if (slot === 'ground') shift[1] += (size[2] * s) / 2 - 4;
    if (slot === 'head') shift[1] += 6.4 + (size[1] * s) / 2;
    if (slot === 'fixed') shift[2] += (size[2] * s) / 2;
    shift[0] *= sign;
    return { rotation, translation: shift.map((v) => round(Math.max(-80, Math.min(80, v)))), scale: [s, s, s] };
  }
  function view(slot, ref) {
    const left = slot.endsWith('lefthand');
    if (slot.startsWith('third') || slot === 'head')
      return { yaw: (left ? -1 : 1) * (Math.PI - 0.58), pitch: 0.16 };
    if (slot === 'on_shelf') return { yaw: 0.62, pitch: 0.28 };
    if (slot === 'fixed') return { yaw: 0.48, pitch: ref === 'top' ? 0.9 : 0.24 };
    if (slot === 'ground') return { yaw: 0.58, pitch: 0.48 };
    return { yaw: 0, pitch: 0 };
  }
  window.BBenchFit = { fit, findGrip };
  window.createBBDisplayView = (schedule) => {
    let cached, skin, skinUrl;
    // Draw the same 18px wells as the TexGen inventory template. This also works from file://
    // where importing a local PNG into a WebGL texture is blocked by the browser.
    function guiBackground(ref) {
      const canvas = document.createElement('canvas');
      const [w, h] = { inventory: [176, 166], hotbar: [182, 22], cell: [18, 18], grid: [54, 54] }[ref];
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      function fill(x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
      }
      function well(x, y, size = 18) {
        fill(x, y, size, size, '#c6c6c6');
        fill(x, y, size - 1, size - 1, '#373737');
        fill(x + 1, y + 1, size - 1, size - 1, '#fff');
        fill(x + 1, y + 1, size - 2, size - 2, '#8b8b8b');
      }
      if (ref === 'hotbar') {
        fill(0, 0, w, h, '#171717');
        fill(1, 1, w - 2, h - 2, '#9b9b9b');
        for (let i = 0; i < 9; i++) {
          fill(2 + i * 20, 2, 18, 18, '#272727');
          fill(3 + i * 20, 3, 17, 17, '#525252');
        }
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(80, 1, 22, 20);
      } else if (ref === 'inventory') {
        fill(0, 1, w, h - 2, '#000');
        fill(1, 0, w - 2, h, '#000');
        fill(1, 1, w - 2, h - 2, '#555');
        fill(1, 1, w - 4, h - 4, '#fff');
        fill(3, 3, w - 6, h - 6, '#c6c6c6');
        fill(25, 7, 51, 72, '#000');
        for (let i = 0; i < 4; i++) {
          well(7, 7 + i * 18);
          well(97 + (i % 2) * 18, 17 + Math.floor(i / 2) * 18);
        }
        well(76, 61);
        well(153, 25);
        fill(135, 34, 11, 2, '#8b8b8b');
        for (let i = 0; i < 5; i++) fill(143 + i, 30 + i, 1, 10 - i * 2, '#8b8b8b');
        for (const y of [83, 101, 119, 141]) for (let i = 0; i < 9; i++) well(7 + i * 18, y);
      } else {
        for (let x = 0; x < w; x += 18) for (let y = 0; y < h; y += 18) well(x, y);
      }
      return canvas;
    }
    function loadSkin() {
      const prefs = window.BurnStudioScenePrefs;
      const src = prefs.load().defaultSkin?.dataUrl;
      if (src === skinUrl) return;
      skinUrl = src;
      skin?.close();
      skin = null;
      cached = null;
      if (src)
        prefs
          .decodeImage(src)
          .then((bmp) => {
            if (src !== skinUrl || bmp.width !== 64 || ![32, 64].includes(bmp.height)) {
              bmp.close();
              return;
            }
            skin = bmp;
            cached = null;
            schedule();
          })
          .catch(() => {});
    }
    function build(spec, atlas, slot, ref) {
      const texture = document.createElement('canvas');
      const offset = atlas.width;
      texture.width = texture.height = offset + 64;
      const ctx = texture.getContext('2d');
      if (spec.noTexture) {
        ctx.fillStyle = '#bdc4cf';
        ctx.fillRect(0, 0, offset, offset);
      } else ctx.drawImage(atlas, 0, 0);
      const groups = [],
        boxes = [];
      const group = (key, parent = '-', pivot = zero, rotation = zero) =>
        groups.push({ key, parent, pivot, rotation });
      // Only preview instances are repeated on a full shelf. All share the same slot settings.
      const positions =
        ref === 'shelf' ? [-5, 0, 5] : [ref === 'shelf_left' ? -5 : ref === 'shelf_right' ? 5 : 0];
      for (const x of positions) {
        const prefix = '@' + x + ':';
        const name = (key) => (key === '-' ? prefix + '@origin' : prefix + key);
        group(prefix + '@area');
        for (const [key, parent] of [
          ['x', 'area'],
          ['y', 'x'],
          ['z', 'y'],
          ['origin', 'z']
        ])
          group(prefix + '@' + key, prefix + '@' + parent);
        for (const g of spec.groups) groups.push({ ...g, key: name(g.key), parent: name(g.parent) });
        for (const b of spec.boxes) boxes.push({ ...b, key: name(b.key), group: name(b.group) });
      }
      const left = slot.endsWith('lefthand'),
        third = slot.startsWith('third'),
        first = slot.startsWith('first'),
        head = slot === 'head';
      const sign = left ? -1 : 1;
      const slim = ref === 'slim';
      const limb = head ? 'head' : left ? 'leftArm' : 'rightArm';
      // Pixel tiles in the strip beside the model atlas. Each face samples at one pixel per unit.
      const palettes = {
        quartz: ['#ffffff', '#fbfbfb', '#f6f6f6', '#ededee', '#e8e8e9'],
        oak: ['#deba7a', '#d7b16e', '#cca365', '#bd9459', '#ae834a'],
        recess: ['#9a7744', '#906e3e', '#846339', '#795a33', '#694e2d'],
        birch: ['#ffefb5', '#f1dc99', '#e7d092', '#cdb777', '#ad9761'],
        leather: ['#c76b40', '#b76038', '#ab5731', '#9d4c2b', '#8b4326']
      };
      const tiles = new Map();
      function tile(material) {
        if (tiles.has(material)) return tiles.get(material);
        const x0 = offset + (tiles.size % 4) * 16,
          y0 = Math.floor(tiles.size / 4) * 16;
        tiles.set(material, [x0, y0]);
        for (let y = 0; y < 16; y++)
          for (let x = 0; x < 16; x++) {
            const grain = (Math.floor((x + (y % 3)) / 3) * 17 + y * 31 + Math.floor(x / 5) * 7) % 11;
            let n = grain < 3 ? 0 : grain < 7 ? 1 : 2;
            if (material === 'oak' && y % 4 === 2 && (x + y) % 8 < 6) n += 2;
            if (material === 'quartz' && (x === 0 || x === 15 || y === 0 || y === 15)) n = 0;
            else if (material === 'quartz' && (x === 1 || x === 14 || y === 1 || y === 14)) n += 2;
            if (material === 'leather' && (x === 0 || x === 9 || y === 0 || y === 9)) n += 2;
            if (material === 'recess' && (y < 2 || x % 5 === 0)) n += 2;
            ctx.fillStyle = palettes[material][n];
            ctx.fillRect(x0 + x, y0 + y, 1, 1);
          }
        return [x0, y0];
      }
      function block(center, size, material, group = '-') {
        const [u, v] = tile(material);
        const [w, h, d] = size;
        const uv = {};
        for (const side of sides) {
          const horizontal = side === 'up' || side === 'down';
          const width = side === 'east' || side === 'west' ? d : w;
          const height = horizontal ? d : h;
          uv[side] = [u, v, u + Math.ceil(width), v + Math.ceil(height)];
        }
        boxes.push({ key: '@helper' + boxes.length, group, center, size, rot: zero, uv });
      }
      if (ref !== 'none') {
        if (third || head) {
          const image = skin || scene.makeDefaultSkin(slim);
          ctx.drawImage(image, offset, 0);
          group('@player', '-', zero, [0, 180, 0]);
          for (const part of scene.rig(slim, image.height === 32)) {
            group('@' + part.id, '@player', part.pivot);
            for (const layer of ['base', 'outer']) {
              if (!part[layer]) continue;
              const uv = {};
              scene.atlas(part[layer], ...part.size).forEach(([x, y, w, h], i) => {
                uv[sides[i]] = part.mirror
                  ? [offset + x + w, y, offset + x, y + h]
                  : [offset + x, y, offset + x + w, y + h];
              });
              const size = part.size.map((n) => n + (layer === 'base' ? 0 : (part.inflate || 0.25) * 2));
              const center = [...part.pivot];
              center[1] += part.top - part.size[1] / 2;
              boxes.push({ key: '@' + part.id + layer, group: '@' + part.id, center, size, rot: zero, uv });
            }
          }
        } else if (slot === 'ground') {
          block([0, -8, 0], [16, 16, 16], 'quartz');
        } else if (slot === 'fixed') {
          group('@mount', '-', zero, ref === 'top' ? [-90, 0, 0] : zero);
          block([0, 0, -9], [16, 16, 16], 'quartz', '@mount');
          if (ref !== 'wall') {
            block([0, 0, -0.65], [10, 10, 0.7], 'leather', '@mount');
            for (const d of [-5.5, 5.5]) {
              block([d, 0, -0.5], [1, 10, 1], 'birch', '@mount');
              block([0, d, -0.5], [12, 1, 1], 'birch', '@mount');
            }
          }
        } else if (slot === 'on_shelf') {
          block([0, 0, -2.5], [16, 8, 1], 'recess');
          for (const y of [-6, 6]) block([0, y, 0], [16, 4, 6], 'oak');
          for (const x of [-7.5, -2.5, 2.5, 7.5]) block([x, 0, 0], [1, 8, 4], 'oak');
        }
      }
      const gui = slot === 'gui' && ref !== 'none' ? guiBackground(ref) : null;
      const center = third
        ? [0, 16, 0]
        : head
          ? [0, 21, 0]
          : slot === 'ground'
            ? [0, -5, 0]
            : slot === 'fixed' && ref !== 'none'
              ? ref === 'top'
                ? [0, -8, 0]
                : [0, 0, -8]
              : zero;
      const radius = third
        ? 17
        : head
          ? 19
          : first
            ? 14
            : {
                ground: 15,
                fixed: ref === 'none' ? 7 : 14,
                on_shelf: 11,
                gui: { grid: 30, hotbar: 84, inventory: 92 }[ref] || 10
              }[slot];
      return {
        spec,
        ref,
        slot,
        texture,
        model: { groups, boxes },
        positions,
        gui,
        center,
        radius,
        sign,
        limb,
        slim,
        first,
        third,
        head
      };
    }
    function preview(spec, atlas, slot, item, ref, angle) {
      if (!cached || cached.spec !== spec || cached.slot !== slot || cached.ref !== ref)
        cached = build(spec, atlas, slot, ref);
      const { model, texture, center, radius, sign, limb, slim, first, third, head } = cached;
      const poses = new Map();
      const pose = (id, position, rotation = zero, s = 1) =>
        poses.set('g:@' + id, { position, rotation, scale: Array.isArray(s) ? s : [s, s, s] });
      const a = (angle * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      if (third || head) pose(limb, zero, [-angle, 0, 0]);
      const [x, y, z] = item.rotation,
        [dx, dy, dz] = item.translation;
      for (const offset of cached.positions) {
        const key = offset + ':@';
        if (third)
          pose(key + 'area', [sign * (slim ? 5.5 : 6), 22 - c * 10 + s * 2, -s * 10 - c * 2], [angle - 90, 0, 0]);
        if (head) pose(key + 'area', [0, 24 + c * 4, s * 4], [angle, 0, 0], 0.625);
        if (first) pose(key + 'area', [sign * 9, -8, 0]);
        if (slot === 'ground') pose(key + 'area', [0, 4, 0]);
        if (slot === 'fixed') pose(key + 'area', zero, ref === 'top' ? [-90, 0, 0] : zero, 0.5);
        if (slot === 'on_shelf') pose(key + 'area', [offset, 0, 0], [0, 180, 0], 0.25);
        // Blockbench Display uses XYZ Euler order. Left-handed slots invert X and yaw/roll.
        pose(key + 'x', [sign * dx, dy, dz], [x, 0, 0]);
        pose(key + 'y', zero, [0, sign * y, 0]);
        pose(key + 'z', zero, [0, 0, sign * z], item.scale);
        pose(key + 'origin', [0, -8, 0]);
      }
      return {
        model,
        texture,
        gui: cached.gui,
        sign,
        key: cached.positions[Math.floor(cached.positions.length / 2)] + ':@',
        motion: {
          center,
          radius,
          poses,
          display: true,
          guiOffset: ref === 'inventory' ? 27 : 0,
          ortho: slot === 'gui'
        },
        crosshair: first && ref !== 'none'
      };
    }
    function drawHandles(ctx, { motion, sign, key }, ratio) {
      const area = motion.poses.get('g:@' + key + 'area');
      const rotate = scene.joint(area?.rotation || zero);
      const scale = area?.scale[0] || 1;
      const translation = motion.poses.get('g:@' + key + 'x').position;
      const pivot = rotate(translation).map((v, i) => v * scale + (area?.position[i] || 0));
      const [x, y] = motion.project(pivot, ratio);
      const style = getComputedStyle(ctx.canvas);
      const handles = [];
      const length = Math.min(105, (Math.min(ctx.canvas.width, ctx.canvas.height) / ratio) * 0.18);
      ctx.save();
      ctx.scale(ratio, ratio);
      for (const [i, name] of [...'xyz'].entries()) {
        const axis = rotate(zero.map((_, j) => (i === j ? (i === 0 ? sign : 1) : 0)));
        const [u, v] = motion.project(
          pivot.map((p, j) => p + axis[j] * scale),
          ratio
        );
        const unit = Math.hypot(u - x, v - y);
        if (unit < (motion.pixelsPerUnit * scale * 0.12) / ratio) continue;
        const len = length * Math.min(1, (unit * ratio) / (motion.pixelsPerUnit * scale) + 0.2);
        const a = (u - x) / unit,
          b = (v - y) / unit;
        handles.push({
          i,
          unit,
          points: [
            [x + a * 8, y + b * 8],
            [x + a * len, y + b * len]
          ]
        });
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(b, a));
        ctx.fillStyle = style.getPropertyValue('--color-scene-axis-' + name);
        ctx.fillRect(0, -0.75, len - 10, 1.5);
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.lineTo(len - 13, 5);
        ctx.lineTo(len - 13, -5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return handles;
    }
    return {
      drawHandles,
      findGrip,
      fit,
      view,
      preview,
      loadSkin,
      invalidate() {
        cached = null;
      }
    };
  };
})();
