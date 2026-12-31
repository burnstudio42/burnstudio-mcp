/* Mine-imator-inspired keyframe timeline animator for Scene Creator. */
(function () {
  'use strict';

  const DEFAULT_FPS = 30;
  const DEFAULT_DURATION = 150;
  const MIN_DURATION = 10;
  const MAX_DURATION = 3600;
  const MIN_ZOOM = 4;
  const MAX_ZOOM = 36;
  const DEFAULT_ZOOM = 12;
  const DEFAULT_HEIGHT = 228;
  const MIN_HEIGHT = 148;
  const DEFAULT_EASE = 'easeInOutQuad';
  const LANE_PAD = 8;

  const bounceOut = t => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  };

  const c1 = 1.70158;
  const c2 = c1 * 1.525;
  const c3 = c1 + 1;
  const c4 = (2 * Math.PI) / 3;
  const c5 = (2 * Math.PI) / 4.5;

  const EASINGS = {
    linear: t => t,
    flow: t => t * t * (3 - 2 * t), // Preview only. Evaluation uses the adjacent keys.
    instant: t => (t >= 1 ? 1 : 0),
    easeInSine: t => 1 - Math.cos((t * Math.PI) / 2),
    easeOutSine: t => Math.sin((t * Math.PI) / 2),
    easeInOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    easeInQuad: t => t * t,
    easeOutQuad: t => 1 - (1 - t) * (1 - t),
    easeInOutQuad: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    easeInCubic: t => t * t * t,
    easeOutCubic: t => 1 - Math.pow(1 - t, 3),
    easeInOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    easeInBack: t => c3 * t * t * t - c1 * t * t,
    easeOutBack: t => 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2),
    easeInOutBack: t => (t < 0.5
      ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
      : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (2 * t - 2) + c2) + 2) / 2),
    easeOutBounce: bounceOut,
    easeInBounce: t => 1 - bounceOut(1 - t),
    easeInOutBounce: t => (t < 0.5
      ? (1 - bounceOut(1 - 2 * t)) / 2
      : (1 + bounceOut(2 * t - 1)) / 2),
    easeInElastic: t => (t === 0 || t === 1 ? t : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4)),
    easeOutElastic: t => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1),
    easeInOutElastic: t => {
      if (t === 0 || t === 1) return t;
      return t < 0.5
        ? -(Math.pow(2, 20 * t - 10) * Math.sin((20 * t - 11.125) * c5)) / 2
        : (Math.pow(2, -20 * t + 10) * Math.sin((20 * t - 11.125) * c5)) / 2 + 1;
    }
  };

  const EASING_GROUPS = [
    { key: 'animEaseGroupDirect', items: [['linear', 'animEaseLinear'], ['flow', 'animEaseFlow'], ['instant', 'animEaseInstant']] },
    { key: 'animEaseGroupSine', items: [['easeInSine', 'animEaseIn'], ['easeOutSine', 'animEaseOut'], ['easeInOutSine', 'animEaseInOut']] },
    { key: 'animEaseGroupQuad', items: [['easeInQuad', 'animEaseIn'], ['easeOutQuad', 'animEaseOut'], ['easeInOutQuad', 'animEaseInOut']] },
    { key: 'animEaseGroupCubic', items: [['easeInCubic', 'animEaseIn'], ['easeOutCubic', 'animEaseOut'], ['easeInOutCubic', 'animEaseInOut']] },
    { key: 'animEaseGroupBack', items: [['easeInBack', 'animEaseIn'], ['easeOutBack', 'animEaseOut'], ['easeInOutBack', 'animEaseInOut']] },
    { key: 'animEaseGroupBounce', items: [['easeInBounce', 'animEaseIn'], ['easeOutBounce', 'animEaseOut'], ['easeInOutBounce', 'animEaseInOut']] },
    { key: 'animEaseGroupElastic', items: [['easeInElastic', 'animEaseIn'], ['easeOutElastic', 'animEaseOut'], ['easeInOutElastic', 'animEaseInOut']] }
  ];

  function curvePath(easeName, width = 28, height = 18) {
    const fn = easeName === 'arc' ? t => 4 * t * (1 - t) : EASINGS[easeName] || EASINGS[DEFAULT_EASE];
    const padX = 2.5;
    const baseBottom = height - 4;
    const spanY = height - 8;
    const steps = 20;
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = padX + u * (width - padX * 2);
      if (easeName === 'instant' && i === steps) {
        d += ` H ${x.toFixed(1)} V ${(baseBottom - spanY).toFixed(1)}`;
        continue;
      }
      const val = Math.max(-0.28, Math.min(1.28, fn(u)));
      const y = baseBottom - val * spanY;
      d += `${i === 0 ? 'M' : ' L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d;
  }

  const curveCache = new Map();
  function cachedCurvePath(easeName) {
    if (!curveCache.has(easeName)) curveCache.set(easeName, curvePath(easeName));
    return curveCache.get(easeName);
  }

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrapAngle = a => {
    const v = ((a + 180) % 360 + 360) % 360 - 180;
    return Object.is(v, -0) ? 0 : v;
  };
  const lerpAngle = (a, b, t) => {
    // Angles outside the old signed range carry an explicit number of turns.
    if (a < -180 || a >= 180 || b < -180 || b >= 180) return lerp(a, b, t);
    return wrapAngle(a + wrapAngle(b - a) * t);
  };
  const lerpVec = (a, b, t, angular = false) => [
    angular ? lerpAngle(a[0], b[0], t) : lerp(a[0], b[0], t),
    angular ? lerpAngle(a[1], b[1], t) : lerp(a[1], b[1], t),
    angular ? lerpAngle(a[2], b[2], t) : lerp(a[2], b[2], t)
  ];

  function interpolateValues(v0, v1, t, isCamera) {
    if (isCamera) {
      return {
        target: lerpVec(v0.target, v1.target, t, false),
        yaw: lerpAngle(v0.yaw, v1.yaw, t),
        pitch: lerp(v0.pitch, v1.pitch, t),
        distance: Math.max(1, lerp(v0.distance, v1.distance, t)),
        fov: clamp(lerp(v0.fov, v1.fov, t), 5, 150),
        ortho: v0.ortho
      };
    }
    const out = {
      position: lerpVec(v0.position, v1.position, t, false),
      rotation: lerpVec(v0.rotation, v1.rotation, t, true),
      scale: lerpVec(v0.scale, v1.scale, t, false).map(s => Math.max(0.1, s))
    };
    if (v0.pivot && v1.pivot) out.pivot = lerpVec(v0.pivot, v1.pivot, t, false);
    return out;
  }

  // Monotone cubic Hermite interpolation on a non-uniform timeline. A reversal
  // or a deliberate hold has zero velocity. Never borrow motion across cuts.
  function flowValues(keys, i, u, camera) {
    const a = keys[i], b = keys[i + 1], span = b.frame - a.frame;
    const prev = a.ease === 'flow' ? keys[i - 1] : null;
    const next = keys[i + 2]?.ease === 'flow' ? keys[i + 2] : null;
    const out = interpolateValues(a.values, b.values, u, camera);
    function tangent(left, right, h0, h1) {
      if (left * right <= 0) return 0;
      const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      return (w1 + w2) / (w1 / left + w2 / right);
    }
    function sample(field, index) {
      const read = key => index == null ? key?.values[field] : key?.values[field]?.[index];
      const angular = field === 'rotation' || field === 'yaw';
      const delta = (x, y) => angular && x >= -180 && x < 180 && y >= -180 && y < 180
        ? wrapAngle(y - x) : y - x;
      const x = read(a), y = read(b), p = read(prev), q = read(next);
      const d = delta(x, y), slope = d / span;
      const h0 = a.frame - prev?.frame, h1 = next?.frame - b.frame;
      const m0 = p == null ? 0 : tangent(delta(p, x) / h0, slope, h0, span);
      const m1 = q == null ? 0 : tangent(slope, delta(y, q) / h1, span, h1);
      return x + d * u * u * (3 - 2 * u) + span * u * (1 - u) * ((1 - u) * m0 - u * m1);
    }
    for (const field of Object.keys(out)) {
      if (Array.isArray(out[field])) out[field] = out[field].map((_, j) => sample(field, j));
      else if (typeof out[field] === 'number') out[field] = sample(field);
    }
    return out;
  }

  function evaluateTrack(track, frame) {
    const keys = track.keyframes;
    if (!keys.length) return null;
    if (keys.length === 1 || frame <= keys[0].frame) return keys[0].values;
    const last = keys[keys.length - 1];
    if (frame >= last.frame) return last.values;

    let lo = 0;
    let hi = keys.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (keys[mid].frame <= frame) lo = mid;
      else hi = mid;
    }
    const k0 = keys[lo];
    const k1 = keys[lo + 1];
    if (frame === k0.frame) return k0.values;
    if (frame === k1.frame) return k1.values;
    const span = k1.frame - k0.frame;
    const u = span > 0 ? clamp((frame - k0.frame) / span, 0, 1) : 1;
    if (k1.ease === 'flow') return flowValues(keys, lo, u, track.id === 'camera:export');
    if (k1.arcHeight != null && k1.ease === 'linear') {
      const values = interpolateValues(k0.values, k1.values, u, false);
      values.position[1] += 4 * k1.arcHeight * u * (1 - u);
      return values;
    }
    const easeFn = EASINGS[k1.ease] || EASINGS[DEFAULT_EASE];
    return interpolateValues(k0.values, k1.values, easeFn(u), track.id === 'camera:export');
  }

  function create(host) {
    const $ = id => document.getElementById(id);
    const panel = $('sceneAnimator');
    const toggleBtn = $('sceneAnimToggle');
    const splitter = $('sceneAnimSplitter');
    const scroller = $('sceneAnimScroller');
    const rulerWrap = $('sceneAnimRulerWrap');
    const rulerCanvas = $('sceneAnimRuler');
    const tracksWrap = $('sceneAnimTracksWrap');
    const rowsWrap = $('sceneAnimRows');
    const marqueeEl = $('sceneAnimMarquee');
    const playheadEl = $('sceneAnimPlayhead');
    const searchInput = $('sceneAnimSearch');
    const startBtn = $('sceneAnimStart');
    const prevBtn = $('sceneAnimPrev');
    const playBtn = $('sceneAnimPlay');
    const nextBtn = $('sceneAnimNext');
    const frameInput = $('sceneAnimFrame');
    const timeLabel = $('sceneAnimTime');
    const loopBtn = $('sceneAnimLoop');
    const fpsSelect = $('sceneAnimFps');
    const durationInput = $('sceneAnimDuration');
    const autoKeyBtn = $('sceneAnimAutoKey');
    const addKeyBtn = $('sceneAnimAddKey');
    const delKeyBtn = $('sceneAnimDelKey');
    const copyKeyBtn = $('sceneAnimCopyKey');
    const pasteKeyBtn = $('sceneAnimPasteKey');
    const easeBtn = $('sceneAnimEaseBtn');
    const easeCurvePath = $('sceneAnimEaseCurve');
    const easeLabel = $('sceneAnimEaseLabel');
    const easeMenu = $('sceneAnimEaseMenu');
    const keyMenu = $('sceneAnimKeyMenu');
    const keyedOnlyBtn = $('sceneAnimKeyedOnly');
    const zoomOutBtn = $('sceneAnimZoomOut');
    const zoomInBtn = $('sceneAnimZoomIn');
    const closeBtn = $('sceneAnimClose');

    const t = key => window.BurnStudioSceneI18n[document.documentElement.lang === 'ru' ? 'ru' : 'en'][key] || key;
    const transition = k => k?.arcHeight != null ? 'arc' : k?.ease;
    const easeNameLabel = ease => t('animEaseNames')[ease] || ease;
    const normalizeText = s => String(s || '').toLowerCase().replaceAll('ё', 'е');

    let state = makeDefaultState();
    let playing = false;
    let rafId = null;
    let playAnchorTime = 0;
    let playAnchorFrame = 0;
    let keyedOnly = false;
    let collapsedGroups = new Set();
    let selectedKeys = []; // [{ trackId, frame }]
    let copiedKeys = []; // [{ trackId, offset, ease, values }]
    let dragInfo = null;
    let lastUiSyncTime = 0;
    let timelineFocused = false;
    let contextAnchorKey = null;

    function makeDefaultState() {
      return {
        open: false,
        height: DEFAULT_HEIGHT,
        fps: DEFAULT_FPS,
        duration: DEFAULT_DURATION,
        currentFrame: 0,
        loop: true,
        autoKey: false,
        zoom: DEFAULT_ZOOM,
        tracks: {} // trackId -> [{ frame, ease, values }]
      };
    }

    function normalizeState(raw) {
      const next = makeDefaultState();
      if (!raw || typeof raw !== 'object') return next;
      next.open = Boolean(raw.open);
      next.height = Number.isFinite(raw.height) ? clamp(Math.round(raw.height), MIN_HEIGHT, 520) : DEFAULT_HEIGHT;
      next.fps = [24, 30, 60].includes(raw.fps) ? raw.fps : DEFAULT_FPS;
      next.duration = Number.isFinite(raw.duration) ? clamp(Math.round(raw.duration), MIN_DURATION, MAX_DURATION) : DEFAULT_DURATION;
      next.currentFrame = Number.isFinite(raw.currentFrame) ? clamp(raw.currentFrame, 0, next.duration) : 0;
      next.loop = raw.loop !== false;
      next.autoKey = Boolean(raw.autoKey);
      next.zoom = Number.isFinite(raw.zoom) ? clamp(raw.zoom, MIN_ZOOM, MAX_ZOOM) : DEFAULT_ZOOM;
      if (raw.tracks && typeof raw.tracks === 'object') {
        for (const [trackId, list] of Object.entries(raw.tracks)) {
          if (!Array.isArray(list) || !list.length) continue;
          const clean = [];
          const seen = new Set();
          for (const kf of list) {
            if (!kf || !Number.isFinite(kf.frame) || !kf.values || typeof kf.values !== 'object') continue;
            const f = clamp(Math.round(kf.frame), 0, MAX_DURATION);
            if (seen.has(f)) continue;
            seen.add(f);
            clean.push({
              frame: f,
              ease: EASINGS[kf.ease] ? kf.ease : DEFAULT_EASE,
              ...(kf.ease === 'linear' && Array.isArray(kf.values.position) && trackId !== 'camera:export' &&
                Number.isFinite(kf.arcHeight) && kf.arcHeight >= 0 && kf.arcHeight <= 2048 ? { arcHeight: kf.arcHeight } : {}),
              values: structuredClone(kf.values)
            });
          }
          clean.sort((a, b) => a.frame - b.frame);
          if (clean.length) next.tracks[trackId] = clean;
        }
      }
      return next;
    }

    function exportState() {
      return structuredClone(state);
    }

    function importState(raw, { preserveOpen = false } = {}) {
      const wasOpen = state.open;
      stopPlayback(false);
      state = normalizeState(raw);
      if (preserveOpen) state.open = wasOpen;
      selectedKeys = selectedKeys.filter(sel => findKey(sel.trackId, sel.frame));
      syncPanelVisibility();
      panel.style.setProperty('--scene-anim-height', `${state.height}px`);
      renderControls();
      renderTimeline();
    }

    function reset() {
      stopPlayback(false);
      state = makeDefaultState();
      selectedKeys = [];
      copiedKeys = [];
      timelineFocused = false;
      searchInput.value = '';
      collapsedGroups.clear();
      keyedOnly = false;
      keyedOnlyBtn.setAttribute('aria-pressed', 'false');
      syncPanelVisibility();
      panel.style.setProperty('--scene-anim-height', `${state.height}px`);
      renderControls();
      renderTimeline();
    }

    function hasKeyframes() {
      return Object.keys(state.tracks).length > 0;
    }

    function findKey(trackId, frame) {
      const list = state.tracks[trackId];
      if (!list) return null;
      return list.find(k => k.frame === frame) || null;
    }

    function isKeySelected(trackId, frame) {
      return selectedKeys.some(s => s.trackId === trackId && s.frame === frame);
    }

    function formatTimecode(frame) {
      const totalSec = frame / state.fps;
      const mins = Math.floor(totalSec / 60);
      const secs = Math.floor(totalSec % 60);
      const subFrames = Math.round(frame) % state.fps;
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(subFrames).padStart(2, '0')}`;
    }

    function syncPanelVisibility() {
      panel.hidden = !state.open;
      toggleBtn.setAttribute('aria-pressed', String(state.open));
      if (state.open) {
        panel.style.setProperty('--scene-anim-height', `${state.height}px`);
        requestAnimationFrame(drawRuler);
      }
    }

    function setOpen(nextOpen) {
      const next = Boolean(nextOpen);
      if (state.open === next) return;
      if (!next) timelineFocused = false;
      state.open = next;
      if (!next && playing) pause();
      syncPanelVisibility();
      if (next) renderTimeline();
      host.onLayoutChanged?.();
    }

    function applyFrame(frame, { syncInspector = true, autosave = false, playingTick = false } = {}) {
      state.currentFrame = clamp(frame, 0, state.duration);
      const rounded = Math.round(state.currentFrame);
      if (document.activeElement !== frameInput) frameInput.value = String(rounded);
      timeLabel.textContent = formatTimecode(state.currentFrame);
      updatePlayheadPosition();

      const descriptors = new Set(host.getTracksDescriptor().flatMap(g => g.children.length ? g.children.map(c => c.id) : [g.id]));
      let touched = false;
      for (const [trackId, keyframes] of Object.entries(state.tracks)) {
        if (!keyframes.length || !descriptors.has(trackId)) continue;
        const val = evaluateTrack({ id: trackId, keyframes }, state.currentFrame);
        if (val) {
          host.writeTargetValue(trackId, val);
          touched = true;
        }
      }
      if (touched) {
        host.onFrameApplied({ syncInspector, autosave, playingTick });
      }
    }

    function updatePlayheadPosition() {
      const x = Math.round(LANE_PAD + state.currentFrame * state.zoom);
      playheadEl.style.transform = `translateX(${x}px)`;
      if (!panel.hidden) drawRuler();
    }

    function renderControls() {
      if (document.activeElement !== frameInput) frameInput.value = String(Math.round(state.currentFrame));
      frameInput.max = String(state.duration);
      timeLabel.textContent = formatTimecode(state.currentFrame);
      loopBtn.setAttribute('aria-pressed', String(state.loop));
      fpsSelect.value = String(state.fps);
      if (document.activeElement !== durationInput) durationInput.value = String(state.duration);
      autoKeyBtn.setAttribute('aria-pressed', String(state.autoKey));
      playBtn.setAttribute('aria-pressed', String(playing));
      const playKey = playing ? 'animPause' : 'animPlay';
      playBtn.setAttribute('aria-label', t(playKey));
      playBtn.title = `${t(playKey)} (Space)`;

      const validSel = selectedKeys.filter(s => findKey(s.trackId, s.frame));
      if (validSel.length !== selectedKeys.length) selectedKeys = validSel;
      delKeyBtn.disabled = validSel.length === 0;
      copyKeyBtn.disabled = validSel.length === 0;
      pasteKeyBtn.disabled = copiedKeys.length === 0;
      easeBtn.disabled = validSel.length === 0;

      if (validSel.length) {
        const firstEase = transition(findKey(validSel[0].trackId, validSel[0].frame));
        const allSame = validSel.every(s => transition(findKey(s.trackId, s.frame)) === firstEase);
        easeCurvePath.setAttribute('d', cachedCurvePath(firstEase));
        easeLabel.textContent = allSame ? easeNameLabel(firstEase) : `${t('animEase')} (${validSel.length})`;
      } else {
        easeCurvePath.setAttribute('d', cachedCurvePath(DEFAULT_EASE));
        easeLabel.textContent = t('animEase');
      }
      updatePlayheadPosition();
    }

    function buildEaseMenu() {
      const activeEases = new Set(selectedKeys.map(s => transition(findKey(s.trackId, s.frame))).filter(Boolean));
      const activeEase = activeEases.size === 1 ? [...activeEases][0] : null;
      const frag = document.createDocumentFragment();
      for (const group of EASING_GROUPS) {
        const sec = document.createElement('div');
        sec.className = 'scene-anim-ease-group';
        const title = document.createElement('div');
        title.className = 'scene-anim-ease-title';
        title.textContent = t(group.key);
        const grid = document.createElement('div');
        grid.className = 'scene-anim-ease-grid';
        for (const [easeId, shortKey] of group.items) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'scene-anim-ease-item ui-press ui-press--on-dark ui-focus';
          btn.dataset.ease = easeId;
          btn.setAttribute('aria-pressed', String(easeId === activeEase));
          btn.title = easeNameLabel(easeId);
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('width', '28');
          svg.setAttribute('height', '18');
          svg.setAttribute('viewBox', '0 0 28 18');
          svg.setAttribute('fill', 'none');
          svg.setAttribute('aria-hidden', 'true');
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('d', cachedCurvePath(easeId));
          path.setAttribute('stroke', 'currentColor');
          path.setAttribute('stroke-width', '1.8');
          path.setAttribute('stroke-linecap', 'round');
          svg.appendChild(path);
          const lbl = document.createElement('span');
          lbl.textContent = t(shortKey);
          btn.append(svg, lbl);
          grid.appendChild(btn);
        }
        sec.append(title, grid);
        frag.appendChild(sec);
      }
      easeMenu.replaceChildren(frag);
    }

    function timelineWidthPx() {
      return Math.max(600, LANE_PAD * 2 + Math.round((state.duration + 16) * state.zoom));
    }

    function drawRuler() {
      if (panel.hidden) return;
      const width = timelineWidthPx();
      const dpr = window.devicePixelRatio || 1;
      const h = 26;
      if (rulerCanvas.width !== Math.round(width * dpr) || rulerCanvas.height !== Math.round(h * dpr)) {
        rulerCanvas.width = Math.round(width * dpr);
        rulerCanvas.height = Math.round(h * dpr);
        rulerCanvas.style.width = `${width}px`;
        rulerCanvas.style.height = `${h}px`;
      }
      const ctx = rulerCanvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, h);

      const durX = LANE_PAD + state.duration * state.zoom;
      if (durX < width) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.fillRect(durX, 0, width - durX, h);
      }

      const majorStep = state.zoom >= 18 ? 5 : state.zoom >= 9 ? 10 : 20;
      const minorStep = state.zoom >= 14 ? 1 : state.zoom >= 8 ? 5 : 10;

      ctx.lineWidth = 1;
      for (let f = 0; f <= state.duration + 16; f += minorStep) {
        const x = Math.round(LANE_PAD + f * state.zoom) + 0.5;
        const isMajor = f % majorStep === 0;
        ctx.beginPath();
        ctx.moveTo(x, isMajor ? h - 10 : h - 5);
        ctx.lineTo(x, h);
        ctx.strokeStyle = f > state.duration
          ? 'rgba(163, 161, 157, 0.12)'
          : isMajor ? 'rgba(245, 244, 242, 0.36)' : 'rgba(163, 161, 157, 0.2)';
        ctx.stroke();
      }

      ctx.font = '500 10px "Bahnschrift", "Outfit", system-ui, sans-serif';
      ctx.fillStyle = '#A3A19D';
      ctx.textBaseline = 'top';
      for (let f = 0; f <= state.duration; f += majorStep) {
        const x = Math.round(LANE_PAD + f * state.zoom) + 4;
        ctx.fillText(String(f), x, 3);
      }

      // End marker
      ctx.fillStyle = 'rgba(245, 124, 76, 0.55)';
      ctx.fillRect(Math.round(durX) - 1, 0, 2, h);

      // Playhead cap triangle
      const px = Math.round(LANE_PAD + state.currentFrame * state.zoom);
      ctx.fillStyle = '#FDAF4B';
      ctx.beginPath();
      ctx.moveTo(px - 6, 0);
      ctx.lineTo(px + 6, 0);
      ctx.lineTo(px + 6, 7);
      ctx.lineTo(px, 14);
      ctx.lineTo(px - 6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function renderLaneKeyframes(lane, trackId, isGroupSummary, summaryFrames) {
      const width = timelineWidthPx();
      lane.style.width = `${width}px`;
      const durMarker = document.createElement('div');
      durMarker.className = 'scene-anim-lane-end';
      durMarker.style.left = `${LANE_PAD + state.duration * state.zoom}px`;
      lane.appendChild(durMarker);

      if (isGroupSummary) {
        for (const frame of summaryFrames) {
          const dot = document.createElement('span');
          dot.className = 'scene-anim-summary-diamond';
          dot.style.left = `${LANE_PAD + frame * state.zoom}px`;
          dot.title = `${t('animFrameLabel')} ${frame}`;
          lane.appendChild(dot);
        }
        return;
      }

      const keys = state.tracks[trackId] || [];
      for (let i = 0; i < keys.length - 1; i++) {
        const k0 = keys[i];
        const k1 = keys[i + 1];
        const x0 = LANE_PAD + k0.frame * state.zoom;
        const x1 = LANE_PAD + k1.frame * state.zoom;
        if (x1 <= x0) continue;
        const span = document.createElement('button');
        span.type = 'button';
        span.className = 'scene-anim-span ui-focus';
        span.dataset.ease = transition(k1);
        if (k1.ease === 'instant') span.classList.add('is-instant');
        else if (transition(k1) === 'linear') span.classList.add('is-linear');
        else if (/Back|Bounce|Elastic/.test(k1.ease)) span.classList.add('is-expressive');
        if (isKeySelected(trackId, k1.frame)) span.classList.add('is-selected');
        span.style.left = `${x0}px`;
        span.style.width = `${x1 - x0}px`;
        span.title = `${k0.frame} → ${k1.frame} · ${easeNameLabel(transition(k1))}`;
        span.dataset.trackId = trackId;
        span.dataset.frame = String(k1.frame);
        lane.appendChild(span);
      }

      for (const kf of keys) {
        const diamond = document.createElement('button');
        diamond.type = 'button';
        diamond.className = 'scene-anim-key ui-focus';
        if (isKeySelected(trackId, kf.frame)) diamond.classList.add('is-selected');
        diamond.style.left = `${LANE_PAD + kf.frame * state.zoom}px`;
        diamond.dataset.trackId = trackId;
        diamond.dataset.frame = String(kf.frame);
        diamond.title = `${t('animFrameLabel')} ${kf.frame} · ${easeNameLabel(transition(kf))}`;
        lane.appendChild(diamond);
      }
    }

    function renderTimeline() {
      if (panel.hidden) return;
      const q = normalizeText(searchInput?.value?.trim());
      const groups = host.getTracksDescriptor();
      const activeIds = new Set(host.getSelectedTrackIds());
      const frag = document.createDocumentFragment();
      const width = timelineWidthPx();
      rulerWrap.style.width = `${width}px`;

      for (const group of groups) {
        const hasChildren = group.children.length > 0;
        const groupMatches = !q || normalizeText(group.label).includes(q);
        const matchingChildren = hasChildren
          ? group.children.filter(ch => !q || groupMatches || normalizeText(ch.label).includes(q))
          : [];
        if (q && !groupMatches && !matchingChildren.length) continue;

        const groupKeyed = hasChildren
          ? group.children.some(ch => (state.tracks[ch.id]?.length || 0) > 0)
          : (state.tracks[group.id]?.length || 0) > 0;
        if (keyedOnly && !groupKeyed) continue;

        const collapsed = hasChildren && !q && collapsedGroups.has(group.id);
        const summaryFrames = new Set();
        if (hasChildren) {
          for (const ch of group.children) {
            for (const kf of state.tracks[ch.id] || []) summaryFrames.add(kf.frame);
          }
        }

        const row = document.createElement('div');
        row.className = 'scene-anim-row is-group';
        const isGroupActive = hasChildren
          ? group.children.some(ch => activeIds.has(ch.id))
          : activeIds.has(group.id);
        if (isGroupActive) row.classList.add('is-active');

        const labelCell = document.createElement('div');
        labelCell.className = 'scene-anim-label';
        if (hasChildren) {
          const expBtn = document.createElement('button');
          expBtn.type = 'button';
          expBtn.className = 'scene-anim-chevron ui-focus';
          expBtn.dataset.groupToggle = group.id;
          expBtn.textContent = collapsed ? '▸' : '▾';
          labelCell.appendChild(expBtn);
        } else {
          const pad = document.createElement('span');
          pad.className = 'scene-anim-pad';
          labelCell.appendChild(pad);
        }

        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'scene-anim-track-btn ui-focus';
        selectBtn.dataset.selectTrack = hasChildren ? group.children[0].id : group.id;
        selectBtn.textContent = group.label;
        labelCell.appendChild(selectBtn);

        const quickKeyBtn = document.createElement('button');
        quickKeyBtn.type = 'button';
        quickKeyBtn.className = 'scene-anim-row-key ui-focus';
        quickKeyBtn.dataset.quickKeyGroup = group.id;
        quickKeyBtn.title = t('animAddKeyTitle');
        quickKeyBtn.textContent = '◆';
        labelCell.appendChild(quickKeyBtn);

        const lane = document.createElement('div');
        lane.className = 'scene-anim-lane';
        lane.dataset.laneTrack = hasChildren ? group.children[0].id : group.id;
        renderLaneKeyframes(lane, group.id, hasChildren, collapsed ? [...summaryFrames].sort((a, b) => a - b) : []);
        row.append(labelCell, lane);
        frag.appendChild(row);

        if (hasChildren && !collapsed) {
          for (const child of matchingChildren) {
            const cKeys = state.tracks[child.id] || [];
            if (keyedOnly && !cKeys.length) continue;
            const cRow = document.createElement('div');
            cRow.className = 'scene-anim-row is-child';
            if (activeIds.has(child.id)) cRow.classList.add('is-active');

            const cLabel = document.createElement('div');
            cLabel.className = 'scene-anim-label';
            const cBtn = document.createElement('button');
            cBtn.type = 'button';
            cBtn.className = 'scene-anim-track-btn ui-focus';
            cBtn.dataset.selectTrack = child.id;
            cBtn.textContent = child.label;
            const cQuick = document.createElement('button');
            cQuick.type = 'button';
            cQuick.className = 'scene-anim-row-key ui-focus';
            cQuick.dataset.quickKeyTrack = child.id;
            cQuick.title = t('animAddKeyTitle');
            cQuick.textContent = '◆';
            cLabel.append(cBtn, cQuick);

            const cLane = document.createElement('div');
            cLane.className = 'scene-anim-lane';
            cLane.dataset.laneTrack = child.id;
            renderLaneKeyframes(cLane, child.id, false, null);
            cRow.append(cLabel, cLane);
            frag.appendChild(cRow);
          }
        }
      }

      rowsWrap.replaceChildren(frag);
      rowsWrap.style.width = `${width + 248}px`;
      drawRuler();
    }

    const upsertKeyRaw = (...args) => upsertKey(state, ...args);

    function insertKeyForTrackIds(trackIds, frame = Math.round(state.currentFrame)) {
      if (!trackIds.length) {
        host.setStatus('animNoSelectionKey');
        return false;
      }
      return host.recordSnapshot(() => {
        const nextSelection = [];
        for (const trackId of trackIds) {
          const val = host.readTargetValue(trackId);
          if (!val) continue;
          upsertKeyRaw(trackId, frame, val, DEFAULT_EASE);
          nextSelection.push({ trackId, frame });
        }
        if (!nextSelection.length) return false;
        selectedKeys = nextSelection;
        return true;
      });
    }

    function deleteSelectedKeys() {
      if (!selectedKeys.length) return;
      host.recordSnapshot(() => {
        for (const sel of selectedKeys) {
          const list = state.tracks[sel.trackId];
          if (!list) continue;
          const idx = list.findIndex(k => k.frame === sel.frame);
          if (idx >= 0) list.splice(idx, 1);
          if (!list.length) delete state.tracks[sel.trackId];
        }
        selectedKeys = [];
        return true;
      });
      applyFrame(state.currentFrame, { syncInspector: true, autosave: false });
      renderControls();
      renderTimeline();
    }

    function applyEasingToSelected(easeName) {
      if (!selectedKeys.length || !EASINGS[easeName]) return;
      host.recordSnapshot(() => {
        let changed = false;
        for (const sel of selectedKeys) {
          const kf = findKey(sel.trackId, sel.frame);
          if (kf && transition(kf) !== easeName) {
            delete kf.arcHeight;
            kf.ease = easeName;
            changed = true;
          }
        }
        return changed;
      });
      applyFrame(state.currentFrame, { syncInspector: true, autosave: false });
      renderControls();
      renderTimeline();
    }

    function autoKeyDiff(beforeSnapshot) {
      if (!state.autoKey) return;
      const frame = Math.round(state.currentFrame);
      const changed = host.diffSnapshotTracks(beforeSnapshot);
      for (const { trackId, beforeVal, afterVal } of changed) {
        const list = state.tracks[trackId];
        if ((!list || list.length === 0) && frame > 0 && beforeVal) {
          upsertKeyRaw(trackId, 0, beforeVal, DEFAULT_EASE);
        }
        if (afterVal) upsertKeyRaw(trackId, frame, afterVal, DEFAULT_EASE);
      }
      if (changed.length) {
        selectedKeys = changed.map(c => ({ trackId: c.trackId, frame }));
        renderControls();
        renderTimeline();
      }
    }

    function stepLoop(now) {
      if (!playing) return;
      const elapsedSec = (now - playAnchorTime) / 1000;
      let nextFrame = playAnchorFrame + elapsedSec * state.fps;
      if (nextFrame >= state.duration) {
        if (state.loop) {
          nextFrame = nextFrame % Math.max(1, state.duration);
          playAnchorTime = now;
          playAnchorFrame = nextFrame;
        } else {
          nextFrame = state.duration;
          applyFrame(nextFrame, { syncInspector: true, autosave: false, playingTick: false });
          pause();
          return;
        }
      }
      const syncUiNow = now - lastUiSyncTime >= 80;
      if (syncUiNow) lastUiSyncTime = now;
      applyFrame(nextFrame, { syncInspector: syncUiNow, autosave: false, playingTick: true });
      rafId = requestAnimationFrame(stepLoop);
    }

    function play() {
      if (playing) return;
      if (state.currentFrame >= state.duration) state.currentFrame = 0;
      playing = true;
      playAnchorTime = performance.now();
      playAnchorFrame = state.currentFrame;
      lastUiSyncTime = playAnchorTime;
      renderControls();
      rafId = requestAnimationFrame(stepLoop);
    }

    function stopPlayback(syncUi = true) {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      playing = false;
      if (syncUi) {
        applyFrame(state.currentFrame, { syncInspector: true, autosave: false });
        renderControls();
      }
    }

    function pause() {
      stopPlayback(true);
    }

    function togglePlay() {
      if (playing) pause();
      else play();
    }

    // Bind transport & bar events
    toggleBtn.addEventListener('click', () => setOpen(!state.open));
    closeBtn.addEventListener('click', () => setOpen(false));
    playBtn.addEventListener('click', togglePlay);
    startBtn.addEventListener('click', () => {
      pause();
      applyFrame(0, { syncInspector: true, autosave: true });
      renderControls();
    });
    prevBtn.addEventListener('click', () => {
      pause();
      applyFrame(Math.max(0, Math.round(state.currentFrame) - 1), { syncInspector: true, autosave: true });
      renderControls();
    });
    nextBtn.addEventListener('click', () => {
      pause();
      applyFrame(Math.min(state.duration, Math.round(state.currentFrame) + 1), { syncInspector: true, autosave: true });
      renderControls();
    });
    frameInput.addEventListener('change', () => {
      const val = Number.isFinite(frameInput.valueAsNumber) ? Math.round(frameInput.valueAsNumber) : 0;
      if (playing) pause();
      applyFrame(val, { syncInspector: true, autosave: true });
      renderControls();
    });
    loopBtn.addEventListener('click', () => {
      host.recordSnapshot(() => {
        state.loop = !state.loop;
        return true;
      });
      renderControls();
    });
    fpsSelect.addEventListener('change', () => {
      const nextFps = Number(fpsSelect.value);
      if (![24, 30, 60].includes(nextFps)) return;
      host.recordSnapshot(() => {
        state.fps = nextFps;
        return true;
      });
      renderControls();
    });
    durationInput.addEventListener('change', () => {
      const nextDur = clamp(Math.round(durationInput.valueAsNumber || DEFAULT_DURATION), MIN_DURATION, MAX_DURATION);
      host.recordSnapshot(() => {
        if (state.duration === nextDur) return false;
        state.duration = nextDur;
        if (state.currentFrame > state.duration) state.currentFrame = state.duration;
        return true;
      });
      renderControls();
      renderTimeline();
    });
    autoKeyBtn.addEventListener('click', () => {
      state.autoKey = !state.autoKey;
      renderControls();
      host.scheduleAutosave();
    });
    addKeyBtn.addEventListener('click', () => {
      const ids = host.getSelectedTrackIds();
      if (insertKeyForTrackIds(ids, Math.round(state.currentFrame))) {
        renderControls();
        renderTimeline();
        host.setStatus('animKeySaved', Math.round(state.currentFrame));
      }
    });
    delKeyBtn.addEventListener('click', deleteSelectedKeys);
    function copySelectedKeys() {
      if (!selectedKeys.length) return false;
      const minFrame = Math.min(...selectedKeys.map(s => s.frame));
      copiedKeys = selectedKeys.map(s => {
        const kf = findKey(s.trackId, s.frame);
        return kf ? { trackId: s.trackId, offset: kf.frame - minFrame, ease: kf.ease, arcHeight: kf.arcHeight, values: structuredClone(kf.values) } : null;
      }).filter(Boolean);
      renderControls();
      return copiedKeys.length > 0;
    }

    function pasteKeysAtPlayhead(items = copiedKeys, targetFrame = Math.round(state.currentFrame)) {
      if (!items.length) return false;
      const offsets = items.map(item => item.offset ?? 0);
      const base = clamp(Math.round(targetFrame), 0, MAX_DURATION - Math.max(...offsets));
      host.recordSnapshot(() => {
        const nextSel = [];
        for (const item of items) {
          const destFrame = base + (item.offset ?? 0);
          upsertKeyRaw(item.trackId, destFrame, item.values, item.ease, item.arcHeight);
          nextSel.push({ trackId: item.trackId, frame: destFrame });
        }
        selectedKeys = nextSel;
        return nextSel.length > 0;
      });
      applyFrame(base, { syncInspector: true, autosave: false });
      renderControls();
      renderTimeline();
      return true;
    }

    copyKeyBtn.addEventListener('click', copySelectedKeys);
    pasteKeyBtn.addEventListener('click', () => pasteKeysAtPlayhead());
    searchInput?.addEventListener('input', renderTimeline);

    const outsideTimeline = event => {
      if (![panel, easeMenu, keyMenu].some(el => el?.contains(event.target))) timelineFocused = false;
    };
    document.addEventListener('pointerdown', outsideTimeline, true);
    document.addEventListener('focusin', outsideTimeline, true);
    for (const el of [panel, easeMenu, keyMenu]) {
      el?.addEventListener('pointerdown', () => { timelineFocused = true; });
      el?.addEventListener('focusin', () => { timelineFocused = true; });
    }

    function openEaseMenuAnchored(anchorRect) {
      buildEaseMenu();
      easeMenu.style.left = `${Math.max(8, Math.min(anchorRect.right - 300, window.innerWidth - 320))}px`;
      easeMenu.style.bottom = `${Math.max(8, window.innerHeight - anchorRect.top + 6)}px`;
    }

    easeBtn.addEventListener('click', () => {
      openEaseMenuAnchored(easeBtn.getBoundingClientRect());
    });
    easeMenu.addEventListener('click', event => {
      const btn = event.target.closest('[data-ease]');
      if (!btn) return;
      applyEasingToSelected(btn.dataset.ease);
      easeMenu.hidePopover?.();
    });
    keyedOnlyBtn.addEventListener('click', () => {
      keyedOnly = !keyedOnly;
      keyedOnlyBtn.setAttribute('aria-pressed', String(keyedOnly));
      renderTimeline();
    });
    const adjustZoom = delta => {
      state.zoom = clamp(Math.round((state.zoom + delta) * 10) / 10, MIN_ZOOM, MAX_ZOOM);
      renderTimeline();
      updatePlayheadPosition();
    };
    zoomInBtn.addEventListener('click', () => adjustZoom(3));
    zoomOutBtn.addEventListener('click', () => adjustZoom(-3));

    scroller.addEventListener('wheel', event => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      adjustZoom(event.deltaY < 0 ? 2 : -2);
    }, { passive: false });

    // Ruler scrub
    function frameAtClientX(clientX) {
      const rect = rulerCanvas.getBoundingClientRect();
      return clamp(Math.round((clientX - rect.left - LANE_PAD) / state.zoom), 0, state.duration);
    }

    rulerWrap.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      pause();
      dragInfo = { kind: 'scrub', id: event.pointerId };
      try { rulerWrap.setPointerCapture(event.pointerId); } catch {}
      applyFrame(frameAtClientX(event.clientX), { syncInspector: false, autosave: false });
    });
    rulerWrap.addEventListener('pointermove', event => {
      if (!dragInfo || dragInfo.kind !== 'scrub' || dragInfo.id !== event.pointerId) return;
      applyFrame(frameAtClientX(event.clientX), { syncInspector: false, autosave: false });
    });
    const endRulerScrub = event => {
      if (!dragInfo || dragInfo.kind !== 'scrub' || dragInfo.id !== event.pointerId) return;
      if (rulerWrap.hasPointerCapture(event.pointerId)) rulerWrap.releasePointerCapture(event.pointerId);
      dragInfo = null;
      applyFrame(state.currentFrame, { syncInspector: true, autosave: true });
      renderControls();
    };
    rulerWrap.addEventListener('pointerup', endRulerScrub);
    rulerWrap.addEventListener('pointercancel', endRulerScrub);

    // Track interactions (select, expand, quick key, select diamond, drag diamond, dblclick lane)
    rowsWrap.addEventListener('click', event => {
      const chev = event.target.closest('[data-group-toggle]');
      if (chev) {
        const gid = chev.dataset.groupToggle;
        if (collapsedGroups.has(gid)) collapsedGroups.delete(gid);
        else collapsedGroups.add(gid);
        renderTimeline();
        return;
      }
      const selBtn = event.target.closest('[data-select-track]');
      if (selBtn) {
        host.selectTrackId(selBtn.dataset.selectTrack);
        renderTimeline();
        return;
      }
      const quickTrack = event.target.closest('[data-quick-key-track]');
      if (quickTrack) {
        if (insertKeyForTrackIds([quickTrack.dataset.quickKeyTrack], Math.round(state.currentFrame))) {
          renderControls();
          renderTimeline();
        }
        return;
      }
      const quickGroup = event.target.closest('[data-quick-key-group]');
      if (quickGroup) {
        const groups = host.getTracksDescriptor();
        const grp = groups.find(g => g.id === quickGroup.dataset.quickKeyGroup);
        if (grp) {
          const ids = grp.children.length ? grp.children.map(c => c.id) : [grp.id];
          if (insertKeyForTrackIds(ids, Math.round(state.currentFrame))) {
            renderControls();
            renderTimeline();
          }
        }
      }
    });

    rowsWrap.addEventListener('dblclick', event => {
      const lane = event.target.closest('.scene-anim-lane');
      if (!lane || !lane.dataset.laneTrack) return;
      if (event.target.closest('.scene-anim-key')) return;
      const rect = lane.getBoundingClientRect();
      const targetFrame = clamp(Math.round((event.clientX - rect.left - LANE_PAD) / state.zoom), 0, state.duration);
      pause();
      applyFrame(targetFrame, { syncInspector: true, autosave: false });
      host.selectTrackId(lane.dataset.laneTrack);
      insertKeyForTrackIds([lane.dataset.laneTrack], targetFrame);
      renderControls();
      renderTimeline();
    });

    function updateMarqueeVisual(clientX, clientY) {
      if (!dragInfo || dragInfo.kind !== 'marquee') return;
      const wrapRect = tracksWrap.getBoundingClientRect();
      const clip = scroller.getBoundingClientRect();
      const laneLeft = Math.max(wrapRect.left, clip.left) + 248;
      const minX = Math.max(laneLeft, Math.min(dragInfo.startX, clientX));
      const maxX = Math.min(clip.right, Math.max(dragInfo.startX, clientX));
      const minY = Math.max(clip.top, wrapRect.top, Math.min(dragInfo.startY, clientY));
      const maxY = Math.min(clip.bottom, Math.max(dragInfo.startY, clientY));

      const boxLeft = Math.max(248, minX - wrapRect.left);
      const boxTop = Math.max(0, minY - wrapRect.top);
      const boxRight = Math.min(wrapRect.width, maxX - wrapRect.left);
      const boxBottom = Math.min(wrapRect.height, maxY - wrapRect.top);
      marqueeEl.hidden = false;
      marqueeEl.style.left = `${boxLeft}px`;
      marqueeEl.style.top = `${boxTop}px`;
      marqueeEl.style.width = `${Math.max(1, boxRight - boxLeft)}px`;
      marqueeEl.style.height = `${Math.max(1, boxBottom - boxTop)}px`;

      const hits = [];
      for (const el of rowsWrap.querySelectorAll('.scene-anim-key')) {
        const r = el.getBoundingClientRect();
        const hit = maxX >= minX && maxY >= minY && r.right >= minX && r.left <= maxX && r.bottom >= minY && r.top <= maxY;
        const tid = el.dataset.trackId;
        const fr = Number(el.dataset.frame);
        const already = dragInfo.additive && dragInfo.initialSel.some(s => s.trackId === tid && s.frame === fr);
        el.classList.toggle('is-selected', hit || already);
        if (hit) hits.push({ trackId: tid, frame: fr });
      }
      dragInfo.hits = hits;
    }

    tracksWrap.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      timelineFocused = true;
      const target = event.target.closest('.scene-anim-key, .scene-anim-span');
      if (!target) {
        if (event.target.closest('.scene-anim-lane') || (event.target === tracksWrap && event.clientX >= scroller.getBoundingClientRect().left + 248)) {
          event.preventDefault();
          panel.focus({ preventScroll: true });
          const additive = event.shiftKey || event.ctrlKey || event.metaKey;
          if (!additive && selectedKeys.length) {
            selectedKeys = [];
            renderControls();
            for (const el of rowsWrap.querySelectorAll('.scene-anim-key.is-selected, .scene-anim-span.is-selected')) {
              el.classList.remove('is-selected');
            }
          }
          dragInfo = {
            kind: 'marquee',
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            additive,
            initialSel: [...selectedKeys],
            hits: [],
            moved: false
          };
        }
        return;
      }
      event.preventDefault();
      panel.focus({ preventScroll: true });
      const trackId = target.dataset.trackId;
      const frame = Number(target.dataset.frame);
      if (event.shiftKey || event.ctrlKey || event.metaKey) {
        if (isKeySelected(trackId, frame)) {
          selectedKeys = selectedKeys.filter(s => !(s.trackId === trackId && s.frame === frame));
        } else {
          selectedKeys.push({ trackId, frame });
        }
        renderControls();
        renderTimeline();
        return;
      }
      if (!isKeySelected(trackId, frame)) selectedKeys = [{ trackId, frame }];
      host.selectTrackId(trackId);
      renderControls();
      renderTimeline();
      if (!target.classList.contains('scene-anim-key')) return;

      dragInfo = {
        kind: 'keyDrag',
        id: event.pointerId,
        startX: event.clientX,
        items: selectedKeys.map(s => ({ trackId: s.trackId, origFrame: s.frame })),
        lastDf: 0,
        origTracks: null,
        beforeSnapshot: null,
        moved: false
      };
      try { rowsWrap.setPointerCapture(event.pointerId); } catch {}
    });

    tracksWrap.addEventListener('pointermove', event => {
      if (!dragInfo || dragInfo.id !== event.pointerId) return;
      if (dragInfo.kind === 'marquee') {
        if (!dragInfo.moved) {
          if (Math.hypot(event.clientX - dragInfo.startX, event.clientY - dragInfo.startY) < 4) return;
          dragInfo.moved = true;
          try { rowsWrap.setPointerCapture(event.pointerId); } catch {}
        }
        updateMarqueeVisual(event.clientX, event.clientY);
        return;
      }
      if (dragInfo.kind !== 'keyDrag') return;
      const rawDf = Math.round((event.clientX - dragInfo.startX) / state.zoom);
      if (!dragInfo.moved && rawDf === 0) return;
      if (!dragInfo.moved) {
        dragInfo.moved = true;
        dragInfo.beforeSnapshot = host.takeRawSnapshot();
        dragInfo.origTracks = new Map();
        for (const item of dragInfo.items) {
          if (!dragInfo.origTracks.has(item.trackId) && state.tracks[item.trackId]) {
            dragInfo.origTracks.set(item.trackId, structuredClone(state.tracks[item.trackId]));
          }
        }
      }
      const minOrig = Math.min(...dragInfo.items.map(i => i.origFrame));
      const maxOrig = Math.max(...dragInfo.items.map(i => i.origFrame));
      const df = clamp(rawDf, -minOrig, state.duration - maxOrig);
      if (df === dragInfo.lastDf) return;

      // Reject df only if any moved key collides with an unselected stationary key on the same track
      const byTrack = new Map();
      for (const item of dragInfo.items) {
        if (!byTrack.has(item.trackId)) byTrack.set(item.trackId, new Set());
        byTrack.get(item.trackId).add(item.origFrame);
      }
      for (const [tid, movedSet] of byTrack.entries()) {
        const origList = dragInfo.origTracks.get(tid) || [];
        const stationary = new Set(origList.filter(k => !movedSet.has(k.frame)).map(k => k.frame));
        for (const origF of movedSet) {
          if (stationary.has(origF + df)) return;
        }
      }

      dragInfo.lastDf = df;
      const nextSel = [];
      for (const [tid, movedSet] of byTrack.entries()) {
        const origList = dragInfo.origTracks.get(tid) || [];
        const updated = [];
        for (const k of origList) {
          if (movedSet.has(k.frame)) {
            const copy = structuredClone(k);
            copy.frame = k.frame + df;
            updated.push(copy);
            nextSel.push({ trackId: tid, frame: copy.frame });
          } else {
            updated.push(structuredClone(k));
          }
        }
        updated.sort((a, b) => a.frame - b.frame);
        state.tracks[tid] = updated;
      }
      selectedKeys = nextSel;
      applyFrame(state.currentFrame, { syncInspector: false, autosave: false });
      renderControls();
      renderTimeline();
    });

    const endKeyDrag = event => {
      if (!dragInfo || dragInfo.id !== event.pointerId) return;
      if (rowsWrap.hasPointerCapture(event.pointerId)) rowsWrap.releasePointerCapture(event.pointerId);
      if (dragInfo.kind === 'marquee') {
        marqueeEl.hidden = true;
        if (dragInfo.moved) {
          const map = new Map();
          if (dragInfo.additive) {
            for (const s of dragInfo.initialSel) map.set(`${s.trackId}@${s.frame}`, s);
          }
          for (const h of dragInfo.hits || []) map.set(`${h.trackId}@${h.frame}`, h);
          selectedKeys = [...map.values()];
          renderControls();
          renderTimeline();
        }
        dragInfo = null;
        return;
      }
      if (dragInfo.kind === 'keyDrag') {
        if (dragInfo.moved && dragInfo.beforeSnapshot) {
          host.pushRawSnapshot(dragInfo.beforeSnapshot);
          applyFrame(state.currentFrame, { syncInspector: true, autosave: true });
        }
        dragInfo = null;
        renderControls();
        renderTimeline();
      }
    };
    document.addEventListener('pointerup', endKeyDrag);
    document.addEventListener('pointercancel', endKeyDrag);

    // Keyframe right-click context menu
    rowsWrap.addEventListener('contextmenu', event => {
      const target = event.target.closest('.scene-anim-key, .scene-anim-span');
      event.preventDefault();
      event.stopPropagation();
      timelineFocused = true;
      panel.focus({ preventScroll: true });
      if (!target) return;
      const trackId = target.dataset.trackId;
      const frame = Number(target.dataset.frame);
      if (!isKeySelected(trackId, frame)) selectedKeys = [{ trackId, frame }];
      contextAnchorKey = { trackId, frame };
      renderControls();
      renderTimeline();

      const labels = {
        copy: `${t('animCopyKey')} (Ctrl+C)`,
        paste: `${t('animPasteKey')} (Ctrl+V)`,
        duplicate: t('animKeyMenuDuplicate'),
        jump: `${t('animKeyMenuJump')} (${frame})`,
        ease: t('animKeyMenuTransition'),
        delete: `${t('animDelKey')} (Del)`
      };
      for (const btn of keyMenu.querySelectorAll('[data-anim-key-cmd]')) {
        const cmd = btn.dataset.animKeyCmd;
        btn.textContent = labels[cmd] || cmd;
        if (cmd === 'paste') btn.disabled = copiedKeys.length === 0;
        else btn.disabled = selectedKeys.length === 0 && cmd !== 'paste';
      }
      if (!keyMenu.matches(':popover-open')) keyMenu.showPopover();
      keyMenu.style.left = `${Math.max(6, Math.min(event.clientX, window.innerWidth - keyMenu.offsetWidth - 6))}px`;
      keyMenu.style.top = `${Math.max(6, Math.min(event.clientY, window.innerHeight - keyMenu.offsetHeight - 6))}px`;
      keyMenu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    });

    keyMenu?.addEventListener('click', event => {
      const btn = event.target.closest('[data-anim-key-cmd]');
      if (!btn || btn.disabled) return;
      const cmd = btn.dataset.animKeyCmd;
      const menuRect = keyMenu.getBoundingClientRect();
      keyMenu.hidePopover();
      panel.focus({ preventScroll: true });
      if (cmd === 'copy') {
        copySelectedKeys();
      } else if (cmd === 'paste') {
        pasteKeysAtPlayhead();
      } else if (cmd === 'duplicate') {
        if (!selectedKeys.length) return;
        const minFrame = Math.min(...selectedKeys.map(s => s.frame));
        const items = selectedKeys.map(s => {
          const kf = findKey(s.trackId, s.frame);
          return kf ? { trackId: s.trackId, offset: kf.frame - minFrame, ease: kf.ease, arcHeight: kf.arcHeight, values: structuredClone(kf.values) } : null;
        }).filter(Boolean);
        const maxBase = MAX_DURATION - Math.max(...items.map(item => item.offset));
        for (let base = minFrame + 1; base <= maxBase; base++) {
          if (items.some(item => findKey(item.trackId, base + item.offset))) continue;
          pasteKeysAtPlayhead(items, base);
          break;
        }
      } else if (cmd === 'jump' && contextAnchorKey) {
        pause();
        applyFrame(contextAnchorKey.frame, { syncInspector: true, autosave: true });
        renderControls();
      } else if (cmd === 'ease') {
        openEaseMenuAnchored(menuRect);
        easeMenu.showPopover?.();
      } else if (cmd === 'delete') {
        deleteSelectedKeys();
      }
    });

    // Resize handle along top edge of bottom panel
    let splitDrag = null;
    splitter.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      splitDrag = { id: event.pointerId, startY: event.clientY, startHeight: state.height };
      splitter.classList.add('is-dragging');
      try { splitter.setPointerCapture(event.pointerId); } catch {}
    });
    splitter.addEventListener('pointermove', event => {
      if (!splitDrag || splitDrag.id !== event.pointerId) return;
      const maxH = Math.max(MIN_HEIGHT, Math.round(window.innerHeight * 0.56));
      state.height = clamp(Math.round(splitDrag.startHeight + (splitDrag.startY - event.clientY)), MIN_HEIGHT, maxH);
      panel.style.setProperty('--scene-anim-height', `${state.height}px`);
    });
    const endSplitDrag = event => {
      if (!splitDrag || splitDrag.id !== event.pointerId) return;
      if (splitter.hasPointerCapture(event.pointerId)) splitter.releasePointerCapture(event.pointerId);
      splitter.classList.remove('is-dragging');
      splitDrag = null;
      host.scheduleAutosave();
    };
    splitter.addEventListener('pointerup', endSplitDrag);
    splitter.addEventListener('pointercancel', endSplitDrag);
    splitter.addEventListener('dblclick', () => {
      state.height = DEFAULT_HEIGHT;
      panel.style.setProperty('--scene-anim-height', `${DEFAULT_HEIGHT}px`);
      host.scheduleAutosave();
    });

    return {
      isOpen: () => state.open,
      isPlaying: () => playing,
      isAutoKeyEnabled: () => state.autoKey,
      hasFocus: () => timelineFocused,
      clearFocus: () => { timelineFocused = false; },
      hasSelectedKeys: () => selectedKeys.length > 0,
      hasCopiedKeys: () => copiedKeys.length > 0,
      getFps: () => state.fps,
      getDuration: () => state.duration,
      getTrackIds: () => Object.keys(state.tracks),
      getCurrentFrame: () => state.currentFrame,
      copySelectedKeys,
      pasteKeysAtPlayhead,
      evalFrameForExport: frame => {
        applyFrame(frame, { syncInspector: false, autosave: false, playingTick: false });
      },
      hasKeyframes,
      setOpen,
      play,
      pause,
      togglePlay,
      stepFrame: delta => {
        pause();
        applyFrame(clamp(Math.round(state.currentFrame) + delta, 0, state.duration), { syncInspector: true, autosave: true });
        renderControls();
      },
      insertKeyForSelection: () => {
        if (insertKeyForTrackIds(host.getSelectedTrackIds(), Math.round(state.currentFrame))) {
          renderControls();
          renderTimeline();
          host.setStatus('animKeySaved', Math.round(state.currentFrame));
          return true;
        }
        return false;
      },
      deleteSelectedKeys,
      autoKeyDiff,
      exportState,
      importState,
      reset,
      refreshUI: () => {
        renderControls();
        renderTimeline();
      },
      localize: () => {
        renderControls();
        renderTimeline();
      }
    };
  }

  function upsertKey(state, trackId, frame, values, ease, arcHeight) {
    const f = clamp(Math.round(frame), 0, MAX_DURATION);
    if (f > state.duration) state.duration = f;
    const list = (state.tracks[trackId] ||= []);
    const existing = list.find(k => k.frame === f);
    if (existing) {
      existing.values = structuredClone(values);
      if (ease && EASINGS[ease]) {
        existing.ease = ease;
        delete existing.arcHeight;
      }
      if (arcHeight != null) existing.arcHeight = arcHeight;
    } else {
      list.push({ frame: f, ease: EASINGS[ease] ? ease : DEFAULT_EASE, values: structuredClone(values),
        ...(arcHeight != null ? { arcHeight } : {}) });
      list.sort((a, b) => a.frame - b.frame);
    }
  }

  window.BurnStudioSceneAnimator = {
    upsertKey, evaluateTrack, MAX_DURATION, MIN_DURATION,
    create,
    EASINGS,
    curvePath
  };
})();
