import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import catalog from '../engine/scene-catalog.json' with { type: 'json' };
import items from '../engine/scene-items.json' with { type: 'json' };
import textures from '../engine/scene-textures.json' with { type: 'json' };
const window = {};
const ctx = createContext(
  { window, document: { currentScript: { src: 'local' } }, structuredClone },
  { codeGeneration: { strings: false, wasm: false } }
);
for (const name of ['blocks', 'mobs-data', 'mobs', 'animator', 'poses', 'ai']) {
  runInContext(readFileSync(new URL('../engine/scene-' + name + '.js', import.meta.url), 'utf8'), ctx);
}
const {
  BurnStudioSceneAI: ai,
  BurnStudioSceneBlocks: blocks,
  BurnStudioSceneMobs: mobs,
  scenePoses: poses
} = window;
const defs = new Map(catalog.blocks.map((b) => [b.id, b]));
for (const [id, proxy] of Object.entries({
  water: 'light_blue_stained_glass',
  lava: 'magma_block',
  grass: 'short_grass',
  chain: 'iron_chain'
})) {
  if (!defs.has(id) && defs.has(proxy)) {
    const b = { ...defs.get(proxy), id };
    defs.set(id, b);
    catalog.blocks.push(b);
  }
}
const parts = ['head', 'body', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'];
const transform = () => ({ position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
function pose(target, preset) {
  for (const id of parts) target[id] = { ...transform(), base: true, outer: true, ...structuredClone(preset[id]) };
}
function read(state, track) {
  if (track === 'camera:export') return state.exportCam;
  const [kind, key, ...rest] = track.split(':'),
    joint = rest.join(':');
  if (kind === 'char') {
    const c = state.characters.find((c) => c.id === +key);
    return joint === 'whole' ? c.characterRoot : c.parts[joint];
  }
  if (kind === 'mob') return state.mobs.find((m) => m.id === +key).transforms[joint] || transform();
  return state.blocks.find((b) => b.cell.join() === key).transform || transform();
}
export const instructions =
  ai.prompt.slice(ai.prompt.indexOf('The current snapshot')) +
  '\nStart with an empty scene unless current contains objects. Use body for torso. Positive camera pitch looks down. Set camera explicitly. For repeated edits address IDs c1, m1 etc. Use scenecreator_catalog to look up IDs. For attached .bbmodel use item ALIAS CUSTOM_ID X Y Z. Keyframes on one property also capture the other transforms of that part, so combine properties at the same frames.';
export function compile(project) {
  const state = {
    characters: [],
    mobs: [],
    blocks: structuredClone(project.blocks),
    activeCharId: null,
    exportCam: { target: [0, 16, 0], yaw: 22, pitch: 14, distance: 85, fov: 40, ortho: false },
    animation: { fps: project.fps, currentFrame: 0, tracks: {}, duration: project.fps * 3, autoKey: false }
  };
  for (const b of state.blocks) if (!defs.has(b.id)) throw Error('Missing scene block: ' + b.id);
  for (const batch of project.batches) {
    const host = {
      poses,
      parts,
      defs,
      models: mobs.models,
      pose,
      read,
      occupied: blocks.occupiedCells(state.blocks, defs),
      nextCharId: state.characters.length + 1,
      nextMobId: state.mobs.length + 1,
      makeCharacter(id, position) {
        const c = { id, model: 'classic', parts: {}, characterRoot: { ...transform(), position } };
        pose(c.parts, {});
        return c;
      }
    };
    const plan = ai.compile(batch, state, host);
    for (const id of plan.items)
      if (
        !Object.hasOwn(items.entries, id) &&
        !Object.hasOwn(project.models, id) &&
        !Object.hasOwn(project.sprites, id)
      )
        throw Error('Unknown item ' + id);
    for (const track of plan.changed) {
      if (state.animation.tracks[track] && !plan.explicitKeys.has(track + '@0'))
        window.BurnStudioSceneAnimator.upsertKey(state.animation, track, 0, read(state, track));
    }
  }
  return state;
}
export function describe(state) {
  const current = ai.context(state, poses, {}, parts);
  delete current.mobCatalog;
  for (const m of current.mobs) m.parts = mobs.models.get(m.model)?.parts.map((p) => p.id) || [];
  return current;
}
export function search(kind, query, offset) {
  const q = query
    .toLowerCase()
    .trim()
    .replace(/^minecraft:/, '');
  const list =
    kind === 'mob'
      ? mobs.catalog
      : kind === 'item'
        ? Object.keys(items.entries).map((id) => ({ id }))
        : catalog.blocks;
  const found = list.filter((x) => [x.id, x.en, x.ru, x.name].some((v) => v?.toLowerCase().includes(q)));
  return {
    total: found.length,
    results: found
      .slice(offset, offset + 40)
      .map((x) => ({ id: x.id, name: x.ru, parts: kind === 'mob' ? x.parts.map((p) => p.id) : undefined }))
  };
}
export function resources(state, project) {
  const ids = new Set(state.blocks.map((b) => b.id));
  const atlas = { ...catalog, blocks: catalog.blocks.filter((b) => ids.has(b.id)), textures: {} };
  const itemData = { entries: {}, textures: {} },
    mobTextures = {};
  for (const b of atlas.blocks) {
    for (const part of [...b.parts, ...(b.connect || []).map((c) => c.part), b.top, b.companion?.part]) {
      for (const elem of part?.elems || [])
        for (const face of elem.faces) {
          const key = catalog.texture_names[face.tex];
          atlas.textures[key] = catalog.textures[key];
        }
    }
  }
  for (const { model } of state.mobs) {
    if (model.startsWith('item:')) {
      const id = model.slice(5);
      if (Object.hasOwn(project.models, id) || Object.hasOwn(project.sprites, id)) continue;
      const item = (itemData.entries[id] = items.entries[id]);
      for (const key of [
        ...item.layers,
        ...(item.elements || []).flatMap((e) => Object.values(e.faces).map((f) => f.texture))
      ])
        itemData.textures[key] = items.textures[key];
    } else {
      for (const { t } of mobs.models.get(model).layers)
        for (const key of [t].flat()) {
          if (!textures[key]) throw Error('Missing mob texture ' + key);
          mobTextures[key] = textures[key];
        }
    }
  }
  return { atlas, itemData, mobTextures };
}
