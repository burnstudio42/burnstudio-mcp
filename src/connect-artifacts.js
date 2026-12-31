import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';

// Normalize only completed writes. Previews and setup questions never enter the inbox.
export function batch(name, args, value, requestId) {
  if (!/_(render|export|finalize|skin_template|preset)$/.test(name) || !value.files) return;
  const module = name.split('_')[0];
  const files = Array.isArray(value.files) ? value.files : [value.files];
  if (!files.length || files.some((f) => !(module === 'texgen' ? f.path : f.project))) return;
  return {
    v: 1,
    type: 'batch.ready',
    eventId: randomUUID(),
    batchId: randomUUID(),
    requestId: requestId ?? null,
    projectId: null,
    baseRevision: null,
    module,
    tool: name,
    prompt: args.prompt?.slice(0, 4000),
    kind: args.kind ?? (name === 'texgen_skin_template' ? 'skin' : undefined),
    model: module === 'texgen' ? args.model : undefined,
    layout: module === 'texgen' ? args.layout : undefined,
    variants: files.map((f, i) => ({
      id: 'v' + (i + 1),
      name: f.name || basename(f.project, '.scene.json'),
      warnings: f.warnings ?? (f.warning ? [f.warning] : []),
      files: Object.entries({
        texture: f.path ?? f.texture,
        project: f.project,
        preview: f.preview ?? f.png,
        video: f.video,
        model: f.model,
        recipe: value.recipe
      })
        .filter(([, path]) => path)
        .map(([role, path]) => ({ role, path }))
        .concat((f.exports ?? []).map(({ path }, j) => ({ role: 'export' + j, path })))
    }))
  };
}
