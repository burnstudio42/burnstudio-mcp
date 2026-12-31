import { readFileSync, statSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { rgb } from './build-preview.js';

const window = {};
const context = createContext(
  {
    window,
    document: { currentScript: { src: 'local' } },
    Blob,
    CompressionStream,
    Response,
    TextEncoder
  },
  { codeGeneration: { strings: false, wasm: false } }
);
for (const filename of [
  'scene-blocks',
  'schembuild-data',
  'schembuild-palette',
  'schembuild-plan',
  'schembuild-region',
  'schembuild-city-materials',
  'schembuild-city-fluids',
  'schembuild-city-plan-v2',
  'schembuild-city-v2',
  'schembuild-city',
  'schembuild-export'
]) {
  runInContext(readFileSync(new URL('../engine/' + filename + '.js', import.meta.url), 'utf8'), context, {
    filename
  });
}
const {
  BurnStudioSceneBlocks: scene,
  SchemBuildPlan: plan,
  SchemBuildRegion: region,
  SchemBuildData: { states },
  SchemBuildExport: writer
} = window;
export const city = window.SchemCity;
export const cityV2 = window.SchemCityV2;
export const planV2 = window.SchemCityPlanV2;
export const materials = window.SchemCityMaterials;
export const fluids = window.SchemCityFluids;
export const encodeCity = (world, format) => writer.encode(world, null, format);

const defs = new Map();
for (const [id, state] of Object.entries(states)) {
  const offset = state.includes('part=foot') ? [0, 0, -1] : state.includes('half=lower') ? [0, 1, 0] : null;
  const connects = /(_fence|_wall|_pane|^iron_bars)$/.test(id);
  defs.set(id, {
    companion: offset ? { offset } : null,
    connect: new Set(connects ? ['horizontal'] : []),
    top: /_(stairs|slab)$/.test(id)
  });
}
const similar = window.SchemBuildPalette.fromRGB(defs, rgb);
export const presets = Object.fromEntries(
  ['cottage', 'pagoda', 'villa', 'gates'].map((key, i) => [key, plan.examples[i]])
);
export const instructions =
  'SchemBuild Java 1.20.1. Use only construction commands. For edits supply only new operations. ' +
  plan.prompt
    .slice(plan.prompt.indexOf('Respect exact style'))
    .replace('The local matcher reads Minecraft texture colors.', 'The matcher uses mean texture colors.');

export function findBlocks(search, offset) {
  const match = search
    .trim()
    .toLowerCase()
    .replace(/^minecraft:/, '')
    .replaceAll(' ', '_');
  const ids = [...defs.keys()].filter((id) => id.includes(match)).sort();
  return {
    total: ids.length,
    matches: ids.slice(offset, offset + 60).map((id) => ({
      id,
      state: states[id],
      shades: similar(id),
      accents: similar.accents(id)
    }))
  };
}

const coordinate = z.int().min(-64).max(64);
export const point = z.array(coordinate).length(3);
export const steps = z.array(z.string().trim().min(1).max(180)).min(1).max(180);
const blockSchema = z.strictObject({
  id: z.string().max(100),
  cell: point,
  rot: z.union([0, 90, 180, 270].map((n) => z.literal(n))),
  half: z.enum(['top', 'bottom']).optional()
});
const projectSchema = z.object({
  type: z.literal('burnstudio-schembuild-v1'),
  name: z.string().max(100),
  steps,
  blocks: z.array(blockSchema).min(1).max(plan.limit)
});

function validate(blocks) {
  const cells = new Map();
  for (const b of blocks) {
    if (!defs.has(b.id) || ['air', 'cave_air', 'void_air'].includes(b.id))
      throw Error('Invalid stored block ' + b.id);
    if (![0, 90, 180, 270].includes(b.rot)) throw Error('Invalid rotation for ' + b.id);
    for (const cell of scene.footprint(b, defs)) {
      if (!scene.validCell(cell)) throw Error('Outside grid ' + cell);
      if (cells.has(cell.join()))
        throw Error(
          'Overlap at ' + cell + ' involving ' + b.id + '. Leave both cells free for doors, beds and tall plants.'
        );
      cells.set(cell.join(), { ...b, cell });
    }
  }
  if (!cells.size || cells.size > plan.limit) throw Error('Expected 1–24000 occupied cells');
  const materials = new Map();
  for (const b of cells.values()) materials.set(b.id, (materials.get(b.id) || 0) + 1);
  const summary = {
    ...plan.bounds([...cells.values()]),
    count: cells.size,
    materials: [...materials].sort((a, b) => b[1] - a[1])
  };
  return { cells, summary };
}

export function loadProject(file) {
  const stat = statSync(file);
  if (!stat.isFile() || stat.size > 16 * 1024 * 1024) throw Error('Expected SchemBuild JSON project up to 16 MiB');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (data.type === city.typeV2) {
    const res = planV2.validatePlan(data.plan || data.city);
    if (!res.ok) throw Error('Invalid CityPlanV2: ' + res.errors.map((e) => e.path + ' ' + e.reason).join('; '));
    return { cityV2: res.plan, name: data.name || res.plan.meta.name };
  }
  if (data.type === city.type) return { city: city.plan('', data.city), name: data.name };
  const parsed = projectSchema.safeParse(data);
  if (!parsed.success) throw Error('Invalid SchemBuild project. Use the .build.json file from a previous render.');
  return { ...parsed.data, ...validate(parsed.data.blocks) };
}

function areaOf(params) {
  if (params.connected && params.selection) throw Error('Use either connected or selection.');
  if (!params.selection) return null;
  if (!params.source) throw Error('A selection requires a source project.');
  return region.box(params.selection.min, params.selection.max);
}
function scopeArea(params, source) {
  const area = areaOf(params);
  if (!params.connected) return area;
  const connected = source && region.connected(params.connected, source.cells);
  if (!connected) throw Error('Select an occupied XYZ cell in a source project.');
  return connected;
}

export function describePlan(params, source) {
  const area = scopeArea(params, source);
  const current = source
    ? {
        base: true,
        bounds: source.summary,
        recentSteps: source.steps.slice(-80),
        geometry: region.describe(region.partition(source.blocks, defs, area).editable, area)
      }
    : {};
  const ids = new Set([
    'stone_bricks',
    'stone',
    'cobblestone',
    'deepslate_bricks',
    'deepslate_tiles',
    'deepslate_tile_stairs',
    'sandstone',
    'bricks',
    'oak_planks',
    'white_concrete',
    ...(source?.summary.materials.slice(0, 20).map(([id]) => id) ?? [])
  ]);
  current.matches = {};
  current.accents = {};
  for (const id of ids) {
    const shades = similar(id, params.finish === 'aged');
    if (shades.length) current.matches[id] = shades;
    const accent = similar.accents(id);
    if (accent.length) current.accents[id] = accent;
  }
  return current;
}

// A canonical fingerprint also detects reordered commands and unchanged edits.
export function fingerprint(blocks) {
  const lines = blocks.map((b) => [b.cell, b.id, b.rot, b.half].join(':')).sort();
  return createHash('sha256').update(lines.join('\n')).digest('hex');
}

export function build(params, variant, source) {
  const area = scopeArea(params, source);
  const scope = region.partition(source?.blocks || [], defs, area);
  const local = plan.build(variant.steps, scope.editable, params.seed, {
    similar,
    plain: params.finish === 'plain',
    aged: params.finish === 'aged',
    allows: area ? scope.allows : null,
    allowEmpty: scope.fixed.length > 0
  });
  if (source) region.checkEdit(scope.editable, local, params.prompt);
  const blocks = area ? region.merge(scope, local, defs) : local;
  return { ...variant, blocks, ...validate(blocks) };
}

export function encodeBuild(blocks, format) {
  return writer.encode(blocks, defs, format);
}
