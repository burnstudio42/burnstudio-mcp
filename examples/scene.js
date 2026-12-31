import { connect, call } from './client.js';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const outputDir = fileURLToPath(new URL('../output/scene-demo/', import.meta.url));
const c = await connect({ SCENECREATOR_CONFIG: join(outputDir, 'demo.json') });
try {
  await call(c, 'scenecreator_configure', { outputDir, fps: 24, width: 768, height: 432 });
  const args = {
    prompt: 'Путник машет рукой, рядом волк и вращающийся алмаз. Камера плавно облетает площадку.',
    name: 'Лесная поляна',
    frame: 32,
    format: 'mp4',
    background: '#abd8f5'
  };
  const plan = await call(c, 'scenecreator_prepare', args);
  const steps = [
    'duration 72',
    'fill grass_block -5 -1 -4 4 -1 3',
    'fill dirt -5 -2 -4 4 -2 3',
    'fill oak_log -3 0 -2 -3 3 -2',
    'fill oak_leaves -4 3 -3 -2 4 -1',
    'block oak_leaves -3 5 -2',
    'fill oak_log 3 0 -3 3 3 -3',
    'fill oak_leaves 2 3 -4 4 4 -2',
    'block poppy 2 0 1',
    'block dandelion -3 0 0',
    'block poppy -2 0 -1',
    'block fern 2 0 -2',
    'block oak_fence 2 0 -1',
    'block lantern 2 1 -1',
    'player guide -10 0 4',
    'mob friend wolf_pale 14 0 7',
    'item jewel diamond 12 30 -1',
    'set jewel root scale 0.62 0.62 0.62',
    'set friend root rotation 0 -20 0',
    'pose guide idle',
    'key 0 guide rightArm rotation 5 0 -5',
    'key 12 guide rightArm rotation -135 -10 -22',
    'key 22 guide rightArm rotation -125 12 -46',
    'key 32 guide rightArm rotation -135 -10 -22',
    'key 42 guide rightArm rotation -125 12 -46',
    'key 52 guide rightArm rotation -135 -10 -22',
    'key 68 guide rightArm rotation 5 0 -5',
    'key 0 guide head rotation 0 15 0',
    'key 26 guide head rotation 0 0 -5',
    'key 65 guide head rotation 5 -17 0',
    'key 0 jewel root rotation 0 0 0',
    'key 72 jewel root rotation 0 360 0 linear',
    'cameraKey 0 0 16 0 28 16 100 39',
    'cameraKey 72 0 16 0 -20 9 82 37 easeInOutSine'
  ];
  console.log((await call(c, 'scenecreator_render', { ...plan.data.renderArgs, steps })).data);
} finally {
  await c.close();
}
