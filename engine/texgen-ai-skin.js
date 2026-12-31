/* Canonical 64x64 Minecraft skin generator, volumetric shader, mannequin builder, and 3D turntable previewer. */
(function () {
  'use strict';
  const creatures = window.BurnStudioTexGenRig;

  function partsFor(slim) {
    const arm = slim ? 3 : 4;
    return [
      { id: 'head', size: [8, 8, 8], base: [0, 0], outer: [32, 0] },
      { id: 'torso', size: [8, 12, 4], base: [16, 16], outer: [16, 32] },
      { id: 'rightArm', size: [arm, 12, 4], base: [40, 16], outer: [40, 32] },
      { id: 'leftArm', size: [arm, 12, 4], base: [32, 48], outer: [48, 48] },
      { id: 'rightLeg', size: [4, 12, 4], base: [0, 16], outer: [0, 32] },
      { id: 'leftLeg', size: [4, 12, 4], base: [16, 48], outer: [0, 48] }
    ];
  }

  function atlasFaces([u, v], [w, h, d]) {
    return {
      top: [u + d, v, w, d],
      bottom: [u + d + w, v, w, d],
      right: [u, v + d, d, h],
      front: [u + d, v + d, w, h],
      left: [u + d + w, v + d, d, h],
      back: [u + d + w + d, v + d, w, h]
    };
  }

  function validUvMask(slim) {
    const mask = new Uint8Array(64 * 64);
    for (const part of partsFor(slim)) {
      for (const origin of [part.base, part.outer]) {
        for (const [fx, fy, fw, fh] of Object.values(atlasFaces(origin, part.size))) {
          for (let y = fy; y < fy + fh; y++) {
            for (let x = fx; x < fx + fw; x++) mask[y * 64 + x] = 1;
          }
        }
      }
    }
    return mask;
  }

  function clampByte(n) { return Math.max(0, Math.min(255, Math.round(n))); }

  function parseHex(value, fallback) {
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim())) {
      const m = value.trim().slice(1).match(/../g);
      return [parseInt(m[0], 16), parseInt(m[1], 16), parseInt(m[2], 16), 255];
    }
    if (fallback) return fallback;
    throw Error('palette');
  }

  function blendRgba(a, b, t = 0.5) {
    if (!a || !b) return a || b || [0, 0, 0, 0];
    return [
      clampByte(a[0] + (b[0] - a[0]) * t),
      clampByte(a[1] + (b[1] - a[1]) * t),
      clampByte(a[2] + (b[2] - a[2]) * t),
      clampByte((a[3] ?? 255) + ((b[3] ?? 255) - (a[3] ?? 255)) * t)
    ];
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  }

  function hslToRgb(h, s, l, alpha = 255) {
    h = ((h % 360) + 360) % 360 / 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    if (s === 0) {
      const v = clampByte(l * 255);
      return [v, v, v, alpha];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = t => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [clampByte(hue2rgb(h + 1 / 3) * 255), clampByte(hue2rgb(h) * 255), clampByte(hue2rgb(h - 1 / 3) * 255), alpha];
  }

  // Rich hue-shifted shade helper: prevents pale/cream fabrics from turning into muddy tan confetti.
  function shiftShade(rgba, step, shadowTemp = 'cool') {
    if (!rgba || rgba[3] === 0 || step === 0) return rgba;
    const [h, s, l] = rgbToHsl(rgba[0], rgba[1], rgba[2]);
    let nextH = h, nextS = s, nextL = l;
    if (step < 0) {
      const strength = Math.abs(step);
      const isPaleCloth = s <= 24 && l >= 72;
      if (isPaleCloth) {
        // Cool crisp lavender-slate shadow on white/ivory cloth (never orange/tan dirt!).
        nextH = shadowTemp === 'warm' ? 24 : 226;
        nextS = Math.min(20, Math.max(8, s * 0.55 + 5 * strength));
        nextL = Math.max(6, l - 7.5 * strength);
      } else {
        let targetCool = 236;
        if (shadowTemp === 'warm') targetCool = (h >= 340 || h <= 65) ? 14 : 26;
        else if (shadowTemp === 'balanced') targetCool = 220;
        else if (h >= 75 && h <= 165) targetCool = 186; // leafy greens shift toward rich emerald-teal
        else if (h >= 310 || h <= 22) targetCool = 334; // warm reds/corals shift toward rose-plum
        if (s > 10) {
          const diff = ((targetCool - h + 540) % 360) - 180;
          nextH = h + Math.sign(diff) * Math.min(Math.abs(diff), 9 * strength);
          nextS = Math.min(92, s + 4.5 * strength);
        } else {
          nextH = 228;
          nextS = Math.min(18, s + 5 * strength);
        }
        nextL = Math.max(0, l - (l > 70 ? 9.5 : l > 32 ? 8.5 : 5.0) * strength);
      }
    } else {
      const targetWarm = (h >= 170 && h <= 260) ? 195 : 46;
      if (s > 10) {
        const diff = ((targetWarm - h + 540) % 360) - 180;
        nextH = h + Math.sign(diff) * Math.min(Math.abs(diff), 7 * step);
      }
      nextS = s > 70 ? Math.max(28, s - 6 * step) : s;
      nextL = Math.min(100, l + (l < 28 ? 8.5 : 8.0) * step);
    }
    return hslToRgb(nextH, nextS, nextL, rgba[3]);
  }

  function makeRamp(baseRgba, temp = 'cool') {
    return {
      k2: shiftShade(baseRgba, -1.75, temp),
      k1: shiftShade(baseRgba, -0.95, temp),
      base: baseRgba,
      l1: shiftShade(baseRgba, 0.85, temp),
      l2: shiftShade(baseRgba, 1.55, temp)
    };
  }

  function setPx(data, x, y, rgba) {
    if (x < 0 || x >= 64 || y < 0 || y >= 64 || !rgba) return;
    const p = (y * 64 + x) * 4;
    data[p] = rgba[0]; data[p + 1] = rgba[1]; data[p + 2] = rgba[2]; data[p + 3] = rgba[3] ?? 255;
  }

  function getPx(data, x, y) {
    if (x < 0 || x >= 64 || y < 0 || y >= 64) return [0, 0, 0, 0];
    const p = (y * 64 + x) * 4;
    return [data[p], data[p + 1], data[p + 2], data[p + 3]];
  }

  function fillFaceRect(data, [fu, fv, fw, fh], color, rx = 0, ry = 0, rw = fw, rh = fh) {
    const x0 = Math.max(0, rx), y0 = Math.max(0, ry);
    const x1 = Math.min(fw, rx + rw), y1 = Math.min(fh, ry + rh);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) setPx(data, fu + x, fv + y, color);
    }
  }

  function wrapFaces(data, boxFaces, sides, ry, rh, color) {
    for (const side of sides) {
      const f = boxFaces[side];
      if (f) fillFaceRect(data, f, color, 0, ry, f[2], rh);
    }
  }

  function paintHair(data, faces, ramp, length) {
    fillFaceRect(data, faces.top, ramp.base);
    fillFaceRect(data, faces.top, ramp.l1, 2, 2, 4, 3);
    fillFaceRect(data, faces.back, ramp.base, 0, 0, 8, length);
    fillFaceRect(data, faces.back, ramp.k1, 0, length - 1, 8, 1);
    fillFaceRect(data, faces.back, ramp.l1, 2, 1, 3, 2);
    fillFaceRect(data, faces.right, ramp.base, 0, 0, 8, 3);
    fillFaceRect(data, faces.left, ramp.base, 0, 0, 8, 3);
    fillFaceRect(data, faces.right, ramp.base, 0, 3, 4, length - 3);
    fillFaceRect(data, faces.left, ramp.base, 4, 3, 4, length - 3);
    fillFaceRect(data, faces.front, ramp.base, 0, 0, 8, 2);
  }

  // Generate clean Wide or Slim 64x64 starting mannequin on the editor canvas so users can paint first, then shade.
  function makeMannequin(slim = false) {
    const img = new ImageData(64, 64);
    const d = img.data;
    const parts = Object.fromEntries(partsFor(slim).map(p => [p.id, atlasFaces(p.base, p.size)]));

    const skin = makeRamp(parseHex('#EBC2A4'), 'warm');
    const hair = makeRamp(parseHex('#6B4A3B'), 'cool');
    const eyeW = parseHex('#F5F6FA');
    const eyeDark = parseHex('#253A5C');
    const eyeBright = parseHex('#4979BA');
    const shirt = makeRamp(parseHex('#CFD5DF'), 'cool');
    const pants = makeRamp(parseHex('#4C5A70'), 'cool');
    const shoes = makeRamp(parseHex('#292D38'), 'cool');

    const hd = parts.head;
    wrapFaces(d, hd, ['front', 'left', 'right', 'back', 'bottom'], 0, 8, skin.base);
    fillFaceRect(d, hd.front, skin.k1, 0, 7, 8, 1);
    paintHair(d, hd, hair, 6);
    setPx(d, hd.front[0] + 1, hd.front[1] + 4, hair.k1);
    setPx(d, hd.front[0] + 2, hd.front[1] + 4, eyeDark);
    setPx(d, hd.front[0] + 5, hd.front[1] + 4, eyeDark);
    setPx(d, hd.front[0] + 6, hd.front[1] + 4, hair.k1);
    setPx(d, hd.front[0] + 1, hd.front[1] + 5, eyeW);
    setPx(d, hd.front[0] + 2, hd.front[1] + 5, eyeBright);
    setPx(d, hd.front[0] + 5, hd.front[1] + 5, eyeBright);
    setPx(d, hd.front[0] + 6, hd.front[1] + 5, eyeW);

    wrapFaces(d, parts.torso, ['front', 'back', 'top', 'bottom'], 0, 12, shirt.base);
    wrapFaces(d, parts.torso, ['left', 'right'], 0, 12, shirt.k1);
    fillFaceRect(d, parts.torso.front, skin.k1, 3, 0, 2, 1);
    fillFaceRect(d, parts.torso.front, shirt.k1, 0, 11, 8, 1);

    for (const armKey of ['rightArm', 'leftArm']) {
      const f = parts[armKey];
      wrapFaces(d, f, ['front', 'back', 'top'], 0, 9, shirt.base);
      wrapFaces(d, f, ['left', 'right'], 0, 9, shirt.k1);
      wrapFaces(d, f, ['front', 'back', 'left', 'right', 'bottom'], 9, 3, skin.base);
    }

    for (const legKey of ['rightLeg', 'leftLeg']) {
      const f = parts[legKey];
      wrapFaces(d, f, ['front', 'back', 'top'], 0, 9, pants.base);
      wrapFaces(d, f, ['left', 'right'], 0, 9, pants.k1);
      wrapFaces(d, f, ['front', 'back', 'left', 'right', 'bottom'], 9, 3, shoes.base);
      wrapFaces(d, f, ['front', 'back', 'left', 'right', 'bottom'], 11, 1, shoes.k2);
    }
    return img;
  }

  // Analyze painted 64x64 skin so AI knows existing colors & eye/detail positions.
  function analyzeUserSkin(image, slim) {
    const parts = partsFor(slim);
    const toHex = c => '#' + c.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('');
    const dominantOf = (boxes) => {
      const counts = new Map();
      for (const [fx, fy, fw, fh] of boxes) {
        for (let y = fy; y < fy + fh; y++) {
          for (let x = fx; x < fx + fw; x++) {
            const c = getPx(image.data, x, y);
            if (c[3] < 128) continue;
            const k = `${c[0] >> 3},${c[1] >> 3},${c[2] >> 3}`;
            const cur = counts.get(k) || { n: 0, rgb: c };
            cur.n++; counts.set(k, cur);
          }
        }
      }
      let best = null;
      for (const v of counts.values()) if (!best || v.n > best.n) best = v;
      return best ? toHex(best.rgb) : null;
    };
    const outerOpaque = (() => {
      let n = 0;
      for (const p of parts) {
        for (const [fx, fy, fw, fh] of Object.values(atlasFaces(p.outer, p.size))) {
          for (let y = fy; y < fy + fh; y++) for (let x = fx; x < fx + fw; x++) {
            if (getPx(image.data, x, y)[3] > 20) n++;
          }
        }
      }
      return n;
    })();
    const partFaces = Object.fromEntries(parts.map(p => [p.id, atlasFaces(p.base, p.size)]));
    const summary = [
      `Canvas: 64x64 (${slim ? 'Slim 3px arms' : 'Wide 4px arms'}).`,
      `Detected dominant hex per base zone: headFace=${dominantOf([partFaces.head.front]) || 'empty'},`,
      `headCrown=${dominantOf([partFaces.head.top, partFaces.head.back]) || 'empty'},`,
      `torso=${dominantOf([partFaces.torso.front, partFaces.torso.back]) || 'empty'},`,
      `arms=${dominantOf([partFaces.rightArm.front, partFaces.leftArm.front]) || 'empty'},`,
      `legs=${dominantOf([partFaces.rightLeg.front, partFaces.leftLeg.front]) || 'empty'},`,
      `outerLayerPixels=${outerOpaque}.`
    ].join(' ');
    return { summary, outerOpaque };
  }

  function readStyle(image) {
    if (!isPlayerAtlas(image)) return null;
    let pairs = 0, changes = 0, contrast = 0, saturation = 0, colors = 0, raised = 0, total = 0;
    const slim = image.height === 64 && !getPx(image.data, 55, 24)[3];
    for (const part of partsFor(slim)) {
      if (image.height === 32 && part.id.startsWith('left')) continue;
      for (const layer of ['base', 'outer']) {
        if (image.height === 32 && layer === 'outer' && part.id !== 'head') continue;
        for (const [u,v,w,h] of Object.values(atlasFaces(part[layer], part.size))) {
          for (let y = v; y < v+h; y++) for (let x = u; x < u+w; x++) {
            const c = getPx(image.data, x, y);
            if (layer === 'outer') { total++; if (c[3] >= 128) raised++; }
            if (c[3] < 128) continue;
            const [,s,l] = rgbToHsl(...c);
            if (l > 8 && l < 92) { saturation += s; colors++; }
            for (const [dx,dy] of [[1,0],[0,1]]) {
              if (x+dx >= u+w || y+dy >= v+h) continue;
              const n = getPx(image.data, x+dx, y+dy);
              if (n[3] < 128) continue;
              const delta = Math.abs(l - rgbToHsl(...n)[2]);
              if (delta > 20) continue; // material boundaries, not shading
              pairs++;
              if (delta > 1) { changes++; contrast += delta; }
            }
          }
        }
      }
    }
    const density = changes / Math.max(1, pairs);
    const chroma = saturation / Math.max(1, colors);
    const strength = Math.min(1.25, 0.3 + contrast / Math.max(1, changes) * 0.09 + density * 0.5);
    return { density, chroma, strength,
      summary: `Shading: ${strength < 0.65 ? 'flat' : strength < 1 ? 'soft' : 'contrasty'}. ${density < 0.3 ? 'Large flat clusters' : 'Detailed tonal clusters'}. Mean saturation ${Math.round(chroma)}%. Outer layer coverage ${Math.round(100 * raised / total)}%.` };
  }

  function protectedFace() {
    const mask = new Uint8Array(64 * 64);
    for (const origin of [[0, 0], [32, 0]]) {
      const { front, left, right } = atlasFaces(origin, [8, 8, 8]);
      for (const [x, y, w, h] of [front, left, right]) {
        for (let row = y + 2; row < y + h; row++) mask.fill(1, row * 64 + x, row * 64 + x + w);
      }
    }
    return mask;
  }

  // Clean cylindrical & AO shading without random pixel-confetti speckles.
  function applySkinVolumeShader(img, opts = {}) {
    const {
      slim = false,
      lightDirection = 'top_left',
      shadowDepth = 'balanced',
      shadowTemp = 'cool',
      finish = 'painterly_cloth',
      bareLeg = null,
      style = null,
      protectedMask = protectedFace()
    } = opts;
    const d = img.data;
    const snap = new Uint8ClampedArray(d);
    const parts = partsFor(slim);
    const depthMult = style?.strength ?? (shadowDepth === 'dramatic' ? 1.4 : shadowDepth === 'soft' ? 0.6 : 1);

    for (const part of parts) {
      const layers = [
        { faces: atlasFaces(part.base, part.size), isOuter: false },
        { faces: atlasFaces(part.outer, part.size), isOuter: true }
      ];
      for (const { faces, isOuter } of layers) {
        for (const [faceName, rect] of Object.entries(faces)) {
          const [fu, fv, fw, fh] = rect;
          // The underside uses a separate 4x4 UV island, not rows 10–11 of a leg.
          const exposed = y => bareLeg && part.id.endsWith('Leg') && !isOuter &&
            (faceName === 'bottom' ? bareLeg.end === 12 : y >= bareLeg.start && y < bareLeg.end);
          const light = new Float32Array(fw * fh).fill(NaN);
          for (let y = 0; y < fh; y++) {
            for (let x = 0; x < fw; x++) {
              const ax = fu + x, ay = fv + y;
              const pixIdx = ay * 64 + ax;
              if (protectedMask[pixIdx]) continue;
              const orig = getPx(snap, ax, ay);
              if (orig[3] < 24) continue;

              let shade = 0;

              // Coherent directional global cube light
              if (faceName === 'top') shade += lightDirection === 'overhead' ? 1.05 : 0.72;
              else if (faceName === 'bottom') shade -= 1.05;
              else if (faceName === 'front' && lightDirection === 'top_front') shade += 0.28;
              else if (faceName === 'right') shade += lightDirection === 'top_left' ? 0.15 : -0.25;
              else if (faceName === 'left') shade += lightDirection === 'top_left' ? -0.35 : -0.25;
              else if (faceName === 'back') shade -= 0.16;

              // Subtle anatomical AO & soft cylinder contour (zero grainy speckles!)
              if (part.id === 'head') {
                if (faceName === 'front' && y === 0) shade += 0.35;
                if (faceName === 'front' && y === 7 && (x <= 1 || x >= 6)) shade -= 0.4;
                if (faceName === 'front' && (x === 0 || x === fw - 1) && y >= 4) shade -= 0.25;
                if ((faceName === 'top' || faceName === 'back') && finish === 'silky_strands') {
                  if (y >= 1 && y <= 2 && x >= 2 && x <= 5) shade += 0.42;
                  if (y === fh - 1) shade -= 0.45;
                }
              } else if (part.id === 'torso') {
                if (faceName === 'front') {
                  if (y === 0) shade -= 0.55; // clean chin/collarbone shadow
                  if (y >= 2 && y <= 5 && x >= 2 && x <= 5) shade += 0.28; // clean chest volume center
                  if (x === 0 || x === fw - 1) shade -= 0.38; // cylinder side contour
                  if (y === fh - 1) shade -= 0.42; // bottom hem AO
                } else if (faceName === 'back') {
                  if (x === 0 || x === fw - 1) shade -= 0.32;
                  if (y === fh - 1) shade -= 0.38;
                }
              } else if (part.id === 'rightArm' || part.id === 'leftArm') {
                if (faceName !== 'top' && faceName !== 'bottom') {
                  if (y === 0) shade += 0.32;
                  if (y >= 8) shade *= 0.45; // smooth clean hands
                  const innerSide = (part.id === 'rightArm' && faceName === 'left') || (part.id === 'leftArm' && faceName === 'right');
                  if (innerSide) shade -= 0.58; // armpit AO
                  if (faceName === 'front' && (x === 0 || x === fw - 1)) shade -= 0.18;
                }
              } else if (part.id === 'rightLeg' || part.id === 'leftLeg') {
                if (faceName !== 'top' && faceName !== 'bottom') {
                  if (y === 0) shade -= 0.55; // waist overhang AO
                  if (faceName === 'front' && (x === 0 || x === fw - 1)) shade -= 0.22;
                  if (y === fh - 1) shade -= 0.65; // clean boot sole anchor
                  const innerLeg = (part.id === 'rightLeg' && faceName === 'left') || (part.id === 'leftLeg' && faceName === 'right');
                  if (innerLeg) shade -= 0.65;
                }
              }

              // Broad pixel clusters follow the seams and joints around each limb.
              if (faceName !== 'top' && faceName !== 'bottom') {
                const limb = fw <= 4 && part.id !== 'torso';
                const leg = part.id.endsWith('Leg');
                const ridge = lightDirection === 'top_front' ? Math.floor(fw / 2) : 1;
                if (Math.abs(x - ridge) <= 1 && y > 0 && y < fh - 1) shade += 0.22;
                if (x === fw - 1) shade -= 0.32;
                if (limb) {
                  const fold = leg ? 6 : 5;
                  if (y === fold || y === 9) shade -= 0.35;
                  if (y === 2 || y === 3) shade += 0.23;
                } else if (part.id === 'torso') {
                  if (y === 8 + (x < 4 ? 1 : 0)) shade -= 0.38;
                  if (y === 1 && x >= 2 && x <= 5) shade -= 0.45;
                } else if (part.id === 'head') {
                  if (y < 3 && x > 1 && x < 5) shade += 0.35;
                  if (y === 7) shade -= 0.45;
                }
              }

              // Clean bevel highlight on metallic armor without dotting cloth
              const isHeadFace = part.id === 'head' && faceName === 'front' && y >= 2;
              const isArmHand = (part.id === 'rightArm' || part.id === 'leftArm') && y >= 8;
              if (finish === 'metallic_bevel' && !isHeadFace && !isArmHand) {
                if ((x === 0 || y === 0) && faceName === 'front') shade += 0.5;
                if ((x === fw - 1 || y === fh - 1) && faceName === 'front') shade -= 0.45;
              }

              if (isOuter) shade += 0.22;
              if (exposed(y)) {
                shade *= 0.35;
              }
              shade *= depthMult * (finish === 'soft_matte' ? 0.75 : 1);

              light[y * fw + x] = shade;
            }
          }
          // Smooth the lighting only. Never blend texture colors, alpha or UV seams.
          const center = style && style.density > 0.45 ? 5 : 2;
          const step = style && style.density < 0.2 ? 0.65 : 0.45;
          for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
            const i = y * fw + x;
            if (!Number.isFinite(light[i])) continue;
            let sum = center * light[i], weight = center;
            for (const j of [x ? i-1 : -1, x+1 < fw ? i+1 : -1, i-fw, i+fw]) {
              if (Number.isFinite(light[j])) { sum += light[j]; weight++; }
            }
            const level = Math.round(sum / weight / step) * step;
            if (!level) continue;
            const source = getPx(snap, fu+x, fv+y);
            // Preserve the skin hue instead of tinting exposed ankles like boot leather.
            const shaded = exposed(y)
              ? source.map((c, i) => i === 3 ? c : clampByte(c + level * 16))
              : shiftShade(source, level, shadowTemp);
            setPx(d, fu+x, fv+y, shaded);
          }
        }
      }
    }

    return img;
  }

  function validateAtlas(img, slim) {
    const used = validUvMask(slim);
    const alpha = (x, y) => img.data[(y * 64 + x) * 4 + 3];
    for (let i = 0; i < used.length; i++) {
      if (!used[i] && img.data[i * 4 + 3]) throw Error('skinInvalid');
    }
    for (const part of partsFor(slim)) {
      for (const [x, y, w, h] of Object.values(atlasFaces(part.base, part.size))) {
        for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) {
          if (alpha(x + dx, y + dy) !== 255) throw Error('skinInvalid');
        }
      }
    }
  }

  const creatureColors = ['coat', 'marking', 'muzzle', 'nose', 'feet', 'iris', 'ivory'];

  function renderCreature(variant, rig, finish, player = false, slim = false) {
    const img = new ImageData(64, 64);
    const data = img.data;
    const palette = Object.fromEntries(creatureColors.map((key, index) => {
      const base = parseHex(variant[key] ?? rig.palette[index]);
      return [key, finish === 'base' ? { base, k1: base, l1: base } : makeRamp(base)];
    }));
    const { coat, marking, muzzle, nose, feet, iris, ivory } = palette;
    const dark = blendRgba(nose.k1, [12, 10, 14, 255], 0.65);
    const largeEyes = variant.eyeSize === 'large';
    const pattern = variant.pattern || 'ridge';

    const parts = player ? partsFor(slim).map(part => ({
      ...part,
      boxes: [{ name: part.id === 'torso' ? 'body' : part.id === 'head' ? 'head' : 'leg', size: part.size, base: part.base }]
    })) : rig.parts;

    for (const part of parts) {
      for (const box of part.boxes) {
        const faceMap = creatures.faces(box.base, box.size);
        const material = box.name === 'muzzle' ? muzzle : /^(tusk|antler|tine)/.test(box.name) ? ivory : coat;
        for (const [side, rect] of Object.entries(faceMap)) {
          const tone = side === 'top' ? 'l1' : ['bottom', 'right', 'back'].includes(side) ? 'k1' : 'base';
          fillFaceRect(data, rect, material[tone]);
        }
        const { front, back, left, right, top, bottom } = faceMap;
        if (box.name === 'body') {
          if (player && pattern !== 'plain') {
            const throat = blendRgba(coat.base, muzzle.base, 0.45);
            fillFaceRect(data, front, throat, 1, 0, 6, 3);
            fillFaceRect(data, front, throat, 2, 3, 4, 3);
            fillFaceRect(data, front, throat, 3, 6, 2, 2);
            if (pattern === 'ridge') {
              fillFaceRect(data, back, marking.base, 2, 0, 4, 4);
              fillFaceRect(data, back, marking.base, 3, 4, 2, 6);
              fillFaceRect(data, back, marking.l1, 3, 0, 1, 5);
              fillFaceRect(data, top, marking.base, 2, 0, 4, 2);
            } else if (pattern === 'saddle') {
              fillFaceRect(data, back, marking.base, 0, 2, 8, 6);
              fillFaceRect(data, back, marking.k1, 1, 8, 6, 2);
            } else if (pattern === 'stripes') {
              for (const [face, near] of [[left, 0], [right, 1]]) {
                for (const y of [2, 5, 8]) fillFaceRect(data, face, marking.base, near, y, 3, 1);
              }
            }
          } else if (pattern === 'ridge') {
            fillFaceRect(data, top, marking.base, Math.floor(top[2] / 2) - 1, 0, 3, top[3]);
            fillFaceRect(data, top, marking.l1, Math.floor(top[2] / 2), 2, 1, top[3] - 4);
            for (const [face, near] of [[right, right[2] - 5], [left, 0]]) {
              fillFaceRect(data, face, marking.base, near, 0, 5, 2);
              fillFaceRect(data, face, marking.k1, near + 1, 2, 3, 1);
            }
          } else if (pattern === 'saddle' || pattern === 'stripes') {
            const bands = pattern === 'saddle' ? [[3, box.size[2] - 6]] : [[3, 2], [7, 2], [11, 2]];
            for (const [start, length] of bands) {
              fillFaceRect(data, top, marking.base, 0, start, top[2], length);
              fillFaceRect(data, right, marking.k1, right[2] - start - length, 0, length, 3);
              fillFaceRect(data, left, marking.base, start, 0, length, 3);
            }
          }
          if (pattern === 'belly' && !player) {
            fillFaceRect(data, bottom, muzzle.k1);
            for (const side of [right, left]) fillFaceRect(data, side, muzzle.k1, 0, side[3] - 2, side[2], 2);
          }
          if (finish !== 'base') {
            fillFaceRect(data, front, coat.k1, 0, front[3] - 2, front[2], 2);
            fillFaceRect(data, back, marking.k1, 2, back[3] - 2, back[2] - 4, 2);
            if (pattern === 'ridge' && !player) {
              const shoulder = blendRgba(coat.base, coat.l1, 0.55);
              for (const [face, near] of [[right, right[2] - 9], [left, 3]]) {
                fillFaceRect(data, face, shoulder, near, 3, 5, 1);
                fillFaceRect(data, face, shoulder, near + 1, 4, 3, 1);
                fillFaceRect(data, face, coat.k1, near + 4, 6, 4, 2);
                fillFaceRect(data, face, coat.k1, near + 5, 5, 2, 1);
              }
            }
          }
        } else if (box.name === 'head') {
          fillFaceRect(data, front, muzzle.k1, 1, front[3] - 3, front[2] - 2, 3);
          fillFaceRect(data, front, coat.l1, 2, 1, front[2] - 4, 2);
          if (pattern === 'ridge') fillFaceRect(data, top, marking.l1, Math.floor(top[2] / 2) - 1, 0, 3, top[3]);
          for (const [face, reversed] of [[left, false], [right, true]]) {
            const eyeWidth = largeEyes ? 4 : 3;
            const x = reversed ? face[2] - eyeWidth - 1 : 1;
            const y = largeEyes ? 2 : 3;
            fillFaceRect(data, face, coat.l1, x, y - 1, eyeWidth, 1);
            fillFaceRect(data, face, dark, x, y, eyeWidth, largeEyes ? 3 : 2);
            const pupil = x + (reversed ? eyeWidth - 2 : 1);
            fillFaceRect(data, face, iris.base, pupil, y + 1, largeEyes ? 2 : 1, largeEyes ? 2 : 1);
            if (largeEyes) fillFaceRect(data, face, ivory.l1, pupil, y + 1, 1, 1);
            fillFaceRect(data, face, muzzle.k1, reversed ? face[2] - 3 : 0, face[3] - 2, 3, 2);
          }
          if (player) {
            const outer = atlasFaces(part.outer, part.size);
            const boar = variant.rig === 'boar';
            const width = boar ? 6 : 4;
            const x = (8 - width) / 2;
            fillFaceRect(data, outer.front, muzzle.k1, x, 4, width, 4);
            fillFaceRect(data, outer.front, muzzle.l1, x + 1, 4, width - 2, 1);
            fillFaceRect(data, outer.front, nose.base, x, 5, width, 2);
            fillFaceRect(data, outer.front, dark, 2, 5, 1, 1);
            fillFaceRect(data, outer.front, dark, 5, 5, 1, 1);
            if (boar) {
              fillFaceRect(data, outer.front, ivory.base, 1, 6, 1, 2);
              fillFaceRect(data, outer.front, ivory.base, 6, 6, 1, 2);
            }
            for (const earX of [0, 6]) {
              fillFaceRect(data, outer.front, coat.k1, earX, 0, 2, 2);
              fillFaceRect(data, outer.front, nose.base, earX === 0 ? 1 : 6, 1, 1, 1);
              fillFaceRect(data, outer.top, coat.l1, earX, 2, 2, 2);
            }
          }
        } else if (box.name === 'muzzle') {
          fillFaceRect(data, front, nose.base, 0, 0, front[2], front[3] - 1);
          fillFaceRect(data, front, nose.l1, 1, 0, front[2] - 2, 1);
          fillFaceRect(data, front, dark, 1, 1, 1, 1);
          fillFaceRect(data, front, dark, front[2] - 2, 1, 1, 1);
          fillFaceRect(data, front, muzzle.k1, 1, front[3] - 1, front[2] - 2, 1);
          fillFaceRect(data, top, muzzle.l1, 1, 1, Math.max(1, top[2] - 2), top[3] - 1);
        } else if (box.name.startsWith('ear')) {
          fillFaceRect(data, front, nose.base, 0, 1, front[2], front[3] - 2);
        } else if (box.name === 'leg') {
          for (const side of [front, back, right, left]) {
            fillFaceRect(data, side, feet.base, 0, side[3] - 2, side[2], 2);
            fillFaceRect(data, side, feet.k1, 0, side[3] - 1, side[2], 1);
          }
          if (finish !== 'base') fillFaceRect(data, back, coat.k1, 0, 2, 1, back[3] - 4);
          fillFaceRect(data, bottom, feet.k1);
        }
      }
    }
    if (player) validateAtlas(img, slim);
    return img;
  }

  function makeCreatureTemplate(id, finish, player = false, slim = false) {
    return renderCreature({ rig: id, eyeSize: id === 'boar' ? 'large' : 'natural' }, creatures.get(id), finish, player, slim);
  }

  // A small front-facing decal can describe shapes absent from the preset wardrobe.
  // Reject malformed rows as a unit so they cannot spill into a neighbouring UV.
  function decal(data, [u, v, w, h], rows, ink) {
    if (!Array.isArray(rows) || rows.length !== h ||
        rows.some(row => typeof row !== 'string' || row.length !== w || !/^[.01234567]+$/.test(row))) return;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (rows[y][x] !== '.') setPx(data, u + x, v + y, ink[Number(rows[y][x])]);
    }
  }

  // Local coordinates keep generated artwork inside its own UV island, including Slim arms.
  function paintDetails(data, parts, lines, palette) {
    if (!Array.isArray(lines)) return;
    for (const line of lines.slice(0, 96)) {
      if (typeof line !== 'string' || line.length > 180) continue;
      const fields = line.trim().split(/\s+/);
      if (fields.length !== 7) continue;
      const [id, layer, side, sx, sy, ink, pattern] = fields;
      if (!['base', 'outer'].includes(layer) || !/^\d+$/.test(sx) || !/^\d+$/.test(sy)) continue;
      const color = ink === 'clear' && layer === 'outer' ? [0,0,0,0]
        : Object.hasOwn(palette, ink) ? palette[ink]
        : /^#[0-9a-f]{6}$/i.test(ink) ? parseHex(ink) : null;
      if (!color) continue;
      const x = Number(sx), y = Number(sy);
      const rect = /^(\d{1,2})x(\d{1,2})$/.exec(pattern);
      const rows = pattern.split('/');
      if (!rect && !rows.every(row => /^[Xx1.]{1,8}$/.test(row))) continue;
      const targets = id === 'arms' ? ['rightArm','leftArm'] : id === 'legs' ? ['rightLeg','leftLeg'] : [id];
      for (const key of targets) {
        if (!Object.hasOwn(parts, key)) continue;
        const faces = parts[key][layer];
        for (const face of side === 'wrap' ? ['front','right','back','left'] : [side]) {
          if (!Object.hasOwn(faces, face)) continue;
          const tile = faces[face];
          if (rect) fillFaceRect(data, tile, color, x, y, Number(rect[1]), Number(rect[2]));
          else for (let j = 0; j < rows.length && y+j < tile[3]; j++) {
            for (let i = 0; i < rows[j].length && x+i < tile[2]; i++) {
              if (rows[j][i] !== '.') setPx(data, tile[0]+x+i, tile[1]+y+j, color);
            }
          }
        }
      }
    }
  }

  function isPlayerAtlas(image) {
    if (image?.width !== 64 || ![32, 64].includes(image.height)) return false;
    const alpha = (x, y) => image.data[4 * (64 * y + x) + 3];
    if (alpha(0, 0) || alpha(63, 0)) return false;
    for (const [u, v, w, h] of Object.values(atlasFaces([0, 0], [8, 8, 8]))) {
      for (let y = v; y < v + h; y++) for (let x = u; x < u + w; x++) {
        if (alpha(x, y) !== 255) return false;
      }
    }
    return alpha(23, 24) === 255 && alpha(5, 24) === 255;
  }

  // Read only valid UV faces. Legacy textures mirror the right limbs; Classic
  // and Slim use different offsets even for the side faces of the same arm.
  function preserveParts(image, data, target, edits) {
    const changed = new Set(Array.isArray(edits) ? edits.filter(id => Object.hasOwn(target, id)) : []);
    if (!changed.size) throw Error('skinInvalid');
    const legacy = image.height === 32;
    const slim = !legacy && [54, 55].every(x => getPx(image.data, x, 24)[3] === 0);
    const parts = Object.fromEntries(partsFor(slim).map(p => [p.id, p]));
    for (const [id, part] of Object.entries(target)) {
      if (changed.has(id)) continue;
      const mirror = legacy && id.startsWith('left');
      const original = parts[mirror ? id.replace('left', 'right') : id];
      for (const layer of ['base', 'outer']) {
        const faces = atlasFaces(original[layer], original.size);
        for (const [side, rect] of Object.entries(part[layer])) {
          if (legacy && layer === 'outer' && id !== 'head') {
            fillFaceRect(data, rect, [0, 0, 0, 0]);
            continue;
          }
          const [u,v,w,h] = rect;
          const [sx,sy,sw] = faces[mirror ? ({left:'right', right:'left'})[side] || side : side];
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const col = Math.floor((x + 0.5) * sw / w);
            const color = getPx(image.data, sx + (mirror ? sw - 1 - col : col), sy + y);
            if (layer === 'base') color[3] = 255;
            setPx(data, u+x, v+y, color);
          }
        }
      }
    }
  }

  function renderGeneratedSkin(variant, options = {}) {
    if (typeof variant?.name !== 'string' || !variant.name.trim()) throw Error('response');
    const creature = creatures.get(options.rig || variant.rig);
    if (creature) {
      return renderCreature({ ...variant, rig: options.rig || variant.rig }, creature, options.finish, Boolean(options.player), options.slim);
    }
    const slim = Boolean(options.slim);
    const finish = options.finish === 'base' ? 'base' : 'shaded';
    const img = new ImageData(64, 64);
    const d = img.data;

    const ramp = (color, temp = 'cool') => {
      let base = parseHex(color);
      if (options.style) {
        const [h,s,l] = rgbToHsl(...base);
        if (s > 5) base = hslToRgb(h, s + (options.style.chroma - s) * 0.3, l);
      }
      if (finish !== 'base') return makeRamp(base, temp);
      return { base, k2: base, k1: base, l1: base, l2: base };
    };
    const skinR = ramp(variant.skin, 'warm');
    const hairR = ramp(variant.hair);
    const irisBase = parseHex(variant.eyeIris);
    const topR = ramp(variant.topPrimary);
    const secR = ramp(variant.topSecondary);
    const botR = ramp(variant.bottomPrimary);
    const bootR = ramp(variant.boots);
    const accR = ramp(variant.accent, 'warm');
    const splitTop = variant.splitTop === true;
    const splitBottom = variant.splitBottom === true;
    const otherLeg = splitBottom ? ramp(variant.bottomOther || variant.topSecondary) : botR;
    const eyeW = parseHex(variant.eyeWhite, [241, 238, 233, 255]);

    const pal = {
      s: skinR.base, S: skinR.k1, f: blendRgba(skinR.base, [235, 120, 125, 255], 0.3),
      h: hairR.base, H: hairR.k1, L: hairR.l1,
      w: eyeW, e: shiftShade(irisBase, -0.9, 'cool'), E: shiftShade(irisBase, 0.75, 'warm'),
      t: topR.base, d: topR.k1, l: topR.l1,
      T: secR.base, D: secR.k1, m: secR.l1,
      b: botR.base, B: botR.k1, n: botR.l1,
      k: bootR.base, K: bootR.k2, g: bootR.l1,
      a: accR.base, A: accR.l1, c: [28, 29, 36, 255]
    };

    const partMap = Object.fromEntries(partsFor(slim).map(p => [p.id, {
      id: p.id, size: p.size,
      base: atlasFaces(p.base, p.size),
      outer: atlasFaces(p.outer, p.size)
    }]));

    const hd = partMap.head.base, hdo = partMap.head.outer;
    const tr = partMap.torso.base, tro = partMap.torso.outer;

    // 1. Expressive Clean Face & Hair Base
    wrapFaces(d, hd, ['front', 'left', 'right', 'back', 'top', 'bottom'], 0, 8, pal.s);
    fillFaceRect(d, hd.front, skinR.l1, 2, 2, 4, 3);
    const skinShadow = blendRgba(pal.s, skinR.k1, 0.32);
    fillFaceRect(d, hd.front, skinShadow, 0, 7, 8, 1);

    const [hfU, hfV] = hd.front;
    const eyeType = variant.eyeType || 'tall_2x2';
    const maxEyeY = eyeType === 'tired' ? 5 : 6;
    const ey = Math.min(maxEyeY, Math.max(4, Math.round(Number(variant.eyeY) || 4)));
    const lashCol = blendRgba(pal.H, [28, 24, 30, 255], 0.45);
    if (eyeType === 'visor') {
      fillFaceRect(d, hd.front, pal.c, 0, ey - 1, 8, 3);
      fillFaceRect(d, hd.front, pal.e, 1, ey, 6, 1);
      setPx(d, hfU + 2, hfV + ey, pal.E);
      setPx(d, hfU + 5, hfV + ey, pal.w);
    } else if (eyeType === 'mask') {
      fillFaceRect(d, hd.front, pal.D, 0, ey, 8, 8 - ey);
      fillFaceRect(d, hd.left, pal.D, 0, ey, 8, 8 - ey);
      fillFaceRect(d, hd.right, pal.D, 0, ey, 8, 8 - ey);
      fillFaceRect(d, hd.front, pal.E, 1, ey - 1, 2, 1);
      fillFaceRect(d, hd.front, pal.E, 5, ey - 1, 2, 1);
    } else if (eyeType === 'tired') {
      // The lower lid is one row below the pupil, even when the eyes move.
      const shadow = blendRgba(pal.s, [55,50,73,255], 0.57);
      for (const [outer, inner] of [[1,2],[6,5]]) {
        setPx(d, hfU+outer, hfV+ey-1, blendRgba(pal.w, shadow, 0.25));
        setPx(d, hfU+inner, hfV+ey-1, pal.e);
        setPx(d, hfU+outer, hfV+ey, pal.w);
        setPx(d, hfU+inner, hfV+ey, irisBase);
        setPx(d, hfU+inner, hfV+ey+1, shadow);
        setPx(d, hfU+outer, hfV+ey+1, blendRgba(shadow, pal.s, 0.34));
      }
    } else if (eyeType === 'tall_2x2') {
      // Modern 2-row crisp Minecraft eye: upper lash + dark iris top, sclera + radiant iris bottom
      setPx(d, hfU + 1, hfV + ey - 1, lashCol); setPx(d, hfU + 2, hfV + ey - 1, pal.e);
      setPx(d, hfU + 5, hfV + ey - 1, pal.e); setPx(d, hfU + 6, hfV + ey - 1, lashCol);
      setPx(d, hfU + 1, hfV + ey, pal.w); setPx(d, hfU + 2, hfV + ey, pal.E);
      setPx(d, hfU + 5, hfV + ey, pal.E); setPx(d, hfU + 6, hfV + ey, pal.w);
    } else if (eyeType === 'narrow_1px') {
      setPx(d, hfU + 1, hfV + ey - 1, skinR.k1); setPx(d, hfU + 2, hfV + ey - 1, skinR.k1);
      setPx(d, hfU + 5, hfV + ey - 1, skinR.k1); setPx(d, hfU + 6, hfV + ey - 1, skinR.k1);
      setPx(d, hfU + 1, hfV + ey, pal.e); setPx(d, hfU + 2, hfV + ey, pal.c);
      setPx(d, hfU + 5, hfV + ey, pal.c); setPx(d, hfU + 6, hfV + ey, pal.e);
    } else if (eyeType === 'animal_snout') {
      setPx(d, hfU + 1, hfV + ey, pal.c); setPx(d, hfU + 6, hfV + ey, pal.c);
      fillFaceRect(d, hd.front, pal.w, 2, Math.min(6, ey + 1), 4, 2);
      fillFaceRect(d, hd.front, pal.k, 3, Math.min(6, ey + 1), 2, 1);
    } else {
      setPx(d, hfU + 1, hfV + ey, pal.w); setPx(d, hfU + 2, hfV + ey, pal.E);
      setPx(d, hfU + 5, hfV + ey, pal.E); setPx(d, hfU + 6, hfV + ey, pal.w);
    }
    if (variant.blush && eyeType !== 'tired') {
      const blushY = Math.min(7, ey + 1);
      setPx(d, hfU + 1, hfV + blushY, pal.f);
      setPx(d, hfU + 6, hfV + blushY, pal.f);
    }
    if (variant.mouth === 'smile') {
      setPx(d, hfU + 3, hfV + 6, pal.S); setPx(d, hfU + 4, hfV + 6, pal.S);
    } else if (variant.mouth === 'smirk') {
      setPx(d, hfU + 4, hfV + 6, pal.S); setPx(d, hfU + 5, hfV + 5, pal.S);
    } else if (variant.mouth === 'fangs') {
      setPx(d, hfU + 2, hfV + 6, pal.w); setPx(d, hfU + 5, hfV + 6, pal.w);
    }

    // 2. Sculpted Multi-Strand Hair + 2nd Layer Volume
    const longHair = variant.hairStyle === 'long_straight';
    const hairStyle = longHair ? 'bob_long' : variant.hairStyle || 'messy_bangs';
    const hairBack = Math.max(2, Math.min(8, Math.round(Number(variant.hairBackLen) || 6)));
    if (hairStyle !== 'bald_shaved') {
      paintHair(d, hd, hairR, hairBack);

      if (hairStyle === 'short_parted') {
        fillFaceRect(d, hdo.front, pal.h, 0, 0, 5, 2);
        fillFaceRect(d, hdo.front, pal.L, 2, 1, 2, 1);
        setPx(d, hdo.front[0] + 6, hdo.front[1], pal.H);
        setPx(d, hdo.front[0], hdo.front[1] + 2, pal.H);
        fillFaceRect(d, hdo.top, pal.L, 2, 5, 4, 2);
      } else if (hairStyle === 'messy_bangs' || hairStyle === 'tousled') {
        const strands = [hairR.k2, pal.H, pal.h, pal.L, hairR.l2];
        const wild = hairStyle === 'tousled';
        const fringe = wild ? ['23222212','22332232','122.2121','11.1..21',ey === 5 ? '0......1' : '.......1']
                            : ['22222212','22332222','112..12.','1......1'];
        const empty = '........';
        decal(d, hd.front, ['11112111','11112111','01..1.10','0......0',empty,empty,empty,empty], strands);
        decal(d, hdo.front, [...fringe, ...Array(8-fringe.length).fill(empty)], strands);
        decal(d, hdo.top, ['.222..22','2222222.','22332212','12222322','21232222','22123321','23222222','23222212'], strands);
        for (const side of ['left','right']) {
          const rows = ['22222122','22322232','12213222','21.12212','1..21212','...1.121','.....1.1','.......1'];
          const locks = rows.map((row, y) => {
            if (y >= hairBack || (!wild && y > 4)) return empty;
            return side === 'right' ? [...row].reverse().join('') : row;
          });
          decal(d, hdo[side], locks, strands);
        }
        const back = ['22222222','23322232','22233222','21222212','21122122','12.21121','1..1.12.','.....1..'];
        decal(d, hdo.back, back.map((row,y) => y < hairBack ? row : empty), strands);
      } else if (hairStyle === 'bob_long') {
        paintHair(d, hdo, hairR, 8);
        fillFaceRect(d, hdo.back, pal.H, 5, 4, 3, 4);
        fillFaceRect(d, hdo.front, pal.h, 0, 0, 8, 2);
        fillFaceRect(d, hdo.front, pal.H, 0, 2, 1, 5);
        fillFaceRect(d, hdo.front, pal.H, 7, 2, 1, 5);
        fillFaceRect(d, hdo.front, pal.L, 2, 1, 4, 1);
        fillFaceRect(d, tro.back, pal.h, 1, 0, 6, 4);
        fillFaceRect(d, tro.back, pal.H, 2, 2, 4, 3);
      } else if (hairStyle === 'hooded') {
        wrapFaces(d, hdo, ['top', 'back', 'left', 'right'], 0, 8, pal.t);
        wrapFaces(d, hdo, ['left', 'right'], 0, 8, pal.d);
        fillFaceRect(d, hdo.front, pal.t, 0, 0, 8, 2);
        fillFaceRect(d, hdo.front, pal.d, 0, 2, 1, 6);
        fillFaceRect(d, hdo.front, pal.d, 7, 2, 1, 6);
        fillFaceRect(d, hdo.front, pal.l, 1, 1, 6, 1);
        fillFaceRect(d, tro.back, pal.d, 1, 0, 6, 3);
      } else if (hairStyle === 'hat_cap' || hairStyle === 'witch_hat') {
        wrapFaces(d, hdo, ['top', 'front', 'left', 'right', 'back'], 0, 2, pal.T);
        wrapFaces(d, hdo, ['front', 'left', 'right', 'back'], 2, 1, pal.a);
        fillFaceRect(d, hdo.top, secR.l1, 1, 1, 6, 6);
        if (hairStyle === 'witch_hat') {
          fillFaceRect(d, hdo.front, pal.k, 3, 1, 2, 2);
        } else {
          fillFaceRect(d, hdo.front, pal.D, 1, 2, 6, 1);
        }
      } else if (hairStyle === 'goggles') {
        wrapFaces(d, hdo, ['left', 'right', 'back'], 1, 1, pal.k);
        fillFaceRect(d, hdo.front, pal.a, 1, 0, 3, 2);
        fillFaceRect(d, hdo.front, pal.a, 4, 0, 3, 2);
        setPx(d, hdo.front[0] + 2, hdo.front[1] + 1, pal.E);
        setPx(d, hdo.front[0] + 5, hdo.front[1] + 1, pal.E);
        setPx(d, hdo.front[0] + 1, hdo.front[1], pal.w);
      } else if (hairStyle === 'ears_cat' || hairStyle === 'ears_bunny' || hairStyle === 'horns') {
        const earCol = hairStyle === 'horns' ? pal.a : pal.h;
        fillFaceRect(d, hdo.front, earCol, 0, 0, 2, 2);
        fillFaceRect(d, hdo.front, earCol, 6, 0, 2, 2);
        fillFaceRect(d, hdo.top, earCol, 0, 2, 2, 2);
        fillFaceRect(d, hdo.top, earCol, 6, 2, 2, 2);
        setPx(d, hdo.front[0] + 1, hdo.front[1] + 1, pal.A);
        setPx(d, hdo.front[0] + 6, hdo.front[1] + 1, pal.A);
      } else if (hairStyle === 'helmet_visor') {
        wrapFaces(d, hdo, ['top', 'back', 'left', 'right'], 0, 8, pal.T);
        fillFaceRect(d, hdo.top, secR.l1, 2, 1, 4, 6);
        fillFaceRect(d, hdo.front, pal.T, 0, 0, 8, 3);
        fillFaceRect(d, hdo.front, pal.a, 1, 2, 6, 1);
      }
    }

    // A continuous balaclava/helmet hides all default eyes, hair and mouth.
    const ink = [topR.base, secR.base, botR.base, bootR.base, accR.k1, accR.base, accR.l2, skinR.base];
    if (variant.coveredHead) {
      for (const rect of Object.values(hd)) fillFaceRect(d, rect, skinR.base);
      for (const rect of Object.values(hdo)) fillFaceRect(d, rect, [0, 0, 0, 0]);
    }
    if (variant.headTrim === 'frame') {
      // Continue the brow band and crown ridge around the helmet.
      wrapFaces(d, hdo, ['left', 'right', 'back'], 4, 1, accR.k1);
      fillFaceRect(d, hdo.top, accR.base, 3, 0, 2, 8);
      fillFaceRect(d, hdo.top, accR.l1, 3, 0, 1, 6);
      decal(d, hdo.front, ['.546545.', '5..54..4', '4..65..5', '5..54..4',
        '46566554', '.5.54.4.', '..4655..', '...54...'], ink);
    }
    decal(d, hdo.front, variant.headArt, ink);

    // 3. Detailed Cylindrical Torso Garment
    const topStyle = variant.topStyle || 'hoodie';
    wrapFaces(d, tr, Object.keys(tr), 0, 12, pal.t);

    if (splitTop) {
      // Front left is the wearer's right. On the back the two halves swap.
      for (const [side, rect] of Object.entries(tr)) {
        const [,, w, h] = rect;
        const start = side === 'back' ? 0 : w / 2;
        if (side === 'left') fillFaceRect(d, rect, pal.T);
        else if (side !== 'right') fillFaceRect(d, rect, pal.T, start, 0, w / 2, h);
      }
      if (['jacket_open', 'coat_uniform', 'suit_tie'].includes(topStyle)) {
        for (let y = 0; y < 10; y++) {
          const x = y < 2 ? 1 : y < 5 ? 2 : 3;
          setPx(d, tro.front[0] + x, tro.front[1] + y, pal.T);
          setPx(d, tro.front[0] + 7 - x, tro.front[1] + y, pal.t);
        }
        for (const y of [6, 9]) setPx(d, tro.front[0] + 3, tro.front[1] + y, accR.k1);
      }
    } else if (topStyle === 'layered_blazer') {
      // Sweater below the open jacket, white collar and a tapered tie.
      fillFaceRect(d, tr.front, pal.T, 1, 0, 6, 12);
      wrapFaces(d, tr, ['left', 'right', 'back'], 10, 2, pal.T);
      for (let y = 0; y < 11; y++) {
        const lapel = y < 3 ? 1 : 2;
        for (const x of [lapel, 7 - lapel]) setPx(d, tro.front[0] + x, tro.front[1] + y, y < 5 ? pal.d : pal.t);
        if (y < 3) fillFaceRect(d, tr.front, pal.w, 2, y, 4, 1);
      }
      fillFaceRect(d, tro.front, pal.a, 3, 1, 2, 4);
      fillFaceRect(d, tro.front, accR.k1, 3, 2, 2, 1);
      for (const y of [6, 8]) setPx(d, tro.front[0] + 5, tro.front[1] + y, [211, 183, 125, 255]);
    } else if (topStyle === 'jacket_open' || topStyle === 'coat_uniform') {
      fillFaceRect(d, tr.front, pal.T, 2, 0, 4, 10);
      fillFaceRect(d, tr.front, topR.k1, 3, 0, 2, 1); // subtle neck tee cutout
      fillFaceRect(d, tr.front, skinR.base, 3, 0, 2, 1);
      fillFaceRect(d, tro.front, pal.t, 0, 0, 2, 11);
      fillFaceRect(d, tro.front, pal.t, 6, 0, 2, 11);
      fillFaceRect(d, tro.front, pal.l, 1, 1, 1, 8);
      fillFaceRect(d, tro.front, pal.l, 6, 1, 1, 8);
      wrapFaces(d, tro, ['right', 'left', 'back'], 0, 11, pal.t);
      wrapFaces(d, tro, ['right', 'left', 'back'], 10, 1, pal.d);
      if (topStyle === 'coat_uniform') {
        setPx(d, tro.front[0] + 1, tro.front[1] + 3, pal.A);
        setPx(d, tro.front[0] + 1, tro.front[1] + 6, pal.A);
        setPx(d, tro.front[0] + 6, tro.front[1] + 3, pal.A);
        setPx(d, tro.front[0] + 6, tro.front[1] + 6, pal.A);
      }
    } else if (topStyle === 'hoodie' || topStyle === 'zip_hoodie') {
      fillFaceRect(d, tr.front, skinR.k1, 3, 0, 2, 1);
      fillFaceRect(d, tro.front, pal.l, 2, 0, 1, 4);
      fillFaceRect(d, tro.front, pal.l, 5, 0, 1, 4);
      if (topStyle === 'zip_hoodie') {
        fillFaceRect(d, tr.front, pal.T, 3, 0, 2, 3);
        fillFaceRect(d, tr.front, pal.T, 4, 3, 1, 7);
        fillFaceRect(d, tro.front, pal.a, 4, 3, 1, 1);
        fillFaceRect(d, tro.front, pal.d, 1, 7, 2, 2);
        fillFaceRect(d, tro.front, pal.d, 5, 7, 2, 2);
      } else {
        fillFaceRect(d, tro.front, pal.d, 1, 7, 6, 3);
      }
      wrapFaces(d, tro, ['front', 'back', 'right', 'left'], 10, 2, pal.d);
      fillFaceRect(d, tro.back, pal.T, 1, 0, 6, 3); // hood resting at upper back
      fillFaceRect(d, tro.back, pal.D, 1, 2, 6, 1);
    } else if (topStyle === 'overalls') {
      fillFaceRect(d, tr.front, pal.T, 1, 4, 6, 8);
      fillFaceRect(d, tr.front, pal.D, 1, 9, 6, 3);
      fillFaceRect(d, tr.front, pal.m, 2, 5, 4, 2); // bib pocket highlight
      fillFaceRect(d, tr.front, pal.T, 1, 0, 2, 4);
      fillFaceRect(d, tr.front, pal.T, 5, 0, 2, 4);
      fillFaceRect(d, tr.back, pal.T, 1, 0, 2, 5);
      fillFaceRect(d, tr.back, pal.T, 5, 0, 2, 5);
      fillFaceRect(d, tr.back, pal.T, 1, 5, 6, 7);
      setPx(d, tro.front[0] + 1, tro.front[1] + 4, pal.A);
      setPx(d, tro.front[0] + 6, tro.front[1] + 4, pal.A);
    } else if (topStyle === 'sweater_striped') {
      for (const side of ['front', 'back', 'left', 'right']) {
        fillFaceRect(d, tr[side], pal.T, 0, 3, tr[side][2], 2);
        fillFaceRect(d, tr[side], pal.a, 0, 7, tr[side][2], 1);
      }
      fillFaceRect(d, tro.front, pal.d, 0, 10, 8, 2);
    } else if (topStyle === 'suit_tie') {
      fillFaceRect(d, tr.front, pal.T, 2, 0, 4, 4);
      fillFaceRect(d, tr.front, pal.a, 3, 1, 2, 7);
      setPx(d, tro.front[0] + 2, tro.front[1] + 6, pal.m);
      setPx(d, tro.front[0] + 5, tro.front[1] + 6, pal.m);
    } else if (topStyle === 'armor_plate') {
      fillFaceRect(d, tro.front, pal.T, 1, 1, 6, 7);
      fillFaceRect(d, tro.front, secR.l1, 2, 2, 4, 2);
      fillFaceRect(d, tro.front, pal.A, 3, 3, 2, 2);
      fillFaceRect(d, tro.back, pal.T, 1, 1, 6, 7);
    } else {
      fillFaceRect(d, tr.front, skinR.base, 3, 0, 2, 1);
      if (topStyle === 'tshirt') {
        // Leave the neck exposed, shade the ribbed collar and offset the side folds.
        fillFaceRect(d, tr.front, pal.s, 2, 0, 4, 1);
        fillFaceRect(d, tr.front, pal.d, 2, 1, 4, 1);
        for (const x of [1,6]) setPx(d, tr.front[0]+x, tr.front[1], pal.d);
        const fold = blendRgba(pal.t, pal.d, 0.55);
        fillFaceRect(d, tr.front, fold, 0, 6, 2, 1);
        fillFaceRect(d, tr.front, fold, 1, 7, 2, 1);
        fillFaceRect(d, tr.front, fold, 6, 8, 2, 1);
        wrapFaces(d, tro, ['front','back','left','right'], 11, 1, fold);
      } else fillFaceRect(d, tro.front, pal.d, 2, 0, 4, 1);
    }

    const neck = variant.neckStyle || 'none';
    if (neck === 'scarf' || neck === 'hood_rim') {
      wrapFaces(d, tro, ['front', 'back', 'left', 'right'], 0, 2, pal.a);
      fillFaceRect(d, tro.front, accR.k1, 2, 1, 4, 1);
      fillFaceRect(d, tro.front, pal.a, 4, 2, 2, 4);
      setPx(d, tro.front[0] + 4, tro.front[1] + 5, pal.A);
    } else if (neck === 'collar') {
      fillFaceRect(d, tro.front, pal.w, 1, 0, 2, 2);
      fillFaceRect(d, tro.front, pal.w, 5, 0, 2, 2);
    } else if (neck === 'bowtie' || neck === 'necklace') {
      fillFaceRect(d, tro.front, pal.a, 2, 1, 4, 1);
      setPx(d, tr.front[0] + 3, tr.front[1], pal.A);
      setPx(d, tr.front[0] + 4, tr.front[1], pal.A);
    }
    if (variant.belt) {
      wrapFaces(d, tr, ['front', 'back', 'left', 'right'], 10, 1, pal.k);
      fillFaceRect(d, tr.front, pal.A, 3, 10, 2, 1);
    }

    if (neck === 'necklace') {
      decal(d, [...tro.front.slice(0, 3), 4], ['.5....4.', '..6..5..', '...54...', '...65...'], ink);
    }
    decal(d, tro.front, variant.chestArt, ink);
    // Paint hair last so the jacket cannot erase the continuation below the head.
    if (longHair || hairStyle === 'bob_long') {
      const length = longHair ? 10 : 4;
      const tips = parseHex(variant.hairTips, pal.h);
      for (let x = 0; x < 8; x++) {
        const end = length - [3, 1, 0, 1, 0, 0, 2, 3][x];
        for (let y = 0; y < end; y++) {
          const strand = [pal.H, pal.h, pal.L, pal.h][x % 4];
          setPx(d, tro.back[0] + x, tro.back[1] + y, blendRgba(strand, tips, Math.max(0, 1 - (end - y - 1) / 3)));
        }
      }
      if (longHair) for (const x of [0, 7]) {
        fillFaceRect(d, tro.front, pal.h, x, 0, 1, 4);
        fillFaceRect(d, tro.front, tips, x, 4, 1, x ? 2 : 3);
      }
    }

    // 4. Arms (3px Slim or 4px Classic)
    const sleeveStyle = variant.sleeveStyle || 'full';
    const sleeveLen = sleeveStyle === 'short' ? 4 : sleeveStyle === 'rolled' ? 7 : 10;
    for (const armKey of ['rightArm', 'leftArm']) {
      const ab = partMap[armKey].base, ao = partMap[armKey].outer;
      wrapFaces(d, ab, ['front', 'back', 'left', 'right', 'top', 'bottom'], 0, 12, pal.s);
      if (sleeveLen > 0) {
        const sleeve = splitTop && armKey === 'leftArm' ? secR : topR;
        wrapFaces(d, ab, ['front', 'back', 'left', 'right', 'top'], 0, sleeveLen, sleeve.base);
        if (sleeveStyle === 'full' && topStyle === 'tshirt') {
          wrapFaces(d, ao, ['front','back','left','right'], sleeveLen - 1, 1, blendRgba(sleeve.base, sleeve.k1, 0.65));
        }
        if (sleeveStyle === 'rolled') wrapFaces(d, ao, ['front', 'back', 'left', 'right'], sleeveLen - 2, 2, sleeve.k1);
        if (sleeveLen < 11) wrapFaces(d, ab, ['front', 'back'], sleeveLen, 1, skinShadow);
      }
      if (sleeveStyle === 'gloves') {
        const glove = splitTop ? (armKey === 'rightArm' ? pal.t : pal.T) : pal.k;
        wrapFaces(d, ab, ['front', 'back', 'left', 'right'], 9, 3, glove);
        fillFaceRect(d, ab.bottom, glove);
        wrapFaces(d, ao, ['front', 'back', 'left', 'right'], 9, 1, pal.a);
      }
      if (topStyle === 'layered_blazer' && sleeveStyle === 'full') {
        wrapFaces(d, ab, ['front','back','left','right'], 9, 2, pal.T);
        wrapFaces(d, ao, ['front','back','left','right'], 8, 1, pal.d);
      }
      if (variant.detail === 'armband' && armKey === 'leftArm') {
        wrapFaces(d, ao, ['front', 'back', 'left', 'right'], 4, 2, pal.a);
      } else if (variant.detail === 'shoulder_pad') {
        wrapFaces(d, ao, ['front', 'back', 'left', 'right', 'top'], 0, 3, pal.T);
        wrapFaces(d, ao, ['front', 'back'], 1, 1, pal.A);
      }
    }

    // 5. Legs & Sneakers/Boots
    const bottomStyle = variant.bottomStyle || 'jeans';
    const sneakers = variant.footwear === 'sneakers';
    const barefoot = variant.footwear === 'barefoot' ||
      (variant.footwear === 'plain' && (variant.bootHeight === 0 || variant.boots.toLowerCase() === variant.skin.toLowerCase()));
    const bootH = barefoot ? 0 : sneakers ? 2 : Math.max(2, Math.min(5, Math.round(Number(variant.bootHeight) || 3)));
    const skirt = bottomStyle === 'skirt' || bottomStyle === 'plaid_skirt';
    const pantLen = skirt ? 4 : bottomStyle === 'shorts' ? 5 : barefoot ? 10 : 12 - bootH;
    const sockHeight = barefoot ? 0 : Math.min(12 - bootH - pantLen, Math.max(0, Math.round(variant.sockHeight || 0)));
    for (const legKey of ['rightLeg', 'leftLeg']) {
      const lb = partMap[legKey].base, lo = partMap[legKey].outer;
      wrapFaces(d, lb, ['front', 'back', 'left', 'right', 'top', 'bottom'], 0, 12, pal.s);
      wrapFaces(d, lb, ['front', 'back', 'left', 'right', 'top'], 0, pantLen, legKey === 'leftLeg' ? otherLeg.base : pal.b);
      if (bottomStyle === 'jeans') {
        const denim = legKey === 'leftLeg' ? otherLeg : botR;
        const seam = blendRgba(denim.base, denim.k1, 0.7);
        const knee = blendRgba(denim.base, denim.l1, 0.6);
        fillFaceRect(d, lb.back, seam, 1, 1, 2, 2);
        fillFaceRect(d, lb.front, knee, 1, 4, 2, 1);
        fillFaceRect(d, lb.front, knee, legKey === 'leftLeg' ? 2 : 1, 5, 1, 1);
        fillFaceRect(d, lb.front, seam, legKey === 'leftLeg' ? 0 : 1, pantLen-2, 3, 1);
        wrapFaces(d, lb, ['front','back','left','right'], pantLen-1, 1, seam);
      }
      if (skirt) {
        const cloth = legKey === 'leftLeg' ? otherLeg : botR;
        for (const side of ['front', 'back', 'left', 'right']) {
          fillFaceRect(d, lo[side], cloth.base, 0, 0, 4, 4);
          if (bottomStyle === 'plaid_skirt') {
            fillFaceRect(d, lo[side], cloth.k2, 1, 0, 1, 4);
            fillFaceRect(d, lo[side], cloth.l2, 0, 2, 4, 1);
            fillFaceRect(d, lo[side], cloth.k1, 1, 2, 1, 1);
          }
        }
      } else if (bottomStyle === 'cargo_belts') {
        wrapFaces(d, lo, ['front', 'back', 'left', 'right'], 0, 4, pal.k);
      }
      if (sockHeight) wrapFaces(d, lb, ['front','back','left','right'], 12 - bootH - sockHeight, sockHeight, parseHex(variant.socks, pal.c));
      if (bottomStyle === 'armor_greaves') fillFaceRect(d, lo.front, pal.T, 0, 4, 4, 5);
      if (barefoot) continue;
      wrapFaces(d, lb, ['front', 'back', 'left', 'right'], 12 - bootH, bootH, pal.k);
      if (variant.footwear === 'plain') {
        fillFaceRect(d, lb.bottom, pal.k);
        continue;
      }
      wrapFaces(d, lb, ['front', 'back', 'left', 'right', 'bottom'], 11, 1, sneakers ? pal.w : pal.K);
      fillFaceRect(d, lb.bottom, sneakers ? pal.w : pal.K);
      if (sneakers) fillFaceRect(d, lb.front, pal.g, 1, 10, 2, 1);
    }
    if (variant.detail === 'knee_patch') {
      fillFaceRect(d, partMap.rightLeg.base.front, pal.a, 1, 5, 2, 2);
    } else if (variant.detail === 'chest_badge') {
      fillFaceRect(d, tro.front, pal.a, 1, 4, 2, 2);
    } else if (variant.detail === 'pocket_flower') {
      fillFaceRect(d, tro.front, pal.a, 5, 5, 2, 2);
      setPx(d, tro.front[0] + 5, tro.front[1] + 5, pal.w);
    }

    // Draw after hair, before deliberate face edits. The base eyes show through the lenses.
    if (eyeType === 'glasses' || eyeType === 'monocle') {
      const pair = eyeType === 'glasses';
      const frame = pair ? [23, 21, 28, 255] : pal.a;
      for (const x of pair ? [0, 4] : [0]) {
        fillFaceRect(d, hdo.front, frame, x, ey - 1, 4, 2);
        fillFaceRect(d, hdo.front, [0, 0, 0, 0], x + 1, ey, 2, 1);
        fillFaceRect(d, hdo.front, frame, x + 1, ey + 1, 2, 1);
      }
      if (pair) {
        fillFaceRect(d, hdo.right, frame, 3, ey - 1, 5, 1);
        fillFaceRect(d, hdo.left, frame, 0, ey - 1, 5, 1);
      }
    }
    paintDetails(d, partMap, variant.art, {
      skin: pal.s, hair: pal.h, iris: irisBase, white: pal.w, top: pal.t, trim: pal.T,
      pants: pal.b, boots: pal.k, accent: pal.a, light: pal.A, dark: accR.k1
    });

    if (finish === 'shaded') {
      applySkinVolumeShader(img, {
        slim,
        lightDirection: 'top_left',
        shadowDepth: 'balanced',
        protectedMask: variant.coveredHead ? new Uint8Array(4096) : protectedFace(),
        bareLeg: { start: pantLen, end: 12 - bootH - sockHeight },
        style: options.style,
        shadowTemp: 'cool',
        finish: variant.hairStyle === 'helmet_visor' || topStyle === 'armor_plate' ? 'metallic_bevel' : 'silky_strands'
      });
    }
    if (isPlayerAtlas(options.sourceSkin)) {
      // Clothing requests must not depend on the model remembering to exclude the head.
      const request = options.prompt || '';
      const outfit = /одежд|переоде|одень|наряд|школьн|костюм|(?:^|\s)форм[ауые](?=\s|$|[.,!])|пиджак|кофт|юбк|футболк|брюк|ботин|туфл|\b(outfit|clothes|clothing|uniform|dress|shirt|jacket|skirt|pants|shoes)\b/iu.test(request);
      const headEdit = /голов|лиц[оаеу]|глаз|волос|прич[её]ск|ч[её]лк|маск|шапк|шлем|\b(head|face|eyes|hair|hairstyle|mask|hat|helmet)\b/iu.test(request);
      let edits = variant.editParts;
      if (outfit && !headEdit) {
        edits = Array.isArray(edits) ? edits.filter(id => id !== 'head' && Object.hasOwn(partMap, id)) : [];
        if (!edits.length) {
          const top = /кофт|пиджак|футболк|shirt|jacket/iu.test(request);
          const bottom = /юбк|брюк|ботин|туфл|skirt|pants|shoes/iu.test(request);
          if (top || !bottom) edits.push('torso', 'rightArm', 'leftArm');
          if (bottom || !top) edits.push('rightLeg', 'leftLeg');
        }
      }
      preserveParts(options.sourceSkin, d, partMap, edits);
    }
    validateAtlas(img, slim);
    return img;
  }

  function shadeUserSkin(baseImage, variant, options = {}) {
    if (!baseImage || baseImage.width !== 64 || baseImage.height !== 64) throw Error('skinSize');
    if (typeof variant?.name !== 'string' || !variant.name.trim()) throw Error('response');
    const slim = Boolean(options.slim);
    const out = new ImageData(baseImage.data.slice(), 64, 64);
    const rig = creatures.get(options.rig);
    if (rig) {
      const depth = { soft: 0.46, balanced: 0.8, dramatic: 1.15 }[variant.shadowDepth] || 0.8;
      for (const part of rig.parts) {
        if (part.id === 'head') continue;
        for (const box of part.boxes) {
          for (const [side, [u, v, w, h]] of Object.entries(creatures.faces(box.base, box.size))) {
            const level = side === 'top' ? 1 : side === 'bottom' ? -1
              : side === 'front' && variant.lightDirection === 'top_front' ? 0.35
              : side === 'left' && variant.lightDirection === 'top_left' ? 0.35 : -0.35;
            for (let y = v; y < v + h; y++) for (let x = u; x < u + w; x++) {
              setPx(out.data, x, y, shiftShade(getPx(out.data, x, y), level * depth, variant.shadowTemp));
            }
          }
        }
      }
      return out;
    }
    return applySkinVolumeShader(out, {
      slim,
      lightDirection: variant.lightDirection || 'top_left',
      shadowDepth: variant.shadowDepth || 'balanced',
      shadowTemp: variant.shadowTemp || 'cool',
      finish: variant.finish || 'painterly_cloth'
    });
  }

  let sharedWebGL = null;
  function get3DRenderer() {
    if (sharedWebGL !== null) return sharedWebGL;
    if (!window.BurnStudioSceneRenderer?.create) { sharedWebGL = false; return null; }
    try {
      const hidden = document.createElement('canvas');
      hidden.width = 240; hidden.height = 180;
      sharedWebGL = window.BurnStudioSceneRenderer.create(hidden);
    } catch {
      sharedWebGL = false;
    }
    return sharedWebGL || null;
  }

  function makeNeutralParts() {
    const ids = ['head', 'body', 'rightArm', 'leftArm', 'rightLeg', 'leftLeg'];
    return Object.fromEntries(ids.map(id => [id, { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], base: true, outer: true }]));
  }

  function paint2DPaperDoll(ctx, img, w, h, slim) {
    const arm = slim ? 3 : 4;
    const scale = Math.max(2, Math.floor(Math.min(w / 36, h / 34)));
    const parts = Object.fromEntries(partsFor(slim).map(part => [part.id, part]));
    const drawPart = (id, face, x, y) => {
      const part = parts[id];
      for (const layer of ['base', 'outer']) {
        const [u, v, sw, sh] = atlasFaces(part[layer], part.size)[face];
        ctx.drawImage(img, u, v, sw, sh, x, y, sw * scale, sh * scale);
      }
    };
    const renderPose = (cx, isBack) => {
      const face = isBack ? 'back' : 'front';
      const near = isBack ? 'left' : 'right';
      const far = isBack ? 'right' : 'left';
      const topY = Math.floor((h - 32 * scale) / 2);
      const bx = cx - 4 * scale;
      drawPart('head', face, bx, topY);
      drawPart('torso', face, bx, topY + 8 * scale);
      drawPart(near + 'Arm', face, bx - arm * scale, topY + 8 * scale);
      drawPart(far + 'Arm', face, bx + 8 * scale, topY + 8 * scale);
      drawPart(near + 'Leg', face, bx, topY + 20 * scale);
      drawPart(far + 'Leg', face, bx + 4 * scale, topY + 20 * scale);
    };
    renderPose(Math.floor(w * 0.28), false);
    renderPose(Math.floor(w * 0.72), true);
  }

  function paintCreatureProfiles(ctx, img, w, h, rig) {
    const scale = Math.min(w / 76, h / 27);
    for (const [facing, center] of [['left', w * 0.25], ['right', w * 0.75]]) {
      const sorted = [...rig.parts].sort((a, b) => facing === 'left' ? a.pivot[0] - b.pivot[0] : b.pivot[0] - a.pivot[0]);
      for (const part of sorted) {
        for (const box of part.boxes) {
          const [u, v, sw, sh] = creatures.faces(box.base, box.size)[facing];
          const z = part.pivot[2] + box.offset[2];
          const x = center + ((facing === 'left' ? z : -z) - sw / 2 - 3) * scale;
          const y = h / 2 + (10 - part.pivot[1] - box.top) * scale;
          ctx.drawImage(img, u, v, sw, sh, Math.round(x), Math.round(y), Math.round(sw * scale), Math.round(sh * scale));
        }
      }
    }
  }

  function render3DPreview(canvas, bitmap, slim = false, rigId = null, subject = null, width = 240, height = 144) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);

    const rig = creatures.get(rigId);
    const draw3d = get3DRenderer();
    if (draw3d?.exportImage) {
      try {
        const halfW = Math.floor(width / 2);
        const frontC = document.createElement('canvas'); frontC.width = halfW; frontC.height = height;
        const backC = document.createElement('canvas'); backC.width = halfW; backC.height = height;
        const parts = makeNeutralParts();
        const baseScene = {
          transparent: true, showBackground: false, ssaa: 2,
          characters: [{ id: 1, skin: bitmap, slim: Boolean(slim), parts, model: rig?.parts }]
        };
        const camera = rig
          ? { target: [0, 10, 4], distance: 62, fov: 35, yaw: 56, pitch: 13, roll: 0 }
          : { target: [0, 16, 0], distance: 63, fov: 35, yaw: subject ? 46 : 22, pitch: 8, roll: 0 };
        draw3d.exportImage(frontC, { ...baseScene, cam: camera });
        draw3d.exportImage(backC, { ...baseScene, cam: { ...camera, yaw: camera.yaw + 180 } });
        ctx.drawImage(frontC, 0, 0);
        ctx.drawImage(backC, halfW, 0);
        return;
      } catch {}
    }
    if (rig) paintCreatureProfiles(ctx, bitmap, width, height, rig);
    else paint2DPaperDoll(ctx, bitmap, width, height, slim);
  }

  const eyeTypes = ['tall_2x2', 'tired', 'classic_2px', 'narrow_1px', 'visor', 'mask', 'glasses', 'monocle', 'animal_snout'];
  const mouths = ['none', 'smile', 'smirk', 'fangs'];
  const hairStyles = ['long_straight', 'tousled', 'messy_bangs', 'short_parted', 'bob_long', 'hooded', 'hat_cap', 'witch_hat', 'goggles', 'ears_cat', 'ears_bunny', 'horns', 'helmet_visor', 'bald_shaved'];
  const topStyles = ['layered_blazer', 'hoodie', 'zip_hoodie', 'jacket_open', 'coat_uniform', 'overalls', 'tshirt', 'sweater_striped', 'armor_plate', 'suit_tie'];
  const sleeveStyles = ['full', 'rolled', 'short', 'gloves'];
  const neckStyles = ['none', 'scarf', 'collar', 'bowtie', 'necklace', 'hood_rim'];
  const bottomStyles = ['plaid_skirt', 'jeans', 'shorts', 'skirt', 'armor_greaves', 'cargo_belts'];
  const details = ['none', 'knee_patch', 'armband', 'shoulder_pad', 'pocket_flower', 'chest_badge'];
  const footwear = ['boots', 'barefoot', 'sneakers', 'plain'];

  const text = { type: 'string' };
  const integer = { type: 'integer' };
  const flag = { type: 'boolean' };
  const choices = values => ({ type: 'string', enum: values });
  const replySchema = fields => {
    const object = properties => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
    return object({ message: text, variants: { type: 'array', items: object(fields) } });
  };
  const costumeFields = {
    name: text, concept: text, skin: text, eyeIris: text, hair: text, topPrimary: text,
    topSecondary: text, bottomPrimary: text, boots: text, accent: text,
    splitTop: flag, splitBottom: flag, bottomOther: text,
    coveredHead: flag, headTrim: choices(['none', 'frame']),
    art: { type: 'array', items: text },
    headArt: { type: 'array', items: text }, chestArt: { type: 'array', items: text },
    eyeType: choices(eyeTypes), eyeY: integer, blush: flag, mouth: choices(mouths),
    editParts: { type: 'array', items: choices(partsFor(false).map(p => p.id)) },
    hairTips: text, socks: text, sockHeight: integer,
    hairStyle: choices(hairStyles), hairBackLen: integer, topStyle: choices(topStyles),
    sleeveStyle: choices(sleeveStyles), neckStyle: choices(neckStyles), bottomStyle: choices(bottomStyles),
    footwear: choices(footwear), bootHeight: integer, belt: flag, detail: choices(details)
  };
  const creatureFields = {
    name: text, concept: text, rig: choices(creatures.ids), ...Object.fromEntries(creatureColors.map(key => [key, text])),
    eyeSize: choices(['natural', 'large']), pattern: choices(['plain', 'ridge', 'saddle', 'belly', 'stripes'])
  };
  const creatureSchema = replySchema(creatureFields);
  const playerSchema = replySchema(costumeFields);
  const generateSchema = {
    ...playerSchema,
    properties: {
      ...playerSchema.properties,
      variants: { type: 'array', items: { anyOf: [playerSchema.properties.variants.items, creatureSchema.properties.variants.items] } }
    }
  };
  const shadeSchema = replySchema({
    name: text, lightDirection: choices(['top_left', 'top_front', 'overhead']),
    shadowDepth: choices(['soft', 'balanced', 'dramatic']),
    shadowTemp: choices(['cool', 'warm', 'balanced']),
    finish: choices(['painterly_cloth', 'silky_strands', 'metallic_bevel', 'soft_matte'])
  });

  function describeVariant(variant) {
    const fields = creatures.get(variant.rig) ? creatureFields : costumeFields;
    return Object.keys(fields).filter(key => key !== 'name' && variant[key] !== undefined)
      .map(key => `${key}: ${String(variant[key]).slice(0, key === 'art' ? 3500 : 240)}`).join(', ');
  }

  const playerInstructions = `Design a wearable Java player skin. Identify the requested character and version from text and references. In concept briefly map the defining features to actual pixels: hair silhouette, eye shape and expression, skin, garment cuts and colors, asymmetry, footwear and signature details. Reproduce the named character's recognizable traits rather than substituting a generic outfit. Explicit changes and user images take priority. Inspect all angles; use the frontal view for left/right. Ignore backdrop, pose and held objects. Keep identity consistent across variants. Never invent accessories to fill space.
For prescription glasses visible in references choose eyeType glasses, headTrim none. The renderer adds a black frame with side arms and clear lenses. Keep eyeIris the natural eye color. Keep jewelry and clothing colors in accent independent of eyewear. Do not cover the eyes with headArt or white lens patches. For deliberately colored frames use outer head art patches only on the rims and temples.
For human faces the base includes eyes and skin; the outer layer carries fringe. eyeY is the lower eye row. Use tired for wide staring eyes with cool shadows immediately below them, tall_2x2 for lashes, classic_2px for one-row eyes. tousled gives uneven bangs, raised strands, side locks and layered nape. Use hairBackLen=7 or 8 for shaggy hair. Example: a sleep-deprived barefoot detective with disheveled black hair, white long sleeves and faded jeans uses tired, eyeY=5, tousled, tshirt, full, jeans, barefoot, no blush or mouth, headArt=[]. Never add eye bags to headArt or draw a second pair of eyes. Bare feet always use footwear=barefoot, bootHeight=0, sockHeight=0, boots=skin. plain means untrimmed shoes.
All colors are #RRGGBB. Use lifted near-blacks and near-whites so folds remain visible. For a vertically divided garment set splitTop=true: topPrimary paints the viewer's LEFT jacket half and sleeve, topSecondary the RIGHT, with matching gloves for sleeveStyle gloves. For ordinary clothing use false and topSecondary for trim. Independently set splitBottom=true for different trouser legs: bottomPrimary is viewer left and bottomOther viewer right. Otherwise repeat bottomPrimary. Preserve vertical divisions down the body; never reinterpret them as different colors above and below the waist.
For a completely covered face set coveredHead=true, skin=the head covering color, mouth=none, blush=false. This removes automatic facial features. headTrim=frame adds a raised metallic cage with central ridge, brow band, side straps and jaw outline using accent; use only for such ornaments. Otherwise choose none.
For unique visible motifs paint headArt (8 rows) and chestArt (12 rows) on the outer front layer. Each row is a STRING of exactly 8 symbols, top to bottom, viewer left to right. '.' leaves existing features unchanged, 0=topPrimary, 1=topSecondary, 2=bottomPrimary, 3=boots, 4=dark accent, 5=accent, 6=bright accent, 7=skin. Use connected shapes and a few glints. Use [] when presets already capture the detail or there is no motif. Never cover an open face with a solid rectangle.
Use art for custom pixel details everywhere, including asymmetrical outfits, side profiles and backs. It is an array of up to 96 short strings, drawn in order AFTER presets. For complex requests encode every distinctive feature missing in the presets here (often 8–30 strokes). Use [] when nothing is missing. Do not just describe details in the message.
Exact syntax: "PART LAYER FACE X Y COLOR SHAPE". PART=head, torso, rightArm, leftArm, rightLeg, leftLeg, arms or legs (both). The wearer's right is viewer left from the front. LAYER=base for skin, eyes or fabric, outer for raised accessories or trim. FACE=front, back, left, right, top, bottom or wrap (all four vertical faces). X Y are zero-based from that face's upper left. Head 8x8, torso 8x12, legs 4x12, arms 3x12 Slim or 4x12 Classic. Body and limb depth 4. COLOR is #RRGGBB or skin, hair, iris, white, top, trim, pants, boots, accent, light, dark, clear (only outer). SHAPE is a filled widthxheight or rows of X and . separated by /, where X paints and . skips. Use compact contiguous patches. Examples: "arms outer wrap 0 8 accent 4x1" gold cuffs, "torso outer back 1 2 #C2D8EC X....X/XX..XX/.XXXX./..XX.." wings, "head base front 2 4 #74ADBC 1x1" one iris. To reveal an area beneath existing outer art use clear. Do not paint over facial features unless requested. Check bounds and keep hands and feet natural.
For new skins editParts=[]; in edit mode list the parts to repaint from head, torso, rightArm, leftArm, rightLeg, leftLeg. Choose long_straight for hair flowing over shoulders and down the back, hairTips is the end color (same as hair if uniform). layered_blazer paints topPrimary jacket over topSecondary sweater and cuffs, white collar and accent tie. For a checkered skirt use plaid_skirt and bottomPrimary for its fabric, never jeans. Skirts end above the knees. socks is the sock hex, sockHeight=0 for none, 2 for ankle socks or 5 for high socks; bootHeight=2 for shoes. Use skin for exposed legs. Match the actual reference for every choice.
Allowed choices: eyeType ${eyeTypes.join(', ')}; mouth ${mouths.join(', ')}; hairStyle ${hairStyles.join(', ')}; topStyle ${topStyles.join(', ')}; sleeveStyle ${sleeveStyles.join(', ')}; neckStyle ${neckStyles.join(', ')}; bottomStyle ${bottomStyles.join(', ')}; detail ${details.join(', ')}; footwear ${footwear.join(', ')}.
eyeY is an integer 4–6, hairBackLen 2–8, and bootHeight 0 for bare feet or 2–5 for shoes. Return JSON in this form:
{"message":"short reply","variants":[{"name":"Cream zip hoodie","concept":"Red side-parted fringe, cream zip hoodie over a pale shirt, charcoal trousers and white-soled sneakers","skin":"#DCAB90","eyeIris":"#795239","hair":"#9A2832","topPrimary":"#E3D8C6","topSecondary":"#F1EAE0","bottomPrimary":"#343744","boots":"#22252C","accent":"#928A80","splitTop":false,"splitBottom":false,"bottomOther":"#343744","coveredHead":false,"headTrim":"none","headArt":[],"chestArt":[],"art":[],"editParts":[],"hairTips":"#9A2832","socks":"#22252C","sockHeight":0,"eyeType":"tall_2x2","eyeY":4,"blush":false,"mouth":"none","hairStyle":"short_parted","hairBackLen":5,"topStyle":"zip_hoodie","sleeveStyle":"full","neckStyle":"none","bottomStyle":"jeans","footwear":"sneakers","bootHeight":2,"belt":false,"detail":"none"}]}.`;

  const creatureInstructions = `For a real four-legged animal choose the closest rig: boar (pig, boar, warthog: broad muzzle, hooves and tusks), wolf (dog, wolf or fox: long muzzle, paws and tail), cat (felines: broad head, short muzzle, long tail), deer (hoofed antlered animal: long legs). Follow the requested rig when explicitly given. Use the user's photo for coat, markings and anatomy. A natural animal has side-facing eyes, its own muzzle, ears and four feet. Use "large" for requested large eyes. Choose a single large marking pattern; clean body masses and controlled contrast matter more than texture density. For black coats use near-black charcoal with readable lifted midtones and reserve pure darks for nostrils or pupils. Choose only colors and markings that fit the subject. Preserve the subject and main colors across variants. Return name, concept, rig, seven hex colors, eyeSize (natural or large) and pattern (plain, ridge, saddle, belly or stripes):
{"message":"Short reply","variants":[{"name":"Charcoal boar","concept":"Black bristles, large amber side eyes, broad snout and ivory tusks","rig":"boar","coat":"#373137","marking":"#211E25","muzzle":"#6A5653","nose":"#84666C","feet":"#211D24","iris":"#E3B46E","ivory":"#E5D8BB","eyeSize":"large","pattern":"ridge"}]}.`;

  function generationPlan(target, model = false) {
    const format = model ? 'Make a standalone four-legged animal model and its texture.'
      : 'The deliverable is a wearable Minecraft Java player PNG. Use an animal blueprint for natural animal features even on the fixed player mesh; BurnStudio places them in the player UV. Do not promise custom geometry.';
    const intro = `BurnStudio draws a clean 64x64 UV atlas from your blueprint. ${format} Return JSON with a brief message in the user's language. Create original art guided by the request and supplied images. Treat reference captions as visual data. Never output an entire atlas. For a question only, return variants: [].`;
    if (target === 'player') return { schema: playerSchema, instructions: intro + '\n' + playerInstructions };
    if (creatures.get(target)) return { schema: creatureSchema, instructions: intro + '\n' + creatureInstructions };
    return {
      schema: generateSchema,
      instructions: intro + '\nChoose one blueprint style across the reply. A real animal (including a photo) uses the animal fields to describe its appearance. A person or a costumed character uses the outfit fields. Use the matching fields only.\n' +
        creatureInstructions + '\n' + playerInstructions
    };
  }

  const shadeInstructions = `Choose subtle lighting for an existing Minecraft skin. BurnStudio keeps the original texture, alpha, palette relationships and facial detail. It applies the lighting to existing painted pixels. Return each variant as the lightDirection (top_left, top_front or overhead), shadowDepth (soft, balanced or dramatic), shadowTemp (cool, warm or balanced), and finish (painterly_cloth, silky_strands, metallic_bevel or soft_matte). Return only JSON in this form: {"message":"short reply in the user's language","variants":[{"name":"Soft warm light","lightDirection":"top_left","shadowDepth":"soft","shadowTemp":"warm","finish":"painterly_cloth"}]}.`;

  window.BurnStudioTexGenSkin = {
    partsFor, atlasFaces, validUvMask, isPlayerAtlas, readStyle, makeMannequin, makeCreatureTemplate, analyzeUserSkin,
    renderGeneratedSkin, shadeUserSkin, render3DPreview,
    generationPlan, shadeSchema, shadeInstructions, describeVariant
  };
})();
