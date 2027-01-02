import manifest from '../package.json' with { type: 'json' };
import { deliver, publish, context } from './connect.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { isAbsolute, join, dirname } from 'node:path';
import { writeFileSync, renameSync, readFileSync } from 'node:fs';

// Per-process routing for embedded clients that don't echo MCP results to their host.
const scope = process.env.BURNSTUDIO_TURN_DIR;
const moduleId = process.env.BURNSTUDIO_TURN_MODULE;
const tools = [];
function publishLocal(name, data) {
  const file = join(scope, name + '.json');
  writeFileSync(file + '.new', JSON.stringify(data));
  renameSync(file + '.new', file);
}
import { configure, configPath, directories, readProfile, options, request, settings } from './settings.js';
import { layouts, inspect, prepare, render, skinTemplate } from './engine.js';
import { saveBatch } from './images.js';
import { registerSchemBuild } from './schembuild.js';
import { registerBB } from './bbench.js';
import { registerScene } from './scene.js';

const instructions =
  'Use BurnStudio TexGen for Minecraft pixel art. Interpret the user request yourself. Call texgen_prepare, design the variants using its schema, then call texgen_render. For high quality, first use texgen_render with draft:true, review the previews and warnings, then submit the best recipes without draft. No external model or API key is needed. Only change persistent settings when the user requests it. Show resulting paths, previews and warnings.';
const setupGuide =
  'For “Настрой TexGen”, “базовая настройка” or a request to repeat setup, call texgen_setup. If the user already specified persistent changes, use texgen_configure directly. When setupRequired is true, follow the setup question before continuing the original request.';
const server = new McpServer(
  { name: 'burnstudio-texgen', version: manifest.version },
  {
    instructions:
      'For emojis and menus use texgen_prepare with kind gui. For Blender GLB exports, scenes, scene animations and videos use scenecreator_prepare then scenecreator_render. For Scene Creator setup use scenecreator_setup. ' +
      'For 3D models, Blockbench animation clips (view=animation) and item slots (view=display) use bbenchgen_prepare then bbenchgen_render. For BBenchGen setup use bbenchgen_setup. For Minecraft buildings, schematics and edits use schembuild_prepare then schembuild_render. For “Настрой SchemBuild” use schembuild_setup. ' +
      setupGuide +
      ' ' +
      instructions
  }
);

function result(value, pictures = [], metadata) {
  return {value, pictures, metadata};
}

function pack(value, pictures) {
  return {
    content: [
      { type: 'text', text: JSON.stringify(value) },
      ...pictures
        .filter(Boolean)
        .map((data) => ({ type: 'image', mimeType: 'image/png', data: data.toString('base64') }))
    ]
  };
}

function tool(name, description, inputSchema, readOnlyHint, callback) {
  if (scope && (name.startsWith('burnstudio_') || (moduleId && !name.startsWith(moduleId + '_')))) return;
  tools.push(name);
  const routed = /_(prepare|render|export|finalize)$/.test(name);
  if (routed) inputSchema = inputSchema.safeExtend({connectRequestId: z.uuid().optional()});
  server.registerTool(
    name,
    {
      description,
      inputSchema,
      annotations: { readOnlyHint, openWorldHint: false, destructiveHint: false }
    },
    async (args) => {
      try {
        const {connectRequestId, ...input} = args;
        const id = scope ? process.env.BURNSTUDIO_TURN_ID : connectRequestId;
        if (input.kind === 'gui' && ['texgen_prepare','texgen_render'].includes(name) && z.uuid().safeParse(id).success) {
          const dir = process.env.BURNSTUDIO_CONNECT_FILE ? dirname(process.env.BURNSTUDIO_CONNECT_FILE)
            : process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA,'dev.burncraft.launcher','connect');
          if (dir) {
            try {
              const data = JSON.parse(readFileSync(join(dir,'gui-'+id+'.json'),'utf8'));
              input.guiGuide = request.shape.guiGuide.unwrap().parse(data.guide);
              input.layout = input.guiGuide.layout;
              if (request.shape.prompt.safeParse(data.prompt).success) input.prompt = data.prompt;
            } catch (e) {
              if (e.code !== 'ENOENT') throw e;
            }
          }
        }
        const {value, pictures, metadata} = await callback(input);
        await deliver(name, metadata || input, value, id);
        if (scope && value.connect?.event) publishLocal(value.connect.event.eventId, value.connect.event);
        return pack(value, pictures);
      } catch (error) {
        return { isError: true, content: [{ type: 'text', text: error.message }] };
      }
    }
  );
}

function describe(profile) {
  return result({ configPath, ...profile, directories: directories(profile.settings), guiLayouts: layouts });
}

function setup(profile, resume) {
  const cfg = profile.settings;
  const paths = directories(cfg);
  return result({
    setupRequired: !profile.setupComplete,
    settings: cfg,
    directories: paths,
    question: [
      'Базовые настройки TexGen',
      'Текстуры — ' + paths.textures,
      'Скины — ' + paths.skins,
      'GUI — ' + paths.gui,
      'Размер текстур — ' +
        cfg.resolution +
        '×' +
        cfg.resolution +
        ', вариантов — ' +
        cfg.variations +
        ', стиль — ' +
        cfg.style,
      'Превью ' +
        (cfg.preview ? 'включены' : 'выключены') +
        ', скины — ' +
        cfg.model +
        (cfg.finish === 'shaded' ? ' с тенями' : ' без теней'),
      'Оставить эти настройки или что-то изменить? Можно ответить «Оставь так» или, например, «32×32, три варианта, папка D:\\Minecraft».'
    ].join('\n'),
    action:
      'Ask the question in the user’s language in one message and wait. On acceptance call texgen_configure with acceptCurrent=true. For edits pass only requested defaults to texgen_configure. On cancel stop without saving. Do not copy one-off generation options into defaults.' +
      (resume
        ? ' After saving, retry ' + resume + ' with its original arguments.'
        : ' Summarize the saved settings.')
  });
}

tool(
  'texgen_setup',
  'Start or repeat basic setup in chat. Use for “Настрой TexGen” even when setup is already complete.',
  z.strictObject({}),
  true,
  () => setup(readProfile())
);

tool(
  'texgen_settings',
  'Show persistent defaults, resolved paths and all GUI layout IDs.',
  z.strictObject({}),
  true,
  () => describe(readProfile())
);

tool(
  'texgen_configure',
  'Persist only requested defaults, including output paths. For a single request use texgen_prepare overrides.',
  settings
    .partial()
    .extend({
      acceptCurrent: z
        .literal(true)
        .optional()
        .describe('Use only when the user accepts current settings unchanged.')
    })
    .refine((obj) => Object.keys(obj).length > 0, 'Specify at least one setting or acceptCurrent.'),
  false,
  ({ acceptCurrent, ...changes }) => describe(configure(changes))
);

tool(
  'texgen_prepare',
  'Start here for a natural-language request. Get BurnStudio art instructions, one variant schema, and resolved renderArgs. You compose the designs, then call texgen_render. Item and block resolution 16–512 px, player skin 64×64, Use kind gui for emoji (transparent 32x32), banners (164x29), free panels and menus. Supply guiSketch for PNG guides. Pass variations 1–8 if requested.',
  request.extend({
    guiSketch: z.string().refine(p => isAbsolute(p) && /\.png$/i.test(p), 'Absolute sketch PNG path').optional(),
    showTemplate: z.boolean().optional().describe('Include native template PNG before sketch in visible coordinates.')
  }),
  true,
  ({ guiSketch, showTemplate, ...args }) => {
    const profile = readProfile();
    if (!profile.setupComplete) return setup(profile, 'texgen_prepare');
    const pictures = args.skinSource ? [inspect(args.skinSource).preview] : [];
    const plan = prepare(options(args, profile.settings, guiSketch), { guiSketch, showTemplate, pictures });
    return result(plan, pictures);
  }
);

tool(
  'texgen_skin_template',
  'Create a 64×64 Classic or Slim skin template to edit via skinSource.',
  request.pick({ model: true, outputDir: true, preview: true }),
  false,
  (args) => {
    const profile = readProfile();
    if (!profile.setupComplete) return setup(profile, 'texgen_skin_template');
    const params = options({ ...args, kind: 'skin', prompt: 'Skin template', variations: 1 }, profile.settings);
    const image = skinTemplate(params.model);
    return result(
      saveBatch(params, [{ name: params.model }], [image], false),
      params.preview ? [image.preview] : [], params
    );
  }
);

tool(
  'texgen_render',
  'Render and save PNGs plus recipe.json. Pass fields from texgen_prepare renderArgs at top level plus variants, one object per design matching variantSchema. Distinct pixels required. No prompt-only rendering.',
  request.extend({
    draft: z.boolean().optional().describe("Preview without saving or sending to BurnStudio. Review seams on 2x2 block previews, silhouettes, skin alignment or GUI slots before final rendering."),
    variants: z
      .array(z.record(z.string(), z.unknown()))
      .min(1)
      .max(8)
      .describe(
        'BurnStudio recipes from the host model, in display order. Call texgen_prepare for the exact schema.'
      )
  }),
  false,
  ({ variants, draft, ...input }) => {
    const profile = readProfile();
    if (!profile.setupComplete) return setup(profile, 'texgen_render');
    const params = options(input, profile.settings);
    if (draft) {
      const previews = render({ ...params, preview: true }, variants, true);
      return result({
        draft: true, tiles: params.kind === 'block' ? 2 : 1,
        variants: previews.map(({ width, height, warnings }) => ({ width, height, warnings })),
        next: 'Review against the prompt. Keep good designs and fix issues, then call texgen_render without draft to save.'
      }, previews.map(img => img.preview));
    }
    const images = render(params, variants);
    return result(
      saveBatch(params, variants, images),
      images.map((img) => img.preview), params
    );
  }
);

tool(
  'texgen_inspect',
  'Inspect a specified local PNG reference up to 512×512. Returns preview and, up to 64×64, a palette and grid for editing.',
  z.strictObject({
    path: z.string().refine((p) => isAbsolute(p) && /\.png$/i.test(p), 'Supply an absolute PNG path.')
  }),
  true,
  ({ path }) => {
    const image = inspect(path);
    return result(image.details, [image.preview]);
  }
);

server.registerPrompt(
  'texgen',
  {
    description: 'Создать текстуры Minecraft, скины или GUI через BurnStudio TexGen.',
    argsSchema: {
      prompt: z.string().describe('Описание на любом языке, например «Три варианта аметиста 16×16».'),
      kind: z.string().optional().describe('item, block, skin, gui'),
      variations: z.string().optional().describe('1–8'),
      resolution: z.string().optional().describe('16–512 px для предметов и блоков')
    }
  },
  (args) => ({
    messages: [{ role: 'user', content: { type: 'text', text: instructions + '\n' + JSON.stringify(args) } }]
  })
);

server.registerPrompt(
  'texgen_setup',
  {
    description: 'Настроить TexGen или повторно открыть базовую настройку.'
  },
  () => ({
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text: 'Настрой TexGen через texgen_setup. Покажи текущие значения и спроси, что изменить.'
        }
      }
    ]
  })
);

tool('burnstudio_publish_reply', 'Send a plain text reply for a batch delivered by this session.',
  z.strictObject({batchId:z.uuid(),text:z.string().trim().min(1).max(8000)}), false,
  async args => result(await publish(args)));
tool('burnstudio_get_context', 'Request editor metadata. Each optional item needs separate user consent. Attachments are unsent composer images only.',
  z.strictObject({include:z.enum(['snapshot','selection','attachments']).optional()}), true,
  async ({include}) => result(await context(server.server.getClientVersion()?.name?.slice(0,100) || 'MCP',include)));

registerSchemBuild(server, tool, result);
registerBB(server, tool, result);
registerScene(server,tool,result);
if (scope) server.server.oninitialized = () => publishLocal('ready', tools);
await server.connect(new StdioServerTransport());
