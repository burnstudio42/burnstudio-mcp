/* 3D perspective/orthographic renderer for classic and slim Minecraft skin layouts. */
(function () {
  'use strict';

  const radians = Math.PI / 180;
  const triangles = [0, 1, 2, 0, 2, 3];
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const meshBoundsCache = new WeakMap();
  const meshChunksCache = new WeakMap();
  const skinAlphaCache = new WeakMap();
  const charLayerMeshCache = new Map();
  let mobPartMeshCacheRev = -1;
  const mobPartMeshCache = new Map();
  const lightDirection = [-0.46, 0.72, 0.52];
  const opaqueCubeCache = new WeakMap();

  function isOpaqueCube(def) {
    if (!def) return false;
    if (opaqueCubeCache.has(def)) return opaqueCubeCache.get(def);
    const [min, max] = def.bounds;
    const opaque = !def.cutout && !def.companion && !def.top && !def.connect?.size &&
      min?.every((v, i) => v === [-8, 0, -8][i]) &&
      max?.every((v, i) => v === [8, 16, 8][i]) &&
      def.quads.length === 6 && new Set(def.quads.map(q => q.normal.join())).size === 6 &&
      def.quads.every(q => {
        const axis = q.normal.findIndex(value => Math.abs(value) === 1);
        return axis >= 0 && q.corners.every(corner => corner.every((v, i) =>
          i === axis ? v === (q.normal[axis] > 0 ? max[i] : min[i]) : v === min[i] || v === max[i]));
      });
    opaqueCubeCache.set(def, opaque);
    return opaque;
  }
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const multiply = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
  const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
  function normalize(v) {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  function rotation(degrees) {
    return [Math.cos(degrees * radians), Math.sin(degrees * radians)];
  }

  function rotateX([x, y, z], [cos, sin]) {
    return [x, y * cos - z * sin, y * sin + z * cos];
  }

  function rotateY([x, y, z], [cos, sin]) {
    return [x * cos + z * sin, y, z * cos - x * sin];
  }

  function rotateZ([x, y, z], [cos, sin]) {
    return [x * cos - y * sin, x * sin + y * cos, z];
  }

  function atlas([u, v], width, height, depth) {
    return [
      [u + depth, v + depth, width, height],                 // Front
      [u + depth + width + depth, v + depth, width, height], // Back
      [u, v + depth, depth, height],                         // Character's right
      [u + depth + width, v + depth, depth, height],         // Character's left
      [u + depth, v, width, depth],                         // Top
      [u + depth + width, v, width, depth]                  // Bottom
    ];
  }

  function rig(slim, legacy) {
    const arm = slim ? 3 : 4;
    const shoulder = 4 + arm / 2;
    return [
      { id: 'head', size: [8, 8, 8], pivot: [0, 24, 0], top: 8, base: [0, 0], outer: [32, 0], inflate: 0.5 },
      { id: 'body', size: [8, 12, 4], pivot: [0, 12, 0], top: 12, base: [16, 16], outer: legacy ? null : [16, 32] },
      { id: 'rightArm', size: [arm, 12, 4], pivot: [-shoulder, 22, 0], top: 2, base: [40, 16], outer: legacy ? null : [40, 32] },
      { id: 'leftArm', size: [arm, 12, 4], pivot: [shoulder, 22, 0], top: 2, base: legacy ? [40, 16] : [32, 48], outer: legacy ? null : [48, 48], mirror: legacy },
      { id: 'rightLeg', size: [4, 12, 4], pivot: [-2.02, 12, 0], top: 0, base: [0, 16], outer: legacy ? null : [0, 32] },
      { id: 'leftLeg', size: [4, 12, 4], pivot: [2.02, 12, 0], top: 0, base: legacy ? [0, 16] : [16, 48], outer: legacy ? null : [0, 48], mirror: legacy }
    ];
  }

  function makeDefaultSkin(slim) {
    const texture = document.createElement('canvas');
    texture.width = texture.height = 64;
    const ctx = texture.getContext('2d');
    const textile = ['#41454c', '#555a62', '#383b41'];
    const hood = ['#33363b', '#484b51', '#25272d'];
    const boots = ['#24262b', '#292b30', '#1d1f24'];
    const glove = ['#9b7156', '#bd8c68', '#8a6048'];
    const orange = '#f0894c';
    const amber = '#ffbe6e';
    const charcoal = '#1c1c21';

    function paintFace(face, palette, area = [0, 0, face[2], face[3]]) {
      const [u, v] = face;
      const [x0, y0, w, h] = area;
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) {
          ctx.fillStyle = palette[(x * 17 + y * 31 + u * 13 + v * 3) % 13 % palette.length];
          ctx.fillRect(u + x, v + y, 1, 1);
        }
      }
    }

    function rectangle([u, v], color, x, y, width, height) {
      ctx.fillStyle = color;
      ctx.fillRect(u + x, v + y, width, height);
    }

    rig(slim, false).forEach((part, i) => {
      const faces = atlas(part.base, ...part.size);
      faces.forEach((face, n) => {
        const [,, w, h] = face;
        paintFace(face, i === 0 ? hood : textile);
        if (n < 4 && (i === 2 || i === 3)) {
          rectangle(face, orange, 0, 2, w, 2);
          rectangle(face, charcoal, 0, 8, w, 1);
          paintFace(face, glove, [0, 9, w, 3]);
        }
        if (i >= 4 && n < 4) {
          paintFace(face, boots, [0, 7, w, h - 7]);
          rectangle(face, '#62616a', 0, 7, w, 1);
          rectangle(face, '#4d4c53', 0, 11, w, 1);
        }
        if (i >= 4 && n === 5) paintFace(face, boots);
        if ((i === 2 || i === 3) && n === 5) paintFace(face, glove);
      });

      const [front, back, right, left, top] = faces;
      if (i === 0) {
        [front, right, left].forEach(face => rectangle(face, charcoal, 0, 2, face[2], 3));
        rectangle(front, orange, 1, 3, 6, 2);
        rectangle(front, amber, 1, 3, 2, 1);
        rectangle(front, amber, 5, 3, 2, 1);
        rectangle(front, '#e36738', 3, 4, 2, 1);
        rectangle(front, charcoal, 2, 6, 4, 2);
        rectangle(front, '#77747a', 3, 6, 2, 1);
        rectangle(top, '#58545a', 3, 1, 2, 6);
      } else if (i === 1) {
        const [overlay] = atlas(part.outer, ...part.size);
        [front, back, right, left].forEach(face => {
          rectangle(face, charcoal, 0, 9, face[2], 2);
        });
        rectangle(front, '#77747a', 1, 0, 6, 1);
        rectangle(front, '#2b2c33', 3, 0, 2, 9);
        rectangle(overlay, orange, 1, 3, 2, 2);
        rectangle(overlay, amber, 1, 3, 1, 1);
        rectangle(front, '#95836e', 3, 9, 2, 2);
        rectangle(back, '#57525a', 2, 2, 4, 5);
        rectangle(back, orange, 3, 3, 2, 2);
      }
    });
    return texture;
  }

  function createCamera(cam, width, height, crop) {
    const yawRad = cam.yaw * radians;
    const pitchRad = cam.pitch * radians;
    const cp = Math.cos(pitchRad);
    const sp = Math.sin(pitchRad);
    const cy = Math.cos(yawRad);
    const sy = Math.sin(yawRad);
    const target = cam.target || [0, 16, 0];
    const distance = cam.distance ?? 60;
    const fov = cam.fov ?? 40;
    const ortho = Boolean(cam.ortho);
    const aspect = width / height;
    const near = 0.5;
    const far = 800;

    const zoom = crop?.zoom || 1;
    const shiftX = crop?.offsetX || 0;
    const shiftY = crop?.offsetY || 0;
    const jitterX = crop?.jitterX || 0;
    const jitterY = crop?.jitterY || 0;
    const ndcShiftX = shiftX * 2 / aspect + jitterX;
    const ndcShiftY = shiftY * 2 + jitterY;

    const eye = [
      target[0] + distance * cp * sy,
      target[1] + distance * sp,
      target[2] + distance * cp * cy
    ];
    const forward = normalize(subtract(target, eye));
    const right = normalize(cross(forward, [0, 1, 0]));
    const up = cross(right, forward);
    const tanHalf = Math.tan(fov * 0.5 * radians) / zoom;
    const halfH = distance * tanHalf;
    const halfW = halfH * aspect;

    function toCameraSpace(p) {
      const d = subtract(p, eye);
      return [dot(d, right), dot(d, up), dot(d, forward)];
    }

    function projectClip(p) {
      const [vx, vy, vz] = toCameraSpace(p);
      if (ortho) {
        const cx = vx / halfW - ndcShiftX;
        const cyClip = vy / halfH + ndcShiftY;
        const cz = (2 * (vz - near) / (far - near)) - 1;
        return [cx, cyClip, cz, 1, vz];
      }
      const cx = vx / (tanHalf * aspect) - vz * ndcShiftX;
      const cyClip = vy / tanHalf + vz * ndcShiftY;
      const cz = ((far + near) * vz - 2 * far * near) / (far - near);
      return [cx, cyClip, cz, vz, vz];
    }

    function clipToScreen([cx, cy, cz, cw]) {
      return [(cx / cw * 0.5 + 0.5) * width, (0.5 - cy / cw * 0.5) * height, cz / cw, cw];
    }

    function project(p) {
      const clip = projectClip(p);
      if (!ortho && clip[4] <= near) return null;
      return clipToScreen(clip);
    }

    function projectSegment(a, b) {
      const ca = toCameraSpace(a);
      const cb = toCameraSpace(b);
      if (!ortho) {
        if (ca[2] <= near && cb[2] <= near) return null;
        if (ca[2] <= near || cb[2] <= near) {
          const t = (near + 0.01 - ca[2]) / (cb[2] - ca[2]);
          const mid = [
            ca[0] + (cb[0] - ca[0]) * t,
            ca[1] + (cb[1] - ca[1]) * t,
            near + 0.01
          ];
          if (ca[2] <= near) ca.splice(0, 3, ...mid);
          else cb.splice(0, 3, ...mid);
        }
      }
      const toClip = ([vx, vy, vz]) => ortho
        ? [vx / halfW, vy / halfH, (2 * (vz - near) / (far - near)) - 1, 1]
        : [vx / (tanHalf * aspect), vy / tanHalf, ((far + near) * vz - 2 * far * near) / (far - near), vz];
      return [clipToScreen(toClip(ca)), clipToScreen(toClip(cb))];
    }

    function unprojectRay(sx, sy) {
      const nx = 2 * sx / width - 1;
      const ny = 1 - 2 * sy / height;
      if (ortho) {
        return {
          origin: add(eye, add(scale3(right, nx * halfW), scale3(up, ny * halfH))),
          dir: forward
        };
      }
      const dir = normalize(add(forward, add(scale3(right, nx * tanHalf * aspect), scale3(up, ny * tanHalf))));
      return { origin: eye, dir };
    }

    function worldSizeAt(p, pixels) {
      const [, , vz] = toCameraSpace(p);
      const depth = ortho ? distance : Math.max(vz, 2);
      return pixels * (2 * depth * tanHalf) / height;
    }

    function viewProjMatrix() {
      const c0 = projectClip([0, 0, 0]);
      const cx = projectClip([1, 0, 0]);
      const cy = projectClip([0, 1, 0]);
      const cz = projectClip([0, 0, 1]);
      return new Float32Array([
        cx[0] - c0[0], cx[1] - c0[1], cx[2] - c0[2], cx[3] - c0[3],
        cy[0] - c0[0], cy[1] - c0[1], cy[2] - c0[2], cy[3] - c0[3],
        cz[0] - c0[0], cz[1] - c0[1], cz[2] - c0[2], cz[3] - c0[3],
        c0[0], c0[1], c0[2], c0[3]
      ]);
    }

    return {
      eye, target, forward, right, up, distance, fov, ortho, aspect,
      projectClip, project, projectSegment, unprojectRay, worldSizeAt, toCameraSpace, viewProjMatrix
    };
  }

  function boxFaces(part, grow, scaleVec) {
    const [width, height, depth] = part.size;
    const [sx, sy, sz] = scaleVec;
    const x = (width / 2 + grow) * sx;
    const z = (depth / 2 + grow) * sz;
    const top = (part.top + grow) * sy;
    const bottom = (part.top - height - grow) * sy;
    const a = [-x, top, z], b = [x, top, z], c = [x, bottom, z], d = [-x, bottom, z];
    const e = [-x, top, -z], f = [x, top, -z], g = [x, bottom, -z], h = [-x, bottom, -z];
    return [
      [[a, b, c, d], [0, 0, 1]],
      [[f, e, h, g], [0, 0, -1]],
      [[e, a, d, h], [-1, 0, 0]],
      [[b, f, g, c], [1, 0, 0]],
      [[e, f, b, a], [0, 1, 0]],
      [[d, c, g, h], [0, -1, 0]]
    ];
  }

  function faceTexels(region) {
    if (Array.isArray(region[0])) return region;
    const [u, v, w, h] = region;
    return [[u, v], [u + w, v], [u + w, v + h], [u, v + h]];
  }

  function roundedFace(corners, normal, region, bounds, amount, emit) {
    const [min, max] = bounds;
    const radius = Math.min(max[0] - min[0], max[1] - min[1], max[2] - min[2]) * amount * 0.0045;
    if (radius <= 0) {
      emit(corners, normal, region);
      return;
    }
    const [a, b, , d] = corners;
    const [ta, tb, , td] = faceTexels(region);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const uLen = Math.hypot(ux, uy, uz) || 1;
    const vLen = Math.hypot(vx, vy, vz) || 1;
    const uStops = [0, radius * 0.5, radius, uLen - radius, uLen - radius * 0.5, uLen];
    const vStops = [0, radius * 0.5, radius, vLen - radius, vLen - radius * 0.5, vLen];
    const min0 = min[0] + radius, max0 = max[0] - radius;
    const min1 = min[1] + radius, max1 = max[1] - radius;
    const min2 = min[2] + radius, max2 = max[2] - radius;
    const tb0 = tb[0] - ta[0], tb1 = tb[1] - ta[1];
    const td0 = td[0] - ta[0], td1 = td[1] - ta[1];
    const grid = new Array(36);
    for (let y = 0; y < 6; y++) {
      const v = vStops[y] / vLen;
      for (let x = 0; x < 6; x++) {
        const u = uStops[x] / uLen;
        const bx = a[0] + ux * u + vx * v;
        const by = a[1] + uy * u + vy * v;
        const bz = a[2] + uz * u + vz * v;
        const cx = bx < min0 ? min0 : bx > max0 ? max0 : bx;
        const cy = by < min1 ? min1 : by > max1 ? max1 : by;
        const cz = bz < min2 ? min2 : bz > max2 ? max2 : bz;
        let nx = bx - cx, ny = by - cy, nz = bz - cz;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        grid[y * 6 + x] = {
          point: [cx + nx * radius, cy + ny * radius, cz + nz * radius],
          n: [nx, ny, nz],
          uv: [ta[0] + tb0 * u + td0 * v, ta[1] + tb1 * u + td1 * v]
        };
      }
    }
    for (let y = 0; y < 5; y++) {
      const row = y * 6;
      for (let x = 0; x < 5; x++) {
        const p0 = grid[row + x], p1 = grid[row + x + 1], p2 = grid[row + 7 + x], p3 = grid[row + 6 + x];
        emit([p0.point, p1.point, p2.point, p3.point], [p0.n, p1.n, p2.n, p3.n], [p0.uv, p1.uv, p2.uv, p3.uv]);
      }
    }
  }

  function joint([rx, ry, rz]) {
    const [x, y, z] = [rotation(rx), rotation(ry), rotation(rz)];
    return point => rotateZ(rotateY(rotateX(point, x), y), z);
  }

  function rotateLocal(base, axis, degrees) {
    if (!degrees) return [...base];
    const orient = joint(base);
    const turn = [rotateX, rotateY, rotateZ][axis];
    const delta = rotation(degrees);
    const [x, y, z] = axes.map(point => orient(turn(point, delta)));
    const horizontal = Math.hypot(x[0], x[1]);
    const pitch = Math.atan2(-x[2], horizontal);
    const euler = horizontal > 1e-8
      ? [Math.atan2(y[2], z[2]), pitch, Math.atan2(x[1], x[0])]
      : [Math.atan2(-z[1], y[1]), pitch, 0];
    const wrap = degrees => ((degrees + 180) % 360 + 360) % 360 - 180;
    const first = euler.map(value => wrap(value / radians));
    const other = [wrap(first[0] + 180), wrap(180 - first[1]), wrap(first[2] + 180)];
    const distance = values => values.reduce((sum, value, i) => sum + wrap(value - base[i]) ** 2, 0);
    const result = distance(other) < distance(first) ? other : first;
    return result.map((value, i) => {
      const explicitTurns = i === axis && Math.abs(degrees) >= 180;
      if (!explicitTurns && base[i] >= -180 && base[i] < 180) return value;
      const reference = base[i] + (i === axis ? degrees : 0);
      return reference + wrap(value - reference);
    });
  }

  function projectBoxEdges(camera, corners) {
    const edges = [];
    for (let i = 0; i < 8; i++) {
      for (let axis = 0; axis < 3; axis++) {
        const j = i ^ (1 << axis);
        if (j > i) {
          const segment = camera.projectSegment(corners[i], corners[j]);
          if (segment) edges.push(segment);
        }
      }
    }
    return edges;
  }

  function aabbCorners(min, max, toWorld) {
    const corners = [];
    for (let i = 0; i < 8; i++) {
      corners.push(toWorld([
        i & 1 ? max[0] : min[0],
        i & 2 ? max[1] : min[1],
        i & 4 ? max[2] : min[2]
      ]));
    }
    return corners;
  }

  function emptyBounds() {
    return {
      min: [Infinity, Infinity, Infinity],
      max: [-Infinity, -Infinity, -Infinity],
      fbMin: [Infinity, Infinity, Infinity],
      fbMax: [-Infinity, -Infinity, -Infinity],
      hasSolid: false
    };
  }

  function pushBoundPt(b, pt, isSolid) {
    for (let k = 0; k < 3; k++) {
      if (pt[k] < b.fbMin[k]) b.fbMin[k] = pt[k];
      if (pt[k] > b.fbMax[k]) b.fbMax[k] = pt[k];
      if (isSolid) {
        if (pt[k] < b.min[k]) b.min[k] = pt[k];
        if (pt[k] > b.max[k]) b.max[k] = pt[k];
      }
    }
    if (isSolid) b.hasSolid = true;
  }

  function boundsOfMesh(vertices) {
    let bounds = meshBoundsCache.get(vertices);
    if (bounds) return bounds;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let offset = 0; offset < vertices.length; offset += 8) {
      for (let axis = 0; axis < 3; axis++) {
        const value = vertices[offset + axis];
        min[axis] = Math.min(min[axis], value);
        max[axis] = Math.max(max[axis], value);
      }
    }
    bounds = [min, max];
    meshBoundsCache.set(vertices, bounds);
    return bounds;
  }

  function invert3x3(b0, b1, b2) {
    const a00 = b0[0], a01 = b1[0], a02 = b2[0];
    const a10 = b0[1], a11 = b1[1], a12 = b2[1];
    const a20 = b0[2], a21 = b1[2], a22 = b2[2];
    const c00 = a11 * a22 - a12 * a21;
    const c01 = a12 * a20 - a10 * a22;
    const c02 = a10 * a21 - a11 * a20;
    const det = a00 * c00 + a01 * c01 + a02 * c02;
    if (Math.abs(det) < 1e-14) return null;
    const invDet = 1 / det;
    return [
      c00 * invDet, (a02 * a21 - a01 * a22) * invDet, (a01 * a12 - a02 * a11) * invDet,
      c01 * invDet, (a00 * a22 - a02 * a20) * invDet, (a02 * a10 - a00 * a12) * invDet,
      c02 * invDet, (a01 * a20 - a00 * a21) * invDet, (a00 * a11 - a01 * a10) * invDet
    ];
  }

  function meshInstance(camera, point, normal, overlay) {
    const origin = point([0, 0, 0]);
    const basis = axes.map(axis => subtract(point(axis), origin));
    const clip = camera.projectClip(origin);
    const matrix = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const ax = basis[a];
      const ca = camera.projectClip([origin[0] + ax[0], origin[1] + ax[1], origin[2] + ax[2]]);
      const o = a * 4;
      matrix[o] = ca[0] - clip[0];
      matrix[o + 1] = ca[1] - clip[1];
      matrix[o + 2] = ca[2] - clip[2];
      matrix[o + 3] = ca[3] - clip[3];
    }
    const n0 = normal(axes[0]), n1 = normal(axes[1]), n2 = normal(axes[2]);
    return {
      origin,
      basis,
      values: new Float32Array([
        matrix[0], matrix[1], matrix[2], matrix[3],
        matrix[4], matrix[5], matrix[6], matrix[7],
        matrix[8], matrix[9], matrix[10], matrix[11],
        clip[0], clip[1], clip[2], clip[3],
        dot(n0, lightDirection), dot(n1, lightDirection), dot(n2, lightDirection), overlay
      ])
    };
  }

  function cacheSetBounded(map, key, val, maxEntries = 512) {
    if (map.size >= maxEntries) {
      const first = map.keys().next().value;
      if (first !== undefined) map.delete(first);
    }
    map.set(key, val);
    return val;
  }

  function getCharCubeMesh(cube, origin, grow, partScale, rounding, aspectFactor) {
    const off = cube.offset ? [cube.offset[0] * partScale[0], cube.offset[1] * partScale[1], cube.offset[2] * partScale[2]] : [0, 0, 0];
    const key = `${cube.size.join(',')}|${cube.top}|${origin.join(',')}|${grow}|${partScale.join(',')}|${rounding}|${aspectFactor}|${off.join(',')}`;
    const cached = charLayerMeshCache.get(key);
    if (cached) return cached;
    const regions = atlas(origin, ...cube.size).map(([u, v, w, h]) => [u / 64, v * aspectFactor / 64, w / 64, h * aspectFactor / 64]);
    const box = boxFaces(cube, grow, partScale);
    const bounds = [box[0][0][3].slice(), box[0][0][1].slice()];
    bounds[0][2] = box[1][0][0][2];
    const boxMin = [bounds[0][0] + off[0], bounds[0][1] + off[1], bounds[0][2] + off[2]];
    const boxMax = [bounds[1][0] + off[0], bounds[1][1] + off[1], bounds[1][2] + off[2]];
    const arr = [];
    for (let i = 0; i < box.length; i++) {
      const [corners, faceNormal] = box[i];
      roundedFace(corners, faceNormal, regions[i], bounds, rounding, (points, normals, regionOrUvs) => {
        const texels = faceTexels(regionOrUvs);
        const smooth = Array.isArray(normals[0]);
        for (const index of triangles) {
          const pt = points[index];
          const n = smooth ? normals[index] : normals;
          const [u, v] = texels[index];
          arr.push(pt[0] + off[0], pt[1] + off[1], pt[2] + off[2], n[0], n[1], n[2], u, v);
        }
      });
    }
    return cacheSetBounded(charLayerMeshCache, key, { vertices: new Float32Array(arr), boxMin, boxMax, bounds, off });
  }

  function getMobPartMesh(mob, modelId, partId, mesh, mobAtlas, mobRegMap, rounding) {
    if (mobAtlas.revision !== mobPartMeshCacheRev) {
      mobPartMeshCache.clear();
      mobPartMeshCacheRev = mobAtlas.revision;
    }
    const key = `${mobRegMap ? mob.id : modelId}:${partId}:${rounding}`;
    const cached = mobPartMeshCache.get(key);
    if (cached) return cached;
    const texW = mobAtlas.image.width || 1;
    const texH = mobAtlas.image.height || 1;
    const solidArr = [];
    const trArr = [];
    const b = emptyBounds();
    for (let f = 0; f < mesh.length; f++) {
      const face = mesh[f];
      const isSolid = !face.tr;
      for (let c = 0; c < face.corners.length; c++) pushBoundPt(b, face.corners[c], isSolid);
      const reg = mobRegMap?.get(face.texKey) || mobAtlas.regions.get(face.texKey);
      if (!reg) continue;
      const [rx, ry, rw, rh] = reg;
      const texels = face.uvs.map(([u, v]) => [(rx + u * rw) / texW, (ry + v * rh) / texH]);
      const targetArr = face.tr ? trArr : solidArr;
      roundedFace(face.corners, face.normal, texels, face.bounds, rounding, (points, normals, uv) => {
        const uvs = faceTexels(uv);
        const smooth = Array.isArray(normals[0]);
        const indices = points.length === 3 ? [0, 1, 2] : triangles;
        for (const index of indices) {
          const pt = points[index];
          const n = smooth ? normals[index] : normals;
          const [tu, tv] = uvs[index];
          targetArr.push(pt[0], pt[1], pt[2], n[0], n[1], n[2], tu, tv);
        }
      });
    }
    return cacheSetBounded(mobPartMeshCache, key, {
      solidVerts: solidArr.length ? new Float32Array(solidArr) : null,
      trVerts: trArr.length ? new Float32Array(trArr) : null,
      min: b.hasSolid ? b.min : b.fbMin,
      max: b.hasSolid ? b.max : b.fbMax,
      hasBounds: Number.isFinite(b.fbMin[0])
    });
  }

  function buildStaticBlockWorldBatches(blocks, blockAtlas, blockVariantAtlases, capture = null) {
    if (!blockAtlas || !blocks.length) return [];
    const { occupiedCells, blockParts, blockFrame, rotateXZ } = window.BurnStudioSceneBlocks;
    const occupiedByAtlas = new Map();
    const batches = new Map();
    const atlasFor = block => blockVariantAtlases?.get(block.id) || (block.textureSource && blockVariantAtlases?.get(block.textureSource)) || blockAtlas;
    for (let bi = 0; bi < blocks.length; bi++) {
      const block = blocks[bi];
      if (block.hidden) continue;
      const bAtlas = atlasFor(block);
      if (!bAtlas?.defs?.has(block.id)) continue;
      const occupancyAtlas = blockVariantAtlases?.has(block.id) ? blockAtlas : bAtlas;
      let occupied = occupiedByAtlas.get(occupancyAtlas);
      if (!occupied) {
        occupied = occupiedCells(blocks, occupancyAtlas.defs);
        occupiedByAtlas.set(occupancyAtlas, occupied);
      }
      let batchBuf = batches.get(bAtlas);
      if (!batchBuf) {
        batchBuf = [];
        batches.set(bAtlas, batchBuf);
      }
      const frame = block.transform && blockFrame(block, bAtlas.defs);
      // Editable blocks must retain faces currently hidden by their neighbours.
      const cube = !capture && !frame && block.rot % 90 === 0 && isOpaqueCube(bAtlas.defs.get(block.id));
      const invW = 1 / (bAtlas.image.width || 1);
      const invH = 1 / (bAtlas.image.height || 1);
      for (const { origin, quads, rot } of blockParts(block, bAtlas.defs, occupied)) {
        for (let qi = 0; qi < quads.length; qi++) {
          const q = quads[qi];
          const normal = rotateXZ(q.normal, rot);
          if (cube) {
            const adjacent = add(block.cell, normal);
            const neighbor = occupied.get(adjacent.join());
            if (neighbor && !neighbor.transform && neighbor.rot % 90 === 0 && neighbor.cell.every((v, i) => v === adjacent[i]) &&
                isOpaqueCube(atlasFor(neighbor).defs.get(neighbor.id))) continue;
          }
          const finalNormal = frame ? normalize(frame.normal(normal)) : normal;
          const lightVal = 0.77 + 0.23 * dot(finalNormal, lightDirection);
          const texels = faceTexels(q.texels);
          const corners = q.corners;
          const indices = corners.length === 3 ? [0, 1, 2] : triangles;
          for (let ii = 0; ii < indices.length; ii++) {
            const idx = indices[ii];
            const rc = rotateXZ(corners[idx], rot);
            let wx = origin[0] + rc[0], wy = origin[1] + rc[1], wz = origin[2] + rc[2];
            if (frame) {
              const fp = frame.point([wx, wy, wz]);
              wx = fp[0]; wy = fp[1]; wz = fp[2];
            }
            const t = texels[idx];
            if (capture) batchBuf.push(wx, wy, wz, ...finalNormal, t[0]*invW, t[1]*invH);
            else batchBuf.push(wx, wy, wz, 1.0, t[0] * invW, t[1] * invH, lightVal, 1.0);
          }
        }
      }
      if (capture && batchBuf.length) {
        capture.block(block, frame || blockFrame(block, bAtlas.defs), bAtlas.image, batchBuf);
        batchBuf.length = 0;
      }
    }
    const out = [];
    for (const [atlasObj, arr] of batches) {
      if (arr.length) out.push({ atlas: atlasObj, vertices: new Float32Array(arr) });
    }
    return out;
  }

  function buildGeometry(scene, canvas) {
    const { cam, crop, mobs = [], picking = false } = scene;
    const { width, height } = canvas;
    const camera = createCamera(cam, width, height, crop);
    const dynamicCharVerts = new Map();
    const charBatches = [];
    const mobSolidBatches = new Map();
    const mobTrBatches = new Map();
    const dynamicMobVerts = [];
    const dynamicMobTrVerts = [];
    const importedBatches = new Map();
    const pickTargets = [];
    const mobViews = new Map();
    const charViews = new Map();
    const bodyCenters = [];

    const charList = scene.characters?.length
      ? scene.characters
      : (scene.skin && scene.parts ? [{ id: 1, skin: scene.skin, parts: scene.parts, slim: scene.slim, characterRoot: scene.characterRoot }] : []);

    function appendFallbackFace(buffer, corners, normal, region, texture, overlay) {
      const shade = n => 0.77 + 0.23 * dot(n, lightDirection);
      const texels = faceTexels(region);
      const indices = corners.length === 3 ? [0, 1, 2] : triangles;
      const smooth = Array.isArray(normal[0]);
      const lighting = smooth ? normal.map(shade) : shade(normal);
      const clipCorners = corners.map(camera.projectClip);
      if (clipCorners.every(c => c[3] <= 0)) return;
      for (const index of indices) {
        const [tx, ty] = texels[index];
        const [cx, cy, cz, cw] = clipCorners[index];
        buffer.push(cx, cy, cz, cw, tx / texture.width, ty / texture.height, smooth ? lighting[index] : lighting, Number(overlay));
      }
    }

    for (const ch of charList) {
      const { id: charId, skin, parts, slim, characterRoot } = ch;
      if (!skin || !parts) continue;
      const skinScale = (skin.width || 64) / 64;
      const aspectFactor = (skin.width || 64) / (skin.height || 64);
      const model = ch.model || rig(slim, skin.height === 32);
      const body = model.find(part => part.id === 'body');
      const bodyTransform = parts.body;
      const bodyScale = bodyTransform.scale || [1, 1, 1];
      const bodyRotation = joint(bodyTransform.rotation);
      const bodyCenter = add(body.pivot, bodyTransform.position);

      const charRoot = characterRoot || { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] };
      const charScale = charRoot.scale || [1, 1, 1];
      const uniformCharScale = Math.abs(charScale[0] - charScale[1]) < 1e-4 && Math.abs(charScale[1] - charScale[2]) < 1e-4;
      const charRot = joint(charRoot.rotation || [0, 0, 0]);
      const charPivotBase = add([0, 16, 0], charRoot.pivot || [0, 0, 0]);
      const charPivot = add(multiply(charPivotBase, charScale), charRoot.position || [0, 0, 0]);
      const charPoint = p => add(charPivot, charRot(multiply(subtract(p, charPivotBase), charScale)));
      const charNormal = n => normalize(charRot([n[0] / (charScale[0] || 1), n[1] / (charScale[1] || 1), n[2] / (charScale[2] || 1)]));
      const charAxes = axes.map(charRot);
      scene.capture?.character(ch, charPivot, charAxes);
      const wholeBounds = emptyBounds();
      const partViews = {};
      charViews.set(charId, partViews);
      bodyCenters.push({ center: charPoint(bodyCenter), parts });

      const needCharView = picking || charId === scene.activeCharId || Boolean(scene.selectedCharIds?.has(charId));
      const bodyPivot = bodyTransform.pivot || [0, 0, 0];
      for (const part of model) {
        const transform = parts[part.id];
        const partScale = transform.scale || [1, 1, 1];
        const partPivot = transform.pivot || [0, 0, 0];
        const scaledPivot = multiply(partPivot, partScale);
        const local = joint(transform.rotation);
        let center;
        if (part.parent === 'body') {
          const rel = subtract(part.pivot, add(body.pivot, bodyPivot));
          const scaledRel = [rel[0] * bodyScale[0], rel[1] * bodyScale[1], rel[2] * bodyScale[2]];
          center = add(bodyCenter, bodyRotation(add(scaledRel, transform.position)));
        } else {
          center = add(part.pivot, transform.position);
        }

        const orient = part.parent ? bodyRotation : point => point;
        const orientLocal = ([x, y, z]) => orient(local([part.mirror ? -x : x, y, z]));
        const viewCenter = charPoint(center);
        const view = partViews[part.id] = {
          pivot3D: viewCenter,
          pivot: camera.project(viewCenter),
          parent: part.parent,
          positionAxes: axes.map(ax => charRot(orient(ax))),
          localAxes: axes.map(axis => charRot(orient(local(axis)))),
          outline: [],
          boxEdges: []
        };

        const toWorld = corner => charPoint(add(center, orientLocal(subtract(corner, scaledPivot))));
        const mapNormal = n => charNormal(normalize(orientLocal(n)));
        const partBounds = part.boxes ? emptyBounds() : null;
        const roundingVal = transform.rounding || 0;
        const useGpu = uniformCharScale || roundingVal <= 0;
        const instBase = meshInstance(camera, toWorld, mapNormal, 0);
        let instOuter = null;

        function pushCornerBounds(bMin, bMax, isSolid) {
          for (let ci = 0; ci < 8; ci++) {
            const wp = toWorld([
              ci & 1 ? bMax[0] : bMin[0],
              ci & 2 ? bMax[1] : bMin[1],
              ci & 4 ? bMax[2] : bMin[2]
            ]);
            if (needCharView) {
              const d = subtract(wp, charPivot);
              pushBoundPt(wholeBounds, charAxes.map(ax => dot(d, ax)), isSolid);
            }
          }
        }

        function appendLayer(cube, origin, grow, overlay) {
          const cubeMesh = getCharCubeMesh(cube, origin, grow, partScale, roundingVal, aspectFactor);
          if (scene.capture) {
            scene.capture.limb(part, viewCenter, view.localAxes, cubeMesh.vertices, toWorld, mapNormal, skin, overlay);
            return;
          }
          const isSolid = !overlay || !transform.base;
          pushCornerBounds(cubeMesh.boxMin, cubeMesh.boxMax, isSolid);
          if (partBounds) {
            pushBoundPt(partBounds, cubeMesh.boxMin, true);
            pushBoundPt(partBounds, cubeMesh.boxMax, true);
          } else if (needCharView) {
            view.boxEdges = projectBoxEdges(camera, aabbCorners(cubeMesh.bounds[0], cubeMesh.bounds[1], toWorld));
          }

          if (picking) {
            pickTargets.push({
              kind: 'player',
              id: { charId, part: part.id },
              vertices: cubeMesh.vertices,
              bounds: [cubeMesh.boxMin, cubeMesh.boxMax],
              origin: instBase.origin,
              basis: instBase.basis,
              overlay: Boolean(overlay),
              skin
            });
          }

          if (useGpu) {
            let instVals = instBase.values;
            if (overlay) {
              if (!instOuter) {
                instOuter = new Float32Array(instBase.values);
                instOuter[19] = 1;
              }
              instVals = instOuter;
            }
            charBatches.push({ skin, vertices: cubeMesh.vertices, values: instVals });
          } else {
            let verts = dynamicCharVerts.get(skin);
            if (!verts) {
              verts = [];
              dynamicCharVerts.set(skin, verts);
            }
            const regions = atlas(origin, ...cube.size).map(([u, v, w, h]) => [u * skinScale, v * skinScale, w * skinScale, h * skinScale]);
            const box = boxFaces(cube, grow, partScale);
            for (let i = 0; i < box.length; i++) {
              const [corners, normal] = box[i];
              roundedFace(corners, normal, regions[i], cubeMesh.bounds, roundingVal, (points, normals, uv) => {
                const worldCorners = points.map(corner => toWorld(add(corner, cubeMesh.off)));
                appendFallbackFace(verts, worldCorners,
                  Array.isArray(normals[0]) ? normals.map(mapNormal) : mapNormal(normals), uv, skin, overlay);
              });
            }
          }
        }

        if (part.boxes) {
          if (transform.base) {
            for (const cube of part.boxes) appendLayer(cube, cube.base, 0, false);
            if (partBounds && needCharView) {
              view.boxEdges = projectBoxEdges(camera, aabbCorners(partBounds.min, partBounds.max, toWorld));
            }
          }
        } else {
          if (transform.base) appendLayer(part, part.base, 0, false);
          if (transform.outer && part.outer) appendLayer(part, part.outer, part.inflate ?? 0.25, true);
        }
      }

      if (needCharView) {
        const wMin = wholeBounds.hasSolid ? wholeBounds.min : wholeBounds.fbMin;
        const wMax = wholeBounds.hasSolid ? wholeBounds.max : wholeBounds.fbMax;
        partViews.whole = {
          pivot3D: charPivot,
          pivot: camera.project(charPivot),
          parent: null,
          positionAxes: axes,
          localAxes: charAxes,
          hitBounds: Number.isFinite(wMin[0]) ? [wMin, wMax] : null,
          outline: [],
          boxEdges: Number.isFinite(wMin[0]) ? projectBoxEdges(
            camera,
            aabbCorners(wMin, wMax, ([lx, ly, lz]) => [
              charPivot[0] + charAxes[0][0] * lx + charAxes[1][0] * ly + charAxes[2][0] * lz,
              charPivot[1] + charAxes[0][1] * lx + charAxes[1][1] * ly + charAxes[2][1] * lz,
              charPivot[2] + charAxes[0][2] * lx + charAxes[1][2] * ly + charAxes[2][2] * lz
            ])
          ) : []
        };
      }
    }

    if (mobs.length) {
      const { visit, atlasForMobs } = window.BurnStudioSceneMobs;
      const mobAtlas = scene.mobAtlas || atlasForMobs(mobs, scene.onMobTextureReady);
      for (const mob of mobs) {
        if (mob.hidden) continue;
        const model = window.BurnStudioSceneMobs.models.get(mob.model);
        const imported = scene.itemTextures?.get(mob.id) || model?.imported;
        const needMobView = picking || mob.id === scene.selectedMobId || Boolean(scene.selectedMobIds?.has(mob.id));
        const parentParts = imported && needMobView ? new Map(model.parts.map(part => [part.id, part.parent])) : null;
        const mobRegMap = mobAtlas.mobRegions?.get(mob.id);
        const views = new Map();
        const partBoxes = new Map();
        mobViews.set(mob.id, views);
        scene.capture?.mob(mob, model);
        visit(mob, (part, center, positionAxes, localAxes, mesh, point, normal) => {
          scene.capture?.part(part, center, localAxes);
          const outline = [];
          const partScale = axes.map(ax => Math.hypot(...subtract(point(ax), point([0, 0, 0]))));
          views.set(part, { pivot3D: center, pivot: camera.project(center), positionAxes, localAxes, partScale, outline, boxEdges: [] });
          if (needMobView) partBoxes.set(part, emptyBounds());
          const id = picking ? { mobId: mob.id, part } : null;
          const rootView = views.get('root');
          const rootBounds = needMobView ? partBoxes.get('root') : null;
          const pBounds = needMobView ? partBoxes.get(part) : null;
          if (imported) {
            for (const batch of imported.batches) {
              if ((batch.part || 'root') !== part) continue;
              const texture = imported.gpuTextures?.[batch.texture];
              if (!texture && scene.capture) throw Error('Missing texture: ' + mob.model);
              if (!texture) continue;
              if (scene.capture) {
                scene.capture.surface(batch.vertices, point, normal, texture.image, batch.transparent ? 'BLEND' : 'MASK');
                continue;
              }
              let output = importedBatches.get(batch);
              if (!output) {
                output = { texture, vertices: batch.vertices, transparent: Boolean(batch.transparent), instances: [] };
                importedBatches.set(batch, output);
              }
              const instance = meshInstance(camera, point, normal, batch.transparent ? 2 : 1);
              output.instances.push(instance.values);
              if (picking || needMobView) {
                const bounds = boundsOfMesh(batch.vertices);
                if (picking) pickTargets.push({ kind: 'mob', id, bounds, vertices: batch.vertices, origin: instance.origin, basis: instance.basis, overlay: false });
                if (needMobView) {
                  const corners = aabbCorners(...bounds, point);
                  for (let ancestor = part; ancestor; ancestor = parentParts.get(ancestor)) {
                    const view = views.get(ancestor);
                    for (const corner of corners) {
                      const delta = subtract(corner, view.pivot3D);
                      pushBoundPt(partBoxes.get(ancestor), view.localAxes.map(axis => dot(delta, axis)), true);
                    }
                  }
                }
              }
            }
          }
          if (mesh.length) {
            const roundingVal = mob.rounding?.[part] ?? mob.rounding?.root ?? 0;
            const mobMesh = getMobPartMesh(mob, mob.model, part, mesh, mobAtlas, mobRegMap, roundingVal);
            if (scene.capture) {
              if (mobMesh.solidVerts) scene.capture.surface(mobMesh.solidVerts, point, normal, mobAtlas.image, 'MASK');
              if (mobMesh.trVerts) scene.capture.surface(mobMesh.trVerts, point, normal, mobAtlas.image, 'BLEND');
              return;
            }
            if (needMobView && mobMesh.hasBounds) {
              for (let ci = 0; ci < 8; ci++) {
                const wp = point([
                  ci & 1 ? mobMesh.max[0] : mobMesh.min[0],
                  ci & 2 ? mobMesh.max[1] : mobMesh.min[1],
                  ci & 4 ? mobMesh.max[2] : mobMesh.min[2]
                ]);
                if (part !== 'root') {
                  const dPart = subtract(wp, center);
                  pushBoundPt(pBounds, localAxes.map(ax => dot(dPart, ax)), true);
                }
                const dRoot = subtract(wp, rootView.pivot3D);
                pushBoundPt(rootBounds, rootView.localAxes.map(ax => dot(dRoot, ax)), true);
              }
            }
            const inst = meshInstance(camera, point, normal, 1);
            const uniformMobScale = Math.abs(partScale[0] - partScale[1]) < 1e-4 && Math.abs(partScale[1] - partScale[2]) < 1e-4;
            if (picking) {
              if (mobMesh.solidVerts) {
                pickTargets.push({
                  kind: 'mob', id, vertices: mobMesh.solidVerts, bounds: boundsOfMesh(mobMesh.solidVerts),
                  origin: inst.origin, basis: inst.basis, overlay: false
                });
              }
              if (mobMesh.trVerts) {
                pickTargets.push({
                  kind: 'mob', id, vertices: mobMesh.trVerts, bounds: boundsOfMesh(mobMesh.trVerts),
                  origin: inst.origin, basis: inst.basis, overlay: false
                });
              }
            }
            if (uniformMobScale || roundingVal <= 0) {
              if (mobMesh.solidVerts) {
                let list = mobSolidBatches.get(mobMesh.solidVerts);
                if (!list) { list = []; mobSolidBatches.set(mobMesh.solidVerts, list); }
                list.push(inst.values);
              }
              if (mobMesh.trVerts) {
                let trInst = mobMesh.solidVerts ? new Float32Array(inst.values) : inst.values;
                trInst[19] = 2;
                let list = mobTrBatches.get(mobMesh.trVerts);
                if (!list) { list = []; mobTrBatches.set(mobMesh.trVerts, list); }
                list.push(trInst);
              }
            } else {
              for (const face of mesh) {
                const reg = mobRegMap?.get(face.texKey) || mobAtlas.regions.get(face.texKey);
                if (!reg) continue;
                const [rx, ry, rw, rh] = reg;
                const texels = face.uvs.map(([u, v]) => [rx + u * rw, ry + v * rh]);
                const targetBuf = face.tr ? dynamicMobTrVerts : dynamicMobVerts;
                roundedFace(face.corners, face.normal, texels, face.bounds, roundingVal, (points, normals, uv) => {
                  appendFallbackFace(targetBuf, points.map(point),
                    Array.isArray(normals[0]) ? normals.map(normal) : normal(normals),
                    uv, mobAtlas.image, face.tr ? 2 : 1);
                });
              }
            }
          }
        });
        if (needMobView) {
          for (const [part, view] of views) {
            const b = partBoxes.get(part);
            const min = b?.hasSolid ? b.min : b?.fbMin;
            const max = b?.hasSolid ? b.max : b?.fbMax;
            if (!min || !Number.isFinite(min[0])) continue;
            const [minX, minY, minZ] = min;
            const [maxX, maxY, maxZ] = max;
            const [ax0, ax1, ax2] = view.localAxes;
            view.boxEdges = projectBoxEdges(
              camera,
              aabbCorners([minX, minY, minZ], [maxX, maxY, maxZ], ([lx, ly, lz]) => [
                view.pivot3D[0] + ax0[0] * lx + ax1[0] * ly + ax2[0] * lz,
                view.pivot3D[1] + ax0[1] * lx + ax1[1] * ly + ax2[1] * lz,
                view.pivot3D[2] + ax0[2] * lx + ax1[2] * ly + ax2[2] * lz
              ])
            );
          }
        }
      }
    }
    const activeParts = charViews.get(scene.activeCharId) || charViews.values().next().value || {};
    return {
      charBatches,
      dynamicCharVerts,
      mobSolidBatches,
      mobTrBatches,
      dynamicMobVerts,
      dynamicMobTrVerts,
      importedBatches,
      pickTargets,
      mobViews,
      charViews,
      parts: activeParts,
      camera,
      bodyCenters
    };
  }

  function characterBoxDepth(camera, view, x, y) {
    if (!view?.hitBounds) return Infinity;
    const [min, max] = view.hitBounds;
    const ray = camera.unprojectRay(x, y);
    const origin = subtract(ray.origin, view.pivot3D);
    let near = 0;
    let far = Infinity;
    for (let i = 0; i < 3; i++) {
      const start = dot(origin, view.localAxes[i]);
      const direction = dot(ray.dir, view.localAxes[i]);
      if (Math.abs(direction) < 1e-8) {
        if (start < min[i] || start > max[i]) return Infinity;
        continue;
      }
      const a = (min[i] - start) / direction;
      const b = (max[i] - start) / direction;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
      if (near > far) return Infinity;
    }
    const clip = camera.projectClip(add(ray.origin, scale3(ray.dir, near)));
    if (clip[3] <= 0) return Infinity;
    const depth = clip[2] / clip[3];
    return depth <= 1 ? Math.max(-1, depth) : Infinity;
  }

  function rayCrossesBounds(origin, direction, [min, max], limit) {
    let near = 0, far = limit;
    for (let axis = 0; axis < 3; axis++) {
      if (Math.abs(direction[axis]) < 1e-14) {
        if (origin[axis] < min[axis] || origin[axis] > max[axis]) return false;
        continue;
      }
      const a = (min[axis] - origin[axis]) / direction[axis];
      const b = (max[axis] - origin[axis]) / direction[axis];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
      if (near > far) return false;
    }
    return true;
  }

  function chunksOfMesh(vertices) {
    let chunks = meshChunksCache.get(vertices);
    if (chunks) return chunks;
    const chunkFloats = 256 * 24;
    if (vertices.length <= chunkFloats) {
      chunks = null;
      meshChunksCache.set(vertices, chunks);
      return chunks;
    }
    chunks = [];
    for (let start = 0; start < vertices.length; start += chunkFloats) {
      const end = Math.min(vertices.length, start + chunkFloats);
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let offset = start; offset < end; offset += 8) {
        const vx = vertices[offset], vy = vertices[offset + 1], vz = vertices[offset + 2];
        if (vx < min[0]) min[0] = vx;
        if (vx > max[0]) max[0] = vx;
        if (vy < min[1]) min[1] = vy;
        if (vy > max[1]) max[1] = vy;
        if (vz < min[2]) min[2] = vz;
        if (vz > max[2]) max[2] = vz;
      }
      chunks.push({ bounds: [min, max], start, end });
    }
    meshChunksCache.set(vertices, chunks);
    return chunks;
  }

  function pickUnifiedRay(targets, camera, getSkinAlpha, x, y) {
    if (!targets.length) return null;
    const ray = camera.unprojectRay(x, y);
    let nearest = Infinity;
    let best = null;
    for (let t = 0; t < targets.length; t++) {
      const target = targets[t];
      const inv = invert3x3(target.basis[0], target.basis[1], target.basis[2]);
      if (!inv) continue;
      const dxR = ray.origin[0] - target.origin[0];
      const dyR = ray.origin[1] - target.origin[1];
      const dzR = ray.origin[2] - target.origin[2];
      const origin = [
        inv[0] * dxR + inv[1] * dyR + inv[2] * dzR,
        inv[3] * dxR + inv[4] * dyR + inv[5] * dzR,
        inv[6] * dxR + inv[7] * dyR + inv[8] * dzR
      ];
      const dir = [
        inv[0] * ray.dir[0] + inv[1] * ray.dir[1] + inv[2] * ray.dir[2],
        inv[3] * ray.dir[0] + inv[4] * ray.dir[1] + inv[5] * ray.dir[2],
        inv[6] * ray.dir[0] + inv[7] * ray.dir[1] + inv[8] * ray.dir[2]
      ];
      const bounds = target.bounds || boundsOfMesh(target.vertices);
      if (!rayCrossesBounds(origin, dir, bounds, nearest)) continue;
      const [ox, oy, oz] = origin, [dx, dy, dz] = dir;
      const v = target.vertices;
      const chunks = chunksOfMesh(v);
      const ranges = chunks || [{ bounds: null, start: 0, end: v.length }];
      const alphaMask = target.overlay && target.kind === 'player' && target.skin ? getSkinAlpha(target.skin) : null;
      for (let r = 0; r < ranges.length; r++) {
        const range = ranges[r];
        if (range.bounds && !rayCrossesBounds(origin, dir, range.bounds, nearest)) continue;
        for (let i = range.start; i < range.end; i += 24) {
          const x1 = v[i+8] - v[i], y1 = v[i+9] - v[i+1], z1 = v[i+10] - v[i+2];
          const x2 = v[i+16] - v[i], y2 = v[i+17] - v[i+1], z2 = v[i+18] - v[i+2];
          const px = dy*z2 - dz*y2, py = dz*x2 - dx*z2, pz = dx*y2 - dy*x2;
          const determinant = x1*px + y1*py + z1*pz;
          if (Math.abs(determinant) < 1e-14) continue;
          const tx = ox - v[i], ty = oy - v[i+1], tz = oz - v[i+2];
          const u = (tx*px + ty*py + tz*pz) / determinant;
          if (u < 0 || u > 1) continue;
          const qx = ty*z1 - tz*y1, qy = tz*x1 - tx*z1, qz = tx*y1 - ty*x1;
          const w = (dx*qx + dy*qy + dz*qz) / determinant;
          if (w < 0 || u+w > 1) continue;
          const distance = (x2*qx + y2*qy + z2*qz) / determinant;
          if (distance < 0 || distance >= nearest) continue;
          if (alphaMask) {
            const b0 = 1 - u - w;
            const tu = b0 * v[i+6] + u * v[i+14] + w * v[i+22];
            const tv = b0 * v[i+7] + u * v[i+15] + w * v[i+23];
            const ax = Math.min(alphaMask.width - 1, Math.max(0, Math.floor(tu * alphaMask.width)));
            const ay = Math.min(alphaMask.height - 1, Math.max(0, Math.floor(tv * alphaMask.height)));
            const bit = ay * alphaMask.width + ax;
            if (!((alphaMask.bits[bit >> 3] >> (bit & 7)) & 1)) continue;
          }
          const clip = camera.projectClip(add(ray.origin, scale3(ray.dir, distance)));
          if (clip[3] <= 0 || clip[2] < -clip[3] || clip[2] > clip[3]) continue;
          nearest = distance;
          best = { kind: target.kind, id: target.id, depth: clip[2] / clip[3], distance };
        }
      }
    }
    return best;
  }

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  function drawGroundShadow(output, camera, bodyCenter, parts) {
    const legScaleX = Math.max(parts.leftLeg?.scale?.[0] ?? 1, parts.rightLeg?.scale?.[0] ?? 1);
    const sx = bodyCenter?.[0] ?? (parts.body?.position?.[0] ?? 0);
    const sz = bodyCenter?.[2] ?? (parts.body?.position?.[2] ?? 0);
    const c = camera.project([sx, 0, sz]);
    const rx = camera.project([sx + 8 * legScaleX, 0, sz]);
    const rz = camera.project([sx, 0, sz + 8 * legScaleX]);
    if (!c || !rx || !rz) return;

    const u = [rx[0] - c[0], rx[1] - c[1]];
    const v = [rz[0] - c[0], rz[1] - c[1]];
    if (Math.hypot(u[0], u[1]) < 1 || Math.hypot(v[0], v[1]) < 1) return;

    output.save();
    output.setTransform(u[0], u[1], v[0], v[1], c[0], c[1]);
    const shadow = output.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, 'rgb(0 0 0 / 0.42)');
    shadow.addColorStop(0.7, 'rgb(0 0 0 / 0.16)');
    shadow.addColorStop(1, 'rgb(0 0 0 / 0)');
    output.fillStyle = shadow;
    output.fillRect(-1, -1, 2, 2);
    output.restore();
  }

  function sharpenImage(ctx, width, height, strength) {
    const image = ctx.getImageData(0, 0, width, height);
    const { data } = image;
    const stride = width * 4;
    function readLuminance(row, luminance) {
      for (let x = 0, i = row * stride; x < width; x++, i += 4) {
        luminance[x] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      }
    }

    // Keep the original luminance for adjacent rows while writing the sharpened colors.
    let above = new Float32Array(width);
    let current = new Float32Array(width);
    let below = new Float32Array(width);
    readLuminance(0, current);
    if (height > 1) readLuminance(1, below);

    for (let y = 0; y < height; y++) {
      for (let x = 0, i = y * stride; x < width; x++, i += 4) {
        if (!data[i + 3]) continue;
        // Weight samples by alpha so empty pixels don't produce dark outlines.
        const leftAlpha = x > 0 ? data[i - 1] : 0;
        const rightAlpha = x + 1 < width ? data[i + 7] : 0;
        const aboveAlpha = y > 0 ? data[i - stride + 3] : 0;
        const belowAlpha = y + 1 < height ? data[i + stride + 3] : 0;
        const weight = leftAlpha + rightAlpha + aboveAlpha + belowAlpha;
        if (!weight) continue;

        const average = (
          (current[x - 1] ?? 0) * leftAlpha +
          (current[x + 1] ?? 0) * rightAlpha +
          above[x] * aboveAlpha +
          below[x] * belowAlpha
        ) / weight;
        const delta = (current[x] - average) * strength;
        data[i] += delta;
        data[i + 1] += delta;
        data[i + 2] += delta;
      }

      const buffer = above;
      above = current;
      current = below;
      below = buffer;
      if (y + 2 < height) readLuminance(y + 2, below);
    }
    ctx.putImageData(image, 0, 0);
  }

  function create(canvas, matte) {
    const output = canvas.getContext('2d');
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const gl = layer.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!output || !gl) throw new Error('Canvas rendering is unavailable');

    const program = gl.createProgram();
    const vertex = compile(gl, gl.VERTEX_SHADER, `
      attribute vec4 position;
      attribute vec2 uv;
      attribute vec3 lighting;
      attribute vec4 meshX, meshY, meshZ, meshOrigin, meshLight;
      uniform int uRenderMode;
      uniform mat4 uViewProj;
      varying vec2 texel;
      varying vec2 shade;
      void main() {
        if (uRenderMode == 1) {
          gl_Position = mat4(meshX, meshY, meshZ, meshOrigin) * position;
          shade = vec2(0.77 + 0.23 * dot(lighting, meshLight.xyz), meshLight.w);
        } else if (uRenderMode == 2) {
          gl_Position = uViewProj * position;
          shade = lighting.xy;
        } else {
          gl_Position = position;
          shade = lighting.xy;
        }
        texel = uv;
      }`);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, `
      precision mediump float;
      uniform sampler2D skin;
      uniform float uAlpha;
      varying vec2 texel;
      varying vec2 shade;
      void main() {
        vec4 pixel = texture2D(skin, texel);
        if (shade.y > 1.5) {
          if (pixel.a < 0.02) discard;
          gl_FragColor = vec4(pixel.rgb * shade.x, pixel.a * uAlpha);
        } else {
          if (shade.y > 0.5 && pixel.a < 0.25) discard;
          gl_FragColor = vec4(pixel.rgb * shade.x, uAlpha);
        }
      }`);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.useProgram(program);

    const projectedBuffer = gl.createBuffer();
    const instanceBuffer = gl.createBuffer();
    const instancing = gl.getExtension('ANGLE_instanced_arrays');
    const positionLoc = gl.getAttribLocation(program, 'position');
    const uvLoc = gl.getAttribLocation(program, 'uv');
    const lightLoc = gl.getAttribLocation(program, 'lighting');
    const meshLocs = ['meshX', 'meshY', 'meshZ', 'meshOrigin', 'meshLight']
      .map(name => gl.getAttribLocation(program, name));
    const renderModeLoc = gl.getUniformLocation(program, 'uRenderMode');
    const viewProjLoc = gl.getUniformLocation(program, 'uViewProj');
    for (const attr of [positionLoc, uvLoc, lightLoc]) gl.enableVertexAttribArray(attr);
    function createTexture() {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return texture;
    }
    // Keep resources used by the current render, including every supersampling pass.
    const textures = new Map();
    const meshBuffers = new Map();
    let frame = 0;
    let mobTexture = null;
    const alphaLoc = gl.getUniformLocation(program, 'uAlpha');
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    let scratchVerts = new Float32Array(2048);
    let scratchInstances = new Float32Array(256 * 20);
    let activeMobRevision = -1;
    let blockGeoCache = null;
    const alphaCanvas = document.createElement('canvas');
    const alphaCtx = alphaCanvas.getContext('2d', { willReadFrequently: true });

    function getTexture(image) {
      let entry = textures.get(image);
      if (!entry) {
        entry = { texture: createTexture(), dirty: true, frame };
        textures.set(image, entry);
      }
      entry.frame = frame;
      if (entry.dirty) {
        gl.bindTexture(gl.TEXTURE_2D, entry.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        entry.dirty = false;
      }
      return entry.texture;
    }

    function getSkinAlphaMask(skinImg) {
      let mask = skinAlphaCache.get(skinImg);
      if (mask !== undefined) return mask;
      const w = skinImg.width || 0;
      const h = skinImg.height || 0;
      if (!w || !h || !alphaCtx) {
        skinAlphaCache.set(skinImg, null);
        return null;
      }
      alphaCanvas.width = w;
      alphaCanvas.height = h;
      alphaCtx.clearRect(0, 0, w, h);
      alphaCtx.drawImage(skinImg, 0, 0);
      const data = alphaCtx.getImageData(0, 0, w, h).data;
      alphaCanvas.width = 1;
      alphaCanvas.height = 1;
      const bits = new Uint8Array((w * h + 7) >> 3);
      for (let i = 0, n = w * h; i < n; i++) {
        if (data[i * 4 + 3] >= 128) bits[i >> 3] |= (1 << (i & 7));
      }
      mask = { width: w, height: h, bits };
      skinAlphaCache.set(skinImg, mask);
      return mask;
    }

    function releaseUnused() {
      for (const [image, entry] of textures) {
        if (entry.frame === frame) continue;
        gl.deleteTexture(entry.texture);
        textures.delete(image);
      }
      for (const [vertices, entry] of meshBuffers) {
        if (entry.frame === frame) continue;
        gl.deleteBuffer(entry.buffer);
        meshBuffers.delete(vertices);
      }
    }

    function clearBlockGeoCache() {
      if (!blockGeoCache) return;
      for (const b of blockGeoCache.batches) {
        gl.deleteBuffer(b.buffer);
      }
      blockGeoCache = null;
    }

    function ensureBlockBatches(scene) {
      const blocks = scene.blocks || [];
      const blockAtlas = scene.blockAtlas;
      if (!blockAtlas || !blocks.length) {
        if (blockGeoCache) clearBlockGeoCache();
        return [];
      }
      const hasVer = scene.blockVersion !== undefined;
      if (hasVer && blockGeoCache &&
          blockGeoCache.hasVer &&
          blockGeoCache.version === scene.blockVersion &&
          blockGeoCache.variantVersion === scene.blockVariantVersion &&
          blockGeoCache.atlas === blockAtlas &&
          blockGeoCache.blocks === blocks &&
          blockGeoCache.length === blocks.length) {
        return blockGeoCache.batches;
      }
      clearBlockGeoCache();
      const raw = buildStaticBlockWorldBatches(blocks, blockAtlas, scene.blockVariantAtlases);
      const batches = raw.map(b => {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, b.vertices, gl.STATIC_DRAW);
        return { atlas: b.atlas, buffer, count: b.vertices.length / 8 };
      });
      blockGeoCache = {
        hasVer,
        version: scene.blockVersion,
        variantVersion: scene.blockVariantVersion,
        atlas: blockAtlas,
        blocks,
        length: blocks.length,
        batches
      };
      return batches;
    }

    const maxViewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const maxBufferDim = Math.min(maxViewport?.[0] || 4096, maxViewport?.[1] || 4096, 4096);
    const jitterPatterns = {
      1: [[0, 0]],
      2: [[-0.25, -0.25], [0.25, 0.25]],
      4: [[-0.375, -0.125], [0.125, -0.375], [0.375, 0.125], [-0.125, 0.375]],
      8: [
        [-0.4375, -0.3125], [0.0625, -0.4375], [0.3125, -0.1875], [-0.1875, -0.0625],
        [-0.3125, 0.1875], [0.1875, 0.0625], [0.4375, 0.3125], [-0.0625, 0.4375]
      ]
    };

    function renderPass(scene, width, height, jitterNdc, blockBatches, fullResolution = false) {
      const passScene = jitterNdc[0] || jitterNdc[1]
        ? {
          ...scene,
          crop: { ...(scene.crop || {}), jitterX: jitterNdc[0], jitterY: jitterNdc[1] }
        }
        : scene;
      const geo = buildGeometry(passScene, { width, height });
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      function drawVertices(vertices, texture) {
        const len = vertices.length;
        if (!len) return;
        if (scratchVerts.length < len) {
          let next = scratchVerts.length;
          while (next < len) next *= 2;
          scratchVerts = new Float32Array(next);
        }
        scratchVerts.set(vertices);
        gl.uniform1i(renderModeLoc, 0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.bindBuffer(gl.ARRAY_BUFFER, projectedBuffer);
        gl.vertexAttribPointer(positionLoc, 4, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 32, 16);
        gl.vertexAttribPointer(lightLoc, 2, gl.FLOAT, false, 32, 24);
        gl.bufferData(gl.ARRAY_BUFFER, scratchVerts.subarray(0, len), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, len / 8);
      }

      function drawStaticMesh(texture, vertices, instances, allowInstancing) {
        gl.uniform1i(renderModeLoc, 1);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        let entry = meshBuffers.get(vertices);
        if (!entry) {
          entry = { buffer: gl.createBuffer(), frame };
          meshBuffers.set(vertices, entry);
          gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
          gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        } else {
          entry.frame = frame;
          gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
        }
        gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(lightLoc, 3, gl.FLOAT, false, 32, 12);
        gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 32, 24);
        const count = vertices.length / 8;
        if (instancing && allowInstancing && instances.length > 1) {
          const needed = instances.length * 20;
          if (scratchInstances.length < needed) {
            let next = scratchInstances.length;
            while (next < needed) next *= 2;
            scratchInstances = new Float32Array(next);
          }
          for (let idx = 0; idx < instances.length; idx++) {
            scratchInstances.set(instances[idx], idx * 20);
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer);
          gl.bufferData(gl.ARRAY_BUFFER, scratchInstances.subarray(0, needed), gl.DYNAMIC_DRAW);
          for (let i = 0; i < 5; i++) {
            const loc = meshLocs[i];
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 80, i * 16);
            instancing.vertexAttribDivisorANGLE(loc, 1);
          }
          instancing.drawArraysInstancedANGLE(gl.TRIANGLES, 0, count, instances.length);
          for (let i = 0; i < 5; i++) {
            const loc = meshLocs[i];
            gl.disableVertexAttribArray(loc);
            instancing.vertexAttribDivisorANGLE(loc, 0);
          }
        } else {
          for (let k = 0; k < instances.length; k++) {
            const inst = instances[k];
            for (let i = 0; i < 5; i++) {
              const o = i * 4;
              gl.vertexAttrib4f(meshLocs[i], inst[o], inst[o + 1], inst[o + 2], inst[o + 3]);
            }
            gl.drawArrays(gl.TRIANGLES, 0, count);
          }
        }
      }

      function drawImported(transparent) {
        for (const batch of geo.importedBatches.values()) {
          if (batch.transparent !== transparent) continue;
          const texture = getTexture(batch.texture.image);
          drawStaticMesh(texture, batch.vertices, batch.instances, !transparent);
        }
      }

      gl.disable(gl.BLEND);
      gl.uniform1f(alphaLoc, 1.0);
      drawImported(false);

      if (blockBatches.length) {
        gl.disable(gl.BLEND);
        gl.uniform1f(alphaLoc, 1.0);
        gl.uniform1i(renderModeLoc, 2);
        gl.uniformMatrix4fv(viewProjLoc, false, geo.camera.viewProjMatrix());
        for (let i = 0; i < blockBatches.length; i++) {
          const b = blockBatches[i];
          gl.bindTexture(gl.TEXTURE_2D, getTexture(b.atlas.image));
          gl.bindBuffer(gl.ARRAY_BUFFER, b.buffer);
          gl.vertexAttribPointer(positionLoc, 4, gl.FLOAT, false, 32, 0);
          gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 32, 16);
          gl.vertexAttribPointer(lightLoc, 2, gl.FLOAT, false, 32, 24);
          gl.drawArrays(gl.TRIANGLES, 0, b.count);
        }
      }

      if (geo.mobSolidBatches.size || geo.dynamicMobVerts.length) {
        gl.disable(gl.BLEND);
        gl.uniform1f(alphaLoc, 1.0);
        for (const [verts, instances] of geo.mobSolidBatches) {
          drawStaticMesh(mobTexture, verts, instances, true);
        }
        if (geo.dynamicMobVerts.length) drawVertices(geo.dynamicMobVerts, mobTexture);
      }

      if (geo.charBatches.length || geo.dynamicCharVerts.size) {
        const charAlpha = fullResolution ? 1.0 : Math.min(1.0, Math.max(0.15, Number(scene.characterAlpha ?? 1.0)));
        if (charAlpha < 0.99) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        } else {
          gl.disable(gl.BLEND);
        }
        gl.uniform1f(alphaLoc, charAlpha);
        const bySkinAndVerts = new Map();
        for (let i = 0; i < geo.charBatches.length; i++) {
          const item = geo.charBatches[i];
          let vMap = bySkinAndVerts.get(item.skin);
          if (!vMap) { vMap = new Map(); bySkinAndVerts.set(item.skin, vMap); }
          let list = vMap.get(item.vertices);
          if (!list) { list = []; vMap.set(item.vertices, list); }
          list.push(item.values);
        }
        for (const [skinImg, vMap] of bySkinAndVerts) {
          const tex = getTexture(skinImg);
          for (const [verts, instances] of vMap) {
            drawStaticMesh(tex, verts, instances, true);
          }
        }
        for (const [skin, vertices] of geo.dynamicCharVerts) {
          drawVertices(vertices, getTexture(skin));
        }
      }

      if (geo.mobTrBatches.size || geo.dynamicMobTrVerts.length || geo.importedBatches.size) {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(alphaLoc, 1.0);
        for (const [verts, instances] of geo.mobTrBatches) {
          drawStaticMesh(mobTexture, verts, instances, false);
        }
        if (geo.dynamicMobTrVerts.length) drawVertices(geo.dynamicMobTrVerts, mobTexture);
        drawImported(true);
        gl.depthMask(true);
      }
      gl.disable(gl.BLEND);
      return geo;
    }

    function renderTo(targetCtx, targetWidth, targetHeight, scene, fullResolution = false) {
      frame++;
      try {
        return renderFrame(targetCtx, targetWidth, targetHeight, scene, fullResolution);
      } finally {
        releaseUnused();
      }
    }

    function renderFrame(targetCtx, targetWidth, targetHeight, scene, fullResolution) {
      const { background, showBackground, transparent, ssaa } = scene;
      if (gl.isContextLost()) throw new Error('WebGL context lost');
      const requestedSsaa = fullResolution ? Math.max(1, Number(ssaa) || 1) : 1;
      const ss = (fullResolution && requestedSsaa > 1)
        ? Math.min(2, maxBufferDim / Math.max(targetWidth, 1), maxBufferDim / Math.max(targetHeight, 1))
        : 1;
      const reqW = fullResolution ? Math.max(1, Math.round(targetWidth * ss)) : canvas.width;
      const reqH = fullResolution ? Math.max(1, Math.round(targetHeight * ss)) : canvas.height;
      if (layer.width !== reqW) layer.width = reqW;
      if (layer.height !== reqH) layer.height = reqH;
      const width = gl.drawingBufferWidth || reqW;
      const height = gl.drawingBufferHeight || reqH;
      gl.viewport(0, 0, width, height);

      const blockBatches = ensureBlockBatches(scene);
      let activeScene = scene;
      if (scene.mobs?.length) {
        const mobAtlas = scene.mobAtlas || window.BurnStudioSceneMobs.atlasForMobs(scene.mobs, scene.onMobTextureReady);
        activeScene = { ...scene, mobAtlas };
        if (!mobTexture || mobAtlas.revision !== activeMobRevision) {
          mobTexture ??= createTexture();
          gl.bindTexture(gl.TEXTURE_2D, mobTexture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mobAtlas.image);
          activeMobRevision = mobAtlas.revision;
        }
      } else if (mobTexture) {
        gl.deleteTexture(mobTexture);
        mobTexture = null;
      }

      const needSmooth = Boolean((requestedSsaa > 1 && fullResolution) || layer.width !== targetWidth || layer.height !== targetHeight);
      targetCtx.imageSmoothingEnabled = needSmooth;
      if (needSmooth) targetCtx.imageSmoothingQuality = 'high';

      if (transparent) {
        targetCtx.clearRect(0, 0, targetWidth, targetHeight);
      } else {
        targetCtx.fillStyle = matte;
        targetCtx.fillRect(0, 0, targetWidth, targetHeight);
      }

      let geo;
      const passCount = !fullResolution ? 1 : (requestedSsaa >= 8 ? 8 : requestedSsaa >= 4 ? 4 : (ss < 1.5 && requestedSsaa >= 2 ? 2 : 1));
      const offsets = jitterPatterns[passCount];

      if (showBackground && !transparent && background) {
        const zoom = scene.crop?.zoom || 1;
        const shiftX = scene.crop?.offsetX || 0;
        const shiftY = scene.crop?.offsetY || 0;
        const baseAspect = scene.crop?.baseAspect || (targetWidth / targetHeight);
        const fit = targetHeight * zoom * Math.max(1 / background.height, baseAspect / background.width);
        const w = background.width * fit;
        const h = background.height * fit;
        const dx = targetWidth / 2 - w / 2 - shiftX * targetHeight;
        const dy = targetHeight / 2 - h / 2 - shiftY * targetHeight;
        targetCtx.drawImage(background, dx, dy, w, h);
      }

      if (passCount === 1) {
        geo = renderPass(activeScene, width, height, [0, 0], blockBatches, fullResolution);
        if (scene.drawFloor) scene.drawFloor(targetCtx, geo.camera);
        if (showBackground && !transparent && !background && geo.bodyCenters.length) {
          targetCtx.save();
          targetCtx.scale(targetWidth / width, targetHeight / height);
          for (const bc of geo.bodyCenters) drawGroundShadow(targetCtx, geo.camera, bc.center, bc.parts);
          targetCtx.restore();
        }
        targetCtx.drawImage(layer, 0, 0, targetWidth, targetHeight);
        return geo;
      }

      // Multi-pass subpixel jittered SSAA: stays safely within <= 4096px GPU buffer.
      const scratch = document.createElement('canvas');
      scratch.width = targetWidth;
      scratch.height = targetHeight;
      const sctx = scratch.getContext('2d', { willReadFrequently: true });
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = 'high';
      const accum = new Uint16Array(targetWidth * targetHeight * 4);

      for (const [jx, jy] of offsets) {
        geo = renderPass(activeScene, width, height, [jx * 2 / targetWidth, jy * 2 / targetHeight], blockBatches, fullResolution);
        sctx.clearRect(0, 0, targetWidth, targetHeight);
        sctx.drawImage(layer, 0, 0, targetWidth, targetHeight);
        const data = sctx.getImageData(0, 0, targetWidth, targetHeight).data;
        for (let i = 0; i < data.length; i++) accum[i] += data[i];
      }

      const out = sctx.createImageData(targetWidth, targetHeight);
      const outData = out.data;
      for (let i = 0; i < outData.length; i++) outData[i] = Math.round(accum[i] / passCount);
      sctx.putImageData(out, 0, 0);

      if (showBackground && !transparent && !background && geo.bodyCenters.length) {
        targetCtx.save();
        targetCtx.scale(targetWidth / width, targetHeight / height);
        for (const bc of geo.bodyCenters) drawGroundShadow(targetCtx, geo.camera, bc.center, bc.parts);
        targetCtx.restore();
      }
      targetCtx.drawImage(scratch, 0, 0);
      return geo;
    }

    function dispose() {
      clearBlockGeoCache();
      frame++;
      releaseUnused();
      gl.deleteTexture(mobTexture);
      gl.deleteBuffer(projectedBuffer);
      gl.deleteBuffer(instanceBuffer);
      gl.useProgram(null);
      gl.deleteProgram(program);
    }

    function draw(scene) {
      const geo = renderTo(output, canvas.width, canvas.height, { picking: true, ...scene });
      let lastX = NaN;
      let lastY = NaN;
      let cachedRayHit = null;
      const getRayHit = (x, y) => {
        if (x !== lastX || y !== lastY) {
          cachedRayHit = pickUnifiedRay(geo.pickTargets, geo.camera, getSkinAlphaMask, x, y);
          lastX = x;
          lastY = y;
        }
        return cachedRayHit;
      };
      const pickWholeDepth = (x, y) => {
        let bestDepth = Infinity;
        let bestId = null;
        for (const [charId, views] of geo.charViews) {
          const d = characterBoxDepth(geo.camera, views.whole, x, y);
          if (d < bestDepth) {
            bestDepth = d;
            bestId = { charId, part: 'whole' };
          }
        }
        const surf = getRayHit(x, y);
        if (surf && surf.depth < bestDepth) {
          return surf.kind === 'player' ? { id: { charId: surf.id.charId, part: 'whole' }, depth: surf.depth } : null;
        }
        return bestId ? { id: bestId, depth: bestDepth } : null;
      };
      const pickCharDepth = (x, y) => {
        const surf = getRayHit(x, y);
        return surf?.kind === 'player' ? { id: surf.id, depth: surf.depth } : null;
      };
      const pickMobDepth = (x, y) => {
        const surf = getRayHit(x, y);
        return surf?.kind === 'mob' ? { id: surf.id, depth: surf.depth } : null;
      };
      return {
        parts: geo.parts,
        charViews: geo.charViews,
        mobViews: geo.mobViews,
        camera: geo.camera,
        hasPickData: Boolean(scene.picking !== false),
        pick: (x, y) => pickCharDepth(x, y)?.id || null,
        pickWhole: (x, y) => pickWholeDepth(x, y)?.id || null,
        pickMob: (x, y) => pickMobDepth(x, y)?.id || null,
        pickCharDepth,
        pickWholeDepth,
        pickMobDepth,
        renderPreview(pipCanvas, pipScene) {
          const pipCtx = pipCanvas.getContext('2d');
          if (!pipCtx) return;
          renderTo(pipCtx, pipCanvas.width, pipCanvas.height, { picking: false, ...pipScene }, true);
        }
      };
    }

    draw.dispose = dispose;
    draw.invalidateSkin = image => {
      skinAlphaCache.delete(image);
      const entry = textures.get(image);
      if (entry) entry.dirty = true;
    };
    draw.exportImage = (target, scene) => {
      const { width, height } = target;
      const sharpness = Math.min(1, Math.max(0, Number(scene.sharpness) || 0));
      const ctx = target.getContext('2d', { willReadFrequently: sharpness > 0 });
      renderTo(ctx, width, height, { picking: false, ...scene }, true);
      if (sharpness > 0) sharpenImage(ctx, width, height, sharpness);
    };
    return draw;
  }

  // Share the posed meshes, UVs and texture resolution with the live viewport.
  function captureGeometry(scene, size, capture) {
    const {camera} = buildGeometry({...scene, activeCharId:null, capture}, size);
    buildStaticBlockWorldBatches(scene.blocks, scene.blockAtlas, scene.blockVariantAtlases, capture);
    return camera;
  }

  window.BurnStudioSceneRenderer = { create, captureGeometry, createCamera, makeDefaultSkin, rig, atlas, rotateLocal, joint, projectBoxEdges, aabbCorners, isOpaqueCube };
})();
