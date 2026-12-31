/* Official Minecraft Java 26.4-rc-1 mob models, lazy texture loader (20 batch / max 100 cache), and dynamic WebGL atlas. */
(function () {
  'use strict';

  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const unitScale = [1, 1, 1];
  const zero = [0, 0, 0];
  const defaultTransform = { position: zero, rotation: zero, scale: unitScale, pivot: zero };
  const maxMobs = 128;
  const maxCachedTextures = 100;
  const maxCachedIcons = 100;

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const multiply = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];

  const data = window.BurnStudioMobData || { models: {}, catalog: [] };

  function bakeCube(cubeDef, tw, th, texKey, tr) {
    const [o, d, uv, g = zero, m = 0] = cubeDef;
    const [ox, oy, oz] = o;
    const [dx, dy, dz] = d;
    const [u, v] = uv;
    const [gx, gy, gz] = g;

    let x0 = ox - gx;
    let x1 = ox + dx + gx;
    const y0 = oy - gy;
    const y1 = oy + dy + gy;
    const z0 = oz - gz;
    const z1 = oz + dz + gz;
    const mirror = Boolean(m);
    if (mirror) {
      const tmp = x0;
      x0 = x1;
      x1 = tmp;
    }

    // Mojang Y-down (-Z front) -> BurnStudio Y-up (+Z front) via proper 180deg X rotation: (x, -y, -z)
    const v19 = [x0, -y0, -z0];
    const v20 = [x1, -y0, -z0];
    const v21 = [x1, -y1, -z0];
    const v22 = [x0, -y1, -z0];
    const v23 = [x0, -y0, -z1];
    const v24 = [x1, -y0, -z1];
    const v25 = [x1, -y1, -z1];
    const v26 = [x0, -y1, -z1];

    const uA = u, uB = u + dz, uC = u + dz + dx, uD = uC + dx, uE = uC + dz, uF = uE + dx;
    const vA = v, vB = v + dz, vC = vB + dy;

    const specs = [
      [[v24, v23, v19, v20], [uB, vA, uC, vB], [0, 1, 0]],
      [[v21, v22, v26, v25], [uC, vB, uD, vA], [0, -1, 0]],
      [[v19, v23, v26, v22], [uA, vB, uB, vC], [mirror ? 1 : -1, 0, 0]],
      [[v20, v19, v22, v21], [uB, vB, uC, vC], [0, 0, 1]],
      [[v24, v20, v21, v25], [uC, vB, uE, vC], [mirror ? -1 : 1, 0, 0]],
      [[v23, v24, v25, v26], [uE, vB, uF, vC], [0, 0, -1]]
    ];

    const bounds = [[Math.min(x0, x1), -y1, -z1], [Math.max(x0, x1), -y0, -z0]];
    const faces = [];
    for (const [rawCorners, [u0, v0, u1, v1], normal] of specs) {
      const corners = mirror ? [...rawCorners].reverse() : rawCorners;
      let uvs = [
        [u1 / tw, v0 / th],
        [u0 / tw, v0 / th],
        [u0 / tw, v1 / th],
        [u1 / tw, v1 / th]
      ];
      if (mirror) uvs = uvs.reverse();
      faces.push({ corners, normal, uvs, texKey, bounds, tr: Boolean(tr) });
    }
    return faces;
  }

  function texKeyFor(t) {
    return Array.isArray(t) ? t.join('+') : t;
  }

  function flattenLayer(layerKey, texKey, tr) {
    const model = data.models[layerKey];
    if (!model) return null;
    const [tw, th] = model.t;
    const [rpx, rpy, rpz, rrx, rry, rrz, rsx, rsy, rsz] = model.r.p;
    const parts = [];
    const byId = new Map();
    const usedIds = new Set(['root']);

    function walk(node, parentId, isRoot) {
      const [px, py, pz, rx, ry, rz, sx, sy, sz] = node.p;
      const faces = (node.c || []).flatMap(cb => bakeCube(cb, tw, th, texKey, tr));
      if (!isRoot) {
        let id = node._name === 'root' ? 'base' : node._name;
        while (usedIds.has(id)) id += '_';
        usedIds.add(id);
        const item = {
          id,
          rawName: node._name,
          parent: parentId,
          pivot: [px, py, pz],
          rot: (rx || ry || rz) ? [rx, ry, rz] : null,
          scale: (sx !== 1 || sy !== 1 || sz !== 1) ? [sx, sy, sz] : null,
          faces
        };
        parts.push(item);
        byId.set(item.rawName, item);
        for (const [cname, cnode] of Object.entries(node.ch || {})) {
          walk({ ...cnode, _name: cname }, id, false);
        }
      } else {
        for (const [cname, cnode] of Object.entries(node.ch || {})) {
          walk({ ...cnode, _name: cname }, 'root', false);
        }
      }
    }

    const rootFaces = (model.r.c || []).flatMap(cb => bakeCube(cb, tw, th, texKey, tr));
    for (const [cname, cnode] of Object.entries(model.r.ch || {})) {
      walk({ ...cnode, _name: cname }, 'root', false);
    }

    return {
      rootOffset: [rpx, rpy, rpz],
      rootRot: (rrx || rry || rrz) ? [rrx, rry, rrz] : null,
      rootScale: [rsx, rsy, rsz],
      rootFaces,
      parts,
      byId
    };
  }

  function buildMobEntry(spec) {
    const primaryLayer = spec.layers[0];
    const base = flattenLayer(primaryLayer.m, texKeyFor(primaryLayer.t), primaryLayer.tr);
    if (!base) return null;

    const parts = base.parts.map(p => ({ ...p, faces: [...p.faces] }));
    const byRaw = new Map(parts.map(p => [p.rawName, p]));
    const usedIds = new Set(['root', ...parts.map(p => p.id)]);
    const rootFaces = [...base.rootFaces];

    for (let i = 1; i < spec.layers.length; i++) {
      const layerSpec = spec.layers[i];
      const extra = flattenLayer(layerSpec.m, texKeyFor(layerSpec.t), layerSpec.tr);
      if (!extra) continue;
      rootFaces.push(...extra.rootFaces);
      for (const ep of extra.parts) {
        const target = byRaw.get(ep.rawName);
        if (target) {
          target.faces.push(...ep.faces);
        } else {
          const parentItem = byRaw.get(ep.parent);
          const parentId = parentItem ? parentItem.id : 'root';
          let id = ep.id;
          while (usedIds.has(id)) id += '_';
          usedIds.add(id);
          const added = { ...ep, id, parent: parentId, faces: [...ep.faces] };
          parts.push(added);
          byRaw.set(ep.rawName, added);
        }
      }
    }

    const modelScale = spec.scale || 1;
    return {
      id: spec.id,
      en: spec.en,
      ru: spec.ru,
      cat: spec.cat,
      layers: spec.layers,
      texKeys: [...new Set(spec.layers.map(l => texKeyFor(l.t)))],
      rootOffset: base.rootOffset.map(v => v * modelScale),
      rootRot: base.rootRot,
      rootScale: base.rootScale.map(v => v * modelScale),
      rootFaces,
      parts
    };
  }

  const catalog = [];
  for (const spec of data.catalog) {
    const entry = buildMobEntry(spec);
    if (entry) catalog.push(entry);
  }
  const models = new Map(catalog.map(model => [model.id, model]));

  // Texture loading & bounded LRU (max 100 unplaced preview textures; placed scene textures stay pinned)
  const rawPngCache = new Map();     // relPath -> HTMLImageElement / ImageBitmap
  const texBundleCache = new Map();  // texKey -> { canvas, pixels, width, height }
  const inflightPngs = new Map();    // relPath -> Promise
  const pinnedTexKeys = new Set();

  function loadImageUrl(url) {
    const img = new Image();
    img.src = url;
    return img.decode().then(() => img);
  }

  function touchCache(map, key) {
    if (!map.has(key)) return null;
    const val = map.get(key);
    map.delete(key);
    map.set(key, val);
    return val;
  }

  function evictCaches() {
    while (texBundleCache.size > maxCachedTextures) {
      let evicted = false;
      for (const [k, v] of texBundleCache) {
        if (!pinnedTexKeys.has(k)) {
          texBundleCache.delete(k);
          v.bitmap?.close?.();
          evicted = true;
          break;
        }
      }
      if (!evicted) break;
    }
    const pinnedPaths = new Set();
    for (const k of pinnedTexKeys) {
      for (const p of k.split('+')) pinnedPaths.add(p);
    }
    while (rawPngCache.size > maxCachedTextures * 2) {
      let evicted = false;
      for (const [k, v] of rawPngCache) {
        if (!pinnedPaths.has(k)) {
          rawPngCache.delete(k);
          v?.close?.();
          evicted = true;
          break;
        }
      }
      if (!evicted) break;
    }
  }

  function mobLayerCacheKey(baseKey, mob) {
    if (mob?.customTexture?.dataUrl) {
      const url = mob.customTexture.dataUrl;
      return `custom:${mob.id}:${url.length}:${url.slice(-16)}`;
    }
    if (mob?.textureSource) return `${baseKey}@@${mob.textureSource}`;
    return baseKey;
  }

  async function ensureMobTextures(requests) {
    const bySource = new Map(); // source -> Set<relPath>
    const customLoads = [];     // { key, url }
    const pendingKeys = [];
    for (const req of requests) {
      const id = typeof req === 'string' ? req : req.modelId;
      const source = typeof req === 'string' ? '' : (req.source || '');
      const customUrl = typeof req === 'string' ? '' : (req.customUrl || '');
      const m = models.get(id);
      if (!m) continue;
      for (const layer of m.layers) {
        const baseKey = texKeyFor(layer.t);
        const key = customUrl
          ? req.customKey
          : (source ? `${baseKey}@@${source}` : baseKey);
        if (texBundleCache.has(key)) {
          touchCache(texBundleCache, key);
          continue;
        }
        if (customUrl) {
          customLoads.push({ key, url: customUrl });
          continue;
        }
        const paths = Array.isArray(layer.t) ? layer.t : [layer.t];
        pendingKeys.push({ key, source, paths });
        let set = bySource.get(source);
        if (!set) {
          set = new Set();
          bySource.set(source, set);
        }
        for (const p of paths) {
          const rawKey = source ? `${p}@@${source}` : p;
          if (!rawPngCache.has(rawKey) && !inflightPngs.has(rawKey)) set.add(p);
        }
      }
    }

    const invoke = window.__TAURI__?.core?.invoke;
    if (invoke) {
      for (const [source, neededPaths] of bySource) {
        if (!neededPaths.size) continue;
        const batch = [...neededPaths];
        for (let i = 0; i < batch.length; i += 200) {
          const chunk = batch.slice(i, i + 200);
          const p = invoke('load_mob_textures', { paths: chunk, source: source || null })
            .then(async map => {
              await Promise.all(Object.entries(map).map(async ([rel, url]) => {
                try {
                  const img = await loadImageUrl(url);
                  rawPngCache.set(source ? `${rel}@@${source}` : rel, img);
                } catch {}
              }));
            })
            .catch(err => console.error('Mob textures load:', err))
            .finally(() => {
              for (const rel of chunk) inflightPngs.delete(source ? `${rel}@@${source}` : rel);
            });
          for (const rel of chunk) inflightPngs.set(source ? `${rel}@@${source}` : rel, p);
        }
      }
    }

    const waitPromises = new Set();
    for (const { source, paths } of pendingKeys) {
      for (const p of paths) {
        const rawKey = source ? `${p}@@${source}` : p;
        if (inflightPngs.has(rawKey)) waitPromises.add(inflightPngs.get(rawKey));
      }
    }
    if (waitPromises.size) await Promise.all([...waitPromises]);

    let updated = false;
    for (const { key, url } of customLoads) {
      if (texBundleCache.has(key)) continue;
      try {
        const im = await loadImageUrl(url);
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(im, 0, 0);
        const pixels = ctx.getImageData(0, 0, im.width, im.height);
        texBundleCache.set(key, { canvas: c, pixels, width: im.width, height: im.height });
        updated = true;
      } catch {}
    }

    for (const { key, source, paths } of pendingKeys) {
      if (texBundleCache.has(key)) continue;
      const imgs = paths.map(p => rawPngCache.get(source ? `${p}@@${source}` : p)).filter(Boolean);
      if (!imgs.length) continue;
      const w = Math.max(...imgs.map(im => im.width));
      const h = Math.max(...imgs.map(im => im.height));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingEnabled = false;
      for (const im of imgs) ctx.drawImage(im, 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h);
      texBundleCache.set(key, { canvas: c, pixels, width: w, height: h });
      updated = true;
    }

    evictCaches();
    return updated;
  }

  // Dynamic packed WebGL atlas for only the mobs placed in the scene
  let sceneAtlas = null;
  let sceneAtlasSig = '';
  let atlasRevision = 0;

  function atlasForMobs(mobs, onReady) {
    pinnedTexKeys.clear();
    const keys = [];
    const seen = new Set();
    const missingRequests = new Map();
    const mobKeyPairs = new Map(); // mob.id -> Map<baseKey, cacheKey>
    for (const mob of mobs) {
      const m = models.get(mob.model);
      if (!m) continue;
      const hasOverride = Boolean(mob.customTexture?.dataUrl || mob.textureSource);
      let mapForMob = null;
      if (hasOverride) {
        mapForMob = new Map();
        mobKeyPairs.set(mob.id, mapForMob);
      }
      for (const baseKey of m.texKeys) {
        const cKey = mobLayerCacheKey(baseKey, mob);
        if (mapForMob) mapForMob.set(baseKey, cKey);
        pinnedTexKeys.add(cKey);
        if (!seen.has(cKey)) {
          seen.add(cKey);
          keys.push(cKey);
          if (!texBundleCache.has(cKey)) {
            missingRequests.set(cKey, {
              modelId: mob.model,
              source: mob.textureSource || '',
              customUrl: mob.customTexture?.dataUrl || '',
              customKey: cKey
            });
          }
        }
      }
    }
    if (missingRequests.size && onReady) {
      ensureMobTextures([...missingRequests.values()]).then(didUpdate => {
        if (didUpdate) {
          sceneAtlasSig = '';
          onReady();
        }
      });
    }
    const loadedKeys = keys.filter(k => texBundleCache.has(k));
    const overrideSig = [...mobKeyPairs.entries()].map(([id, m]) => `${id}:${[...m.values()].join(',')}`).join(';');
    const sig = `${loadedKeys.join('|')}#${overrideSig}`;
    if (sceneAtlas && sig === sceneAtlasSig) return sceneAtlas;

    if (!loadedKeys.length) {
      const blank = document.createElement('canvas');
      blank.width = blank.height = 1;
      sceneAtlas = { image: blank, regions: new Map(), mobRegions: new Map(), revision: ++atlasRevision };
      sceneAtlasSig = '';
      return sceneAtlas;
    }

    const entries = loadedKeys.map(k => ({ key: k, bundle: texBundleCache.get(k) }));
    const maxW = 1024;
    let x = 0, y = 0, rowH = 0;
    const placements = entries.map(({ key, bundle }) => {
      if (x + bundle.width > maxW) {
        x = 0;
        y += rowH;
        rowH = 0;
      }
      const pos = [x, y, bundle.width, bundle.height];
      x += bundle.width;
      rowH = Math.max(rowH, bundle.height);
      return { key, bundle, pos };
    });

    const image = document.createElement('canvas');
    image.width = maxW;
    image.height = Math.max(1, y + rowH);
    const ctx = image.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const regions = new Map();
    for (const { key, bundle, pos } of placements) {
      ctx.drawImage(bundle.canvas, pos[0], pos[1]);
      regions.set(key, pos);
    }
    const mobRegions = new Map();
    for (const [mobId, pairMap] of mobKeyPairs) {
      const rMap = new Map();
      for (const [baseKey, cKey] of pairMap) {
        const pos = regions.get(cKey);
        if (pos) rMap.set(baseKey, pos);
      }
      mobRegions.set(mobId, rMap);
    }

    sceneAtlasSig = sig;
    sceneAtlas = { image, regions, mobRegions, revision: ++atlasRevision };
    return sceneAtlas;
  }

  function getRestCenter(model) {
    if (model._restCenter) return model._restCenter;
    const { joint } = window.BurnStudioSceneRenderer;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    const fbMin = [Infinity, Infinity, Infinity];
    const fbMax = [-Infinity, -Infinity, -Infinity];
    let hasSolid = false;

    const pushPt = (pt, solid) => {
      for (let i = 0; i < 3; i++) {
        if (pt[i] < fbMin[i]) fbMin[i] = pt[i];
        if (pt[i] > fbMax[i]) fbMax[i] = pt[i];
        if (solid) {
          if (pt[i] < min[i]) min[i] = pt[i];
          if (pt[i] > max[i]) max[i] = pt[i];
        }
      }
      if (solid) hasSolid = true;
    };

    const rootOrient = model.rootRot ? joint(model.rootRot) : v => v;
    const frames = new Map([['root', {
      center: model.rootOffset,
      orient: rootOrient,
      scale: model.rootScale
    }]]);
    for (const face of model.rootFaces) {
      const solid = !face.tr;
      for (const p of face.corners) pushPt(add(model.rootOffset, rootOrient(multiply(p, model.rootScale))), solid);
    }
    for (const part of model.parts) {
      const parent = frames.get(part.parent);
      const center = add(parent.center, parent.orient(multiply(part.pivot, parent.scale)));
      const baseRot = part.rot ? joint(part.rot) : v => v;
      const orient = v => parent.orient(baseRot(v));
      const scale = part.scale ? multiply(parent.scale, part.scale) : parent.scale;
      frames.set(part.id, { center, orient, scale });
      for (const face of part.faces) {
        const solid = !face.tr;
        for (const p of face.corners) pushPt(add(center, orient(multiply(p, scale))), solid);
      }
    }
    const lo = hasSolid ? min : fbMin;
    const hi = hasSolid ? max : fbMax;
    model._restCenter = Number.isFinite(lo[0])
      ? [(lo[0] + hi[0]) * 0.5, (lo[1] + hi[1]) * 0.5, (lo[2] + hi[2]) * 0.5]
      : model.rootOffset;
    return model._restCenter;
  }

  function visit(mob, visitor) {
    const { joint } = window.BurnStudioSceneRenderer;
    const model = models.get(mob.model);
    if (!model) return;

    const userRoot = mob.transforms.root || defaultTransform;
    const rootUserRot = joint(userRoot.rotation);
    const rootBaseRot = model.rootRot ? joint(model.rootRot) : v => v;
    const rootOrient = v => rootUserRot(rootBaseRot(v));

    const groundPos = add(mob.position, userRoot.position);
    const rootPivot = userRoot.pivot || [0, 0, 0];
    const scaledOrigin = multiply(model.rootOffset, userRoot.scale);
    const scaledCenter = multiply(add(getRestCenter(model), rootPivot), userRoot.scale);
    const pivotWorld = add(groundPos, scaledCenter);
    const mojangRootCenter = add(pivotWorld, rootUserRot(subtract(scaledOrigin, scaledCenter)));
    const totalRootScale = multiply(model.rootScale, userRoot.scale);

    const frames = new Map([['root', {
      center: mojangRootCenter,
      gizmoCenter: pivotWorld,
      orient: rootOrient,
      scale: totalRootScale,
      pivot: [0, 0, 0]
    }]]);

    visitor('root', pivotWorld, axes, axes.map(rootOrient), model.rootFaces,
      point => add(mojangRootCenter, rootOrient(multiply(point, totalRootScale))), rootOrient);

    for (const part of model.parts) {
      const transform = mob.transforms[part.id] || defaultTransform;
      const parentFrame = frames.get(part.parent);
      const parentPivot = parentFrame.pivot || [0, 0, 0];
      const partPivot = transform.pivot || [0, 0, 0];
      const center = add(parentFrame.center, parentFrame.orient(add(multiply(subtract(part.pivot, parentPivot), parentFrame.scale), transform.position)));
      const baseRot = part.rot ? joint(part.rot) : v => v;
      const userRot = joint(transform.rotation);
      const orient = vector => parentFrame.orient(baseRot(userRot(vector)));
      const partBaseScale = part.scale ? multiply(part.scale, transform.scale) : transform.scale;
      const scale = multiply(parentFrame.scale, partBaseScale);
      frames.set(part.id, { center, orient, scale, pivot: partPivot });
      visitor(part.id, center, axes.map(parentFrame.orient), axes.map(orient), part.faces,
        point => add(center, orient(multiply(subtract(point, partPivot), scale))), orient);
    }
  }

  function getIconPartSets(model) {
    if (model._iconSets) return model._iconSets;
    if (model.cat === 'object') {
      const all = new Set(['root', ...model.parts.map(p => p.id)]);
      return (model._iconSets = { renderIds: all, focusIds: all, angle: [16, -34, 0] });
    }
    const children = new Map();
    for (const p of model.parts) {
      if (!children.has(p.parent)) children.set(p.parent, []);
      children.get(p.parent).push(p);
    }
    const findPart = names => {
      for (const name of names) {
        const hit = model.parts.find(p => p.rawName.toLowerCase() === name);
        if (hit) return hit;
      }
      return null;
    };

    const head = findPart(['head', 'center_head', 'head_parts', 'real_head'])
      || model.parts.find(p => p.rawName.toLowerCase().includes('head'));
    const renderIds = new Set();
    const focusIds = new Set();

    if (head) {
      const stack = [head];
      while (stack.length) {
        const cur = stack.pop();
        if (renderIds.has(cur.id)) continue;
        renderIds.add(cur.id);
        for (const ch of (children.get(cur.id) || [])) {
          if (/^(tail|body|leg|wing|arm|fin)/i.test(ch.rawName)) continue;
          stack.push(ch);
        }
      }
      focusIds.add(head.id);
      for (const id of renderIds) {
        const raw = model.parts.find(p => p.id === id)?.rawName || '';
        if (/^(real_head|head_cube|head_r1|upper_mouth|lower_mouth|jaw|mouth|nose|snout|beak|upper_beak|lower_beak|eye|eyes|right_eye|left_eye)$/i.test(raw)) {
          focusIds.add(id);
        }
      }
    } else {
      const body = findPart(['body', 'cube', 'cube0', 'segment0']);
      if (body) renderIds.add(body.id);
      for (const p of model.parts) {
        if (/^(body|cube\d*|inside_cube|inner_body|right_eye|left_eye|mouth|upper_mouth|lower_mouth|inner_mouth|right_antenna|left_antenna|.*bristle.*|segment[012])$/i.test(p.rawName)) {
          renderIds.add(p.id);
        }
      }
      if (!renderIds.size) {
        for (const p of model.parts) renderIds.add(p.id);
      }
      for (const id of renderIds) {
        const raw = model.parts.find(p => p.id === id)?.rawName || '';
        if (/^(body|cube\d*|inside_cube|inner_body|right_eye|left_eye|mouth|upper_mouth|lower_mouth|inner_mouth|segment[01])$/i.test(raw)) {
          focusIds.add(id);
        }
      }
      if (!focusIds.size) {
        for (const id of renderIds) focusIds.add(id);
      }
    }

    if (!renderIds.size) {
      renderIds.add('root');
      focusIds.add('root');
    }
    return (model._iconSets = { renderIds, focusIds, angle: null, headId: head?.id });
  }

  function drawIcon(canvas, modelId) {
    const model = models.get(modelId);
    if (!model) return false;
    if (!texBundleCache.has(model.texKeys[0])) return false;

    const { renderIds, focusIds, angle, headId } = getIconPartSets(model);
    const items = [];
    const focusPts = [];
    let headPitch = 0;

    visit({ model: modelId, position: zero, transforms: {} }, (id, _c, _pa, _la, mesh, point, normal) => {
      if (!renderIds.has(id)) return;
      if (id === headId) {
        const fwd = normal([0, 0, 1]);
        headPitch = Math.abs(Math.atan2(fwd[1], Math.hypot(fwd[0], fwd[2])) * 180 / Math.PI);
      }
      for (const face of mesh) {
        const tb = texBundleCache.get(face.texKey);
        if (!tb) continue;
        const pts3 = face.corners.map(point);
        if (focusIds.has(id)) focusPts.push(...pts3);
        items.push({ pts3, normal: normal(face.normal), uvs: face.uvs, tex: tb.pixels, tr: Boolean(face.tr) });
      }
    });

    if (!items.length) return false;
    const fPts = focusPts.length ? focusPts : items.flatMap(it => it.pts3);
    const fxs = fPts.map(p => p[0]), fys = fPts.map(p => p[1]), fzs = fPts.map(p => p[2]);
    const fx = Math.max(...fxs) - Math.min(...fxs);
    const fy = Math.max(...fys) - Math.min(...fys);
    const fz = Math.max(...fzs) - Math.min(...fzs);
    const minZ = Math.min(...fzs), maxZ = Math.max(...fzs), spanZ = Math.max(maxZ - minZ, 1);

    const { joint } = window.BurnStudioSceneRenderer;
    const turnAngle = angle || (fx < fz * 0.6 || fy < fz * 0.65 || headPitch > 20 ? [12, -22, 0] : [0, 0, 0]);
    const turn = joint(turnAngle);
    const isFront = turnAngle[0] === 0 && turnAngle[1] === 0;

    const quads = [];
    const framePts = [];
    for (const it of items) {
      const n = turn(it.normal);
      if (n[2] <= -0.05) continue;
      const verts = it.pts3.map(p => {
        const [x, y, z] = turn(p);
        return [x, -y, z];
      });
      quads.push({ verts, normal: n, uvs: it.uvs, tex: it.tex, tr: it.tr });
    }
    for (const p of fPts) {
      const [x, y, z] = turn(p);
      framePts.push([x, -y, z]);
    }
    if (!quads.length || !framePts.length) return false;

    const w = canvas.width, h = canvas.height;
    const minX = Math.min(...framePts.map(p => p[0])), maxX = Math.max(...framePts.map(p => p[0]));
    const minY = Math.min(...framePts.map(p => p[1])), maxY = Math.max(...framePts.map(p => p[1]));
    const span = Math.max(maxX - minX, maxY - minY, 1);
    const zoom = (w - 4) / span;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;

    const output = new ImageData(w, h);
    const depth = new Float32Array(w * h).fill(-Infinity);
    const opaqueQuads = quads.filter(q => !q.tr);
    const transQuads = quads.filter(q => q.tr);

    function rasterize(q, blendOnly) {
      const sv = q.verts.map(([x, y, z]) => [(x - cx) * zoom + w / 2, (y - cy) * zoom + h / 2, z]);
      const [a, b, , d] = sv;
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = d[0] - a[0], vy = d[1] - a[1];
      const det = ux * vy - uy * vx;
      if (Math.abs(det) < 1e-6) return;
      const [t, u, , v] = q.uvs;
      const tw = q.tex.width, th = q.tex.height, tdata = q.tex.data;
      const baseLight = Math.min(1.05, 0.80 + 0.20 * (q.normal[0] * -0.35 + q.normal[1] * 0.72 + q.normal[2] * 0.55));
      const loX = Math.max(0, Math.floor(Math.min(sv[0][0], sv[1][0], sv[2][0], sv[3][0])));
      const hiX = Math.min(w, Math.ceil(Math.max(sv[0][0], sv[1][0], sv[2][0], sv[3][0])));
      const loY = Math.max(0, Math.floor(Math.min(sv[0][1], sv[1][1], sv[2][1], sv[3][1])));
      const hiY = Math.min(h, Math.ceil(Math.max(sv[0][1], sv[1][1], sv[2][1], sv[3][1])));

      for (let y = loY; y < hiY; y++) {
        for (let x = loX; x < hiX; x++) {
          const dx = x + 0.5 - a[0], dy = y + 0.5 - a[1];
          const s = (dx * vy - dy * vx) / det;
          const r = (ux * dy - uy * dx) / det;
          if (s < 0 || s >= 1 || r < 0 || r >= 1) continue;
          const z = a[2] + s * (b[2] - a[2]) + r * (d[2] - a[2]);
          const dst = y * w + x;
          if (z <= depth[dst]) continue;
          const pu = Math.min(tw - 1, Math.max(0, Math.floor((t[0] + (u[0] - t[0]) * s + (v[0] - t[0]) * r) * tw)));
          const pv = Math.min(th - 1, Math.max(0, Math.floor((t[1] + (u[1] - t[1]) * s + (v[1] - t[1]) * r) * th)));
          const src = (pv * tw + pu) * 4;
          const alpha = tdata[src + 3];
          if (alpha < (blendOnly ? 16 : 40)) continue;
          const light = isFront ? Math.min(1.06, baseLight + 0.05 * Math.max(0, (z - minZ) / spanZ)) : baseLight;
          const fr = Math.min(255, tdata[src] * light);
          const fg = Math.min(255, tdata[src + 1] * light);
          const fb = Math.min(255, tdata[src + 2] * light);
          const idx = dst * 4;
          if (!blendOnly && alpha >= 245) {
            depth[dst] = z;
            output.data[idx] = fr;
            output.data[idx + 1] = fg;
            output.data[idx + 2] = fb;
            output.data[idx + 3] = 255;
          } else {
            const sa = alpha / 255;
            const ba = output.data[idx + 3] / 255;
            const oa = sa + ba * (1 - sa);
            if (oa > 0) {
              output.data[idx] = (fr * sa + output.data[idx] * ba * (1 - sa)) / oa;
              output.data[idx + 1] = (fg * sa + output.data[idx + 1] * ba * (1 - sa)) / oa;
              output.data[idx + 2] = (fb * sa + output.data[idx + 2] * ba * (1 - sa)) / oa;
              output.data[idx + 3] = Math.round(oa * 255);
            }
          }
        }
      }
    }

    for (const q of opaqueQuads) rasterize(q, false);
    for (const q of transQuads) rasterize(q, true);
    canvas.getContext('2d').putImageData(output, 0, 0);
    return true;
  }

  function ensureTexturesForMobs(mobs) {
    const reqs = new Map();
    for (const mob of mobs) {
      const m = models.get(mob.model);
      if (!m) continue;
      for (const baseKey of m.texKeys) {
        const cKey = mobLayerCacheKey(baseKey, mob);
        if (!texBundleCache.has(cKey)) {
          reqs.set(cKey, {
            modelId: mob.model,
            source: mob.textureSource || '',
            customUrl: mob.customTexture?.dataUrl || '',
            customKey: cKey
          });
        }
      }
    }
    return reqs.size ? ensureMobTextures([...reqs.values()]) : Promise.resolve(false);
  }

  function resetTextures() {
    for (const v of rawPngCache.values()) v?.close?.();
    rawPngCache.clear();
    texBundleCache.clear();
    inflightPngs.clear();
    pinnedTexKeys.clear();
    sceneAtlas = null;
    sceneAtlasSig = '';
  }

  window.BurnStudioSceneMobs = {
    catalog, models, maxMobs, maxCachedIcons, defaultTransform,
    ensureMobTextures, ensureTexturesForMobs, resetTextures, atlasForMobs, visit, drawIcon
  };
})();
