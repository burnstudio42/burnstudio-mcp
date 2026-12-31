import { resolveLayout } from './engine.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { resolve, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
export const configPath = resolve(process.env.TEXGEN_CONFIG || resolve(root, 'burnstudio.config.json'));
const base = dirname(configPath);
const folder = z
  .string()
  .trim()
  .min(1)
  .max(1000)
  .refine((s) => !s.includes('\0'), 'Invalid directory');
export const settings = z.strictObject({
  outputDir: folder.describe('Base directory. Relative paths start at the settings file.'),
  texturesDir: folder.describe('Item and block PNG directory, absolute or relative to outputDir.'),
  skinsDir: folder.describe('Skin PNG directory, absolute or relative to outputDir.'),
  guiDir: folder.describe('GUI PNG directory, absolute or relative to outputDir.'),
  resolution: z.int().min(16).max(512).describe('Square item/block size in pixels.'),
  variations: z.int().min(1).max(8),
  style: z.string().trim().min(1).max(500).describe('Art direction for the host model.'),
  preview: z.boolean().describe('Include enlarged PNG previews in MCP results.'),
  model: z.enum(['classic', 'slim']),
  finish: z.enum(['shaded', 'base'])
});
const defaults = {
  outputDir: 'output',
  texturesDir: 'textures',
  skinsDir: 'skins',
  guiDir: 'gui',
  resolution: 16,
  variations: 1,
  style: 'Minecraft vanilla pixel art',
  preview: true,
  model: 'classic',
  finish: 'shaded'
};

const profileSchema = settings.partial().extend({ setupComplete: z.boolean().default(false) });

export function readProfile() {
  let saved = {};
  try {
    saved = JSON.parse(readFileSync(configPath, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    if (e.code !== 'ENOENT') throw new Error(configPath + ' — ' + e.message);
  }
  const { setupComplete, ...values } = profileSchema.parse(saved);
  return { settings: { ...defaults, ...values }, setupComplete };
}

export function configure(changes) {
  const updated = settings.parse({ ...readProfile().settings, ...changes });
  saveProfile(configPath, updated);
  return { settings: updated, setupComplete: true };
}

export function saveProfile(path, updated) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = path + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temp, JSON.stringify({ ...updated, setupComplete: true }, null, 2) + '\n', { flag: 'wx' });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

export function directories(config) {
  const rootDir = resolve(base, config.outputDir);
  return {
    textures: resolve(rootDir, config.texturesDir),
    skins: resolve(rootDir, config.skinsDir),
    gui: resolve(rootDir, config.guiDir)
  };
}

export const request = settings
  .pick({
    resolution: true,
    variations: true,
    style: true,
    preview: true,
    model: true,
    finish: true
  })
  .partial()
  .extend({
    kind: z.enum(['item', 'block', 'skin', 'gui']),
    guiGuide: z.object({
      layout: z.string().min(1).max(80),
      clear: z.array(z.number().int().min(0).max(512)).max(512),
      regions: z.array(z.object({
        x:z.number().int().min(0).max(512), y:z.number().int().min(0).max(512),
        w:z.number().int().min(1).max(512), h:z.number().int().min(1).max(512),
        panel:z.boolean(), color:z.string().regex(/^#[0-9a-f]{6}$/i)
      })).min(1).max(24)
    }).optional().describe('Pass through unchanged from prepare when present.'),
    skinSource: z
      .string()
      .refine((s) => isAbsolute(s) && /\.png$/i.test(s))
      .optional()
      .describe('Absolute path to existing 64×64 skin PNG.'),
    skinMode: z
      .enum(['edit', 'shade', 'style'])
      .optional()
      .describe('Edit named parts, shade existing pixels, or use skin as style reference.'),
    prompt: z.string().trim().min(1).max(6000),
    layout: z.string().min(1).max(80).optional().describe('GUI template ID: banner (164x29), emoji (32x32), custom (192x160) for independent sections or profiles, inventory for vanilla.'),
    outputDir: folder.optional().describe('Exact destination for this batch only, overrides the category folder.')
  });

export function options(input, config, sketch) {
  const { kind, prompt, layout, outputDir, ...overrides } = request.parse(input);
  const cfg = { ...config, ...overrides };
  const category = { skin: 'skins', gui: 'gui' }[kind] || 'textures';
  const result = {
    kind,
    prompt,
    variations: cfg.variations,
    style: cfg.style,
    preview: cfg.preview,
    outputDir: outputDir ? resolve(base, outputDir) : directories(cfg)[category]
  };
  if (kind === 'gui') {
    result.layout = !layout || layout === 'auto' ? resolveLayout(prompt, sketch) : layout;
    if (cfg.guiGuide?.layout === result.layout) result.guiGuide = cfg.guiGuide;
  }
  if (cfg.skinMode || cfg.skinSource) {
    if (kind !== 'skin' || !cfg.skinSource) throw Error('Use kind skin and supply skinSource.');
    Object.assign(result, { skinMode: cfg.skinMode || 'edit', skinSource: cfg.skinSource });
  }
  if (kind === 'skin') Object.assign(result, { model: cfg.model, finish: cfg.finish });
  if (kind === 'item' || kind === 'block') result.resolution = cfg.resolution;
  return result;
}
