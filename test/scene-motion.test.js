import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, instructions } from '../src/scene-plan.js';
import { evaluateTrack } from '../examples/motion.js';
const project = (...steps) => ({ blocks: [], fps: 60, batches: [['player hero 0 0 0', ...steps]] });
function track(p, id = 'char:1:whole') {
  const keyframes = compile(p).animation.tracks[id];
  return (f) => evaluateTrack({ id, keyframes }, f);
}
test('Flow keeps velocity across nonuniform keys, stays monotone and stops on a hold', () => {
  assert.match(instructions, /flow/);
  const at = track(
    project(
      ...[
        [0, 0],
        [6, 9],
        [31, 21],
        [40, 21],
        [53, 3]
      ].map(([f, x]) => 'key ' + f + ' hero root position ' + x + ' 0 0 flow')
    )
  );
  const x = (f) => at(f).position[0],
    h = 0.0001;
  assert.ok(x(6 + h) > 9);
  assert.ok(Math.abs((x(6 + h) - x(6)) / h - (x(6) - x(6 - h)) / h) < 0.001);
  for (let i = 0; i < 53; i += 0.25) assert.ok(x(i) >= 0 && x(i) <= 21.000001);
  assert.equal(x(35), 21);
});
test('Flow honours turns and does not interpolate across an instant camera cut', () => {
  const at = track(
    project(
      'key 0 hero root rotation 0 315 0 flow',
      'key 30 hero root rotation 0 360 0 flow',
      'key 60 hero root rotation 0 405 0 flow'
    )
  );
  assert.equal(at(30).rotation[1], 360);
  assert.ok(at(31).rotation[1] > 360);
  const cam = track(
    project(
      'cameraKey 0 0 16 0 175 4 80 38 flow',
      'cameraKey 8 4 16 0 -175 7 85 39 flow',
      'cameraKey 22 70 12 0 60 8 40 37 instant'
    ),
    'camera:export'
  );
  assert.ok(Math.abs(cam(4).yaw) === 180);
  assert.equal(cam(21.9).target[0], 4);
  assert.equal(cam(22).target[0], 70);
});
test('Arcs preserve horizontal speed and vertical impact. An explicit replacement removes the arc.', () => {
  const p = project(
    'key 0 hero root position 0 0 0',
    'key 20 hero root position 30 0 -4 arc 12',
    'key 34 hero root position 44 0 -4 arc 6'
  );
  const at = track(p);
  assert.deepEqual([...at(10).position], [15, 12, -2]);
  assert.deepEqual([...at(20).position], [30, 0, -4]);
  assert.equal(at(27).position[1], 6);
  assert.ok(at(19).position[1] > 2 && at(21).position[1] > 1);
  p.batches.push(['key 20 c1 root position 30 0 -4 linear']);
  assert.equal(track(p)(10).position[1], 0);
  for (const wrong of [
    'rotation 1 2 3 arc 2',
    'position 1 2 3 arc -2',
    'position 1 2 3 arc NaN',
    'position 1 2 3 arc'
  ])
    assert.throws(() => compile(project('key 20 hero root ' + wrong)));
});
