import { readFileSync, statSync, mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, dirname, join, isAbsolute } from 'node:path';
import { z } from 'zod';
import { configPath, readProfile, saveProfile } from './settings.js';
import { compile, describe, instructions, search } from './scene-plan.js';
import { renderScene } from './scene-render.js';
import { loadProject } from './build-engine.js';
import { PNG } from 'pngjs';

const path = resolve(process.env.SCENECREATOR_CONFIG || join(dirname(configPath), 'scenecreator.config.json'));
const dimension = z.int().min(64).max(1920).multipleOf(2);
const settings = z.strictObject({
  outputDir: z.string().trim().min(1).max(1000),
  width: dimension,
  height: dimension,
  fps: z.int().min(10).max(60),
  format: z
    .enum(['auto', 'png', 'mp4', 'glb', 'project'])
    .describe('auto exports MP4 if there are keys, PNG otherwise. glb exports a static Blender scene at frame. project skips rendering.'),
  background: z.string().regex(/^(#[0-9a-f]{6}|transparent)$/i),
  preview: z.boolean()
});
const local = (ext) =>
  z
    .string()
    .max(1200)
    .refine((s) => isAbsolute(s) && s.toLowerCase().endsWith(ext), 'Expected absolute ' + ext + ' path');
const source = local('.scene.json');
const modelId = z.string().regex(/^[a-z][a-z0-9_]{0,40}$/);
const charId = z.string().regex(/^c[1-9]\d?$/);
const lines = z.array(z.string().trim().min(1).max(180)).min(1).max(512);
const input = settings.partial().extend({
  prompt: z.string().trim().min(1).max(5000),
  source: source.optional(),
  name: z.string().trim().min(1).max(70).optional(),
  frame: z.int().min(0).max(3600).optional().describe('Still or poster frame.'),
  skins: z.record(charId, local('.png')).optional().describe('c1, c2 etc to TexGen skin PNG paths.'),
  sprites: z.record(modelId, local('.png')).optional().describe('Item IDs mapped to TexGen PNGs.'),
  models: z
    .record(modelId, local('.bbmodel'))
    .optional()
    .describe('Custom item ID to static .bbmodel with embedded textures.'),
  backdrop: local('.png').optional().describe('PNG stretched to fill the frame.'),
  build: local('.build.json')
    .optional()
    .describe('Seed new scene with an existing SchemBuild project up to 2048 blocks.'),
  clearAnimation: z
    .boolean()
    .optional()
    .describe('Only on explicit request to replace the entire timeline in a copy.')
});
const dataURI = z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/);
const projectSchema = z.strictObject({
  type: z.literal('burnstudio-scene-v1'),
  name: z.string().max(70),
  fps: settings.shape.fps,
  background: settings.shape.background,
  batches: z.array(lines).max(100),
  skins: z.record(charId, dataURI),
  sprites: z.record(modelId, dataURI).default({}),
  models: z.record(modelId, z.string()),
  backdrop: dataURI.optional(),
  blocks: z
    .array(
      z.object({
        id: z.string(),
        rot: z.int().min(0).max(359),
        cell: z.array(z.int().min(-64).max(64)).length(3),
        half: z.enum(['top', 'bottom']).optional()
      })
    )
    .max(2048)
});
function read(file, max) {
  const stat = statSync(file);
  if (!stat.isFile() || stat.size > max) throw Error('Asset too large or not a file: ' + file);
  return readFileSync(file);
}
function profile() {
  let saved = {};
  try {
    saved = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  const { setupComplete = false, ...cfg } = settings
    .partial()
    .extend({ setupComplete: z.boolean().optional() })
    .parse(saved);
  const outputDir = cfg.outputDir ?? resolve(dirname(configPath), readProfile().settings.outputDir, 'scenes');
  return {
    configPath: path,
    setupComplete,
    settings: {
      width: 640,
      height: 360,
      fps: 24,
      preview: true,
      format: 'auto',
      background: '#a6d8fa',
      ...cfg,
      outputDir: resolve(dirname(path), outputDir)
    }
  };
}
function setup(p, resume) {
  const c = p.settings;
  return {
    ...p,
    setupRequired: !p.setupComplete,
    question:
      'Scene Creator · ' +
      c.outputDir +
      '\n' +
      c.width +
      '×' +
      c.height +
      ', ' +
      c.fps +
      ' кадров/с, фон ' +
      c.background +
      ', формат ' +
      c.format +
      '. В auto сцены с ключами сохраняются в MP4, остальные в PNG. Оставить так или изменить?',
    action:
      'Ask once and wait for the user. On acceptance call scenecreator_configure with acceptCurrent=true or pass requested settings. Cancel without saving.' +
      (resume ? ' Then retry ' + resume + ' with original arguments.' : '')
  };
}
function getProject(file) {
  return projectSchema.parse(JSON.parse(read(file, 48 * 1024 * 1024).toString('utf8')));
}
function png(file, skin) {
  const bytes = read(file, 10 * 1024 * 1024);
  if (
    bytes.length < 33 ||
    bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
    bytes.readUInt32BE(16) > 4096 ||
    bytes.readUInt32BE(20) > 4096
  )
    throw Error('Expected PNG up to 4096×4096');
  const img = PNG.sync.read(bytes);
  if (skin && (img.width !== 64 || ![32, 64].includes(img.height)))
    throw Error('Expected 64×64 or 64×32 player skin.');
  return 'data:image/png;base64,' + bytes.toString('base64');
}
function prepare(args, cfg) {
  const project = args.source
    ? getProject(args.source)
    : {
        type: 'burnstudio-scene-v1',
        name: 'Scene',
        batches: [],
        blocks: [],
        models: {},
        skins: {},
        fps: cfg.fps,
        background: cfg.background
      };
  project.sprites ??= {};
  if (args.source && args.build) throw Error('Use build only to start a new scene.');
  if (args.build) project.blocks = loadProject(args.build).blocks;
  if (project.blocks.length > 2048) throw Error('Scene Creator supports up to 2048 blocks.');
  if (args.clearAnimation)
    project.batches = project.batches
      .map((batch) => batch.filter((l) => !/^(key|poseKey|cameraKey|duration)\s/.test(l)))
      .filter((b) => b.length);
  if (args.background) delete project.backdrop;
  for (const key of ['fps', 'name', 'background']) if (args[key] !== undefined) project[key] = args[key];
  if (args.backdrop) project.backdrop = png(args.backdrop, false);
  for (const [id, file] of Object.entries(args.skins || {})) project.skins[id] = png(file, true);
  for (const [id, file] of Object.entries(args.models || {})) {
    const raw = read(file, 16 * 1024 * 1024).toString('utf8');
    if (!Array.isArray(JSON.parse(raw).elements)) throw Error('Expected .bbmodel');
    project.models[id] = raw;
  }
  for (const [id, file] of Object.entries(args.sprites || {})) project.sprites[id] = png(file, false);
  if (Object.keys(project.models).some((k) => Object.hasOwn(project.sprites, k)))
    throw Error('Use different model and sprite IDs');
  const opts = {
    ...cfg,
    ...args,
    outputDir: resolve(dirname(path), args.outputDir ?? cfg.outputDir),
    frame: args.frame ?? 0
  };
  return { project, opts };
}
async function save(project, opts, result) {
  project = projectSchema.parse(project);
  const raw = JSON.stringify(project);
  if (Buffer.byteLength(raw) > 48 * 1024 * 1024) throw Error('Scene exceeds 48 MiB');
  const state = compile(project);
  if (!state.characters.length && !state.mobs.length && !state.blocks.length) throw Error('Empty scene');
  for (const id of Object.keys(project.skins))
    if (!state.characters.some((c) => 'c' + c.id === id)) throw Error('Unknown skin target ' + id);
  const { tracks, duration, fps } = state.animation;
  if (opts.frame > duration) throw Error('Frame exceeds duration ' + duration);
  if (opts.format === 'auto') opts.format = Object.keys(tracks).length ? 'mp4' : 'png';
  if (opts.format === 'mp4' && project.background === 'transparent')
    throw Error('MP4 needs an opaque background. Choose a hex color.');
  mkdirSync(opts.outputDir, { recursive: true });
  const dir = mkdtempSync(join(opts.outputDir, 'scene-'));
  const base = join(
    dir,
    project.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^(con|aux|nul|prn|com\d|lpt\d)$/i, 'scene-$1')
  );
  try {
    const files = { project: base + '.scene.json' };
    writeFileSync(files.project, raw);
    let picture;
    if (opts.format !== 'project') {
      picture = await renderScene(state, project, opts, base);
      files.png = base + '.png';
      if (opts.format === 'glb') files.glb = base + '.glb';
      if (opts.format === 'mp4') files.video = base + '.mp4';
    }
    return result(
      {
        files,
        fps,
        frames: duration,
        seconds: duration / fps,
        posterFrame: opts.frame,
        tracks: Object.keys(tracks).length,
        players: state.characters.length,
        objects: state.mobs.length,
        blocks: state.blocks.length
      },
      opts.preview ? [picture] : []
    );
  } catch (e) {
    rmSync(dir, { recursive: true, force: true });
    throw e;
  }
}
export function registerScene(server, tool, result) {
  const empty = z.strictObject({});
  tool('scenecreator_settings', 'Show saved scene defaults.', empty, true, () => result(profile()));
  tool('scenecreator_setup', 'Настрой Scene Creator. Start or repeat scene setup.', empty, true, () =>
    result(setup(profile()))
  );
  tool(
    'scenecreator_configure',
    'Save requested scene defaults or confirm current settings.',
    settings
      .partial()
      .extend({ acceptCurrent: z.literal(true).optional() })
      .refine((x) => Object.keys(x).length > 0),
    false,
    ({ acceptCurrent, ...changes }) => {
      saveProfile(path, settings.parse({ ...profile().settings, ...changes }));
      return result(profile());
    }
  );
  tool(
    'scenecreator_catalog',
    'Search mob IDs, joints, block and item IDs. Use exact IDs in steps.',
    z.strictObject({
      kind: z.enum(['mob', 'block', 'item']),
      query: z.string().max(100),
      offset: z.int().min(0).optional()
    }),
    true,
    ({ kind, query, offset = 0 }) => result(search(kind, query, offset))
  );
  tool(
    'scenecreator_prepare',
    'Start a Minecraft scene, still or animation. For edits pass source. Ask setup question if required. Compose steps and call scenecreator_render.',
    input,
    true,
    (args) => {
      const p = profile();
      if (!p.setupComplete) return result(setup(p, 'scenecreator_prepare'));
      const { project, opts } = prepare(args, p.settings);
      const state = compile(project);
      return result({
        renderArgs: { ...args, width: opts.width, height: opts.height, format: opts.format, fps: project.fps },
        current: describe(state),
        customItems: [...Object.keys(project.models), ...Object.keys(project.sprites)],
        instructions,
        action:
          'Call scenecreator_render with renderArgs at top level plus steps. Start duration before keys. New IDs c1,c2 and m1,m2 follow creation order. Look up exact mob IDs first. Use frame for a poster. Supply only new commands for edits. Show paths and preview.'
      });
    }
  );
  tool(
    'scenecreator_render',
    'Create a new editable .scene.json with PNG and optional MP4. Use the grammar returned by scenecreator_prepare.',
    input.extend({ steps: lines }),
    false,
    async (args) => {
      const p = profile();
      if (!p.setupComplete) return result(setup(p, 'scenecreator_render'));
      const { project, opts } = prepare(args, p.settings);
      project.batches.push(args.steps);
      return save(project, opts, result);
    }
  );
  tool(
    'scenecreator_inspect',
    'Read scene, poses and keyframes without rendering.',
    z.strictObject({ source }),
    true,
    ({ source }) => {
      const p = getProject(source),
        state = compile(p);
      return result({
        name: p.name,
        current: describe(state),
        recentSteps: p.batches.at(-1),
        customItems: [...Object.keys(p.models), ...Object.keys(p.sprites)],
        skins: Object.keys(p.skins)
      });
    }
  );
  tool(
    'scenecreator_export',
    'Re-render an existing scene or extract a specific frame with format png.',
    input.omit({ prompt: true, build: true, clearAnimation: true }).extend({ source }),
    false,
    (args) => {
      const { project, opts } = prepare(args, profile().settings);
      return save(project, opts, result);
    }
  );
  server.registerPrompt(
    'scenecreator',
    { description: 'Создать сцену или анимацию', argsSchema: { prompt: z.string() } },
    (args) => ({
      messages: [
        {
          role: 'user',
          content: { type: 'text', text: 'Use scenecreator_prepare and scenecreator_render. ' + args.prompt }
        }
      ]
    })
  );
}
