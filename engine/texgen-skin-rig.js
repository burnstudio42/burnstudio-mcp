/* Geometry shared by the creature atlas, the 3D editor, and the Blockbench export. */
(function () {
  'use strict';

  const profiles = {
    boar: {
      body: [10, 10, 17], head: [8, 8, 7], muzzle: [6, 4, 5],
      ears: [2, 3, 2], leg: [3, 8, 3], tail: [2, 2, 3], tusks: true,
      palette: ['#373137', '#211e25', '#6a5653', '#84666c', '#211d24', '#e3b46e', '#e5d8bb']
    },
    wolf: {
      body: [8, 8, 15], head: [7, 7, 7], muzzle: [5, 3, 5],
      ears: [2, 4, 2], leg: [3, 9, 3], tail: [3, 4, 6],
      palette: ['#5b626a', '#3e4651', '#9c9b9f', '#a18687', '#252832', '#d2ab5d', '#ddd6cc']
    },
    cat: {
      body: [7, 7, 13], head: [8, 6, 6], muzzle: [5, 3, 2],
      ears: [2, 3, 2], leg: [2, 7, 2], tail: [2, 3, 7],
      palette: ['#785240', '#4b342e', '#c09573', '#aa696d', '#4b342e', '#a7c373', '#ead8bb']
    },
    deer: {
      body: [8, 8, 15], head: [6, 7, 6], muzzle: [4, 3, 4],
      ears: [2, 3, 3], leg: [2, 11, 2], tail: [3, 3, 3], antlers: true,
      palette: ['#855638', '#5a3b2e', '#bc9778', '#915b58', '#342925', '#b7955e', '#d8bc97']
    }
  };
  const sides = ['front', 'back', 'right', 'left', 'top', 'bottom'];

  function faces([u, v], [w, h, d]) {
    return {
      front: [u + d, v + d, w, h], back: [u + 2 * d + w, v + d, w, h],
      right: [u, v + d, d, h], left: [u + d + w, v + d, d, h],
      top: [u + d, v, w, d], bottom: [u + d + w, v, w, d]
    };
  }

  function build(profile) {
    const [bw, bh, bd] = profile.body;
    const [hw, hh, hd] = profile.head;
    const [mw, mh, md] = profile.muzzle;
    const [ew, eh, ed] = profile.ears;
    const [lw, lh, ld] = profile.leg;
    const [, th, td] = profile.tail;
    const headBottom = lh + bh - hh + 2;
    const headZ = bd / 2 + hd / 2 - 2;
    const parts = [];
    const part = (id, x, y, z) => {
      const pivot = [x, y, z];
      const boxes = [];
      parts.push({ id, pivot, boxes });
      return (name, size, cx, bottom, cz) => boxes.push({
        name, size, offset: [cx - x, 0, cz - z], top: bottom + size[1] - y
      });
    };
    const body = part('body', 0, lh, 0);
    body('body', profile.body, 0, lh - 1, 0);
    body('tail', profile.tail, 0, lh + bh - th - 1, -bd / 2 - td / 2 + 0.5);

    const head = part('head', 0, headBottom + 2, headZ);
    head('head', profile.head, 0, headBottom, headZ);
    head('muzzle', profile.muzzle, 0, headBottom, headZ + hd / 2 + md / 2 - 0.5);
    for (const sign of [-1, 1]) {
      const side = sign < 0 ? 'right' : 'left';
      head(`ear-${side}`, profile.ears, sign * (hw - ew) / 2, headBottom + hh - 1, headZ - hd / 2 + ed / 2 + 1);
      if (profile.tusks) {
        head(`tusk-${side}`, [1, 3, 2], sign * mw / 2, headBottom + mh - 2, headZ + hd / 2 + md - 2);
      }
      if (profile.antlers) {
        head(`antler-${side}`, [1, 5, 1], sign * (hw - 2) / 2, headBottom + hh - 1, headZ - 1);
        head(`tine-${side}`, [1, 2, 2], sign * (hw - 2) / 2, headBottom + hh + 1, headZ);
      }
    }
    for (const [id, sign, front] of [
      ['rightArm', -1, 1], ['leftArm', 1, 1], ['rightLeg', -1, -1], ['leftLeg', 1, -1]
    ]) {
      const x = sign * (bw - lw - 1) / 2;
      const z = front * (bd - ld - 2) / 2;
      part(id, x, lh - 1, z)('leg', profile.leg, x, 0, z);
    }

    // Pack whole box nets. Space between nets stays transparent in the exported atlas.
    const boxes = parts.flatMap(part => part.boxes).sort((a, b) => b.size[1] + b.size[2] - a.size[1] - a.size[2]);
    let u = 0, v = 0, rowHeight = 0;
    for (const box of boxes) {
      const [w, h, d] = box.size;
      const width = 2 * (w + d), height = h + d;
      if (u + width > 64) { u = 0; v += rowHeight; rowHeight = 0; }
      if (v + height > 64) throw Error('skinInvalid');
      box.base = [u, v];
      u += width;
      rowHeight = Math.max(rowHeight, height);
    }
    return { parts, palette: profile.palette };
  }

  const rigs = Object.fromEntries(Object.entries(profiles).map(([id, profile]) => [id, build(profile)]));
  const get = id => Object.hasOwn(rigs, id) ? rigs[id] : null;
  const species = {
    boar: /\b(?:boars?|pigs?|warthogs?|hogs?)\b|кабан|бородавочник|вепр|свин|порос[её]н/iu,
    wolf: /\b(?:wolves|wolfs?|canines?|dogs?|fox(?:es)?|coyotes?)\b|волк|волч|собак|п[её]с|пса|лис(?:а|у|иц)|койот/iu,
    cat: /\b(?:cats?|felines?|tigers?|lions?|lynx|leopards?|panthers?)\b|кошк|кошач|кот(?:а|ик|ён|ен|\b|(?=[^а-яё]))|тигр|льва|лев|рысь|леопард|пантер/iu,
    deer: /\b(?:deer|stags?|reindeer|elk|moose)\b|олен|лань|ло(?:сь|ся)/iu
  };
  function infer(text, references = []) {
    if (/\b(?:anthropomorphic|furry|costume|humanoid|biped(?:al)?)\b|антропоморф|двуного|гуманоид|фурри|костюм|человекоподоб/iu.test(text)) return 'player';
    const match = input => Object.keys(species).find(id => species[id].test(input));
    const ref = references.find(item => get(item.skinRig || item.skinSubject));
    return match(text) || ref?.skinRig || ref?.skinSubject || null;
  }

  function blockbench(id, name, source) {
    const rig = get(id);
    if (!rig) throw Error('skinInvalid');
    const groups = [], elements = [];
    const uuid = () => crypto.randomUUID();
    for (const part of rig.parts) {
      const children = [];
      for (const box of part.boxes) {
        const [w, h, d] = box.size;
        const [x, , z] = part.pivot.map((n, i) => n + box.offset[i]);
        const top = part.pivot[1] + box.top;
        const faceNames = ['south', 'north', 'west', 'east', 'up', 'down'];
        const uv = faces(box.base, box.size);
        const cube = {
          type: 'cube', name: box.name === 'leg' ? part.id : box.name, uuid: uuid(),
          from: [x - w / 2, top - h, z - d / 2], to: [x + w / 2, top, z + d / 2],
          origin: part.pivot, box_uv: false, faces: {}
        };
        for (const [i, side] of sides.entries()) {
          const [u, v, fw, fh] = uv[side];
          cube.faces[faceNames[i]] = { uv: [u, v, u + fw, v + fh], texture: 0 };
        }
        children.push(cube.uuid);
        elements.push(cube);
      }
      groups.push({ name: part.id, origin: part.pivot, uuid: uuid(), children });
    }
    return {
      meta: { format_version: '4.10', model_format: 'free', box_uv: false },
      name, resolution: { width: 64, height: 64 }, elements, outliner: groups,
      textures: [{ id: '0', uuid: uuid(), name: 'skin.png', mode: 'bitmap', saved: false, source }]
    };
  }

  async function save(id, name, source) {
    const model = blockbench(id, name, source);
    const invoke = window.__TAURI__?.core?.invoke;
    if (invoke) return invoke('save_texgen_model', { name, model });
    const url = URL.createObjectURL(new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.download = `${name}.bbmodel`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return true;
  }

  window.BurnStudioTexGenRig = { get, ids: Object.keys(profiles), sides, faces, infer, blockbench, save };
})();
