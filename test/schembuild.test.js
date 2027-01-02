import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import { PNG } from 'pngjs';
import { call, connect } from '../examples/client.js';

const root = mkdtempSync(join(tmpdir(), 'burn-mcp-build-'));
const env = { TEXGEN_CONFIG: join(root,'tex.json'), SCHEMBUILD_CONFIG: join(root,'build.json') };
const outputDir = join(root,'Постройки');
const prompt = 'Дом с башней';
const design = { name:'Дом', steps:['house 0 0 0 11 6 9 tudor gable 0','tower -6 0 -3 3 12 gothic spire'] };
let client;
const invoke = (name, args) => call(client, 'schembuild_' + name, args);
before(async () => { client = await connect(env); });
after(async () => {
  await client?.close();
  rmSync(root, { recursive:true, force:true });
});

test('first use offers setup without touching TexGen, changes survive restart', async () => {
  const {tools} = await client.listTools();
  assert.ok(tools.some(t => t.name==='schembuild_preset'));
  assert.ok((await client.getPrompt({name:'schembuild',arguments:{prompt}})).messages[0].content.text.includes(prompt));
  const tex = JSON.stringify({setupComplete:true,outputDir:'art',variations:6});
  writeFileSync(env.TEXGEN_CONFIG,tex);
  const first = (await invoke('prepare',{prompt})).data;
  assert.equal(first.setupRequired,true);
  assert.equal(first.settings.outputDir,join(root,'art','builds'));
  assert.equal(first.settings.variations,1);
  assert.equal(existsSync(env.SCHEMBUILD_CONFIG),false);
  await invoke('configure',{outputDir,format:'all',variations:2});
  await client.close();
  client = await connect(env);
  const again = (await invoke('setup')).data;
  assert.equal(again.setupRequired,false);
  assert.equal(again.settings.outputDir,outputDir);
  assert.equal(readFileSync(env.TEXGEN_CONFIG,'utf8'),tex);
  assert.equal((await invoke('settings')).data.settings.variations,2);
  assert.ok((await invoke('blocks',{search:'minecraft:stone_bricks'})).data.matches.some(b => b.id==='stone_bricks' && b.shades.length));
});

test('MCP renders two unique variants and five compressed NBT formats each', async () => {
  const {data} = await invoke('prepare',{prompt});
  assert.equal(data.renderArgs.variations,2);
  assert.match(data.instructions,/house x y z/);
  const tower = { name:'Башня', steps:['tower 0 0 0 5 12 gothic battlement'] };
  const rendered = await invoke('render',{...data.renderArgs, variants:[design,tower]});
  assert.equal(rendered.images.length,2);
  for (const [i,f] of rendered.data.files.entries()) {
    assert.equal(f.exports.length,5);
    assert.ok(gunzipSync(readFileSync(f.exports[3].path)).includes('Blocks'));
    assert.ok(gunzipSync(readFileSync(f.exports[4].path)).includes('palette'));
    assert.ok(f.count>100);
    const png = readFileSync(f.preview);
    assert.deepEqual(png,Buffer.from(rendered.images[i].data,'base64'));
    assert.equal(PNG.sync.read(png).width,640);
    const [sponge,lite,legacy] = f.exports.map(e => gunzipSync(readFileSync(e.path)));
    assert.ok(sponge.includes('BlockData') && sponge.includes('DataVersion'));
    assert.ok(lite.includes('BlockStatePalette') && lite.includes('BlockStates'));
    assert.ok(legacy.includes('Materials') && legacy.includes('Blocks'));
    assert.ok(f.exports[2].substitutions.length);
    assert.equal((await invoke('inspect',{source:f.project, preview:false})).data.bounds.count,f.count);
  }
});

test('edit is bounded, non-destructive and re-export preserves exact geometry', async () => {
  const params = {prompt:'Стена',variations:1,preview:false,finish:'plain',format:'schem'};
  const wall = {name:'Стена',steps:['box -4 0 0 4 5 0 stone_bricks']};
  const source = (await invoke('render',{...params,variants:[wall]})).data.files[0].project;
  const before = readFileSync(source,'utf8');
  const selection = {min:[-1,0,0],max:[1,3,0]};
  const plan = (await invoke('prepare',{...params,source,selection,prompt:'Сделай окно'})).data;
  assert.equal(plan.current.geometry.blockCount,12);
  const edited = await invoke('render',{...plan.renderArgs,variants:[{name:'Окно',steps:['paint stone_bricks glass']}]});
  assert.equal(edited.images.length,0);
  const file = edited.data.files[0];
  assert.equal(Object.fromEntries(file.materials).glass,12);
  assert.equal(readFileSync(source,'utf8'),before);
  const copy = (await invoke('export',{source:file.project,format:'litematic',preview:false})).data.files[0];
  assert.match(copy.exports[0].path,/\.litematic$/);
  assert.deepEqual(JSON.parse(readFileSync(copy.project)).blocks,JSON.parse(readFileSync(file.project)).blocks);
  await assert.rejects(invoke('render',{...plan.renderArgs,variants:[{name:'Пусто',steps:['paint sand glass']}]}),/Nothing changed/);
});

test('multicell anchors include rotated beds and doors, overlap and invalid plans leave no batch', async () => {
  const args = {prompt,variations:1,preview:false,format:'schem'};
  const doors = ['box 0 0 0 0 0 0 spruce_door','box 2 0 0 2 0 0 red_bed 90'];
  const render = steps => invoke('render',{...args,variants:[{name:'Дом',steps}]});
  const file = (await render(doors)).data.files[0];
  assert.deepEqual(file.size,[4,2,1]);
  assert.equal(file.count,4);
  const nbt = gunzipSync(readFileSync(file.exports[0].path));
  assert.ok(nbt.includes('half=upper') && nbt.includes('part=head'));
  const previous = readdirSync(outputDir);
  await assert.rejects(render([...doors,'box 0 1 0 0 1 0 stone']),/Overlap/);
  await assert.rejects(render(['box 0 64 0 0 64 0 oak_door']),/Outside grid/);
  await assert.rejects(render(['box 0 0 0 30 30 30 stone']),/large|24000/);
  await assert.rejects(render(['box 0 0 0 1 1 1 invalid_block']),/Invalid material/);
  await assert.rejects(render(['eval 0 0 0 1 1 1 stone']),/Unknown command/);
  await assert.rejects(invoke('render',{prompt,variants:[design,design]}),/Duplicate/);
  await assert.rejects(invoke('render',{prompt,variants:[design]}),/Expected 2/);
  await assert.rejects(invoke('inspect',{source:resolve(root,'non-project.json')}));
  assert.deepEqual(readdirSync(outputDir),previous);
});

test('city plans, stage tools, render, export and bounded district restyle',async()=>{
 const opt={city:{},prompt:'Осенний спавн SMP 192x192',variations:1,preview:false,format:'schem3'};
 const {renderArgs}= (await invoke('prepare',opt)).data;
 assert.equal(renderArgs.city.season,'autumn');
 assert.equal(renderArgs.city.size,192);
 const args={...renderArgs,variants:[{name:'Spawn',steps:['city']}]};
 const [f]=(await invoke('render',args)).data.files;
 assert.ok(f.count>24000);assert.equal(f.size[0],192);
 const {city}=JSON.parse(readFileSync(f.project));
 for(const name of ['plan','terrain','district','structure','connect','detail','validate','preview']){
   const {data}=await invoke(name,{...opt,city});
   assert.equal(data.size[0],192);assert.ok(data.sites.length);
 }
 const restored=(await invoke('export',{source:f.project,format:'schem3',preview:false})).data.files[0];
 assert.ok(readFileSync(f.exports[0].path).equals(readFileSync(restored.exports[0].path)));
 const site=f.sites.find(a=>a.kind==='house');
 const [g]=(await invoke('finalize',{...opt,source:f.project,city:{patches:[{x:site.x,z:site.z,w:1,d:1,theme:'sakura'}]}})).data.files;
 assert.equal(g.sites.filter(a=>a.theme==='sakura').length,1);
 await assert.rejects(invoke('plan',{city:{size:5000}}));
 await assert.rejects(invoke('validate',{city:{edits:[[0,0,0,'bogus']]}}));
});

test('new city requests use V2 with no dummy variant, explicit legacy input still works',async()=>{
  for (const [prompt,size] of [['Осенний спавн SMP 192x192',192],['Приморский город 512 на 512',512],['Downtown 384 by 384',384]]) {
    const {data}=await invoke('prepare',{prompt});
    assert.equal(data.cityV2,true);
    assert.equal(data.constraints.size,size);
    assert.ok(!data.renderArgs.city);
    assert.match(data.instructions,/custom/);
  }
  assert.ok((await invoke('prepare',{prompt:'Статуя на набережной'})).data.constraints.landmark);
  const prompt='Портовый город 128 на 128';
  const base=(await invoke('plan',{prompt,preview:false,format:'schem3'})).data;
  assert.equal(base.constraints.size,128);
  const plan={meta:{name:'Port',theme:'coastal',seed:903},buildings:[
    {id:'beacon',archetype:'custom',xz:[0,-23],w:17,d:17,
      steps:['cylinder 0 0 0 6 22 bricks','cylinder 0 22 0 4 5 sea_lantern']}]};
  const args={...base.renderArgs,plan};
  const validation=(await invoke('validate',{...args,plan:{...plan,site:{size:256}}})).data;
  assert.equal(validation.isV2,true);
  assert.equal(validation.plan.site.size,128);
  const [file]=(await invoke('render',args)).data.files;
  assert.equal(file.count,validation.count);
  const saved=JSON.parse(readFileSync(file.project));
  assert.equal(saved.type,'burnstudio-city-v2');
  assert.equal(saved.plan.meta.seed,903);
  const repeat=(await invoke('export',{source:file.project,format:'schem3',preview:false})).data.files[0];
  assert.deepEqual(gunzipSync(readFileSync(file.exports[0].path)),gunzipSync(readFileSync(repeat.exports[0].path)));
  const edit={source:file.project,plan:{meta:{season:'winter'},edits:[[4,4,4,'gold_block']]},preview:false};
  const updated=(await invoke('validate',edit)).data.plan;
  assert.equal(updated.meta.seed,903);
  assert.equal(updated.site.size,128);
  assert.equal(updated.edits.length,1);
  await assert.rejects(invoke('validate',{...args,plan:{buildings:[{id:'empty',archetype:'custom',xz:[0,12],brief:'tower'}]}}),/local steps/);
  await assert.rejects(invoke('finalize',{...args,plan:{site:{size:5000}}}),/Invalid CityPlanV2/);
});

test('exact city sketch keeps the plaza, river banks and open lots', async () => {
  const cells=Array(4096).fill('0');
  for(let z=0;z<64;z++)for(let x=0;x<64;x++){
    const d=Math.max(Math.abs(x-32),Math.abs(z-32));
    if(d<3 || (d>=7 && d<=10)) cells[z*64+x]='5';
    if(x===8) cells[z*64+x]='1';
  }
  const {renderArgs}= (await invoke('prepare',{prompt:'Зимняя площадь',preview:false,variations:1,
    city:{size:128,exact:true,sketch:cells.join(''),season:'winter',forest:0,relief:0}})).data;
  assert.equal(renderArgs.city.landscape,1);
  const [file]=(await invoke('render',renderArgs)).data.files;
  const {city:spec}=JSON.parse(readFileSync(file.project));
  assert.equal(spec.exact,true);
  assert.equal(spec.forest,0);
  assert.equal(spec.relief,0);
  const {city}=await import('../src/build-engine.js');
  const w=city.generate(spec);
  const id=(x,y,z)=>w.palette[w.get(x,y,z)];
  assert.equal(w.sites.length,0);
  assert.equal(id(0,0,0),'gold_block');
  assert.equal(id(10,0,0),'snow_block');
  assert.equal(id(21,0,0),'deepslate_bricks');
  assert.equal(id(-48,-1,0),'water');
  assert.notEqual(id(-48,-1,-64),'water');
  assert.equal(w.roads.filter(Boolean).length,cells.filter(x=>x==='5').length*4);
});
