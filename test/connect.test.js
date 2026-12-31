import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID, randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { createInterface } from 'node:readline';
import { call, connect } from '../examples/client.js';
import { crystals } from '../examples/crystals.js';

test('Connect routes strict schemas, retries a lost ACK, and leaves disconnected renders intact', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'bs-connect-'));
  const env = { TEXGEN_CONFIG: join(root, 'config.json'), BURNSTUDIO_CONNECT_FILE: join(root, 'endpoint.json') };
  const ep = { v: 1, pipe: '\\\\.\\pipe\\burnstudio-' + randomUUID(), token: randomBytes(32).toString('hex') };
  const events = [];
  const server = createServer((socket) => {
    socket.on('error', () => {});
    let connected = false;
    createInterface({ input: socket }).on('line', (line) => {
      const msg = JSON.parse(line);
      if (!connected) {
        assert.deepEqual(msg, { type: 'hello', v: 1, token: ep.token });
        connected = true;
        socket.write('{"v":1,');
        setTimeout(() => socket.write('"type":"hello"}\n'), 5);
        return;
      }
      events.push(msg);
      if (events.length === 1) return socket.destroy();
      socket.end(
        JSON.stringify({ type: 'ack', v: 1, eventId: msg.eventId, context: { module: 'texgen' } }) + '\n'
      );
    });
  });
  await new Promise((resolve) => server.listen(ep.pipe, resolve));
  writeFileSync(env.BURNSTUDIO_CONNECT_FILE, JSON.stringify(ep));
  const client = await connect(env);
  t.after(async () => {
    await client.close();
    server.close();
    rmSync(root, { recursive: true, force: true });
  });
  const invoke = async (tool, args) => (await call(client, tool, args)).data;
  const connectRequestId = randomUUID();
  const item = { kind: 'item', prompt: 'Три аметиста', variations: 3, connectRequestId };
  assert.ok((await invoke('texgen_prepare', item)).setupRequired);
  for (const module of ['texgen', 'schembuild', 'bbenchgen', 'scenecreator']) {
    await invoke(module + '_configure', { outputDir: root });
    const { renderArgs } = await invoke(
      module + '_prepare',
      module === 'texgen' ? item : { prompt: 'test', connectRequestId }
    );
    assert.equal(renderArgs.connectRequestId, connectRequestId);
  }
  assert.equal(events.length, 0);
  const a = await invoke('texgen_render', { ...item, variants: crystals });
  assert.equal(events.length, 2);
  assert.deepEqual(events[0], events[1]);
  assert.equal(events[0].variants.length, 3);
  assert.equal(events[0].variants[1].files[0].path, a.files[1].path);
  assert.equal(events[0].requestId, connectRequestId);
  assert.ok(!readFileSync(a.recipe, 'utf8').includes(connectRequestId));
  assert.ok(!readFileSync(env.TEXGEN_CONFIG, 'utf8').includes(connectRequestId));
  await invoke('burnstudio_publish_reply', { batchId: a.connect.batchId, text: '<b>OK</b>' });
  assert.equal(events.at(-1).text, '<b>OK</b>');
  await assert.rejects(invoke('burnstudio_publish_reply', { batchId: randomUUID(), text: 'test' }));
  assert.equal((await invoke('burnstudio_get_context')).module, 'texgen');
  const second = await connect(env);
  try {
    await assert.rejects(call(second, 'burnstudio_publish_reply', { batchId: a.connect.batchId, text: 'test' }));
    const [scene, bb] = await Promise.all([
      invoke('scenecreator_render', {
        prompt: 'actor',
        format: 'project',
        steps: ['player hero 0 0 0'],
        connectRequestId
      }),
      call(second, 'bbenchgen_export', { preset: 'lantern', connectRequestId: randomUUID() })
    ]);
    assert.equal(scene.connect.event.variants[0].files[0].path, scene.files.project);
    assert.notEqual(bb.data.connect.event.requestId, connectRequestId);
    const build = await invoke('schembuild_render', {
      prompt: 'block',
      variations: 1,
      variants: [{ name: 'a', steps: ['box 0 0 0 1 1 1 stone'] }],
      connectRequestId
    });
    assert.equal(build.connect.event.variants[0].files[0].path, build.files[0].project);
  } finally {
    await second.close();
  }
  writeFileSync(env.BURNSTUDIO_CONNECT_FILE, JSON.stringify({ ...ep, pipe: ep.pipe + '1' }));
  const offline = await invoke('texgen_render', { ...item, connectRequestId: undefined, variants: crystals });
  assert.equal(offline.connect, undefined);
  assert.equal(offline.files.length, 3);
});
test('Embedded clients route a scoped render with the inbox off and never reuse a previous turn ID', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'bs-turn-'));
  const id = randomUUID();
  const client = await connect({
    TEXGEN_CONFIG: join(root, 'config.json'),
    BURNSTUDIO_TURN_DIR: root,
    BURNSTUDIO_TURN_MODULE: 'texgen',
    BURNSTUDIO_TURN_ID: id
  });
  t.after(async () => {
    await client.close();
    rmSync(root, { recursive: true, force: true });
  });
  const tools = (await client.listTools()).tools.map(t => t.name);
  assert.ok(tools.every(name => name.startsWith('texgen_')));
  assert.ok(JSON.parse(readFileSync(join(root, 'ready.json'))).includes('texgen_render'));
  await call(client, 'texgen_configure', {outputDir:root});
  const result = await call(client, 'texgen_render', {
    kind:'item', prompt:'test', variations:3, variants:crystals, connectRequestId: randomUUID()
  });
  const event = result.data.connect.event;
  assert.equal(event.requestId, id);
  assert.equal(event.variants.length, 3);
  assert.deepEqual(JSON.parse(readFileSync(join(root, event.eventId + '.json'))), event);
});
