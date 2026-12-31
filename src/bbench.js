import { readFileSync, statSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { basename, dirname, resolve, join, isAbsolute } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { createCanvas, ImageData, loadImage } from '@napi-rs/canvas';
import { z } from 'zod';
import { bbTools } from '../engine/bbenchgen-tools.js';
import { preview } from './bb-preview.js';
import { configPath, readProfile, saveProfile } from './settings.js';
import { loadPNG } from './images.js';

const path = resolve(process.env.BBENCH_CONFIG || join(dirname(configPath), 'bbenchgen.config.json'));
const settings = z.strictObject({
  outputDir: z.string().trim().min(1).max(1000),
  variations: z.int().min(1).max(8),
  style: z.enum(['minecraft', 'realistic', 'minimal', 'few', 'flat']),
  large: z.boolean().describe('Imports and edits up to 1024 cubes instead of 128. Also applies to new models.'),
  autoDisplay: z.boolean().describe("Fit all nine display slots for new models"),
  noTexture: z.boolean(),
  preview: z.boolean()
});
const sides = z.enum(['north', 'south', 'east', 'west', 'up', 'down']);
const source = z
  .string()
  .refine((s) => isAbsolute(s) && /\.(bbmodel|bb\.json)$/i.test(s), 'Use absolute .bbmodel or .bb.json path');
const png = z.string().refine((s) => isAbsolute(s) && /\.png$/i.test(s));
const input = z.strictObject({
  source: source.optional(),
  textures: z.array(png).max(32).optional().describe('Explicit external PNGs for .bbmodel import.'),
  atlas: png.optional().describe('Replace the working UV atlas with an equal-size PNG.'),
  fourViews: z.boolean().optional(),
  large: z.boolean().optional()
});
const request = input.extend({
  ...settings.partial().shape,
  prompt: z.string().trim().min(1).max(6000),
  view: z.enum(['model', 'texture', 'animation', 'display']).optional(),
  clip: z.string().min(1).optional().describe('Existing clip to replace in animation view. Omit to add a clip.'),
  slot: z.string().optional().describe('Display slot for fit suggestions, default gui'),
  face: z.strictObject({ key: z.string(), side: sides }).optional()
});
const variant = z.strictObject({
  name: z.string().trim().min(1).max(80),
  steps: z.array(z.string().trim().min(1).max(240)).min(1).max(1904)
});

function profile() {
  let data = {};
  try {
    data = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const { setupComplete = false, ...cfg } = settings
    .partial()
    .extend({ setupComplete: z.boolean().optional() })
    .parse(data);
  const dir = cfg.outputDir ?? resolve(dirname(configPath), readProfile().settings.outputDir, 'models');
  return {
    configPath: path,
    setupComplete,
    settings: {
      variations: 1,
      style: 'minecraft',
      large: false,
      autoDisplay: false,
      noTexture: false,
      preview: true,
      ...cfg,
      outputDir: resolve(dirname(path), dir)
    }
  };
}
function setup(p, resume) {
  const c = p.settings;
  return {
    ...p,
    setupRequired: !p.setupComplete,
    question:
      'BBenchGen · ' +
      c.outputDir +
      '\nСтиль — ' +
      c.style +
      ', вариантов — ' +
      c.variations +
      ', создание, импорт и правки до ' +
      (c.large ? 1024 : 128) +
      ' кубов. ' +
      (c.noTexture ? 'Без текстуры.' : 'С PNG-текстурой.') +
      (c.preview ? ' Превью включены.' : ' Превью отключены.') +
      '\nОставить эти настройки или изменить?',
    action:
      'Ask once and wait. On acceptance call bbenchgen_configure with acceptCurrent=true or pass requested defaults. On cancel stop.' +
      (resume ? ' After saving retry ' + resume + ' with original arguments.' : '')
  };
}

const scripts = [
  'scene-animator', 'scene-renderer', 'bbenchgen-geometry', 'bbenchgen-motion',
  'bbenchgen-display-view', 'bbenchgen-display', 'bbenchgen-suv', 'bbenchgen-plan', 'bbenchgen-import'
].map((n) =>
  readFileSync(new URL('../engine/' + n + '.js', import.meta.url), 'utf8')
);
// Isolate the app's large-model switch per request, including concurrent imports.
function engine(large) {
  const window = { BBenchGen: { thumbnail: () => null } };
  const context = createContext(
    {
      window,
      crypto,
      structuredClone,
      Blob,
      atob,
      DOMException,
      document: { documentElement: { lang: 'ru' }, createElement: () => createCanvas(1, 1) },
      createImageBitmap: async (blob) => {
        const bytes = Buffer.from(await blob.arrayBuffer());
        if (!['89504e47', '52494646'].includes(bytes.toString('hex', 0, 4)) && bytes.readUInt16BE() !== 0xffd8)
          throw Error('Expected PNG/JPEG/WebP');
        const bitmap = await loadImage(bytes);
        bitmap.close = () => {};
        return bitmap;
      }
    },
    { codeGeneration: { strings: false, wasm: false } }
  );
  for (const script of scripts) runInContext(script, context);
  const plan = window.BBenchPlan;
  plan.setLarge(large);
  const { BBenchFit: fit, BBenchMotion: motion, BBenchDisplay: display } = window;
  function autoFit(spec, hold) {
    const grip = fit.findGrip(spec, hold);
    const bounds = motion.extent(spec);
    return Object.fromEntries(display.slots.map(id => [id, fit.fit(spec, id, grip, bounds)]));
  }
  return { plan, motion, display, fit, autoFit, suv: window.BBenchSUV, importModel: window.BBenchImport, ...bbTools(plan) };
}
function canvas(image) {
  const c = createCanvas(image.width, image.height);
  c.getContext('2d').putImageData(
    new ImageData(new Uint8ClampedArray(image.data), image.width, image.height),
    0,
    0
  );
  return c;
}
async function load(params, api) {
  if (!params.source) {
    if (params.atlas || params.face || (params.view && params.view !== 'model') || params.textures?.length)
      throw Error('Provide a source model.');
    return null;
  }
  let spec, atlas, info;
  if (/\.bbmodel$/i.test(params.source)) {
    let budget = 32 * 1024 * 1024;
    const files = [params.source, ...(params.textures || [])].map((file) => {
      const stat = statSync(file);
      if (!stat.isFile() || (budget -= stat.size) < 0) throw Error('Select up to 32 MiB.');
      return new File([readFileSync(file)], basename(file));
    });
    const data = await api.importModel(files);
    spec = data.data.bbSpec;
    atlas = { width: data.data.width, height: data.data.height, data: data.data.pixels };
    info = data.info;
  } else {
    if (statSync(params.source).size > 12 * 1024 * 1024) throw Error('Project too large.');
    const saved = JSON.parse(readFileSync(params.source, 'utf8'));
    if (saved.type !== 'burnstudio-bb-v1') throw Error('Invalid BBenchGen project');
    const old = saved.spec;
    api.plan.setLarge(params.large || old.boxes.length > 128 || old.groups.length > 80);
    const restored = api.plan.compile(old.steps, null, null, { ...old, texelsPerUnit: old.texelsPerUnit ?? 2 });
    spec = restored.spec;
    spec.noTexture = !!old.noTexture;
    if (old.display) spec.display = api.display.read(old.display);
    if (old.clips?.length) {
      spec.clips = old.clips.map(c => api.motion.parse(spec, c.steps, true));
      spec.activeClip = old.activeClip;
    }
    const data = Buffer.from(saved.rgba, 'base64');
    if (data.length !== restored.atlas.data.length) throw Error('Atlas size mismatch');
    atlas = { width: restored.atlas.width, height: restored.atlas.height, data };
  }
  if (params.atlas) {
    const patch = loadPNG(params.atlas);
    if (patch.width !== atlas.width || patch.height !== atlas.height) throw Error('Atlas size mismatch');
    atlas = patch;
  }
  return { spec, atlas, info };
}
function current(api, base, p) {
  const spec = base?.spec;
  if (p.view === 'animation') return api.motion.context(spec, selectedClip(spec, p.clip));
  if (p.view === 'display') {
    const slot = p.slot ?? 'gui';
    return { ...api.motion.context(spec, null), view: 'display', slot, display: spec.display || {},
      bounds: api.motion.extent(spec), fit: api.fit.fit(spec, slot) };
  }
  return {
    steps: spec?.steps || [],
    limits: api.plan.limits(spec),
    display: spec?.display,
    clips: spec?.clips?.map(c => c.name),
    autoDisplay: !spec && p.autoDisplay,
    suvBase: !spec && /гелик|геленд|g[ -]?(class|wagen|wagon|63|65|550|500)|gel[aä]ndewagen/i.test(p.prompt) ? api.suv() : undefined,
    view: p.face ? 'texture' : p.view || 'model',
    face: p.face,
    noTexture: p.noTexture,
    example: spec
      ? undefined
      : /наушник|гарнитур|headphone|headset/i.test(p.prompt)
        ? api.headphones
        : /камер|фотоаппарат|camera|dslr/i.test(p.prompt)
          ? api.camera
          : /фонар|lantern/i.test(p.prompt)
            ? api.lantern
            : undefined,
    transforms: spec?.boxes.filter((b) => b.origin).map((b) => [b.key, b.origin]),
    importNotes: base?.info
  };
}
function selectedClip(spec, name) {
  if (!name) return null;
  const clip = spec.clips?.find(c => c.name === name);
  if (!clip) throw Error('Unknown clip: ' + name);
  return clip;
}
function render(api, base, p, item) {
  if (p.view === 'animation' || p.view === 'display') {
    const spec = p.view === 'animation'
      ? api.motion.update(base.spec, selectedClip(base.spec, p.clip),
          { mode: p.clip ? 'edit' : 'replace', steps: item.steps })
      : { ...base.spec, display: api.display.parse(item.steps, base.spec.display) };
    return { spec, atlas: base.atlas, name: item.name };
  }
  const { plan } = api;
  const lines = ['minimal', 'flat'].includes(p.style)
    ? item.steps.map((l) => l.replace(/^(mat\s+\S+\s+#[0-9a-f]{6}\s+)\w+$/i, '$1plain'))
    : item.steps;
  if (p.noTexture && (p.view === 'texture' || p.face)) throw Error('Enable texture before painting');
  for (const line of lines) {
    const [op, key, side] = line.split(/\s+/);
    if (p.noTexture && (op === 'paint' || (key === 'paint' && op === 'drop')))
      throw Error('Enable texture before painting');
    if (p.view === 'texture' && !/^(mat|paint|drop\s+paint)\s/.test(line))
      throw Error('Texture view locks geometry');
    if (p.face && (op !== 'paint' || key !== p.face.key || side !== p.face.side))
      throw Error('Paint only the selected face');
  }
  if (base && lines.every(line => /^display\s/.test(line))) {
    return { spec: { ...base.spec, display: api.display.parse(lines, base.spec.display) },
      atlas: base.atlas, name: item.name };
  }
  const out = api.display.compile(lines, base?.spec,
    steps => plan.compile(steps, base?.spec, base && canvas(base.atlas)),
    !base && p.autoDisplay && api.autoFit);
  out.spec.noTexture = p.noTexture;
  return { ...out, name: item.name };
}
function save(api, p, items, result, info) {
  const ready = items.map(({ name, spec, atlas }) => {
    const c = canvas(atlas);
    const model = api.plan.model(spec, name, c);
    const image = p.preview ? preview(api.geometry(spec), atlas, spec.noTexture, p.fourViews) : null;
    return { name, spec, atlas, model, image };
  });
  const signatures = ready.map((x) => JSON.stringify([x.spec.steps, x.spec.noTexture, x.spec.display, x.spec.clips]));
  if (new Set(signatures).size !== items.length) throw Error('Duplicate designs.');
  mkdirSync(p.outputDir, { recursive: true });
  const dir = mkdtempSync(join(p.outputDir, 'model-'));
  try {
    const files = ready.map(({ name, spec, atlas, model, image }, i) => {
      const base = join(
        dir,
        String(i + 1).padStart(2, '0') + '-' + name.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 55)
      );
      const write = (suffix, content) => {
        writeFileSync(base + suffix, content, { flag: 'wx' });
        return base + suffix;
      };
      return {
        name,
        cubes: spec.boxes.length,
        clips: spec.clips?.map(c => c.name),
        displaySlots: Object.keys(spec.display || {}),
        groups: spec.groups.length,
        resolution: atlas.width,
        model: write('.bbmodel', JSON.stringify(model)),
        project: write(
          '.bb.json',
          JSON.stringify({ type: 'burnstudio-bb-v1', spec, rgba: Buffer.from(atlas.data).toString('base64') })
        ),
        texture: spec.noTexture
          ? undefined
          : write('.png', Buffer.from(model.textures[0].source.split(',')[1], 'base64')),
        preview: image ? write('-preview.png', image) : undefined
      };
    });
    return result(
      { files, importNotes: info },
      ready.map((x) => x.image)
    );
  } catch (e) {
    rmSync(dir, { recursive: true, force: true });
    throw e;
  }
}

export function registerBB(server, tool, result) {
  const empty = z.strictObject({});
  tool('bbenchgen_setup', 'Настрой BBenchGen. Start or repeat Blockbench model setup.', empty, true, () =>
    result(setup(profile()))
  );
  tool('bbenchgen_settings', 'Show saved model defaults.', empty, true, () => result(profile()));
  tool(
    'bbenchgen_configure',
    'Save requested model defaults or accept current settings.',
    settings
      .partial()
      .extend({ acceptCurrent: z.literal(true).optional() })
      .refine((v) => Object.keys(v).length > 0),
    false,
    ({ acceptCurrent, ...changes }) => {
      saveProfile(path, settings.parse({ ...profile().settings, ...changes }));
      return result(profile());
    }
  );
  function register(op, desc, schema, fn) {
    const name = 'bbenchgen_' + op;
    tool(name, desc, schema, ['prepare', 'inspect'].includes(op), async (args) => {
      const cfg = profile();
      if (!cfg.setupComplete && op !== 'inspect') return result(setup(cfg, name));
      const p = { ...cfg.settings, ...args };
      p.outputDir = resolve(dirname(path), p.outputDir);
      const api = engine(p.large);
      if (p.clip && p.view !== 'animation') throw Error('Use clip with animation view');
      if (p.slot !== undefined && (p.view !== 'display' || !api.display.slots.includes(p.slot)))
        throw Error('Use display view and slot: ' + api.display.slots.join(', '));
      if (p.face && p.view && p.view !== 'texture') throw Error('Use face with texture view');
      const base = await load(p, api);
      if (base && args.noTexture === undefined) p.noTexture = !!base.spec.noTexture;
      return fn(api, base, p);
    });
  }
  register(
    'prepare',
    'Start Blockbench generation or editing. Use source .bb.json or .bbmodel. Ask setup question if required. For animations use view=animation with source, for item slots use view=display. Request fourViews only on demand.',
    request,
    (api, base, p) => {
      const state = current(api, base, p);
      return result(
        {
          renderArgs: p,
          current: state,
          instructions: api.plan.promptFor(state).replace(/Output ONLY JSON.*?For revisions/, 'For revisions'),
          action:
            'Call bbenchgen_render with renderArgs at top level plus variants [{name, steps}]. Respect count, view and limits. Use variants instead of mode/message. For animation, omit clip to add or pass the existing clip name to edit. Mention import losses before saving.'
        },
        base && p.preview ? [preview(api.geometry(base.spec), base.atlas, p.noTexture, p.fourViews)] : []
      );
    }
  );
  register(
    'render',
    'Create .bbmodel, .bb.json and UV texture from BBenchGen data commands. For edits provide only changed steps.',
    request.extend({ variants: z.array(variant).min(1).max(8) }),
    (api, base, p) => {
      if (p.variants.length !== p.variations) throw Error('Expected ' + p.variations + ' variants');
      return save(
        api,
        p,
        p.variants.map((item) => render(api, base, p, item)),
        result,
        base?.info
      );
    }
  );
  register(
    'inspect',
    'Inspect a .bbmodel or saved .bb.json, UV map, import warnings and optional four views.',
    input.extend({ source }),
    (api, base, p) =>
      result({ ...current(api, base, p), uv: base.spec.boxes.map((b) => [b.key, b.uv]) }, [
        preview(api.geometry(base.spec), base.atlas, p.noTexture, p.fourViews)
      ])
  );
  register(
    'export',
    'Export an existing model or a built-in SUV, lantern, camera or headphones example. Inspect external .bbmodel first for conversion losses.',
    input.extend({
      ...settings.omit({ variations: true }).partial().shape,
      preset: z.enum(['lantern', 'headphones', 'camera', 'suv']).optional()
    }),
    (api, base, p) => {
      if (!!base === !!p.preset) throw Error('Select either source or preset.');
      if (base) base.spec.noTexture = p.noTexture;
      const item = base
        ? { ...base, name: basename(p.source).replace(/\.(bbmodel|bb\.json)$/i, '') }
        : render(api, null, p, {
            name: p.preset,
            steps: p.preset === 'suv' ? ['base suv'] : api[p.preset]
          });
      return save(api, p, [item], result, base?.info);
    }
  );
  server.registerPrompt(
    'bbenchgen',
    { description: 'Создать модель Blockbench', argsSchema: { prompt: z.string() } },
    (args) => ({
      messages: [
        {
          role: 'user',
          content: { type: 'text', text: 'Use bbenchgen_prepare and bbenchgen_render. ' + args.prompt }
        }
      ]
    })
  );
}
