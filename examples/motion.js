// Animation authoring helpers. Sample constraints first, then retain the smallest
// set of keys needed to reproduce each track within the specified tolerances.
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const window = {};
for (const name of ['animator', 'renderer']) {
  runInNewContext(readFileSync(new URL('../engine/scene-' + name + '.js', import.meta.url), 'utf8'), {
    window,
    structuredClone
  });
}
export const { joint, createCamera } = window.BurnStudioSceneRenderer;
export const { evaluateTrack } = window.BurnStudioSceneAnimator;
export const add = (a, b) => a.map((x, i) => x + b[i]);
export const sub = (a, b) => a.map((x, i) => x - b[i]);
export const mul = (a, s) => a.map((x) => x * s);
export const lerp = (a, b, u) => add(a, mul(sub(b, a), u));
export const clamp = (x) => Math.max(0, Math.min(1, x));
export function ramp(a, b, t) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
export function curve(rows) {
  if (rows[0].length > 4) {
    const first = curve(rows.map((r) => r.slice(0, 4))),
      rest = curve(rows.map(([f, ...v]) => [f, ...v.slice(3)]));
    return (t) => first(t).concat(rest(t));
  }
  const count = rows[0].length - 1;
  const k = rows.map(([frame, ...v]) => ({
    frame,
    ease: 'flow',
    values: { position: [...v, 0, 0].slice(0, 3), rotation: [0, 0, 0], scale: [1, 1, 1] }
  }));
  return (t) => evaluateTrack({ id: 'spline', keyframes: k }, t).position.slice(0, count);
}
// A limb initially points down. Solve for pitch and roll, avoiding a roll flip overhead.
export function pointDown(d, sign = 1) {
  const [x, y, z] = d,
    rad = 180 / Math.PI;
  let roll = Math.atan2(x, -y) * rad;
  if (sign * roll < -155) roll += sign * 360;
  return [-Math.atan2(z, Math.hypot(x, y)) * rad, 0, roll];
}
export const fmt = (a) => a.map((x) => +x.toFixed(4));
export function reduce(samples, tol, locked = []) {
  const keep = new Set([0, ...locked, samples.length - 1]);
  function visit(a, b) {
    let max = 1,
      at;
    for (let j = a + 1; j < b; j++) {
      let diff = 0;
      for (let k = 0; k < tol.length; k++) {
        const expected = samples[a][k] + ((samples[b][k] - samples[a][k]) * (j - a)) / (b - a);
        diff = Math.max(diff, Math.abs(expected - samples[j][k]) / tol[k]);
      }
      if (diff > max) {
        max = diff;
        at = j;
      }
    }
    if (at != null) {
      keep.add(at);
      visit(a, at);
      visit(at, b);
    }
  }
  const fixed = [...keep].sort((a, b) => a - b);
  fixed.slice(1).forEach((b, j) => visit(fixed[j], b));
  return [...keep].sort((a, b) => a - b);
}
export function batch(lines) {
  const groups = [];
  let current = [];
  for (const key of lines) {
    if (current.length + key.length > 512) {
      groups.push(current);
      current = [];
    }
    current.push(...key);
  }
  if (current.length) groups.push(current);
  return groups;
}
