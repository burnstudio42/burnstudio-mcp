import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { connect, call } from '../examples/client.js';
import { PNG } from 'pngjs';

const root = mkdtempSync(join(tmpdir(), 'scene-test-'));
let client;
const invoke = async (name, args = {}) => (await call(client, name, args)).data;
before(async () => {
  client = await connect({ TEXGEN_CONFIG: join(root, 'tex.json') });
  for (const name of ['texgen', 'schembuild', 'bbenchgen']) await invoke(name + '_configure', { outputDir: root });
});
after(async () => {
  await client?.close();
  rmSync(root, { recursive: true, force: true });
});

test('Scene Creator setup, commands, animation, frame extraction and non-destructive edits', async () => {
  const prompt = 'Wave';
  assert.equal((await invoke('scenecreator_prepare', { prompt })).setupRequired, true);
  await invoke('scenecreator_configure', { outputDir: root, width: 320, height: 180, fps: 10 });
  const { renderArgs, current } = await invoke('scenecreator_prepare', { prompt });
  assert.ok(current.presets.includes('wave'));
  assert.ok(
    (await invoke('scenecreator_catalog', { kind: 'mob', query: 'wolf' })).results.some(
      (m) => m.id === 'wolf_pale'
    )
  );
  const steps = [
    'player hero -10 0 0',
    'mob pet wolf_pale 16 0 0',
    'fill grass_block -2 -1 -2 2 -1 2',
    'duration 10',
    'poseKey 0 hero idle',
    'poseKey 10 hero wave',
    'cameraKey 0 0 14 0 20 12 87 40',
    'cameraKey 10 0 14 0 -12 12 87 40'
  ];
  const rendered = await invoke('scenecreator_render', { ...renderArgs, steps });
  const meta = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=nb_frames,codec_name',
      '-of',
      'json',
      rendered.files.video
    ])
  );
  assert.equal(meta.streams[0].nb_frames, '10');
  assert.equal(meta.streams[0].codec_name, 'h264');
  const source = rendered.files.project;
  const exported = await invoke('scenecreator_export', { source, frame: 10, format: 'glb' });
  const glb = readFileSync(exported.files.glb);
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);
  const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  assert.ok(doc.meshes.length && doc.images.length && doc.cameras.length);
  const last = await invoke('scenecreator_export', { source, frame: 10, format: 'png' });
  assert.notDeepEqual(readFileSync(last.files.png), readFileSync(rendered.files.png));
  const edited = await invoke('scenecreator_render', {
    source,
    prompt,
    format: 'project',
    steps: ['player friend 22 0 -24', 'pose friend sit']
  });
  assert.equal(edited.players, 2);
  assert.equal((await invoke('scenecreator_inspect', { source })).current.players.length, 1);
  await assert.rejects(
    invoke('scenecreator_render', { source, prompt, format: 'project', steps: ['set c1 invalid rotation 0 0 0'] }),
    /Unknown part/
  );
  await assert.rejects(
    invoke('scenecreator_render', {
      source,
      prompt,
      format: 'project',
      steps: ['fill stone -40 -40 -40 40 40 40']
    }),
    /Invalid scene step/
  );
});

test('Scene combines TexGen skin, BBenchGen camera, SchemBuild geometry and item', async () => {
  const [camera] = (await invoke('bbenchgen_export', { preset: 'camera' })).files;
  assert.equal(camera.cubes, 5);
  const [skin] = (await invoke('texgen_skin_template')).files;
  const [build] = (
    await invoke('schembuild_render', {
      prompt: 'grass',
      variants: [{ name: 'field', steps: ['box -2 -1 -2 2 -1 2 grass_block'] }]
    })
  ).files;
  const scene = await invoke('scenecreator_render', {
    prompt: 'Photo',
    models: { camera: camera.model },
    build: build.project,
    skins: { c1: skin.path },
    steps: [
      'player hero 0 0 0',
      'item lens camera 18 12 0',
      'item gem diamond -20 16 0',
      'camera 0 14 0 12 10 88 40'
    ]
  });
  assert.equal(scene.objects, 2);
  assert.equal(scene.blocks, 25);
  assert.equal(PNG.sync.read(readFileSync(scene.files.png)).width, 320);
});
