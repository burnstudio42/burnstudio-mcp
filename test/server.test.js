import manifest from '../package.json' with { type: 'json' };
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { PNG } from 'pngjs';
import { call, connect } from '../examples/client.js';
import { crystals } from '../examples/crystals.js';
import skin from '../examples/skin.json' with { type: 'json' };
import gui from '../examples/gui.json' with { type: 'json' };

const root = mkdtempSync(join(tmpdir(), 'burnstudio-texgen-'));
const env = { BURNSTUDIO_CONNECT_FILE:join(root,'offline.json'), TEXGEN_CONFIG: join(root, 'настройки.json') };
let client;
before(async () => { client = await connect(env); });
after(async () => {
  await client?.close();
  rmSync(root, { recursive: true, force: true });
});

test('MCP handshake reports the package version', () => {
  assert.equal(client.getServerVersion().version, manifest.version);
});

const invoke = (name, args) => call(client, 'texgen_' + name, args);
const read = file => PNG.sync.read(readFileSync(file));
const item = { kind: 'item', prompt: 'Три аметиста', variations: 3, resolution: 16 };

test('stdio discovery, prompt and defaults', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(t => t.name).filter(name => name.startsWith('texgen_')).sort(), ['texgen_configure','texgen_inspect','texgen_prepare','texgen_render','texgen_settings','texgen_setup','texgen_skin_template']);
  const { prompts } = await client.listPrompts();
  assert.equal(prompts[0].name, 'texgen');
  const prompt = await client.getPrompt({ name: 'texgen', arguments: { prompt: 'Аметист', variations: '3' } });
  assert.match(prompt.messages[0].content.text, /Аметист/);
  const { data } = await invoke('settings');
  assert.equal(data.settings.variations, 1);
  assert.equal(data.directories.textures, join(root, 'output', 'textures'));
  assert.equal(existsSync(env.TEXGEN_CONFIG), false);
});

test('first use asks before generation, acceptance persists and setup can reopen', async () => {
  const prompt = await client.getPrompt({ name: 'texgen_setup', arguments: {} });
  assert.match(prompt.messages[0].content.text, /texgen_setup/);
  const first = (await invoke('prepare', item)).data;
  assert.equal(first.setupRequired, true);
  assert.equal(first.settings.variations, 1);
  assert.match(first.question, /16×16/);
  assert.match(first.action, /texgen_prepare/);
  assert.equal((await invoke('render', { ...item, variants: crystals })).data.setupRequired, true);
  assert.equal(existsSync(join(root, 'output')), false);
  await assert.rejects(invoke('configure', {}));
  assert.equal(existsSync(env.TEXGEN_CONFIG), false);
  await invoke('configure', { acceptCurrent: true });
  await client.close();
  client = await connect(env);
  assert.equal((await invoke('prepare', item)).data.renderArgs.variations, 3);
  const again = (await invoke('setup')).data;
  assert.equal(again.setupRequired, false);
  assert.deepEqual(again.settings, first.settings);
  assert.equal(again.question, first.question);
});

test('legacy settings are offered and retained when editing a single default', async () => {
  writeFileSync(env.TEXGEN_CONFIG, JSON.stringify({ resolution: 64, skinsDir: 'Скины', preview: false }));
  const first = (await invoke('prepare', item)).data;
  assert.equal(first.setupRequired, true);
  assert.match(first.question, /64×64/);
  await invoke('configure', { variations: 4 });
  const again = (await invoke('setup')).data;
  assert.equal(again.settings.variations, 4);
  assert.equal(again.settings.skinsDir, 'Скины');
  assert.equal(again.settings.preview, false);
  assert.equal(again.setupRequired, false);
  await invoke('configure', { preview: true });
});

test('persistent settings survive server restart, per-request overrides stay local', async () => {
  await invoke('configure', { variations: 2, resolution: 32, texturesDir: 'Мои работы', style: 'vanilla' });
  await client.close();
  client = await connect(env);
  const { data } = await invoke('prepare', { kind: 'block', prompt: 'Блок льда' });
  assert.equal(data.renderArgs.variations, 2);
  assert.equal(data.renderArgs.resolution, 32);
  assert.equal(data.renderArgs.outputDir, join(root, 'output', 'Мои работы'));
  assert.equal((await invoke('prepare', item)).data.renderArgs.resolution, 16);
  await assert.rejects(invoke('configure', { variations: 0 }));
  await assert.rejects(invoke('configure', { unknown: true }));
  assert.equal((await invoke('settings')).data.settings.variations, 2);
});

test('three items, transparent native PNGs, enlarged previews, inspector and replay', async () => {
  const { data: plan } = await invoke('prepare', item);
  assert.match(plan.instructions, /TextureRecipe/);
  const { data, images } = await invoke('render', { ...plan.renderArgs, variants: crystals });
  assert.equal(data.files.length, 3);
  assert.equal(images.length, 3);
  assert.equal(PNG.sync.read(Buffer.from(images[0].data, 'base64')).width, 256);
  const file = data.files[0].path;
  const png = read(file);
  assert.equal(png.width, 16);
  assert.equal(png.data[3], 0);
  assert.equal(png.data[(2 * 16 + 9) * 4 + 3], 255);
  const ref = await invoke('inspect', { path: file });
  assert.equal(ref.data.grid.rows.length, 16);
  assert.equal(ref.images[0].mimeType, 'image/png');
  const replay = await invoke('render', JSON.parse(readFileSync(data.recipe, 'utf8')));
  assert.notEqual(replay.data.recipe, data.recipe);
  assert.deepEqual(readFileSync(replay.data.files[0].path), readFileSync(file));
});

test('blocks use configured resolution and fill transparent pixels', async () => {
  const { data, images } = await invoke('render', {
    kind: 'block', prompt: 'Блок аметиста', variants: crystals.slice(0, 2), preview: false
  });
  assert.equal(images.length, 0);
  const { data: pixels, width } = read(data.files[0].path);
  assert.equal(width, 32);
  assert.ok(pixels.every((x, i) => i % 4 !== 3 || x === 255));
});

test('invalid input or duplicates leave no partial files', async () => {
  const outputDir = join(root, 'empty');
  const invalid = variants => invoke('render', { ...item, variations: 2, outputDir, variants });
  await assert.rejects(invalid(crystals), /Expected 2/);
  await assert.rejects(invalid([crystals[0], {}]), /Variant 2/);
  await assert.rejects(invalid([crystals[0], { ...crystals[0], name: 'copy' }]), /Same pixels/);
  await assert.rejects(invalid([crystals[0], { ...crystals[1], commands: [{ op: 'grid', args: [], rows: ['@'] }] }]), /palette key/);
  await assert.rejects(invoke('prepare', { ...item, resolution: 513 }));
  assert.equal(existsSync(outputDir), false);
});

test('skin UV, slim/classic and explicit one-off folder', async () => {
  const outputDir = join(root, 'Скины 1');
  const images = [];
  for (const model of ['classic', 'slim']) {
    const { data } = await invoke('render', {
      kind: 'skin', prompt: 'Argent', model, variations: 1, outputDir, variants: [skin]
    });
    const path = data.files[0].path;
    assert.equal(dirname(dirname(path)), outputDir);
    const png = read(path);
    assert.deepEqual([png.width, png.height], [64, 64]);
    images.push(png.data);
  }
  assert.notDeepEqual(...images);
  assert.equal(readdirSync(outputDir).length, 2);
});

test('all bundled GUI templates load and render at native visible sizes', async () => {
  const { data: settings } = await invoke('settings');
  assert.equal(settings.guiLayouts.length, 34);
  for (const layout of settings.guiLayouts) {
    const { data: plan } = await invoke('prepare', {
      kind: 'gui', prompt: 'Полярная ночь', layout, variations: 1, preview: false
    });
    const design = ['banner','emoji'].includes(layout) ? { ...gui, elements: [
      { type: 'illustration', x: 0, y: 0, w: 30, h: 24, color: '#338899', text: '', anchor: 'free', rows: ['planet 12 12 9 #B34492 3'] }
    ] } : layout === 'custom' ? { ...gui, elements: [
      { type: 'button', x: 8, y: 30, w: 60, h: 20, color: '#338899', text: 'MENU', anchor: 'free', rows: [] }
    ] } : gui;
    const { data } = await invoke('render', { ...plan.renderArgs, variants: [design] });
    const png = read(data.files[0].path);
    assert.ok(png.data.some((v,i) => i % 4 === 3 && v), layout);
    if (layout === 'banner') assert.deepEqual([png.width,png.height],[164,29]);
    if (layout === 'emoji') assert.deepEqual([png.width,png.height],[32,32]);
    if (layout === 'inventory') assert.deepEqual([png.width, png.height], [176, 166]);
    if (layout === 'chest') assert.deepEqual([png.width, png.height], [176, 167]);
  }
  await assert.rejects(invoke('prepare', { kind: 'gui', layout: '../abc', prompt: 'abc' }), /layout/);
});

test('inspector refuses invalid files', async () => {
  const path = join(root, 'bad.png');
  writeFileSync(path, 'not a PNG');
  await assert.rejects(invoke('inspect', { path }), /PNG/);
  await assert.rejects(invoke('inspect', { path: env.TEXGEN_CONFIG }));
});

test('GUI auto layout, template extraction and sketch coordinates', async () => {
  for (const [prompt, layout] of [
    ['эмодзи кота', 'emoji'], ['баннер профиля', 'banner'], ['меню с эмодзи', 'inventory'],
    ['двойной сундук', 'generic_54'], ['верстак', 'crafting_table'], ['панель', 'custom']
  ]) {
    const { data } = await invoke('prepare', { kind: 'gui', prompt });
    assert.equal(data.renderArgs.layout, layout);
  }
  for (const layout of ['barrel', 'emoji']) {
    const args = { kind: 'gui', prompt: 'Sketch', layout, showTemplate: true };
    const { images } = await invoke('prepare', args);
    const base = PNG.sync.read(Buffer.from(images[0].data, 'base64'));
    const y = base.height - 5;
    base.data.set([250, 18, 188, 255], (y * base.width + 3) * 4);
    const guiSketch = join(root, layout + '.png');
    writeFileSync(guiSketch, PNG.sync.write(base));
    const reply = await invoke('prepare', { ...args, guiSketch });
    assert.equal(reply.images.length, 2);
    assert.ok(reply.data.guiInfo.exactSketchSize);
    assert.ok(reply.data.instructions.includes('#fa12bc 3,' + y + ',3,' + y));
    assert.equal(reply.data.renderArgs.guiSketch, undefined);
  }
});
test('painted barrel overrides misplaced profile actions and preserves inventory', async () => {
  const args = {kind:'gui', layout:'barrel', prompt:'Профиль. Синее сообщение, зеленое лайк, красное дизлайк и замочек. Ровно по секциям, тёмно-синие еле заметные узоры.', variations:1,preview:false};
  const {images} = await invoke('prepare',{...args,showTemplate:true});
  const base = PNG.sync.read(Buffer.from(images[0].data,'base64'));
  const box=(x,y,w,h,color,outline=false)=>{
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      if(!outline||!i||!j||i===w-1||j===h-1)base.data.set([...color,255],((y+j)*176+x+i)*4);
    }
  };
  box(7,17,54,54,[40,40,52]);
  box(61,17,108,36,[198,198,198]);
  const centers=[88,106,124,142];
  const colors=[[74,115,157],[135,180,69],[201,68,67],[24,22,32]];
  centers.forEach((x,i)=>box(x-7+i%2,11+i,15,24-i,colors[i],true));
  const guiSketch=join(root,'profile.png');
  writeFileSync(guiSketch,PNG.sync.write(base));
  const {data:{renderArgs}}=await invoke('prepare',{...args,layout:'auto',guiSketch});
  assert.equal(renderArgs.layout,'barrel');
  assert.equal(renderArgs.guiGuide.regions.length,5);
  assert.equal(renderArgs.guiGuide.clear.length,21);
  const design={...gui,panel:'#172E50',slots:'#0D1D35',frame:'#254677',highlight:'#719FD0',accent:'#549AF1',sections:false,
    elements:['lock','dislike','like','message'].map((type,i)=>({type,x:8+i*18,y:3,w:14,h:14,color:'#FFFFFF',anchor:'free',rows:[],text:''}))};
  const {data}=await invoke('render',{...renderArgs,variants:[design]});
  const png=read(data.files[0].path);
  const connectRequestId='f1b45832-ee8e-4e27-96e4-0dd203e2a8d7';
  writeFileSync(join(root,'gui-'+connectRequestId+'.json'),JSON.stringify({guide:renderArgs.guiGuide,prompt:args.prompt}));
  const routed=await invoke('render',{...args,connectRequestId,layout:'custom',prompt:'Profile',variants:[design]});
  assert.ok(png.data.equals(read(routed.data.files[0].path).data));
  const pixel=(x,y)=>[...png.data.subarray((y*png.width+x)*4,(y*png.width+x)*4+3)];
  const count=(x,fn)=>{
    let n=0;
    for(let i=x-8;i<x+8;i++)for(let j=15;j<32;j++)if(fn(...pixel(i,j)))n++;
    return n;
  };
  assert.ok(count(88,(r,g,b)=>b>210&&b>r+70)>10);
  assert.ok(count(106,(r,g,b)=>g>165&&g>r+50)>10);
  assert.ok(count(124,(r,g,b)=>r>190&&r>g+60)>10);
  assert.ok(count(142,(r,g,b)=>r>145&&g>150&&b>180)>10);
  const control=read((await invoke('render',{...args,variants:[{...design,material:'smooth',decoration:'plain',elements:[]}]})).data.files[0].path);
  assert.ok(png.data.subarray(82*176*4).equals(control.data.subarray(82*176*4)));
  for(let x=70;x<169;x+=18)assert.deepEqual(pixel(x,62),[...control.data.subarray((62*176+x)*4,(62*176+x)*4+3)]);
  assert.deepEqual(pixel(20,25),pixel(47,45));
});

test('draft shows seamless block repeats without a batch or Connect delivery', async () => {
  const outputDir = join(root, 'draft-only');
  const {data,images} = await invoke('render', {kind:'block', prompt:'Кристалл', outputDir,
    resolution:16, variations:1, variants:crystals.slice(0,1), draft:true, preview:false});
  assert.equal(data.connect, undefined);
  assert.equal(existsSync(outputDir), false);
  assert.equal(data.variants[0].width,16);
  const png = PNG.sync.read(Buffer.from(images[0].data,'base64'));
  assert.equal(png.width,512);
  assert.equal(png.height,512);
  const half = png.data.length / 2;
  assert.ok(png.data.subarray(0,half).equals(png.data.subarray(half)));
  for (let i=0;i<half;i+=2048)
    assert.ok(png.data.subarray(i,i+1024).equals(png.data.subarray(i+1024,i+2048)));
});

test('black inventory keeps recessed slots under a gold chain header', async () => {
  const {images} = await invoke('render',{kind:'gui',layout:'barrel', variations:1,
    prompt:'Сверху надпись «Shop», золотая цепочка, черный инвентарь снизу',variants:[gui],draft:true});
  const png = PNG.sync.read(Buffer.from(images[0].data,'base64'));
  assert.ok(png.data.includes(Buffer.from([10,10,14,255])));
  assert.ok(png.data.includes(Buffer.from([219,151,35,255])));
});
