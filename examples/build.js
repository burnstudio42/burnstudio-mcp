import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { call, connect } from './client.js';

const outputDir = fileURLToPath(new URL('../output/build-demo/', import.meta.url));
const client = await connect({ SCHEMBUILD_CONFIG: join(outputDir, 'settings.json') });
try {
  await call(client, 'schembuild_configure', { format: 'all', outputDir, variations: 1, preview: true });
  const { data } = await call(client, 'schembuild_prepare', { prompt: 'Фахверковый дом с башней, садом и каменной дорожкой' });
  const design = {
    name: 'Дом смотрителя',
    steps: [
      'box -12 -1 -9 12 -1 10 grass_block,moss_block,grass_block',
      'house 0 0 0 11 6 9 tudor gable 0',
      'tower -6 0 -3 3 12 gothic spire',
      'tree 9 0 -4 7 spruce',
      'tree -10 0 4 5 oak',
      'box -1 -1 6 1 -1 10 gravel,andesite,coarse_dirt',
      'box -5 0 6 -3 0 6 oak_leaves',
      'box 3 0 6 5 0 6 oak_leaves',
      'box 7 0 3 9 0 4 poppy',
      'box -6 0 8 -4 0 8 dandelion',
      'line -2 0 9 -2 1 9 spruce_fence',
      'line 2 0 9 2 1 9 spruce_fence',
      'box -2 2 9 -2 2 9 lantern',
      'box 2 2 9 2 2 9 lantern'
    ]
  };
  const rendered = await call(client, 'schembuild_render', { ...data.renderArgs, variants: [design] });
  console.log(rendered.data.files[0]);
} finally {
  await client.close();
}
