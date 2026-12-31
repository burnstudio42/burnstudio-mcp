// Shared world transforms for the preview and the generated-model surface check.
(() => {
  'use strict';
  const zero = [0, 0, 0];
  const unit = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ];
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mul = (a, s) => a.map((v) => v * s);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
  function vector(axes, v) {
    return [0, 1, 2].map((i) => axes[0][i] * v[0] + axes[1][i] * v[1] + axes[2][i] * v[2]);
  }
  function transform(parent, pivot, rotation = zero, pose) {
    const angles = pose?.rotation ? add(rotation, pose.rotation) : rotation;
    const axes = unit.map((axis, i) => mul(axis, pose?.scale?.[i] ?? 1));
    angles.forEach((angle, i) => {
      if (!angle) return;
      const j = (i + 1) % 3,
        k = (i + 2) % 3,
        c = Math.cos((angle * Math.PI) / 180),
        s = Math.sin((angle * Math.PI) / 180);
      for (const v of axes) [v[j], v[k]] = [v[j] * c - v[k] * s, v[j] * s + v[k] * c];
    });
    const delta = add(sub(pivot, vector(axes, pivot)), pose?.position || zero);
    return {
      axes: axes.map((v) => vector(parent.axes, v)),
      origin: add(parent.origin, vector(parent.axes, delta))
    };
  }
  function frames(spec, poses = new Map()) {
    const base = { axes: unit, origin: zero };
    const whole = poses.get('whole');
    const cache = new Map([['-', whole ? transform(base, whole.pivot, zero, whole) : base]]);
    const groups = new Map(spec.groups.map((g) => [g.key, g]));
    function group(id) {
      if (!cache.has(id)) {
        const g = groups.get(id);
        cache.set(id, transform(group(g.parent), g.pivot, g.rotation, poses.get('g:' + id)));
      }
      return cache.get(id);
    }
    return spec.boxes.map((b) => {
      let parent = group(b.group);
      const pose = poses.get('b:' + b.key);
      if (pose) parent = transform(parent, pose.pivot, zero, pose);
      const { axes, origin } = transform(parent, b.origin || b.center, b.rot);
      return { axes, center: add(origin, vector(axes, b.center)) };
    });
  }
  // Corrections are local to the offending side. Never change the UV dimensions or pivot.
  function bounds(box) {
    const lo = box.size.map((v, i) => -v / 2 - (box.pad?.[2 * i] || 0));
    const hi = box.size.map((v, i) => v / 2 + (box.pad?.[2 * i + 1] || 0));
    return { lo, hi };
  }
  function surfaces(box, frame) {
    const { lo, hi } = bounds(box);
    const size = sub(hi, lo);
    const center = add(frame.center, vector(frame.axes, mul(add(hi, lo), 0.5)));
    const faces = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3,
        k = (i + 2) % 3;
      for (const side of [-1, 1]) {
        const normal = mul(frame.axes[i], side);
        const point = add(center, mul(normal, size[i] / 2));
        faces.push({
          index: 2 * i + (side > 0 ? 1 : 0),
          point,
          normal,
          axes: [frame.axes[j], frame.axes[k]],
          half: [size[j] / 2, size[k] / 2]
        });
      }
    }
    return faces;
  }
  function overlaps(a, b) {
    // Test only outward faces on the same plane. Opposing faces form normal joints.
    if (dot(a.normal, b.normal) < 1 - 1e-10) return false;
    const distance = sub(a.point, b.point);
    if (Math.abs(dot(distance, a.normal)) > 0.0001) return false;
    const radius = (f, v) => Math.abs(dot(f.axes[0], v)) * f.half[0] + Math.abs(dot(f.axes[1], v)) * f.half[1];
    return [...a.axes, ...b.axes].every((v) => Math.abs(dot(distance, v)) < radius(a, v) + radius(b, v) - 1e-6);
  }
  function separate(spec, previous) {
    const world = frames(spec);
    const old = new Map(previous?.boxes.map((b) => [b.key, b]));
    const groups = new Map(previous?.groups.map((g) => [g.key, g.line]));
    const changed = new Set();
    const parents = new Map(spec.groups.map((g) => [g.key, g.parent]));
    for (const g of spec.groups) if (g.line !== groups.get(g.key)) changed.add(g.key);
    const fixed = [],
      pending = [];
    spec.boxes.forEach((b, i) => {
      const prior = old.get(b.key);
      let same =
        prior &&
        [...prior.center, ...prior.size, ...prior.rot, prior.group].join() ===
          [...b.center, ...b.size, ...b.rot, b.group].join();
      for (let id = b.group; same && id !== '-'; id = parents.get(id)) if (changed.has(id)) same = false;
      if (same && prior.pad) b.pad = prior.pad;
      (same ? fixed : pending).push(i);
    });
    if (!pending.length) return;
    const volume = (i) => spec.boxes[i].size.reduce((x, y) => x * y);
    pending.sort((a, b) => volume(b) - volume(a));
    const planes = new Map();
    function bucket(f) {
      const key = f.normal.map((x) => Math.round(x * 1000)).join();
      if (!planes.has(key)) planes.set(key, []);
      return planes.get(key);
    }
    const edited = new Set(pending);
    for (const i of [...fixed, ...pending]) {
      const box = spec.boxes[i];
      let faces = surfaces(box, world[i]);
      if (edited.has(i)) {
        for (let pass = 0; ; pass++) {
          const hits = faces.filter((f) => bucket(f).some((other) => overlaps(f, other)));
          if (!hits.length) break;
          if (pass >= 4)
            throw Error(
              'Overlapping surfaces on ' + box.key + '. Shorten the intersecting part or align it edge to edge.'
            );
          box.pad ??= Array(6).fill(0);
          for (const face of hits) box.pad[face.index] += 1 / 64;
          faces = surfaces(box, world[i]);
        }
      }
      for (const f of faces) bucket(f).push(f);
    }
  }
  window.BBenchGeometry = { frames, bounds, vector, cross, separate };
})();
