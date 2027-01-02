import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import Ajv from 'ajv';
import { loadPNG, encode, preview } from './images.js';

class ImageData {
  constructor(data, width, height) {
    if (typeof data === 'number') {
      height = width;
      width = data;
      data = new Uint8ClampedArray(width * height * 4);
    }
    Object.assign(this, { data, width, height });
  }
}

// Load only the six bundled BurnStudio scripts. User data is never parsed as JS.
const window = { BurnStudioTexGen: { maxSize: 512 } };
const context = createContext({ window, ImageData }, { codeGeneration: { strings: false, wasm: false } });
for (const name of ['ai-recipe', 'skin-rig', 'ai-skin', 'gui-elements', 'gui-layout', 'ai-gui']) {
  const filename = 'texgen-' + name + '.js';
  runInContext(readFileSync(new URL('../engine/' + filename, import.meta.url), 'utf8'), context, { filename });
}
const texture = window.BurnStudioTextureRecipe;
const gui = window.BurnStudioTexGenGui;
const skin = window.BurnStudioTexGenSkin;
const player = skin.generationPlan('player');
function skinInput(params) {
  if (!params.skinSource) return;
  const image = loadPNG(params.skinSource);
  if (image.height !== 64 || !skin.isPlayerAtlas(image)) throw Error('Expected player skin PNG 64×64');
  return image;
}
export function skinTemplate(model) {
  const image = skin.makeMannequin(model === 'slim');
  return { png: encode(image), preview: preview(image), width: 64, height: 64, warnings: [] };
}
const ajv = new Ajv({ allErrors: false });
const schemas = {
  item: texture.schema,
  block: texture.schema,
  skin: player.schema,
  gui: gui.schema,
  shade: skin.shadeSchema
};
const validators = Object.fromEntries(
  Object.entries(schemas).map(([kind, schema]) => [kind, ajv.compile(schema.properties.variants.items)])
);
export const layouts = gui.templates.map((t) => t.id);

export function resolveLayout(prompt, sketch) {
  const match = gui.resolveAuto(prompt, { attachments: sketch ? [{ kind: 'sketch' }] : [], entries: [] });
  if (sketch && (match.custom || match.auto || match.id === 'inventory')) {
    const {width,height} = loadPNG(sketch);
    if (width === 176 && height === 167) return 'barrel';
    if (width === 176 && height === 222) return 'generic_54';
  }
  return match.auto ? 'inventory' : match.id;
}

function guiBase(id) {
  const template = gui.layout(id);
  if (!template || template.auto) throw Error('Choose a GUI layout from ' + layouts.join(', '));
  const base = template.custom ? null : loadPNG(new URL('../engine/templates/' + template.file, import.meta.url));
  return { template, base };
}

export function prepare(params, { guiSketch, showTemplate, pictures = [] } = {}) {
  if ((guiSketch || showTemplate) && params.kind !== 'gui') throw Error('Use kind gui for GUI inputs.');
  let guiInfo;
  const { kind, layout, prompt } = params;
  // The original chat wrapper asks the model to reply with JSON. In MCP the
  // same variant objects belong in a tool call, not the assistant's reply.
  let instructions = texture.instructions.slice(texture.instructions.indexOf('CRAFT, COLOR'));
  if (kind === 'skin') instructions = player.instructions;
  const source = skinInput(params);
  if (source) {
    if (params.skinMode === 'shade') instructions = skin.shadeInstructions.split('Return only JSON')[0];
    else
      instructions +=
        '\n' +
        (params.skinMode === 'style'
          ? 'Use the source for style only.'
          : 'Edit only the requested parts. Supply nonempty editParts.') +
        ' ' +
        skin.analyzeUserSkin(source, params.model === 'slim').summary;
  }
  if (kind === 'gui') {
    const { template, base } = guiBase(layout);
    instructions =
      (template.custom ? gui.customInstructions : gui.instructions) +
      '\n' +
      gui.promptGeometryNotes(base, template, prompt);
    const { viewWidth: width, viewHeight: height } = template;
    guiInfo = { layout, width, height };
    if (params.guiGuide && !guiSketch) instructions += '\nUse these exact sketch positions. Keep icon order, panels and untouched wells. '+JSON.stringify(params.guiGuide);
    if (showTemplate || guiSketch) {
      const blank = base || new ImageData(width, height);
      if (showTemplate) pictures.push(encode(template.custom ? blank : gui.extractVisibleBase(base, template)));
      if (guiSketch) {
        const sketch = loadPNG(guiSketch);
        params.guiGuide = gui.sketchGuide(template, blank, sketch);
        instructions += '\n' + gui.sketchNotes(template, blank, sketch, params.guiGuide);
        guiInfo.exactSketchSize = sketch.width === width && sketch.height === height;
        pictures.push(encode(sketch));
      }
    }
  }
  instructions = instructions
    .replace('Return ONLY valid JSON:', 'Example design inside variants:')
    .replace('Return JSON in this form:', 'Example design inside variants:')
    .replace("Return JSON with a brief message in the user's language. ", '')
    .replace(' For a question only, return variants: [].', '');
  return {
    action:
      'Call texgen_render. Use renderArgs as top-level arguments and add variants, an array of exactly ' +
      params.variations +
      ' distinct designs matching variantSchema. Preserve the subject, materials and colors. ' +
      'Ignore the message field in examples. For quality review, first pass draft:true, inspect the previews and correct any flaws before saving without draft. Inspect the results and report paths and any warnings.',
    guiInfo,
    renderArgs: params,
    variantSchema: schemas[params.skinMode === 'shade' ? 'shade' : kind].properties.variants.items,
    instructions:
      'BurnStudio ' + (kind === 'item' || kind === 'block' ? 'TextureRecipe v2' : kind) + '\n' + instructions
  };
}

function checkGrid(recipe) {
  const keys = new Set(
    '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'.slice(0, recipe.palette.length)
  );
  for (const entry of recipe.palette) if (entry[1] === ':') keys.add(entry[0]);
  for (const cmd of recipe.commands) {
    if (cmd.op !== 'grid') continue;
    if (!cmd.rows[0] || cmd.rows.some((row) => row.length !== cmd.rows[0].length))
      throw Error('Grid rows must be nonempty and have identical width.');
    for (const row of cmd.rows)
      for (const token of row) {
        if (token !== '.' && token !== '~' && !keys.has(token)) throw Error('Unknown palette key ' + token);
      }
  }
}

function renderOne(params, variant, guiData, source, draft) {
  const { kind, prompt, resolution, finish, model, preview: show } = params;
  const validate = validators[params.skinMode === 'shade' ? 'shade' : kind];
  if (kind === 'skin' && params.skinMode !== 'shade' && variant.art === undefined)
    variant = { ...variant, art: [] };
  if (!validate(variant)) throw Error(ajv.errorsText(validate.errors, { dataVar: 'variant' }));
  const warnings = [];
  if (kind === 'item' || kind === 'block') checkGrid(variant);
  // Bound expensive raster operations, including polygons and layered GUI art.
  context.draw = () => {
    if (kind === 'gui') return gui.render(variant, guiData.base, guiData.template, prompt, warnings, params.guiGuide);
    if (kind === 'skin') {
      if (params.skinMode === 'shade') return skin.shadeUserSkin(source, variant, { slim: model === 'slim' });
      const edit = params.skinMode === 'edit';
      if (edit && !variant.editParts.length) throw Error('Choose editParts for skin edit.');
      return skin.renderGeneratedSkin(variant, {
        slim: model === 'slim',
        finish,
        player: true,
        prompt,
        sourceSkin: edit ? source : null,
        style: params.skinMode === 'style' ? skin.readStyle(source) : null
      });
    }
    return texture.render(variant, resolution, resolution, kind === 'block');
  };
  let image;
  try {
    image = runInContext('draw()', context, { timeout: 3500 });
  } finally {
    delete context.draw;
  }
  if (kind === 'block' && image.data.some((v, i) => i % 4 === 3 && v !== 255))
    throw Error('Block textures require an opaque base color.');
  return {
    png: encode(image),
    preview: show ? preview(image, draft && kind === 'block' ? 2 : 1) : null,
    width: image.width,
    height: image.height,
    warnings
  };
}

export function render(params, variants, draft = false) {
  if (variants.length !== params.variations) {
    throw Error(
      'Expected ' +
        params.variations +
        ' variants, received ' +
        variants.length +
        '. Set variations to override the default.'
    );
  }
  const guiData = params.kind === 'gui' ? guiBase(params.layout) : null;
  const source = skinInput(params);
  const rendered = [];
  for (const [i, variant] of variants.entries()) {
    try {
      const current = renderOne(params, variant, guiData, source, draft);
      const duplicate = rendered.findIndex((other) => other.png.equals(current.png));
      if (duplicate !== -1) throw Error('Same pixels as variant ' + (duplicate + 1) + '. Change the design.');
      rendered.push(current);
    } catch (e) {
      throw Error('Variant ' + (i + 1) + ' — ' + e.message);
    }
  }
  return rendered;
}

export function inspect(file) {
  const image = loadPNG(file);
  const { width, height } = image;
  const grid = width <= 64 && height <= 64 ? texture.pack(image) : undefined;
  return {
    details: {
      width,
      height,
      grid,
      note: grid ? 'Grid uses up to 64 colors. Extra colors approximated.' : 'Preview only above 64 px.'
    },
    preview: preview(image)
  };
}
