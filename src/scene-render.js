import { chromium } from 'playwright-core';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resources } from './scene-plan.js';

// Run BurnStudio's WebGL library on an isolated canvas. Only bundled modules
// are available to the render process, including its atlas worker.
const scripts = ['blocks', 'mobs-data', 'mobs', 'import', 'animator', 'renderer', 'glb'];
const urls = new Map(scripts.map((n) => ['/scripts/scene-' + n + '.js', 'scene-' + n + '.js']));
urls.set('/vendor/model-loaders.js', 'vendor/model-loaders.js');
async function initialize({ state, project, atlas, itemData, mobTextures, width, height }) {
  const renderer = window.BurnStudioSceneRenderer,
    mobs = window.BurnStudioSceneMobs;
  const importer = window.BurnStudioSceneImport;
  const target = document.createElement('canvas');
  target.width = width;
  target.height = height;
  const draw = renderer.create(document.createElement('canvas'), '#20232b');
  window.__TAURI__ = {
    core: {
      invoke: async (cmd, args) => {
        if (cmd === 'load_all_blocks') return new TextEncoder().encode(JSON.stringify(atlas)).buffer;
        if (cmd === 'load_mob_textures') return Object.fromEntries(args.paths.map((k) => [k, mobTextures[k]]));
        throw Error(cmd);
      }
    }
  };
  const blockAtlas = state.blocks.length ? await window.BurnStudioSceneBlocks.load() : null;
  for (const b of state.blocks) if (!blockAtlas.defs.has(b.id)) throw Error('Missing block model ' + b.id);
  for (const m of state.mobs) {
    if (!m.model.startsWith('item:') || mobs.models.has(m.model)) continue;
    const id = m.model.slice(5);
    const asset = Object.hasOwn(project.models, id)
      ? await importer.load([new File([project.models[id]], id + '.bbmodel')], false)
      : Object.hasOwn(project.sprites, id)
        ? await importer.makeItem({ entries: { [id]: { layers: [id] } } }, id, { [id]: project.sprites[id] }, 64)
        : await importer.makeItem(itemData, id);
    asset.gpuTextures = asset.images.map((image) => ({ image }));
    mobs.models.set(m.model, {
      id: m.model,
      texKeys: [],
      layers: [],
      parts: asset.parts || [],
      rootOffset: [0, 0, 0],
      rootScale: [1, 1, 1],
      rootFaces: [],
      _restCenter: asset.bounds[0].map((v, i) => (v + asset.bounds[1][i]) / 2),
      imported: asset
    });
  }
  await mobs.ensureTexturesForMobs(state.mobs);
  for (const c of state.characters) {
    c.slim = c.model === 'slim';
    delete c.model;
    const src = project.skins['c' + c.id];
    c.skin = src ? await createImageBitmap(await (await fetch(src)).blob()) : renderer.makeDefaultSkin(c.slim);
  }
  const backdrop = document.createElement('canvas');
  backdrop.width = width;
  backdrop.height = height;
  const ctx = backdrop.getContext('2d');
  ctx.fillStyle = project.background;
  ctx.fillRect(0, 0, width, height);
  if (project.backdrop)
    ctx.drawImage(await createImageBitmap(await (await fetch(project.backdrop)).blob()), 0, 0, width, height);
  const tracks = Object.entries(state.animation.tracks).map(([id, keyframes]) => {
    const [kind, key, ...rest] = id.split(':'),
      joint = rest.join(':');
    let target;
    if (kind === 'camera') target = state.exportCam;
    if (kind === 'char') {
      const c = state.characters.find((c) => c.id === +key);
      target = joint === 'whole' ? c.characterRoot : c.parts[joint];
    }
    if (kind === 'mob') target = state.mobs.find((m) => m.id === +key).transforms[joint];
    if (kind === 'block') target = state.blocks.find((b) => b.cell.join() === key).transform;
    return { target, id, keyframes };
  });
  window.framePNG = (frame) => {
    for (const track of tracks)
      Object.assign(track.target, window.BurnStudioSceneAnimator.evaluateTrack(track, frame));
    const scene = {
      characters: state.characters,
      activeCharId: state.activeCharId,
      blocks: state.blocks,
      blockVersion: tracks.some((t) => t.id.startsWith('block:')) ? frame : 1,
      blockAtlas,
      mobs: state.mobs,
      background: backdrop,
      showBackground: true,
      transparent: project.background === 'transparent',
      cam: state.exportCam,
      ssaa: 1
    };
    draw.exportImage(target, scene);
    window.exportGLB = async () => {
      window.glbBytes = await window.BurnStudioSceneGLB.encodeScene(
        { ...scene, mobName: id => id, emptyMessage: 'Empty scene' }, { width, height }, project.name);
      return window.glbBytes.length;
    };
    return target.toDataURL('image/png').split(',')[1];
  };
}

async function movie(file, fps, frames, frame) {
  const child = spawn(
    process.env.BURNSTUDIO_FFMPEG || 'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-framerate',
      String(fps),
      '-vcodec',
      'png',
      '-i',
      'pipe:0',
      '-an',
      '-vcodec',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      file
    ],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] }
  );
  let error = '';
  child.stderr.on('data', (d) => (error += d));
  child.stdin.on('error', () => {});
  const done = once(child, 'close').catch((e) => {
    error = e.message;
    return [-1];
  });
  try {
    await once(child, 'spawn');
    for (let i = 0; i < frames; i++) {
      const buf = await frame(i);
      if (child.stdin.destroyed) throw Error(error || 'FFmpeg stopped');
      await new Promise((ok, fail) => child.stdin.write(buf, (e) => (e ? fail(e) : ok())));
    }
    child.stdin.end();
    if ((await done)[0] !== 0) throw Error(error || 'FFmpeg failed');
  } finally {
    if (child.exitCode === null) child.kill();
    await done;
  }
}

export async function renderScene(state, project, options, base) {
  const launch = { headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] };
  const browser = await chromium.launch({
    ...launch,
    ...(process.env.BURNSTUDIO_CHROME
      ? { executablePath: process.env.BURNSTUDIO_CHROME }
      : existsSync(chromium.executablePath())
        ? {}
        : { channel: 'chrome' })
  });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://render.local') return route.abort();
      if (url.pathname === '/')
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
      const file = urls.get(url.pathname);
      return file
        ? route.fulfill({
            path: fileURLToPath(new URL('../engine/' + file, import.meta.url)),
            contentType: 'text/javascript'
          })
        : route.abort();
    });
    await page.goto('https://render.local/');
    for (const name of scripts) await page.addScriptTag({ url: '/scripts/scene-' + name + '.js' });
    await page.evaluate(initialize, {
      state,
      project,
      ...resources(state, project),
      width: options.width,
      height: options.height
    });
    const frame = async (f) => Buffer.from(await page.evaluate((n) => window.framePNG(n), f), 'base64');
    const png = await frame(options.frame);
    writeFileSync(base + '.png', png);
    if (options.format === 'glb') {
      const length = await page.evaluate(() => window.exportGLB());
      // Bound the size of each browser protocol message.
      const chunk = 512 * 1024;
      for (let offset = 0; offset < length; offset += chunk) {
        const data = await page.evaluate(([start, end]) => new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(new Blob([window.glbBytes.subarray(start, end)]));
        }), [offset, offset + chunk]);
        writeFileSync(base + '.glb', Buffer.from(data, 'base64'), { flag: offset ? 'a' : 'wx' });
      }
    }
    if (options.format === 'mp4') await movie(base + '.mp4', project.fps, state.animation.duration, frame);
    return png;
  } finally {
    await browser.close();
  }
}
