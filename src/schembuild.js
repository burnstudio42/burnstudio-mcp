import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { z } from 'zod';
import { configPath, readProfile, saveProfile } from './settings.js';
import { city, cityV2, planV2, materials, fluids, encodeCity } from './build-engine.js';
import { cityPreview } from './city-preview.js';
import { previewBuild } from './build-preview.js';
import {
  instructions,
  steps,
  point,
  build,
  encodeBuild,
  loadProject,
  describePlan,
  findBlocks,
  fingerprint,
  presets
} from './build-engine.js';

const path = resolve(process.env.SCHEMBUILD_CONFIG || join(dirname(configPath), 'schembuild.config.json'));
const versions = {
  schem: 'Sponge v2, Java 1.20.1',
  litematic: 'Litematica, Java 1.20.1',
  schematic: 'Schematica, Java 1.12.2',
  schem3: 'Sponge v3, Java 1.20.1',
  nbt: 'Structure block, Java 1.20.1 (48×48×48)'
};
const settings = z.strictObject({
  outputDir: z
    .string()
    .trim()
    .min(1)
    .max(1000)
    .refine((s) => !s.includes('\0')),
  format: z
    .enum([...Object.keys(versions), 'all'])
    .describe(
      'schem (v2), schem3 (v3), nbt (max 48 per axis), litematic, schematic (legacy 1.12.2), or all compatible formats.'
    ),
  variations: z.int().min(1).max(8),
  style: z.string().trim().min(1).max(500).describe('Architectural direction for the model.'),
  finish: z
    .enum(['auto', 'aged', 'plain'])
    .describe('Automatic material matching, weathering, or explicit materials only.'),
  preview: z.boolean()
});
const source = z
  .string()
  .max(1200)
  .refine((s) => isAbsolute(s) && /\.build\.json$/i.test(s), 'Use the absolute path to a .build.json project.');
// Preserve legacy terrain when reopening a saved project without landscape settings.
function cityDefaults(previous, input) {
  return previous && !input?.exact && input?.forest == null && input?.relief == null
    ? previous : { landscape: 1, ...previous };
}
const cityInstructions = city.instructions +
  ' For a hand-drawn map use city.landscape=1 and city.exact=true. sketch is 4096 digits in row-major order (64x64): 0 empty, 1 water, 2 trees, 3 road, 4 house, 5 plaza, 6 castle, 7 hill. forest and relief range from 0 to 2 (default 1). Exact mode suppresses automatic infill.';
const cityInput = z
  .record(z.string(), z.unknown())
  .describe(
    'City plan v1 fields (size, layout, seed, theme, season, walls, river, density, lots, sketch, patches, edits). For precise sketches use city.exact=true. forest and relief range from 0 to 2.'
  );
const cityPlanV2Input = z
  .record(z.string(), z.unknown())
  .describe(
    'Structured CityPlanV2 object (meta, site, rules, spawn, landmarks, sightlines, terrain, hydrology, districts, parcels, routes, buildings, decoration, locks, patches, edits). No nested JSON in steps.'
  );
const request = settings.partial().extend({
  city: cityInput.optional(),
  plan: cityPlanV2Input.optional(),
  scale: z.enum(['auto', 'normal', 'large', 'complex', 'city']).optional(),
  prompt: z.string().trim().min(1).max(6000),
  source: source.optional().describe('Edit this previous project. Leave out for a new build.'),
  connected: point.optional().describe('Restrict edits to cells connected to this occupied XYZ position.'),
  selection: z.strictObject({ min: point, max: point }).optional().describe('Optional inclusive edit bounds, XYZ.'),
  seed: z.int().min(0).max(2147483647).optional().describe('Repeatable material variation.')
});
const variant = z.strictObject({ name: z.string().trim().min(1).max(100), steps });

function profile() {
  let saved = {};
  try {
    saved = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    if (e.code !== 'ENOENT') throw Error(path + ' — ' + e.message);
  }
  const { setupComplete = false, ...values } = settings
    .partial()
    .extend({ setupComplete: z.boolean().optional() })
    .parse(saved);
  // Suggest a sibling of the TexGen output folders once. Later the profiles are independent.
  const outputDir = values.outputDir ?? resolve(dirname(configPath), readProfile().settings.outputDir, 'builds');
  return {
    configPath: path,
    setupComplete,
    versions,
    settings: {
      format: 'schem',
      variations: 1,
      style: 'auto',
      finish: 'auto',
      preview: true,
      ...values,
      outputDir: resolve(dirname(path), outputDir)
    }
  };
}

function setup(p, resume) {
  const s = p.settings;
  return {
    ...p,
    setupRequired: !p.setupComplete,
    question: [
      'Базовые настройки SchemBuild',
      'Папка построек — ' + s.outputDir,
      'Формат — ' + (versions[s.format] || 'все подходящие форматы'),
      'Вариантов — ' + s.variations + ', стиль — ' + (s.style === 'auto' ? 'по запросу' : s.style),
      'Материалы — ' +
        { auto: 'автоподбор оттенков', aged: 'состаренные', plain: 'без автоподбора' }[s.finish] +
        ', превью ' +
        (s.preview ? 'включены' : 'выключены'),
      'Оставить так или изменить? Например, «два варианта, Litematica, стиль готика».'
    ].join('\n'),
    action:
      'Ask this question in the user’s language once and wait. On acceptance call schembuild_configure with acceptCurrent=true. Otherwise pass only explicitly requested defaults. On cancel stop without saving.' +
      (resume ? ' Then resume ' + resume + ' with the original arguments.' : '')
  };
}

function resolveRequest(cfg, input) {
  const params = { ...cfg, ...input, seed: input.seed ?? 1 };
  params.outputDir = resolve(dirname(path), params.outputDir);
  if (
    !input.finish &&
    /только из|без шейдинга|из одного материала|single.material|only use|no shading/i.test(input.prompt)
  )
    params.finish = 'plain';
  else if (
    !input.finish &&
    cfg.finish === 'auto' &&
    /состар|заброш|обветша|руин|aged\b|abandoned|weathered|ruin/i.test(input.prompt)
  )
    params.finish = 'aged';
  return params;
}

// The MCP host composes the plan. Explicit city inputs and old files stay on v1.
function wantsPlan(args, base) {
  return !!(args.plan || base?.cityV2 || (!base && !args.city && !args.selection && !args.connected &&
    args.scale !== 'normal' && (city.scales[args.scale] || city.wants(args.prompt || ''))));
}

const planInstructions = 'Compose a CityPlanV2 object in the plan argument. Do not send the chat envelope, variants or a city step.\n' +
  cityV2.instructions.slice(cityV2.instructions.indexOf('\n') + 1);

function preparePlan(args, cfg, base) {
  const prior = base?.cityV2;
  const constraints = planV2.extractConstraints(args.prompt, {
    size: args.plan?.site?.size ?? prior?.site.size ?? city.scales[args.scale],
    sketch: prior?.rules.sketch
  });
  const renderArgs = resolveRequest(cfg, args);
  if (args.seed == null) delete renderArgs.seed;
  return {
    cityV2: true, constraints, renderArgs,
    action: 'Design the requested layout using constraints. Call schembuild_validate with plan, then schembuild_finalize or schembuild_render with renderArgs and plan. Keep source for edits. One city per call.',
    instructions: planInstructions,
    current: prior ? {type: city.typeV2, meta:prior.meta, site:prior.site, rules:prior.rules,
      buildings:prior.buildings.length, routes:prior.routes.length} : null
  };
}

function checkedPlan(args, base) {
  if (base && !base.cityV2) throw Error('Cannot replace a non-V2 source with a CityPlanV2 plan');
  if (args.city || args.connected || args.selection) throw Error('Use plan.patches for CityPlanV2 district edits');
  const prior = base?.cityV2 || {};
  const delta = args.plan || {};
  const merged = {...prior, ...delta};
  for (const key of ['meta','site','rules']) merged[key] = {...prior[key], ...delta[key]};
  if (args.seed != null) merged.meta.seed = args.seed;
  if (!base) {
    const size = planV2.requestScale(args.prompt).size;
    // Keep an invalid explicit size visible to the validator, but correct a model's default.
    const n = merged.site.size;
    if (size && (n == null || (Number.isInteger(n) && n >= 96 && n <= 1024))) merged.site.size = size;
    else if (n == null && city.scales[args.scale]) merged.site.size = city.scales[args.scale];
  }
  for (const key of ['edits','patches']) {
    if (!Array.isArray(prior[key]) || !Array.isArray(delta[key])) continue;
    // A validated full plan already includes the previous edits. Deltas append.
    const full = prior[key].every((row,i) => JSON.stringify(row) === JSON.stringify(delta[key][i]));
    if (!full) merged[key] = [...prior[key], ...delta[key]];
  }
  const check = planV2.validatePlan(merged);
  if (!check.ok) throw Error('Invalid CityPlanV2: ' + check.errors.map(e => e.path + ': ' + e.reason).join('; '));
  for (const b of check.plan.buildings) {
    if (b.archetype === 'custom' && !b.steps?.length && !b.blocks?.length)
      throw Error('Supply local steps or blocks for custom building ' + b.id + '. Expand the brief in the MCP client before rendering.');
  }
  return check.plan;
}

function cityInfo(w) {
  const matAudit = materials ? materials.audit(w.palette, w.totals) : { unknownMaterials: [] };
  const fluidAudit = fluids ? fluids.inspect(w) : null;
  return {
    ...w.info(),
    isV2: !!w.isV2,
    schemaVersion: w.isV2 ? 2 : 1,
    spawn: w.spawn,
    spawnMeta: w.spawnMeta || null,
    warnings: w.warnings,
    issues: w.issues || [],
    unknownMaterials: matAudit.unknownMaterials,
    fluidAudit: fluidAudit
      ? {
          ok: fluidAudit.ok,
          sources: fluidAudit.sources,
          flowing: fluidAudit.flowing,
          openSide: fluidAudit.openSide,
          openBelow: fluidAudit.openBelow,
          mapEdge: fluidAudit.mapEdge,
          fountainJets: fluidAudit.fountainJets,
          breachCount: fluidAudit.breaches.length,
          breaches: fluidAudit.breaches.slice(0, 24)
        }
      : null,
    sites: (w.sites || []).map(({ x, z, a, kind, theme, id, archetype }) => ({
      ...(id && { id }),
      x,
      z,
      a,
      kind: kind || archetype,
      theme
    }))
  };
}
function cityDesign(name, planSpec, opts = {}) {
  const world = planSpec?.type === city.typeV2 ? cityV2.generate(planSpec, () => {}, opts) : city.generate(planSpec);
  return { name, world, summary: cityInfo(world) };
}
function serializeCityProject(name, world) {
  if (world.isV2) {
    return {
      type: city.typeV2,
      schemaVersion: planV2.SCHEMA_VERSION,
      generatorVersion: planV2.GENERATOR_VERSION,
      catalogVersion: planV2.CATALOG_VERSION,
      name,
      plan: world.p,
      spawnMeta: world.spawnMeta || null,
      completedStages: world.completedStages || []
    };
  }
  return { type: city.type, name, city: world.p };
}
async function save(params, designs) {
  const formats = params.format === 'all' ? Object.keys(versions) : [params.format];
  mkdirSync(params.outputDir, { recursive: true });
  const dir = mkdtempSync(join(params.outputDir, 'build-'));
  const files = [],
    pictures = [];
  try {
    for (const [i, design] of designs.entries()) {
      const { name, steps, blocks, summary, cells } = design;
      const slug = name
        .normalize('NFC')
        .replace(/[^\p{L}\p{N}_-]+/gu, '-')
        .slice(0, 55);
      const base = join(dir, String(i + 1).padStart(2, '0') + '-' + slug);
      const file = { name, project: base + '.build.json', ...summary, exports: [] };
      writeFileSync(
        file.project,
        JSON.stringify(
          design.world
            ? serializeCityProject(name, design.world)
            : {
                type: 'burnstudio-schembuild-v1',
                name,
                steps,
                params,
                blocks
              }
        ),
        { flag: 'wx' }
      );
      for (const format of formats) {
        if (format === 'nbt' && params.format === 'all' && summary.size.some((n) => n > 48)) {
          file.warning = 'NBT skipped: structure size exceeds 48 blocks on an axis.';
          continue;
        }
        if (design.world && summary.size.reduce((a, b) => a * b) > 24000000 && !['schem', 'schem3'].includes(format)) {
          if (params.format === 'all') continue;
          throw Error('Use schem or schem3 for very large volumes');
        }
        const { bytes, changes } = design.world
          ? await encodeCity(design.world, format)
          : await encodeBuild(blocks, format);
        const output = base + (format === 'schem3' ? '.v3.schem' : '.' + format);
        writeFileSync(output, bytes, { flag: 'wx' });
        file.exports.push({ path: output, version: versions[format], substitutions: changes });
      }
      if (params.preview) {
        const png = design.world ? cityPreview(design.world) : previewBuild(cells);
        file.preview = base + '.png';
        writeFileSync(file.preview, png, { flag: 'wx' });
        pictures.push(png);
      }
      files.push(file);
    }
    return { files, pictures };
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}

export function registerSchemBuild(server, tool, result) {
  const empty = z.strictObject({});
  tool('schembuild_settings', 'Show SchemBuild defaults, setup status and Minecraft versions.', empty, true, () =>
    result(profile())
  );
  tool('schembuild_setup', 'Настрой SchemBuild. Start or repeat building setup in chat.', empty, true, () =>
    result(setup(profile()))
  );
  tool(
    'schembuild_configure',
    'Persist requested building defaults only. Confirm current defaults with acceptCurrent=true.',
    settings
      .partial()
      .extend({ acceptCurrent: z.literal(true).optional() })
      .refine((obj) => Object.keys(obj).length > 0),
    false,
    ({ acceptCurrent, ...changes }) => {
      const updated = settings.parse({ ...profile().settings, ...changes });
      saveProfile(path, updated);
      return result(profile());
    }
  );
  tool(
    'schembuild_blocks',
    'Search vanilla Java block IDs by English substring. Includes available material shades and accents, 60 IDs per page.',
    z.strictObject({ search: z.string().max(100), offset: z.int().min(0).optional() }),
    true,
    ({ search, offset }) => result(findBlocks(search, offset ?? 0))
  );

  for (const stage of [
    'plan',
    'terrain',
    'district',
    'structure',
    'connect',
    'detail',
    'validate',
    'preview',
    'finalize'
  ]) {
    const finish = stage === 'finalize';
    tool(
      'schembuild_' + stage,
      {
        plan: 'Plan a large spawn, city, castle or village. Returns editable plan, sites and instructions.',
        terrain: 'Preview the terrain and water of a city plan.',
        district: 'Preview reserved district footprints.',
        structure: 'Preview architecture. Pass lots in city to customize buildings.',
        connect: 'Route roads from entrances to hub and preview bridges.',
        detail: 'Preview decorations, trees, gates and lighting.',
        validate: 'Check city bounds, collisions and reachability on generated voxels.',
        preview: 'Render a city plan or saved city project without writing files.',
        finalize: 'Write city .build.json, schematic and optional preview. Use plan returned by schembuild_plan.'
      }[stage],
      request.partial(),
      !finish,
      async (args) => {
        const profileData = profile();
        if (finish && !profileData.setupComplete) return result(setup(profileData, 'schembuild_finalize'));
        const prior = args.source ? loadProject(args.source) : null;
        if (prior && !prior.city && !prior.cityV2) throw Error('Expected city project');
        if (wantsPlan(args, prior)) {
          if (!args.plan && !prior) return result(preparePlan(args, profileData.settings));
          const plan = checkedPlan(args, prior);
          const stageMap = { terrain: 'terrain', district: 'district', structure: 'structure', connect: 'connect', detail: 'detail', validate: 'validate', preview: 'validate', finalize: 'validate', plan: 'validate' };
          const design = cityDesign(prior?.name || plan.meta.name || 'SMP', plan, { stage: stageMap[stage] });
          if (finish) {
            const { files, pictures } = await save(resolveRequest(profileData.settings, args), [design]);
            return result({ files }, pictures);
          }
          return result(
            { plan, ...design.summary, instructions: planInstructions },
            args.preview === false || stage === 'validate' ? [] : [cityPreview(design.world)]
          );
        }
        const spec = city.plan(args.prompt, {
          scale: args.scale,
          ...cityDefaults(prior?.city, args.city),
          ...args.city,
          ...(args.seed != null && { seed: args.seed }),
          stage: ['terrain', 'district', 'structure', 'connect'].includes(stage) ? stage : 'detail'
        });
        const design = cityDesign(prior?.name || 'SMP', spec);
        if (finish) {
          const { files, pictures } = await save(resolveRequest(profileData.settings, args), [design]);
          return result({ files }, pictures);
        }
        return result(
          { city: { ...spec, stage: 'detail' }, ...design.summary, instructions: cityInstructions },
          args.preview === false || stage === 'validate' ? [] : [cityPreview(design.world)]
        );
      }
    );
  }

  function generation(name, description, schema, run) {
    tool(name, description, schema, false, async ({ source: file, ...args }) => {
      const p = profile();
      if (!p.setupComplete) return result(setup(p, name));
      const sourceProject = file ? loadProject(file) : null;
      const { variants, ...input } = args;
      if (file) input.source = file;
      const params = resolveRequest(p.settings, input);
      let designs;
      if (sourceProject?.cityV2 || params.plan) {
        if (variants?.length > 1) throw Error('Render one CityPlanV2 plan at a time');
        const plan = checkedPlan(input, sourceProject);
        designs = [cityDesign(variants?.[0]?.name || sourceProject?.name || plan.meta.name || 'SMP', plan)];
      } else if (sourceProject?.city || params.city || variants?.some((v) => v.steps[0]?.startsWith('city '))) {
        if ((sourceProject && !sourceProject.city) || params.connected || params.selection)
          throw Error('Use city.patches for district edits');
        const inputs = variants || [{ name: sourceProject?.name || 'SMP', steps: [] }];
        if (variants && inputs.length !== params.variations) throw Error('Expected one city per variation');
        if (inputs.length > 1 && (params.city?.size || sourceProject?.city?.size || 0) > 384)
          throw Error('Render large cities separately');
        designs = inputs.map((v, i) => {
          const step = v.steps[0];
          if (step && !step.startsWith('city ') && step !== 'city') throw Error('Use city JSON or the step "city"');
          const changes = step?.startsWith('city ') ? JSON.parse(step.slice(5)) : {};
          const opts = { ...params.city, ...changes };
          if (sourceProject?.city) {
            for (const field of ['patches', 'edits'])
              if (opts[field]) opts[field] = [...sourceProject.city[field], ...opts[field]];
            if (sourceProject.city.sketch) opts.sketch = sourceProject.city.sketch;
          }
          const spec = city.plan(params.prompt, {
            ...cityDefaults(sourceProject?.city, opts),
            ...opts,
            seed: changes.seed ?? (params.city?.seed ?? sourceProject?.city?.seed ?? params.seed) + i
          });
          if (inputs.length > 1 && spec.size > 384) throw Error('Render large cities separately');
          return cityDesign(v.name, spec);
        });
      } else {
        if (name === 'schembuild_render' && !variants && wantsPlan(input, sourceProject))
          return result(preparePlan(input, p.settings));
        try {
          designs = run(params, sourceProject, variants);
        } catch (error) {
          if (name !== 'schembuild_render' || sourceProject || input.scale === 'normal' ||
              input.selection || input.connected || !/Build too large|1.24000 blocks/i.test(error.message)) throw error;
          throw Error(error.message + '. Retry schembuild_prepare with scale=city, then send a structured plan to schembuild_render.');
        }
      }
      const { files, pictures } = await save(params, designs);
      return result(
        {
          files,
          note: 'Size is XYZ. Preview is approximate. Use project paths for edits. Report any legacy substitutions.'
        },
        pictures
      );
    });
  }

  tool(
    'schembuild_prepare',
    'Start a Minecraft building request. For edits pass source project. If setupRequired ask the question, otherwise follow action. For large builds supply a CityPlanV2 plan instead of command lists.',
    request,
    true,
    (args) => {
      const p = profile();
      if (!p.setupComplete) return result(setup(p, 'schembuild_prepare'));
      const params = resolveRequest(p.settings, args);
      const base = args.source ? loadProject(args.source) : null;
      if (wantsPlan(args, base)) return result(preparePlan(args, p.settings, base));
      if (
        base?.city ||
        (!base && args.scale !== 'normal' && (args.city || city.scales[args.scale] || city.wants(args.prompt)))
      ) {
        const spec = city.plan(args.prompt, {
          scale: args.scale,
          ...cityDefaults(base?.city, args.city),
          ...args.city,
          ...(args.seed != null && { seed: args.seed })
        });
        const { edits, lots, sketch, ...fields } = spec;
        return result({
          action:
            'Use schembuild_render with renderArgs, city options, and variants:[{name:"SMP",steps:["city"]}]. Keep source for edits. Optional schembuild_preview and schembuild_validate first.',
          instructions: cityInstructions,
          renderArgs: { ...params, city: base ? args.city || {} : spec },
          current: {
            ...fields,
            sites: lots.map(({ kind, x, z }) => ({ kind, x, z })),
            manual: edits.length,
            sketch: !!sketch
          }
        });
      }
      return result(
        {
          action:
            'Call schembuild_render with renderArgs spread at top level plus variants: [{name,steps}]. Supply exactly ' +
            params.variations +
            ' distinct designs. ' +
            (base ? 'Edit the existing build in place.' : 'Create fresh plans.') +
            ' Check block IDs via schembuild_blocks if uncertain. Inspect previews and fix errors before reporting.',
          renderArgs: params,
          current: describePlan(params, base),
          instructions
        },
        base && params.preview ? [previewBuild(base.cells)] : []
      );
    }
  );

  generation(
    'schembuild_render',
    'Build from plan (CityPlanV2, no variants required) or variants (normal command lists). Saves Minecraft schematic files, .build.json and optional isometric PNGs. Use schembuild_prepare first.',
    request.extend({ variants: z.array(variant).min(1).max(8).optional() }),
    (params, base, variants) => {
      if (!variants) throw Error('Supply variants for a normal build, or plan for CityPlanV2');
      if (variants.length !== params.variations)
        throw Error('Expected ' + params.variations + ' variants. Supply one plan per design.');
      const seen = new Set(base ? [fingerprint(base.blocks)] : []);
      return variants.map((design, i) => {
        try {
          const output = build(params, design, base);
          const hash = fingerprint(output.blocks);
          if (seen.has(hash)) throw Error('Duplicate or unchanged design. Change the geometry or materials.');
          seen.add(hash);
          return output;
        } catch (e) {
          throw Error('Variant ' + (i + 1) + ' — ' + e.message);
        }
      });
    }
  );

  generation(
    'schembuild_export',
    'Re-export a .build.json without regenerating or changing its geometry.',
    settings.pick({ outputDir: true, format: true, preview: true }).partial().extend({ source }),
    (params, base) => [base]
  );

  generation(
    'schembuild_preset',
    'Create one built-in starter build. Use its project as source for edits.',
    settings
      .omit({ variations: true })
      .partial()
      .extend({ preset: z.enum(Object.keys(presets)) }),
    (params) => [build({ ...params, prompt: params.preset }, { name: params.preset, steps: presets[params.preset] })]
  );

  tool(
    'schembuild_inspect',
    'Inspect a .build.json project, including geometry, materials and isometric preview.',
    z.strictObject({ source, preview: z.boolean().optional() }),
    true,
    (args) => {
      const base = loadProject(args.source);
      if (base.cityV2) {
        const w = cityV2.generate(base.cityV2);
        return result({ name: base.name, ...cityInfo(w) }, args.preview === false ? [] : [cityPreview(w)]);
      }
      if (base.city) {
        const w = city.generate(base.city);
        return result({ name: base.name, ...cityInfo(w) }, args.preview === false ? [] : [cityPreview(w)]);
      }
      return result(
        { name: base.name, ...describePlan(args, base) },
        (args.preview ?? profile().settings.preview) ? [previewBuild(base.cells)] : []
      );
    }
  );
  server.registerPrompt(
    'schembuild',
    {
      description: 'Создать или изменить постройку Minecraft через SchemBuild.',
      argsSchema: { prompt: z.string(), source: z.string().optional() }
    },
    (args) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              'Use schembuild_prepare, follow setup if needed, then follow action and pass plan for cities or variants for normal builds to schembuild_render. ' +
              JSON.stringify(args)
          }
        }
      ]
    })
  );
}
