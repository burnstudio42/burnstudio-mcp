import { PNG } from 'pngjs';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function loadPNG(file) {
  const stat = statSync(file);
  if (!stat.isFile() || stat.size > 4 * 1024 * 1024) throw Error('Expected PNG file up to 4 MiB.');
  const bytes = readFileSync(file);
  if (bytes.length < 33 || bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      bytes.toString('ascii', 12, 16) !== 'IHDR' ||
      bytes.readUInt32BE(16) > 512 || bytes.readUInt32BE(20) > 512) {
    throw Error('Expected PNG up to 512×512.');
  }
  const { data, width, height } = PNG.sync.read(bytes);
  return { data: new Uint8ClampedArray(data), width, height };
}

export function encode({ data, width, height }) {
  return PNG.sync.write({ data: Buffer.from(data), width, height });
}

// Preserve exact pixel boundaries in the chat. The file always uses the native resolution.
export function preview(image, tiles = 1) {
  const { data, width, height } = image;
  const scale = Math.max(1, Math.floor(256 / Math.max(width, height)));
  if (scale === 1 && tiles === 1) return encode(image);
  const out = new PNG({ width: width * scale * tiles, height: height * scale * tiles });
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const i = ((Math.floor(y / scale) % height) * width + (Math.floor(x / scale) % width)) * 4;
      out.data.set(data.subarray(i, i + 4), (y * out.width + x) * 4);
    }
  }
  return PNG.sync.write(out);
}

export function saveBatch(params, variants, rendered, saveRecipe=true) {
  mkdirSync(params.outputDir, { recursive: true });
  const dir = mkdtempSync(join(params.outputDir, params.kind + '-'));
  try {
    const files = rendered.map(({ png, width, height, warnings }, i) => {
      const name = variants[i].name;
      const slug = name.normalize('NFC').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 55);
      const path = join(dir, String(i + 1).padStart(2, '0') + '-' + slug + '.png');
      writeFileSync(path, png, { flag: 'wx' });
      return { name, path, width, height, warnings };
    });
    if(!saveRecipe)return {files};
    const recipe = join(dir, 'recipe.json');
    writeFileSync(recipe, JSON.stringify({ ...params, variants }, null, 2) + '\n', { flag: 'wx' });
    return { files, recipe };
  } catch (error) {
    // Only the fresh, private batch directory can contain partial results.
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}
