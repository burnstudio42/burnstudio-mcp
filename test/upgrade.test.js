import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { connect, call } from '../examples/client.js';
import skin from '../examples/skin.json' with { type: 'json' };
import { PNG } from 'pngjs';

const root = mkdtempSync(join(tmpdir(), 'burn-upgrade-'));
let client;
const invoke = (name, args = {}) => call(client, name, args).then((r) => r.data);
before(async () => {
  client = await connect({ TEXGEN_CONFIG: join(root, 'tex.json') });
  for (const name of ['texgen', 'schembuild']) await invoke(name + '_configure', { outputDir: root });
});
after(async () => {
  await client.close();
  rmSync(root, { recursive: true, force: true });
});

test('Model setup and built-in models with embedded PNGs and static reimport', async () => {
  assert.equal((await invoke('bbenchgen_prepare', { prompt: 'Model' })).setupRequired, true);
  await invoke('bbenchgen_configure', { outputDir: root });
  for (const preset of ['lantern', 'headphones','camera']) {
    const [f] = (await invoke('bbenchgen_export', { preset })).files;
    const model = JSON.parse(readFileSync(f.model));
    assert.deepEqual(Buffer.from(model.textures[0].source.split(',')[1], 'base64'), readFileSync(f.texture));
    assert.equal(model.elements.length, f.cubes);
    const copy = await invoke('bbenchgen_export', { source: f.model, fourViews: true });
    assert.equal(copy.files[0].cubes, f.cubes);
    assert.ok(copy.importNotes);
    assert.equal(PNG.sync.read(readFileSync(copy.files[0].preview)).width, 640);
  }
});
test('Model face-only edits, hierarchy validation and reversible texture switch', async () => {
  const { renderArgs } = await invoke('bbenchgen_prepare', { prompt: 'Cube', style: 'minimal' });
  const render = (args, steps) => invoke('bbenchgen_render', { ...args, variants: [{ name: 'Cube', steps }] });
  const steps = ['mat m #123456 metal', 'group g - 0 0 0', 'box body g m 0 2 0 4 4 4'];
  const [f] = (await render(renderArgs, steps)).files;
  const args = { ...renderArgs, source: f.project, face: { key: 'body', side: 'south' } };
  await assert.rejects(render(args, ['paint body north 0 0 4 4 #ffffff']), /selected face/);
  const [edited] = (await render(args, ['paint body south 0 0 4 4 #ffffff'])).files;
  assert.notDeepEqual(readFileSync(edited.texture), readFileSync(f.texture));
  const [bare] = (await invoke('bbenchgen_export', { source: edited.project, noTexture: true })).files;
  assert.equal(bare.texture, undefined);
  assert.deepEqual(JSON.parse(readFileSync(bare.model)).textures, []);
  const [restored] = (await invoke('bbenchgen_export', { source: bare.project, noTexture: false })).files;
  assert.deepEqual(readFileSync(edited.texture), readFileSync(restored.texture));
  await assert.rejects(render(renderArgs, [...steps, 'group wrong wrong 0 0 0']), /hierarchy/);
});
test('all starter builds and connected component selection', async () => {
  for (const preset of ['cottage', 'villa', 'pagoda', 'gates']) {
    const [f] = (await invoke('schembuild_preset', { preset, format: 'nbt', preview: false })).files;
    assert.ok(f.count > 100);
  }
  const prompt = 'Two walls';
  const [f] = (
    await invoke('schembuild_render', {
      prompt,
      variants: [{ name: prompt, steps: ['box 0 0 0 1 1 1 stone', 'box 8 0 0 9 1 1 stone'] }]
    })
  ).files;
  const [edit] = (
    await invoke('schembuild_render', {
      prompt,
      source: f.project,
      connected: [0, 0, 0],
      variants: [{ name: 'edit', steps: ['paint stone glass'] }]
    })
  ).files;
  assert.equal(Object.fromEntries(edit.materials).glass, 8);
});
test('skin template, shading, matching style and partial edit', async () => {
  const skinSource = (await invoke('texgen_skin_template')).files[0].path;
  for (const skinMode of ['shade', 'style', 'edit']) {
    const { renderArgs } = await invoke('texgen_prepare', {
      kind: 'skin',
      skinMode,
      skinSource,
      prompt: 'Jacket'
    });
    const design =
      skinMode === 'shade'
        ? {
            name: 'Light',
            lightDirection: 'top_front',
            shadowDepth: 'soft',
            shadowTemp: 'warm',
            finish: 'soft_matte'
          }
        : { ...skin, editParts: ['torso'] };
    const [f] = (await invoke('texgen_render', { ...renderArgs, variants: [design] })).files;
    assert.equal(f.width, 64);
    if (skinMode === 'edit') {
      const head = (file) => PNG.sync.read(readFileSync(file)).data.subarray(0, 64 * 16 * 4);
      assert.deepEqual(head(skinSource), head(f.path));
    }
  }
});

test('BBench display, animation, saved project edits and Blockbench import', async () => {
  await invoke('bbenchgen_configure', { outputDir: root });
  const [f] = (await invoke('bbenchgen_export', { preset: 'lantern', autoDisplay: true })).files;
  assert.equal(f.displaySlots.length, 9);
  async function edit(source, view, steps, extra = {}) {
    const { renderArgs } = await invoke('bbenchgen_prepare', { source, prompt: 'Test', view, ...extra });
    return (await invoke('bbenchgen_render', { ...renderArgs, variants: [{ name: 'lamp', steps }] })).files[0];
  }
  const posed = await edit(f.project, 'display', ['display gui 20 30 0 0 0 0 1 1 1']);
  const steps = ['clip rise 30 30 once', 'key 0 g:handle position 0 0 0', 'key 30 g:handle position 0 2 0'];
  const animated = await edit(posed.project, 'animation', steps);
  const revised = await edit(animated.project, 'animation', [...steps.slice(0,2), 'key 30 g:handle position 0 3 0'], { clip: 'rise' });
  const model = JSON.parse(readFileSync(revised.model));
  assert.deepEqual(model.display.gui.rotation, [20,30,0]);
  assert.equal(model.animations.length, 1);
  assert.deepEqual((await invoke('bbenchgen_inspect', { source: revised.model })).clips, ['rise']);
  await assert.rejects(edit(f.project, 'display', steps), /display/i);
});
test('Large detailed SUV starter', async () => {
  await invoke('bbenchgen_configure', { outputDir: root });
  const { current } = await invoke('bbenchgen_prepare', { prompt: 'G-Class' });
  assert.equal(current.limits.cubes, 128);
  assert.ok(current.suvBase.length > 16);
  const [f] = (await invoke('bbenchgen_export', { preset: 'suv' })).files;
  assert.ok(f.cubes > 16);
});
