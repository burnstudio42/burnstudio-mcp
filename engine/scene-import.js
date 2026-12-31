/* Imports static meshes into BurnStudio's world coordinates. */
(function () {
  'use strict';

  const maxBytes = 32 * 1024 * 1024;
  const maxTriangles = 40000;
  const maxTexels = 16 * 1024 * 1024;
  const modelPattern = /\.(bbmodel|obj|gltf|glb)$/i;
  const markerColors = [0xa2ebff, 0xfff899, 0xf1bb75, 0xff9b97, 0xc5a6e8,
    0xa6c8ff, 0x7bffa3, 0xbdffa6, 0xffa5d5, 0xe0e9fb];
  const makeError = key => Object.assign(new Error(key), { key });
  const basename = path => path.replaceAll('\\', '/').split('/').pop();

  function localFiles(files) {
    const lookup = new Map(files.map(file => [file.name.toLowerCase(), file]));
    return uri => {
      const path = decodeURIComponent(uri);
      if (/^(?:https?:|file:|\/\/)/i.test(path)) throw makeError('modelAssetMissing');
      const file = lookup.get(basename(path).toLowerCase());
      if (!file) throw makeError('modelAssetMissing');
      return file;
    };
  }

  function gltfHeader(source) {
    if (typeof source === 'string') return JSON.parse(source);
    const view = new DataView(source);
    if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 ||
        view.getUint32(16, true) !== 0x4e4f534a) throw makeError('modelInvalid');
    return JSON.parse(new TextDecoder().decode(new Uint8Array(source, 20, view.getUint32(12, true))));
  }

  async function blockbench(data, T, resolveFile) {
    if (!Array.isArray(data.elements)) throw makeError('modelInvalid');
    const root = new T.Group();
    const materials = new Map();
    const groups = new Map((data.groups || []).map(group => [group.uuid, group]));
    const elementGroups = new Map();
    const modelParts = [];
    const textureFor = key => key == null ? undefined
      : data.textures?.[key] || data.textures?.find(item => item.uuid === key || item.id === key);
    const names = new Map();
    const rootFrame = { group: root, origin: [0, 0, 0], id: 'root' };
    function createFrame(entry, parent) {
      const origin = entry.origin || [0, 0, 0];
      const rot = entry.rotation || [0, 0, 0];
      const name = entry.name || entry.type || 'Group';
      const occurrence = (names.get(name) || 0) + 1;
      names.set(name, occurrence);
      const id = `part:${modelParts.length + 1}`;
      const pivot = origin.map((v, i) => v - parent.origin[i]);
      const group = new T.Group();
      group.position.set(...pivot);
      group.rotation.set(...rot.map(degrees => degrees * Math.PI / 180), 'ZYX');
      group.userData.part = id;
      parent.group.add(group);
      modelParts.push({ id, name: occurrence === 1 ? name : `${name} ${occurrence}`, parent: parent.id, pivot, rot });
      return { group, origin, id };
    }
    function visit(nodes, parent) {
      for (const node of nodes) {
        if (typeof node === 'string') {
          elementGroups.set(node, parent);
        } else {
          const group = groups.get(node.uuid) || node;
          visit(node.children || [], parent && group.export !== false && group.visibility !== false
            ? createFrame(group, parent) : null);
        }
      }
    }
    visit(data.outliner || [], rootFrame);

    async function materialFor(key, texture, marker) {
      if (materials.has(key)) return materials.get(key);
      let map;
      if (texture?.source?.startsWith('data:image/')) {
        map = new T.Texture(await createImageBitmap(await (await fetch(texture.source)).blob()));
      } else if (texture) {
        map = new T.Texture(await createImageBitmap(resolveFile(texture.relative_path || texture.name)));
      }
      if (map) map.flipY = false;
      const material = new T.MeshBasicMaterial({ color: map ? 0xffffff : (markerColors[marker] ?? 0xb9b9b9), map, alphaTest: map ? 0.1 : 0 });
      materials.set(key, material);
      return material;
    }

    function append(chunks, points, uv, face, element) {
      const texture = textureFor(face.texture);
      const width = texture?.uv_width || data.resolution?.width || 16;
      const height = texture?.uv_height || data.resolution?.height || 16;
      const key = texture ? `texture:${face.texture}` : `color:${element.color}`;
      if (!chunks.has(key)) chunks.set(key, { positions: [], uvs: [], texture });
      const chunk = chunks.get(key);
      const order = points.length === 4 && !element.vertices
        ? [[0, 2, 1], [0, 3, 2]]
        : triangulate(points, T);
      for (const triangle of order) {
        for (const i of triangle) {
          chunk.positions.push(...points[i]);
          chunk.uvs.push(uv[i][0] / width, uv[i][1] / height);
        }
      }
    }

    for (const element of data.elements) {
      if (element.export === false || element.visibility === false || elementGroups.get(element.uuid) === null) continue;
      const frame = data.staticModel ? rootFrame : createFrame(element, elementGroups.get(element.uuid) || rootFrame);
      const chunks = new Map();
      if (element.vertices && element.faces) {
        for (const face of Object.values(element.faces)) {
          if (face.vertices?.length < 3 || !face.vertices) continue;
          append(chunks, face.vertices.map(id => element.vertices[id]),
            face.vertices.map(id => face.uv?.[id] || [0, 0]), face, element);
        }
      } else if (element.from && element.to && element.faces) {
        const grow = Number(element.inflate) || 0;
        const [x, y, z] = element.from.map(v => v - grow);
        const [X, Y, Z] = element.to.map(v => v + grow);
        const sides = {
          north: [[X,Y,z], [x,Y,z], [x,y,z], [X,y,z]], south: [[x,Y,Z], [X,Y,Z], [X,y,Z], [x,y,Z]],
          east: [[X,Y,Z], [X,Y,z], [X,y,z], [X,y,Z]], west: [[x,Y,z], [x,Y,Z], [x,y,Z], [x,y,z]],
          up: [[x,Y,z], [X,Y,z], [X,Y,Z], [x,Y,Z]], down: [[x,y,Z], [X,y,Z], [X,y,z], [x,y,z]]
        };
        for (const [side, face] of Object.entries(element.faces)) {
          if (face.texture === null || !sides[side] || !Array.isArray(face.uv)) continue;
          const [u, v, U, V] = face.uv;
          const uv = [[u,v],[U,v],[U,V],[u,V]];
          const shift = ((Math.round((face.rotation || 0) / 90) % 4) + 4) % 4;
          append(chunks, sides[side].map(point => point.map((v, i) => v - frame.origin[i])),
            uv.map((_, i) => uv[(i + shift) % 4]), face, element);
        }
      }
      for (const [key, chunk] of chunks) {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(chunk.positions, 3));
        geometry.setAttribute('uv', new T.Float32BufferAttribute(chunk.uvs, 2));
        geometry.computeVertexNormals();
        frame.group.add(new T.Mesh(geometry, await materialFor(key, chunk.texture, element.color)));
      }
    }
    root.userData.parts = modelParts;
    return root;
  }

  function triangulate(points, T) {
    if (points.length === 3) return [[0, 1, 2]];
    const normal = [0, 0, 0];
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      for (let axis = 0; axis < 3; axis++) {
        const b = (axis + 1) % 3, c = (axis + 2) % 3;
        normal[axis] += (p[b] - q[b]) * (p[c] + q[c]);
      }
    }
    const drop = [0, 1, 2].sort((a, b) => Math.abs(normal[b]) - Math.abs(normal[a]))[0];
    const [a, b] = [0, 1, 2].filter(axis => axis !== drop);
    const projected = points.map(p => new T.Vector2(p[a], p[b]));
    const winding = Math.sign(T.ShapeUtils.area(projected));
    return T.ShapeUtils.triangulateShape(projected, []).map(triangle => {
      const area = T.ShapeUtils.area(triangle.map(i => projected[i]));
      return Math.sign(area) === winding ? triangle : triangle.reverse();
    });
  }

  function textureCanvas(material) {
    const image = material.map?.image;
    const canvas = document.createElement('canvas');
    canvas.width = image?.width || 1;
    canvas.height = image?.height || 1;
    const ctx = canvas.getContext('2d');
    const color = material.color?.getHex() ?? 0xffffff;
    const opacity = material.opacity ?? 1;
    if (!image) {
      ctx.globalAlpha = opacity;
      ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
      ctx.fillRect(0, 0, 1, 1);
    } else {
      ctx.drawImage(image, 0, 0);
      if (color !== 0xffffff || opacity !== 1) {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const channels = [color >> 16, (color >> 8) & 255, color & 255];
        for (let i = 0; i < pixels.data.length; i += 4) {
          for (let c = 0; c < 3; c++) pixels.data[i + c] *= channels[c] / 255;
          pixels.data[i + 3] *= opacity;
        }
        ctx.putImageData(pixels, 0, 0);
      }
    }
    return canvas;
  }

  async function flatten(root, unlimited, T, targetSize = 32) {
    root.updateMatrixWorld(true);
    const batches = [];
    const textures = new Map();
    let triangles = 0, texels = 0;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    root.traverseVisible(node => {
      if (!node.isMesh) return;
      const geometry = node.geometry;
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      const { position, normal, uv } = geometry.attributes;
      if (!position) return;
      const index = geometry.index;
      const size = index?.count ?? position.count;
      const materialSlots = Array.isArray(node.material) ? node.material : [node.material];
      const groups = Array.isArray(node.material) ? geometry.groups : [{ start: 0, count: size, materialIndex: 0 }];
      const point = new T.Vector3(), surfaceNormal = new T.Vector3(), texel = new T.Vector2();
      const normalMatrix = new T.Matrix3().getNormalMatrix(node.matrixWorld);
      const part = node.parent?.userData.part;
      const flipped = node.matrixWorld.determinant() < 0;
      for (const group of groups) {
        const material = materialSlots[group.materialIndex];
        if (!material?.visible) continue;
        const count = Math.floor(Math.min(group.count, size - group.start) / 3) * 3;
        if (count < 3) continue;
        triangles += count / 3;
        if (!textures.has(material)) {
          const image = material.map?.image;
          texels += (image?.width || 1) * (image?.height || 1);
          textures.set(material, textures.size);
        }
        if (!unlimited && (triangles > maxTriangles || texels > maxTexels)) throw makeError('modelTooHeavy');
        const vertices = new Float32Array(count * 8);
        for (let j = 0; j < count; j++) {
          const k = group.start + (flipped && j % 3 ? j + (j % 3 === 1 ? 1 : -1) : j);
          const i = index ? index.getX(k) : k;
          point.fromBufferAttribute(position, i);
          const localPoint = part ? point.toArray() : null;
          point.applyMatrix4(node.matrixWorld);
          if (![point.x, point.y, point.z].every(Number.isFinite)) throw makeError('modelInvalid');
          if (normal) {
            surfaceNormal.fromBufferAttribute(normal, i);
            if (!part) surfaceNormal.applyNormalMatrix(normalMatrix);
          }
          else surfaceNormal.set(0, 1, 0);
          if (uv) texel.fromBufferAttribute(uv, i);
          else texel.set(0.5, 0.5);
          material.map?.transformUv(texel);
          vertices.set([...(localPoint || point.toArray()), surfaceNormal.x, surfaceNormal.y, surfaceNormal.z, texel.x, texel.y], j * 8);
          for (let axis = 0; axis < 3; axis++) {
            const value = point.getComponent(axis);
            min[axis] = Math.min(min[axis], value);
            max[axis] = Math.max(max[axis], value);
          }
        }
        batches.push({ vertices, part, texture: textures.get(material), transparent: material.transparent && !material.alphaTest });
      }
    });
    const extent = Math.max(...max.map((v, i) => v - min[i]));
    if (!triangles || !Number.isFinite(extent) || extent <= 0) throw makeError('modelInvalid');
    const scale = targetSize / extent;
    const center = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
    for (const { vertices, part } of batches) {
      for (let i = 0; i < vertices.length; i += 8) {
        for (let axis = 0; axis < 3; axis++) vertices[i + axis] = (vertices[i + axis] - (part ? 0 : center[axis])) * scale;
      }
    }
    const bounds = [min, max].map(v => v.map((value, i) => (value - center[i]) * scale));
    const images = [...textures.keys()].map(textureCanvas);
    const blobs = await Promise.all(images.map(image => new Promise(resolve => image.toBlob(resolve))));
    if (blobs.some(blob => !blob)) throw makeError('modelInvalid');
    const parts = root.userData.parts?.map(part => ({
      ...part,
      pivot: part.pivot.map((v, i) => (v - (part.parent === 'root' ? center[i] : 0)) * scale),
      faces: []
    }));
    return { batches, parts, textures: blobs, bounds, images };
  }

  async function load(files, unlimited) {
    const candidates = files.filter(file => modelPattern.test(file.name));
    if (candidates.length !== 1) throw makeError('modelChooseOne');
    if (!unlimited && files.reduce((total, file) => total + file.size, 0) > maxBytes) throw makeError('modelTooHeavy');
    const [file] = candidates;
    const ext = file.name.split('.').pop().toLowerCase();
    const source = ext === 'glb' ? await file.arrayBuffer() : await file.text();
    const resolveFile = localFiles(files);
    const T = await import('../vendor/model-loaders.js');
    const manager = new T.LoadingManager();
    const urls = [];
    let missingAsset = false;
    manager.setURLModifier(uri => {
      if (/^(?:data:|blob:)/i.test(uri)) return uri;
      try {
        const url = URL.createObjectURL(resolveFile(uri));
        urls.push(url);
        return url;
      } catch {
        missingAsset = true;
        return 'data:,';
      }
    });
    try {
      let root;
      if (ext === 'obj') {
        const loader = new T.OBJLoader(manager);
        if (!unlimited) {
          let triangles = 0;
          for (const match of source.matchAll(/^\s*f[ \t]+([^\r\n]+)/gm)) {
            triangles += Math.max(0, match[1].split('#')[0].trim().split(/\s+/).length - 2);
            if (triangles > maxTriangles) throw makeError('modelTooHeavy');
          }
        }
        const mtl = source.match(/^mtllib[ \t]+(.+)$/m)?.[1]?.trim();
        if (mtl) {
          const materialSet = new T.MTLLoader(manager).parse(await resolveFile(mtl).text(), '');
          const ready = new Promise((resolve, reject) => {
            manager.onLoad = resolve;
            manager.onError = () => reject(makeError('modelAssetMissing'));
          });
          let loading = false;
          manager.onStart = () => { loading = true; };
          loader.setMaterials(materialSet);
          root = loader.parse(source);
          if (loading) await ready;
        } else root = loader.parse(source);
      } else if (ext === 'bbmodel') {
        const data = JSON.parse(source);
        if (!unlimited && Array.isArray(data.elements)) {
          let triangles = 0;
          for (const element of data.elements) {
            if (element.export === false) continue;
            for (const face of Object.values(element.faces || {})) {
              triangles += element.vertices ? Math.max(0, (face.vertices?.length || 0) - 2) : face.texture === null ? 0 : 2;
              if (triangles > maxTriangles) throw makeError('modelTooHeavy');
            }
          }
        }
        root = await blockbench(data, T, resolveFile);
      } else {
        const header = gltfHeader(source);
        if (!unlimited && (header.accessors || []).some(accessor => accessor.count > maxTriangles * 3)) {
          throw makeError('modelTooHeavy');
        }
        const gltf = await new T.GLTFLoader(manager).parseAsync(source, '');
        root = gltf.scene;
      }
      if (missingAsset) throw makeError('modelAssetMissing');
      return { ...(await flatten(root, unlimited, T)), name: file.name.replace(/\.[^.]+$/, '') };
    } catch (error) {
      if (missingAsset) throw makeError('modelAssetMissing');
      throw error;
    } finally {
      for (const url of urls) URL.revokeObjectURL(url);
    }
  }

  function itemTextureKeys(item) {
    return [...new Set([...item.layers, ...(item.elements || [])
      .flatMap(el => Object.values(el.faces).map(face => face.texture))])];
  }

  async function composeItemLayers(keys, source) {
    const layers = await Promise.all(keys.map(async key => {
      const layer = new Image();
      layer.src = source(key);
      await layer.decode();
      return layer;
    }));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(...layers.map(image => image.width));
    canvas.height = Math.max(...layers.map(image => image.height));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (const layer of layers) ctx.drawImage(layer, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function itemTexture(catalog, id, overrides = {}) {
    const item = catalog.entries[id];
    const faces = item.elements?.[0]?.faces;
    const keys = item.layers.length ? item.layers : [(faces?.south || Object.values(faces || {})[0])?.texture];
    return composeItemLayers(keys, key => overrides[key] || `data:image/png;base64,${catalog.textures[key]}`);
  }

  async function makeItem(catalog, id, overrides = {}, silhouetteLimit = Infinity) {
    const T = await import('../vendor/model-loaders.js');
    const item = catalog.entries[id];
    if (!item) throw makeError('modelInvalid');
    const source = key => overrides[key] || `data:image/png;base64,${catalog.textures[key]}`;
    let root;
    if (item.elements) {
      const keys = [...new Set(item.elements.flatMap(el => Object.values(el.faces).map(face => face.texture)))];
      const textures = keys.map(key => ({ source: source(key) }));
      const elements = item.elements.map(el => ({
        ...el,
        faces: Object.fromEntries(Object.entries(el.faces).map(([side, face]) => [side, {
          ...face, texture: keys.indexOf(face.texture), uv: face.uv || [0, 0, 16, 16]
        }]))
      }));
      root = await blockbench({ elements, textures, staticModel: true }, T);
    } else {
      const canvas = await composeItemLayers(item.layers, source);
      const ratio = Math.min(1, silhouetteLimit / Math.max(canvas.width, canvas.height));
      const silhouette = ratio === 1 ? canvas : document.createElement('canvas');
      if (silhouette !== canvas) {
        silhouette.width = Math.max(1, Math.round(canvas.width * ratio));
        silhouette.height = Math.max(1, Math.round(canvas.height * ratio));
        const ctx = silhouette.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(canvas, 0, 0, silhouette.width, silhouette.height);
      }
      const { width, height } = silhouette;
      const pixels = silhouette.getContext('2d').getImageData(0, 0, width, height).data;
      const solid = (x, y) => x >= 0 && x < width && y >= 0 && y < height &&
        pixels[(y * width + x) * 4 + 3] >= 64;
      const positions = [], uvs = [];
      function quad(points, texels) {
        for (const i of [0, 2, 1, 0, 3, 2]) {
          const [x, y, z] = points[i];
          positions.push(x, height - y, z);
          uvs.push(...texels[i]);
        }
      }
      const front = 0.5, back = -0.5;
      quad([[0,0,front],[width,0,front],[width,height,front],[0,height,front]], [[0,0],[1,0],[1,1],[0,1]]);
      quad([[width,0,back],[0,0,back],[0,height,back],[width,height,back]], [[1,0],[0,0],[0,1],[1,1]]);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (!solid(x, y)) continue;
          const u = x + 1, v = y + 1;
          const uv = Array(4).fill([(x + 0.5) / width, (y + 0.5) / height]);
          if (!solid(x - 1, y)) quad([[x,y,back],[x,y,front],[x,v,front],[x,v,back]], uv);
          if (!solid(u, y)) quad([[u,y,front],[u,y,back],[u,v,back],[u,v,front]], uv);
          if (!solid(x, y - 1)) quad([[x,y,back],[u,y,back],[u,y,front],[x,y,front]], uv);
          if (!solid(x, v)) quad([[x,v,front],[u,v,front],[u,v,back],[x,v,back]], uv);
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
      geometry.computeVertexNormals();
      const map = new T.Texture(canvas);
      map.flipY = false;
      root = new T.Group().add(new T.Mesh(geometry, new T.MeshBasicMaterial({ map, alphaTest: 0.25 })));
    }
    return flatten(root, true, T, 16);
  }

  function groupItems(catalog) {
    const groups = new Map(), byVariant = new Map();
    const { entries } = catalog;
    for (const id of Object.keys(entries)) {
      const dial = /^(clock|compass|recovery_compass)_(\d\d)$/.exec(id);
      const alternate = /^(.*_(?:boots|chestplate|helmet|leggings))_[a-z]+_trim$/.exec(id) ||
        /^(bow|crossbow|brush)_(?:pulling_\d+|brushing_\d+|arrow|firework|standby)$/.exec(id) ||
        /^(.*?bundle)_open_(?:front|back)$/.exec(id) ||
        /^(fishing_rod|elytra|wolf_armor)_(?:cast|broken|dyed)$/.exec(id) ||
        /^(.+)_in_hand$/.exec(id);
      const overlay = /^(.+)_overlay$/.exec(id);
      if (overlay && entries[overlay[1]]) continue;
      const base = dial?.[1] || (alternate && entries[alternate[1]] ? alternate[1] : id);
      if (!groups.has(base)) groups.set(base, { id: base, variants: [], materials: new Map() });
      const group = groups.get(base);
      const signature = JSON.stringify(entries[id]);
      const existing = group.materials.get(signature);
      if (!existing) {
        group.variants.push(id);
        group.materials.set(signature, id);
      }
      byVariant.set(id, { group, value: existing || id });
    }
    for (const group of groups.values()) {
      group.variants.sort((a, b) => Number(b === group.id) - Number(a === group.id) || a.localeCompare(b));
    }
    return { ...catalog, groups: [...groups.values()].sort((a, b) => a.id.localeCompare(b.id)), byVariant };
  }

  window.BurnStudioSceneImport = { load, makeItem, itemTexture, itemTextureKeys, modelPattern, groupItems };
})();
