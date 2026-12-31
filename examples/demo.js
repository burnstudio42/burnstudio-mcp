import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { call, connect } from './client.js';
import { crystals } from './crystals.js';

const client = await connect({ TEXGEN_CONFIG: fileURLToPath(new URL('../output/demo/settings.json', import.meta.url)) });
try {
  await call(client, 'texgen_configure', { acceptCurrent: true });
  const outputDir = fileURLToPath(new URL('../output/demo/', import.meta.url));
  const { data: plan } = await call(client, 'texgen_prepare', {
    prompt: 'Три фиолетовых кристалла аметиста с разными силуэтами',
    kind: 'item', resolution: 16, variations: 3, preview: true, outputDir
  });
  // This fixture takes the place of recipes composed by the harness model.
  const { data, images } = await call(client, 'texgen_render', { ...plan.renderArgs, variants: crystals });
  const sheet = new PNG({ width: 864, height: 304 });
  for (let i = 0; i < sheet.data.length; i += 4) sheet.data.set([24, 21, 38, 255], i);
  images.forEach((img, i) => {
    const png = PNG.sync.read(Buffer.from(img.data, 'base64'));
    for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
      const offset = (y * png.width + x) * 4;
      if (png.data[offset + 3]) sheet.data.set(png.data.subarray(offset, offset + 4),
        ((y + 24) * sheet.width + x + 24 + i * 280) * 4);
    }
  });
  const preview = new URL('../output/demo/preview.png', import.meta.url);
  writeFileSync(preview, PNG.sync.write(sheet));
  console.log({ ...data, preview: fileURLToPath(preview) });
} finally {
  await client.close();
}
