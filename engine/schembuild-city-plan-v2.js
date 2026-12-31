// Strict CityPlanV2 schema validator, requirement extractor, 2D masterplan compiler,
// command compatibility normalizer, duplicate silhouette checker, and ready-map validator.
// Pure bounded data only: never executes JS, Python, or OS commands.
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 2;
  const GENERATOR_VERSION = '2.2.0';
  const CATALOG_VERSION = '1.20.1';
  const TYPE_V2 = 'burnstudio-city-v2';

  const THEMES = ['alpine', 'royal', 'sakura', 'desert', 'gothic', 'modern', 'brick', 'medieval', 'coastal', 'japanese'];
  const SEASONS = ['summer', 'autumn', 'winter', 'spring'];
  const TERRAIN_KINDS = ['ridge', 'valley', 'plateau', 'terrace', 'slope', 'hill', 'basin', 'gorge', 'cliff', 'sea', 'coast', 'cave'];
  const HYDRO_KINDS = ['river', 'stream', 'pond', 'lake', 'sea', 'waterfall', 'basin', 'fountain', 'canal'];
  const ROUTE_KINDS = ['road', 'path', 'bridge', 'suspension_bridge', 'stairs', 'boulevard', 'rail', 'dock', 'pier'];
  const ARCHETYPES = [
    'gate_torii',
    'torii',
    'pagoda',
    'house',
    'hall',
    'tower',
    'market',
    'portal',
    'castle',
    'keep',
    'station',
    'skyscraper',
    'dock',
    'pavilion',
    'garden',
    'shrine',
    'fountain',
    'park',
    'library',
    'custom'
  ];
  const ROOF_TYPES = ['gable', 'hip', 'curved', 'pagoda', 'spire', 'dome', 'flat', 'shed', 'mansard', 'gambrel', 'cross_gable', 'none'];
  const DECO_KINDS = [
    'lantern_route',
    'grove',
    'maple_grove',
    'bamboo',
    'garden',
    'rock_garden',
    'plaza',
    'stalls',
    'banners',
    'boats',
    'rail_track',
    'empty_zone',
    'meadow',
    'trees'
  ];

  const LIMITS = {
    minSize: 96,
    maxSize: 1024,
    maxDepth: 10,
    maxArray: 1200,
    maxEdits: 100000,
    maxPatches: 256,
    maxTerrain: 64,
    maxHydro: 32,
    maxDistricts: 64,
    maxParcels: 400,
    maxRoutes: 128,
    maxBuildings: 400,
    maxDecoration: 128,
    maxLocks: 128,
    maxLandmarks: 64,
    maxSightlines: 32,
    maxStepsPerBuilding: 180,
    maxTotalSteps: 2400,
    maxJsonBytes: 8 * 1024 * 1024
  };

  function hashSeed(baseSeed, id) {
    let h = (baseSeed | 0) ^ 0x811c9dc5;
    const s = String(id || 'default');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0) & 0x7fffffff;
  }

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }
  function isInt(v) {
    return Number.isInteger(v);
  }
  function isXZ(p, r) {
    return Array.isArray(p) && p.length === 2 && isFiniteNum(p[0]) && isFiniteNum(p[1]) && Math.abs(p[0]) <= r + 4 && Math.abs(p[1]) <= r + 4;
  }
  function isIdStr(s) {
    return typeof s === 'string' && s.length > 0 && s.length <= 64 && /^[a-zA-Z0-9_.:-]+$/.test(s);
  }

  function checkDepth(val, depth = 0, path = '$', errors = []) {
    if (depth > LIMITS.maxDepth) {
      errors.push({ path, reason: 'Maximum nesting depth exceeded', allowed: '<= ' + LIMITS.maxDepth });
      return false;
    }
    if (val && typeof val === 'object') {
      if (Array.isArray(val)) {
        if (val.length > LIMITS.maxEdits) {
          errors.push({ path, reason: 'Array exceeds hard cap', allowed: '<= ' + LIMITS.maxEdits });
          return false;
        }
        for (let i = 0; i < Math.min(val.length, 200); i++) {
          if (!checkDepth(val[i], depth + 1, path + '[' + i + ']', errors)) return false;
        }
      } else {
        for (const k of Object.keys(val)) {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
            errors.push({ path: path + '.' + k, reason: 'Forbidden property name', allowed: 'plain data keys' });
            return false;
          }
          if (!checkDepth(val[k], depth + 1, path + '.' + k, errors)) return false;
        }
      }
    }
    return true;
  }

  function validatePlan(raw) {
    const errors = [];
    const warnings = [];
    const err = (path, reason, allowed) => errors.push({ path, reason, allowed });

    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      err('$', 'Plan must be a JSON object', 'CityPlanV2 object');
      return { ok: false, errors, warnings, plan: null };
    }
    if (!checkDepth(raw, 0, '$', errors)) {
      return { ok: false, errors, warnings, plan: null };
    }
    let approxLen = 0;
    try {
      approxLen = JSON.stringify(raw).length;
    } catch {
      err('$', 'Plan is not JSON-serializable', 'finite JSON data');
      return { ok: false, errors, warnings, plan: null };
    }
    if (approxLen > LIMITS.maxJsonBytes) {
      err('$', 'Plan exceeds maximum size', '<= ' + LIMITS.maxJsonBytes + ' bytes');
      return { ok: false, errors, warnings, plan: null };
    }

    const metaIn = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
    const siteIn = raw.site && typeof raw.site === 'object' ? raw.site : {};
    const rulesIn = raw.rules && typeof raw.rules === 'object' ? raw.rules : {};

    const normEnum = (val, map, allowed, fallback) => {
      const k = String(val ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (allowed.includes(k)) return k;
      if (map && Object.hasOwn(map, k)) return map[k];
      return fallback;
    };
    const snapRot = (v) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return 0;
      return ((Math.round(n / 90) * 90) % 360 + 360) % 360;
    };
    const toXZ = (pt) => {
      if (Array.isArray(pt) && pt.length >= 2 && isFiniteNum(Number(pt[0])) && isFiniteNum(Number(pt[1]))) {
        return [Number(pt[0]), Number(pt[1])];
      }
      if (pt && typeof pt === 'object' && isFiniteNum(Number(pt.x)) && isFiniteNum(Number(pt.z))) {
        return [Number(pt.x), Number(pt.z)];
      }
      return null;
    };
    const THEME_MAP = { autumn: 'japanese', zen: 'japanese', edo: 'japanese', kyoto: 'japanese', asian: 'japanese', eastern: 'japanese', torii: 'japanese', nordic: 'alpine', mountain: 'alpine', harbor: 'medieval', port: 'medieval', village: 'medieval', futuristic: 'modern', contemporary: 'modern' };
    const TERRAIN_MAP = { mountain: 'hill', peak: 'hill', knoll: 'hill', mound: 'hill', canyon: 'gorge', ravine: 'gorge', riverbank: 'slope', plain: 'plateau', flat: 'plateau', island: 'hill', shore: 'coast' };
    const HYDRO_MAP = { brook: 'stream', creek: 'stream', ocean: 'sea', bay: 'sea', harbor: 'sea', koi_pond: 'pond', pool: 'pond', channel: 'canal', moat: 'canal', waterfall_basin: 'basin', lake_pond: 'pond' };
    const ROUTE_MAP = { footbridge: 'bridge', arched_bridge: 'bridge', wood_bridge: 'bridge', wooden_bridge: 'bridge', stone_bridge: 'bridge', rope_bridge: 'suspension_bridge', trail: 'path', walkway: 'path', stone_path: 'path', alley: 'path', street: 'road', avenue: 'road', main_road: 'road', stair: 'stairs', stairway: 'stairs', steps: 'stairs', railway: 'rail', bridge_path: 'bridge' };
    const ARCH_MAP = { statue: 'custom', sculpture: 'custom', monument: 'custom', highrise: 'skyscraper', office: 'skyscraper', torii_gate: 'gate_torii', red_torii: 'gate_torii', gate: 'gate_torii', market_stall: 'market', market_stalls: 'market', bazaar: 'market', stalls: 'market', shop: 'market', nether_portal: 'portal', portal_shrine: 'portal', tea_house: 'house', teahouse: 'house', cottage: 'house', inn: 'house', dojo: 'house', mansion: 'house', villa: 'house', home: 'house', dwelling: 'house', residence: 'house', japanese_garden: 'garden', zen_garden: 'garden', sakura_garden: 'garden', maple_garden: 'garden', temple: 'pagoda', fortress: 'castle', citadel: 'castle', pier: 'dock', watchtower: 'tower', gazebo: 'pavilion' };
    const ROOF_MAP = { hipped: 'hip', gabled: 'gable', japanese: 'curved', irimoya: 'curved', pagoda_roof: 'curved', swept: 'curved', upturned: 'curved', peaked: 'spire', flat_roof: 'flat', pitched: 'gable', curved_gable: 'curved' };
    const DECO_MAP = { grass: 'meadow', flowers: 'meadow', wildflowers: 'meadow', bushes: 'meadow', maple_trees: 'maple_grove', maples: 'maple_grove', autumn_trees: 'maple_grove', forest: 'grove', sakura_grove: 'grove', cherry_grove: 'grove', woods: 'grove', lanterns: 'lantern_route', lantern_path: 'lantern_route', toro: 'lantern_route', zen_garden: 'rock_garden', moss_garden: 'rock_garden', square: 'plaza', courtyard: 'plaza', bamboo_grove: 'bamboo', tree: 'trees', foliage: 'grove' };

    const rawSize = Number(siteIn.size ?? raw.size ?? 256);
    const size = Number.isFinite(rawSize) ? Math.round(rawSize) : 256;
    if (!isInt(size) || size < LIMITS.minSize || size > LIMITS.maxSize) {
      err('site.size', 'Invalid map size: ' + siteIn.size, LIMITS.minSize + '..' + LIMITS.maxSize);
    }
    const r = Math.floor((Number.isInteger(size) ? size : 256) / 2);
    const seedRaw = Number(metaIn.seed ?? raw.seed ?? 42);
    const seed = Number.isSafeInteger(Math.round(seedRaw)) ? Math.round(seedRaw) : 42;

    const theme = normEnum(metaIn.theme || raw.theme || 'alpine', THEME_MAP, THEMES, null);
    if (!theme) err('meta.theme', 'Unknown theme: ' + (metaIn.theme || raw.theme), THEMES.join(', '));
    const season = normEnum(metaIn.season || raw.season || 'summer', { fall: 'autumn', snowy: 'winter', blossom: 'spring' }, SEASONS, 'summer');

    const minY = isInt(siteIn.minY) ? siteIn.minY : -32;
    const maxY = isInt(siteIn.maxY) ? siteIn.maxY : 160;
    if (minY < -64 || maxY > 320 || maxY - minY < 16) err('site.minY/maxY', 'Invalid height range', 'minY >= -64, maxY <= 320');

    const origin =
      Array.isArray(siteIn.origin) && siteIn.origin.length === 3 && siteIn.origin.every(isInt)
        ? siteIn.origin
        : [-r, minY, -r];

    const meta = {
      id: isIdStr(metaIn.id) ? metaIn.id : 'city-' + hashSeed(seed, metaIn.name || theme),
      name: String(metaIn.name || raw.name || 'City').slice(0, 100),
      description: String(metaIn.description || '').slice(0, 1000),
      schemaVersion: SCHEMA_VERSION,
      generatorVersion: ['2.0.1','2.1.0'].includes(metaIn.generatorVersion) ? metaIn.generatorVersion : GENERATOR_VERSION,
      catalogVersion: CATALOG_VERSION,
      seed,
      theme: THEMES.includes(theme) ? theme : 'alpine',
      season: SEASONS.includes(season) ? season : 'summer',
      baseY: isInt(metaIn.baseY) ? metaIn.baseY : 0
    };

    const site = { size, origin, minY, maxY, r };
    const rules = {
      autoFill: typeof rulesIn.autoFill === 'boolean' ? rulesIn.autoFill : false,
      greenery: ['off','sparse','lush'].includes(rulesIn.greenery) ? rulesIn.greenery : 'auto',
      strict: typeof rulesIn.strict === 'boolean' ? rulesIn.strict : true,
      preserve: Array.isArray(rulesIn.preserve) ? rulesIn.preserve.filter(isIdStr).slice(0, 128) : [],
      forbid: Array.isArray(rulesIn.forbid) ? rulesIn.forbid.map((s) => String(s).toLowerCase()).slice(0, 64) : [],
      density: isFiniteNum(rulesIn.density) ? Math.max(0, Math.min(2, rulesIn.density)) : 1,
      walls: typeof rulesIn.walls === 'boolean' ? rulesIn.walls : false,
      river: typeof rulesIn.river === 'boolean' ? rulesIn.river : false,
      sketch: typeof rulesIn.sketch === 'string' && (!rulesIn.sketch || /^[0-7]{4096}$/.test(rulesIn.sketch)) ? rulesIn.sketch : ''
    };
    if (rulesIn.sketch && rules.sketch === '' && !/^[0-7]{4096}$/.test(rulesIn.sketch)) {
      err('rules.sketch', 'Sketch must be 4096 digits 0..7', '4096-char string');
    }

    // Spawn
    let spawn = null;
    if (raw.spawn !== undefined && raw.spawn !== null) {
      if (typeof raw.spawn !== 'object' || !isXZ(raw.spawn.xz, r)) {
        err('spawn.xz', 'Invalid spawn XZ coordinates', '[x, z] within map bounds');
      } else {
        spawn = {
          id: isIdStr(raw.spawn.id) ? raw.spawn.id : 'arrival',
          xz: [Math.round(raw.spawn.xz[0]), Math.round(raw.spawn.xz[1])],
          y: isInt(raw.spawn.y) ? raw.spawn.y : null,
          lookAt: raw.spawn.lookAt || null,
          yaw: isFiniteNum(raw.spawn.yaw) ? raw.spawn.yaw : null,
          eyeHeight: isFiniteNum(raw.spawn.eyeHeight) ? raw.spawn.eyeHeight : 1.62
        };
      }
    }

    // Helper for array validation
    const checkList = (arr, name, max, fn) => {
      if (arr === undefined || arr === null) return [];
      if (!Array.isArray(arr)) {
        err(name, name + ' must be an array', 'array');
        return [];
      }
      if (arr.length > max) {
        err(name, 'Too many items in ' + name + ': ' + arr.length, '<= ' + max);
        return [];
      }
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const res = fn(arr[i], name + '[' + i + ']', i);
        if (res) out.push(res);
      }
      return out;
    };

    const seenIds = new Set();
    const claimId = (id, fallback, path) => {
      const val = isIdStr(id) ? id : fallback;
      if (seenIds.has(val)) warnings.push({ path, code: 'DUPLICATE_ID', message: 'Duplicate id ' + val });
      seenIds.add(val);
      return val;
    };

    // Terrain
    const terrain = checkList(raw.terrain, 'terrain', LIMITS.maxTerrain, (t, p, i) => {
      if (!t || typeof t !== 'object') return err(p, 'Must be object', 'terrain item');
      const kind = normEnum(t.kind, TERRAIN_MAP, TERRAIN_KINDS, null);
      if (!kind) return err(p + '.kind', 'Unknown terrain kind: ' + t.kind, TERRAIN_KINDS.join(', '));
      const ptsRaw = Array.isArray(t.xz)
        ? toXZ(t.xz) && !Array.isArray(t.xz[0])
          ? [toXZ(t.xz)]
          : t.xz.map(toXZ)
        : toXZ(t.xz)
          ? [toXZ(t.xz)]
          : null;
      const pts = ptsRaw ? ptsRaw.filter((q) => q && isXZ(q, r)) : null;
      if (!pts || !pts.length) {
        return err(p + '.xz', 'Invalid terrain coordinates', '[[x,z], ...] or [x,z]');
      }
      return {
        id: claimId(t.id, 'terrain_' + i, p),
        kind,
        xz: pts.map(([x, z]) => [Math.round(x), Math.round(z)]),
        rise: isFiniteNum(t.rise) ? Math.max(-28, Math.min(80, t.rise)) : isFiniteNum(t.elevation) ? Math.max(-28, Math.min(80, t.elevation)) : 0,
        width: isFiniteNum(t.width) ? Math.max(4, Math.min(size, t.width)) : 28,
        falloff: isFiniteNum(t.falloff) ? Math.max(2, Math.min(size, t.falloff)) : 24,
        stepHeight: isInt(t.stepHeight) ? Math.max(1, Math.min(12, t.stepHeight)) : undefined,
        slope: Array.isArray(t.slope) && t.slope.length === 2 ? t.slope : undefined,
        material: typeof t.material === 'string' ? t.material : undefined
      };
    });

    // Hydrology
    const hydrology = checkList(raw.hydrology, 'hydrology', LIMITS.maxHydro, (h, p, i) => {
      if (!h || typeof h !== 'object') return err(p, 'Must be object', 'hydrology item');
      const kind = normEnum(h.kind, HYDRO_MAP, HYDRO_KINDS, null);
      if (!kind) return err(p + '.kind', 'Unknown hydrology kind: ' + h.kind, HYDRO_KINDS.join(', '));
      const ptsRaw = Array.isArray(h.xz)
        ? toXZ(h.xz) && !Array.isArray(h.xz[0])
          ? [toXZ(h.xz)]
          : h.xz.map(toXZ)
        : toXZ(h.xz)
          ? [toXZ(h.xz)]
          : null;
      const pts = ptsRaw ? ptsRaw.filter((q) => q && isXZ(q, r)) : null;
      if (!pts || !pts.length) {
        return err(p + '.xz', 'Invalid hydrology coordinates', '[[x,z], ...] or [x,z]');
      }
      return {
        id: claimId(h.id, 'water_' + i, p),
        kind,
        xz: pts.map(([x, z]) => [Math.round(x), Math.round(z)]),
        width: isFiniteNum(h.width) ? Math.max(2, Math.min(size, h.width)) : kind === 'pond' ? 14 : 8,
        depth: isFiniteNum(h.depth) ? Math.max(1, Math.min(16, Math.round(h.depth))) : 3,
        waterY: isInt(h.waterY) ? Math.max(-24, Math.min(100, h.waterY)) : null,
        bankMaterial: typeof h.bankMaterial === 'string' ? h.bankMaterial : null,
        bedMaterial: typeof h.bedMaterial === 'string' ? h.bedMaterial : null,
        allowFall: !!h.allowFall,
        catchBasin: !!h.catchBasin
      };
    });

    // Districts
    const districts = checkList(raw.districts, 'districts', LIMITS.maxDistricts, (d, p, i) => {
      if (!d || typeof d !== 'object') return err(p, 'Must be object', 'district object');
      if (!Array.isArray(d.xz) || d.xz.length < 3 || !d.xz.every((q) => isXZ(q, r))) {
        return err(p + '.xz', 'District needs >= 3 polygon vertices', '[[x,z], ...]');
      }
      return {
        id: claimId(d.id, 'district_' + i, p),
        role: String(d.role || 'residential').slice(0, 40),
        theme: d.theme && THEMES.includes(d.theme) ? d.theme : meta.theme,
        xz: d.xz.map(([x, z]) => [Math.round(x), Math.round(z)]),
        orientation: isFiniteNum(d.orientation) ? d.orientation : 0,
        density: isFiniteNum(d.density) ? Math.max(0, Math.min(2, d.density)) : 1,
        autoFill: typeof d.autoFill === 'boolean' ? d.autoFill : rules.autoFill,
        courtyard: !!d.courtyard,
        margin: isInt(d.margin) ? Math.max(0, Math.min(16, d.margin)) : 2
      };
    });

    // Parcels
    const parcels = checkList(raw.parcels, 'parcels', LIMITS.maxParcels, (q, p, i) => {
      if (!q || typeof q !== 'object') return err(p, 'Must be object', 'parcel object');
      if (!isXZ(q.xz, r)) return err(p + '.xz', 'Invalid parcel center', '[x, z]');
      const w = isInt(q.w || q.size?.[0]) ? q.w || q.size[0] : 13;
      const d = isInt(q.d || q.size?.[1]) ? q.d || q.size[1] : 11;
      if (w < 3 || w > 96 || d < 3 || d > 96) return err(p + '.size', 'Parcel size out of range', '3..96');
      return {
        id: claimId(q.id, 'parcel_' + i, p),
        district: isIdStr(q.district) ? q.district : null,
        xz: [Math.round(q.xz[0]), Math.round(q.xz[1])],
        w,
        d,
        rot: [0, 90, 180, 270].includes(q.rot) ? q.rot : 0,
        keepEmpty: !!q.keepEmpty,
        setback: isInt(q.setback) ? Math.max(0, Math.min(12, q.setback)) : 1,
        elevation: isInt(q.elevation) ? q.elevation : null,
        building: isIdStr(q.building) ? q.building : null
      };
    });

    // Landmarks
    const landmarks = checkList(raw.landmarks, 'landmarks', LIMITS.maxLandmarks, (l, p, i) => {
      if (!l || typeof l !== 'object') return err(p, 'Must be object', 'landmark object');
      if (!isXZ(l.xz, r)) return err(p + '.xz', 'Invalid landmark coordinates', '[x, z]');
      return {
        id: claimId(l.id, 'landmark_' + i, p),
        kind: ARCHETYPES.includes(l.kind) ? l.kind : 'custom',
        xz: [Math.round(l.xz[0]), Math.round(l.xz[1])],
        radius: isInt(l.radius) ? Math.max(2, Math.min(48, l.radius)) : 10,
        rot: [0, 90, 180, 270].includes(l.rot) ? l.rot : 0,
        theme: l.theme && THEMES.includes(l.theme) ? l.theme : meta.theme,
        priority: isInt(l.priority) ? l.priority : 1,
        label: typeof l.label === 'string' ? l.label.slice(0, 64) : undefined
      };
    });

    // Buildings & modules
    let totalSteps = 0;
    const buildings = checkList(raw.buildings || raw.modules, 'buildings', LIMITS.maxBuildings, (b, p, i) => {
      if (!b || typeof b !== 'object') return err(p, 'Must be object', 'building object');
      const arch = normEnum(b.archetype || b.kind || 'house', ARCH_MAP, ARCHETYPES, null);
      if (!arch) return err(p + '.archetype', 'Unknown archetype: ' + (b.archetype || b.kind), ARCHETYPES.join(', '));
      const xzCand = b.xz !== undefined && b.xz !== null ? toXZ(b.xz) : null;
      const xz = xzCand ? (isXZ(xzCand, r) ? [Math.round(xzCand[0]), Math.round(xzCand[1])] : null) : null;
      if (b.xz !== undefined && b.xz !== null && !xz) return err(p + '.xz', 'Invalid building coordinates', '[x, z]');
      const wRaw = Number(b.w ?? b.width ?? b.size?.[0] ?? 11);
      const dRaw = Number(b.d ?? b.depth ?? b.size?.[2] ?? b.size?.[1] ?? 9);
      const w = Number.isFinite(wRaw) ? Math.max(3, Math.min(65, Math.round(wRaw))) : 11;
      const d = Number.isFinite(dRaw) ? Math.max(3, Math.min(65, Math.round(dRaw))) : 9;
      let steps = null;
      if (b.steps !== undefined && b.steps !== null) {
        if (!Array.isArray(b.steps) || b.steps.length > LIMITS.maxStepsPerBuilding) {
          return err(p + '.steps', 'Invalid steps array', '1..' + LIMITS.maxStepsPerBuilding + ' strings');
        }
        totalSteps += b.steps.length;
        if (totalSteps > LIMITS.maxTotalSteps) {
          return err(p + '.steps', 'Total building steps budget exceeded', '<= ' + LIMITS.maxTotalSteps);
        }
        steps = b.steps.map((s) => String(s).trim()).filter(Boolean);
      }
      const id = claimId(b.id, 'bld_' + i, p);
      return {
        id,
        parcel: isIdStr(b.parcel) ? b.parcel : null,
        role: String(b.role || arch).slice(0, 40),
        archetype: arch === 'torii' ? 'gate_torii' : arch,
        xz,
        y: isInt(b.y) ? b.y : null,
        w,
        d,
        floors: isFiniteNum(Number(b.floors)) ? Math.max(1, Math.min(24, Math.round(Number(b.floors)))) : arch === 'pagoda' ? 5 : arch === 'skyscraper' ? 10 : 2,
        floorHeight: isFiniteNum(Number(b.floorHeight)) ? Math.max(3, Math.min(8, Math.round(Number(b.floorHeight)))) : 5,
        rot: snapRot(b.rot),
        mirror: !!b.mirror,
        theme: b.theme ? normEnum(b.theme, THEME_MAP, THEMES, meta.theme) : meta.theme,
        footprint: typeof b.footprint === 'string' ? b.footprint :
          meta.generatorVersion !== '2.0.1' && arch === 'house' && Math.min(w,d) >= 13
            ? ['rect','L','T','rect','U'][hashSeed(seed,id)%5] : 'rect',
        pitch: ['low','regular','steep'].includes(b.pitch) ? b.pitch : null,
        roof: b.roof ? normEnum(b.roof, ROOF_MAP, ROOF_TYPES, null) : null,
        entrance: b.entrance && typeof b.entrance === 'object' ? b.entrance : null,
        materials: b.materials && typeof b.materials === 'object' ? b.materials : null,
        facade: b.facade && typeof b.facade === 'object' ? b.facade : null,
        interior: b.interior !== false,
        steps,
        brief: typeof b.brief === 'string' ? b.brief.slice(0, 500) : undefined,
        blocks: Array.isArray(b.blocks) && b.blocks.length <= 24000 ? b.blocks : undefined,
        seed: isInt(b.seed) ? b.seed : hashSeed(seed, id)
      };
    });

    // Routes
    const routes = checkList(raw.routes, 'routes', LIMITS.maxRoutes, (rt, p, i) => {
      if (!rt || typeof rt !== 'object') return err(p, 'Must be object', 'route object');
      const kind = normEnum(rt.kind || 'path', ROUTE_MAP, ROUTE_KINDS, 'path');
      const via = Array.isArray(rt.via) ? rt.via.slice(0, 32) : [];
      const xz = Array.isArray(rt.xz) ? rt.xz.map(toXZ).filter((q) => q && isXZ(q, r)).map(([x, z]) => [Math.round(x), Math.round(z)]) : [];
      if (!via.length && xz.length < 2) return err(p, 'Route requires via nodes or >= 2 xz points', 'via or xz');
      return {
        id: claimId(rt.id, 'route_' + i, p),
        kind,
        via,
        xz,
        width: isFiniteNum(Number(rt.width)) ? Math.max(1, Math.min(15, Math.round(Number(rt.width)))) : kind === 'boulevard' ? 9 : kind === 'road' ? 5 : 3,
        material: typeof rt.material === 'string' ? rt.material : null,
        railMaterial: typeof rt.railMaterial === 'string' ? rt.railMaterial : null,
        crosses: typeof rt.crosses === 'string' ? rt.crosses : null,
        avoid: Array.isArray(rt.avoid) ? rt.avoid.filter(isIdStr) : [],
        maxSlope: isFiniteNum(rt.maxSlope) ? Math.max(0.25, Math.min(4, rt.maxSlope)) : 1,
        clearance: isInt(rt.clearance) ? Math.max(2, Math.min(16, rt.clearance)) : 4,
        elevated: !!rt.elevated,
        rise: isFiniteNum(Number(rt.rise)) ? Math.max(0, Math.min(12, Math.round(Number(rt.rise)))) : 3
      };
    });

    // Sightlines
    const sightlines = checkList(raw.sightlines, 'sightlines', LIMITS.maxSightlines, (s, p, i) => {
      if (!s || typeof s !== 'object') return err(p, 'Must be object', 'sightline object');
      return {
        id: isIdStr(s.id) ? s.id : 'sight_' + i,
        from: s.from || (spawn ? spawn.id : 'arrival'),
        to: s.to || null,
        minClearance: isFiniteNum(s.minClearance) ? s.minClearance : 1,
        required: s.required !== false
      };
    });

    // Decoration
    const decoration = checkList(raw.decoration, 'decoration', LIMITS.maxDecoration, (dc, p, i) => {
      if (!dc || typeof dc !== 'object') return err(p, 'Must be object', 'decoration object');
      const kind = normEnum(dc.kind, DECO_MAP, DECO_KINDS, null);
      if (!kind) return err(p + '.kind', 'Unknown decoration kind: ' + dc.kind, DECO_KINDS.join(', '));
      const points = dc.xz?.length ? (Array.isArray(dc.xz[0]) ? dc.xz : [dc.xz]) : [];
      if (points.length > 128 || points.some(pt=>!isXZ(pt,r)))
        return err(p+'.xz','Invalid decoration centers','up to 128 map coordinates');
      return {
        id: claimId(dc.id, 'deco_' + i, p),
        kind,
        xz: points.length ? points.map(([x,z])=>[Math.round(x),Math.round(z)]) : undefined,
        route: isIdStr(dc.route) ? dc.route : undefined,
        radius: isFiniteNum(dc.radius) ? Math.max(2, Math.min(r, Math.round(dc.radius))) : 18,
        density: isFiniteNum(dc.density) ? Math.max(0, Math.min(1, dc.density)) : 0.45,
        spacing: isInt(dc.spacing) ? Math.max(2, Math.min(48, dc.spacing)) : 10,
        species: Array.isArray(dc.species) ? dc.species.slice(0, 8) : undefined,
        avoid: Array.isArray(dc.avoid) ? dc.avoid : undefined
      };
    });

    // Locks
    const locks = checkList(raw.locks, 'locks', LIMITS.maxLocks, (lk, p, i) => {
      if (!lk || typeof lk !== 'object') return err(p, 'Must be object', 'lock object');
      return {
        id: isIdStr(lk.id) ? lk.id : 'lock_' + i,
        targetId: isIdStr(lk.targetId) ? lk.targetId : null,
        min: Array.isArray(lk.min) && lk.min.length === 3 && lk.min.every(isInt) ? lk.min : null,
        max: Array.isArray(lk.max) && lk.max.length === 3 && lk.max.every(isInt) ? lk.max : null,
        reason: typeof lk.reason === 'string' ? lk.reason.slice(0, 120) : 'user'
      };
    });

    // Patches & edits
    const patches = checkList(raw.patches, 'patches', LIMITS.maxPatches, (pt, p, i) => {
      if (!pt || typeof pt !== 'object') return err(p, 'Must be object', 'patch object');
      if (pt.op === 'replace' && (!pt.materials || !Object.keys(pt.materials).length)) return err(p+'.materials','Missing replacement map','block ID map');
      if (pt.op !== 'replace' && !THEMES.includes(pt.theme)) return err(p+'.theme','Missing or unknown patch theme',THEMES.join(', '));
      if (!['restyle','roof','replace'].includes(pt.op)) return err(p+'.op','Unsupported patch operation','restyle, roof, replace');
      const box = [pt.min,pt.max].every(a => Array.isArray(a) && a.length === 3 && a.every(isInt));
      if (box ? pt.min.some((n,k)=>n>pt.max[k]) : !(isInt(pt.x) && isInt(pt.z)))
        return err(p,'Missing or inverted patch bounds','min/max or x,z');
      return {
        id: isIdStr(pt.id) ? pt.id : 'patch_' + i,
        op: ['restyle', 'roof', 'replace', 'add', 'remove', 'detail'].includes(pt.op) ? pt.op : 'restyle',
        district: isIdStr(pt.district) ? pt.district : null,
        targetId: isIdStr(pt.targetId) ? pt.targetId : null,
        min: Array.isArray(pt.min) && pt.min.length === 3 && pt.min.every(isInt) ? pt.min : null,
        max: Array.isArray(pt.max) && pt.max.length === 3 && pt.max.every(isInt) ? pt.max : null,
        x: isInt(pt.x) ? pt.x : undefined,
        z: isInt(pt.z) ? pt.z : undefined,
        w: isInt(pt.w) ? pt.w : undefined,
        d: isInt(pt.d) ? pt.d : undefined,
        theme: pt.theme && THEMES.includes(pt.theme) ? pt.theme : undefined,
        materials: pt.materials && typeof pt.materials === 'object' ? pt.materials : undefined,
        roof: pt.roof && ROOF_TYPES.includes(pt.roof) ? pt.roof : undefined,
        preserveManual: pt.preserveManual !== false
      };
    });

    const edits = [];
    if (raw.edits !== undefined) {
      if (!Array.isArray(raw.edits) || raw.edits.length > LIMITS.maxEdits) {
        err('edits', 'Invalid edits array', 'array <= ' + LIMITS.maxEdits);
      } else {
        for (let i = 0; i < raw.edits.length; i++) {
          const e = raw.edits[i];
          if (!Array.isArray(e) || e.length < 4 || !isInt(e[0]) || !isInt(e[1]) || !isInt(e[2]) || typeof e[3] !== 'string') {
            err('edits[' + i + ']', 'Invalid manual edit tuple', '[x, y, z, blockId, rot?, half?, props?]');
            if (errors.length > 32) break;
            continue;
          }
          if (Math.abs(e[0]) > r || Math.abs(e[2]) > r || e[1] < minY || e[1] >= maxY) {
            err('edits[' + i + ']', 'Edit outside site bounds', 'within site bounds');
            continue;
          }
          edits.push(e);
        }
      }
    }

    // Check cross-references (unknown IDs in spawn.lookAt / sightlines)
    const nodeIds = new Set([
      ...landmarks.map((l) => l.id),
      ...buildings.map((b) => b.id),
      ...parcels.map((q) => q.id),
      ...districts.map((d) => d.id),
      ...hydrology.map((h) => h.id)
    ]);
    if (spawn) nodeIds.add(spawn.id);
    if (spawn?.lookAt && typeof spawn.lookAt === 'string' && !nodeIds.has(spawn.lookAt)) {
      warnings.push({ path: 'spawn.lookAt', code: 'UNKNOWN_TARGET', message: 'lookAt target not found: ' + spawn.lookAt });
    }
    for (const sl of sightlines) {
      if (typeof sl.to === 'string' && !nodeIds.has(sl.to)) {
        warnings.push({ path: 'sightlines', code: 'UNKNOWN_TARGET', message: 'Sightline target not found: ' + sl.to });
      }
    }

    // Preserve explicit legacy compatibility fields if carried along
    const checkpoints = raw.checkpoints && typeof raw.checkpoints === 'object' ? raw.checkpoints : null;

    if (errors.length) return { ok: false, errors, warnings, plan: null };
    return {
      ok: true,
      errors: [],
      warnings,
      plan: {
        type: TYPE_V2,
        meta,
        site,
        rules,
        spawn,
        landmarks,
        sightlines,
        terrain,
        hydrology,
        districts,
        parcels,
        routes,
        buildings,
        decoration,
        locks,
        patches,
        edits,
        checkpoints
      }
    };
  }

  // Step 09: Extract explicit hard requirements, exclusions, counts, sketch geometry polygons, and conflicts.
  // Determine the canvas before selecting the model schema. Keep small dimensions
  // on the regular editor; both axes of a rectangle must fit the square canvas.
  function requestScale(prompt) {
    const s = String(prompt || '').normalize('NFKC').toLowerCase();
    const pair = /(?:^|\D)(\d{1,5})\s*(?:блок[а-я]*|blocks?)?\s*(?:[xх×*]|на|by)\s*(\d{1,5})(?!\d)/u.exec(s);
    const side = /(?:размер(?:ом)?|сторон[аой]*|size|width|wide|ширин[аой]*)\s*[:=]?\s*(\d{2,4})(?!\d)/u.exec(s);
    const extent = pair ? Math.max(+pair[1],+pair[2]) : Number(side?.[1] || 0);
    const size = extent >= LIMITS.minSize ? Math.min(LIMITS.maxSize,extent) : null;
    const landmark = /стату[яюиеёй]|монумент|памятник|скульптур|statue|monument|sculpture/u.test(s);
    const urban = /(?:^|[\s,])(?:центр(?:е|а|у|ом)?\s+(?!комнат|дома|зала|стола|стены|поля|блока|карты|крыши)|район|микрорайон|мегаполис|город|квартал|набережн|проспект|даунтаун|downtown|skyline|metropolis|urban|district|city\b|cityscape|cent(?:er|re) of|neighbou?rhood)|市中心|都心/u.test(s);
    return {size,urban,landmark};
  }

  function extractConstraints(prompt = '', opts = {}) {
    const s = String(prompt || '');
    const lower = s.toLowerCase();
    const scale = requestScale(s);
    const requestedSize = scale.size || opts.size || null;
    const forbid = [];
    if (/без (?:воды|реки|оз[её]р|каналов)|никак(?:ой|их)[^.;]{0,40}вод|no (?:water|river|lake)/i.test(lower)) forbid.push('water');
    if (/без кольцев(?:ой|ых) рек|no ring river/i.test(lower)) forbid.push('ring_river');
    if (/без стен|никаких[^.;]{0,40}стен|no walls?/i.test(lower)) forbid.push('walls');
    if (/без фонтан|никаких[^.;]{0,40}фонтан|no fountains?/i.test(lower)) forbid.push('fountain');
    if (/без замк|никаких[^.;]{0,40}замк|no castles?/i.test(lower)) forbid.push('castle');
    if (/без торговых рядов|без рынка|никаких[^.;]{0,60}(?:торговых рядов|рынк)|no market/i.test(lower)) forbid.push('market');
    if (/без центральной площади|no central plaza/i.test(lower)) forbid.push('central_plaza');
    if (/без башен с флагами|no flag towers?/i.test(lower)) forbid.push('flag_tower');

    const onlyHousesMatch = /(?:оставь\s+)?только\s+(три|две|два|один|одну|четыре|пять|\d+)\s+(?:дом|здан|построй)/i.exec(lower);
    const numMap = { один: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5 };
    const exactHouseCount = onlyHousesMatch ? numMap[onlyHousesMatch[1]] || Number(onlyHousesMatch[1]) || null : null;

    const negatives = lower.match(/(?:без |никак(?:их|ой) |не добавляй |не сажай |\bno |\bwithout )[^.;!?\n]{1,65}/gu) || [];
    for (const [kind,re] of [
      ['vegetation',/растительност|озеленени|зелени|vegetation|greenery|plants/],
      ['grass',/трав[ыау]|grass/], ['flowers',/цвет(?:ов|ы|оч)|flowers?/],
      ['bushes',/куст|bush|shrub/], ['trees',/дерев(?:ьев|ья)|trees?/]
    ]) if (negatives.some(s=>re.test(s.split(/(?: но | а | but | with | с )/)[0]))) forbid.push(kind);
    const greenery = forbid.includes('vegetation') ? 'off' :
      /пышн|заросш|густая трава|много травы|lush|overgrown/.test(lower) ? 'lush' :
      /редкая трава|немного травы|sparse greenery/.test(lower) ? 'sparse' : null;
    const requireFeatures = [];
    if (/тории|torii/i.test(lower)) requireFeatures.push('torii');
    if (/пагод|pagoda/i.test(lower)) requireFeatures.push('pagoda');
    if (/мост|bridge/i.test(lower)) requireFeatures.push('bridge');
    if (/подвесной мост|suspension bridge/i.test(lower)) requireFeatures.push('suspension_bridge');
    if (/портал в ад|nether portal/i.test(lower)) requireFeatures.push('portal');
    if (/рынок|market/i.test(lower)) requireFeatures.push('market');
    if (/причал|(?:^|\s)порт(?!ал)|dock|harbor|\bport\b/i.test(lower)) requireFeatures.push('dock');
    if (/вокзал|station/i.test(lower)) requireFeatures.push('station');
    if (/небоскр[её]б|skyscraper/i.test(lower)) requireFeatures.push('skyscraper');
    if (/ущель|gorge|canyon/i.test(lower)) requireFeatures.push('gorge');
    if (/клён|клен|maple/i.test(lower)) requireFeatures.push('maple_grove');
    if (/лес|forest/i.test(lower)) requireFeatures.push('forest');

    const season = /зим|снег|snow|winter/i.test(lower)
      ? 'winter'
      : /осен|клён|клен|fall|autumn/i.test(lower)
        ? 'autumn'
        : /весн|сакур|spring|blossom/i.test(lower)
          ? 'spring'
          : 'summer';
    const theme = scale.urban && !/средневек|историческ|древн|medieval|ancient|historic|традицион|фэнтез|fantasy/i.test(lower)
      ? 'modern'
      : /япон|тории|пагод|сакур|japan|sakura/i.test(lower)
      ? 'japanese'
      : /современ|небоскр|modern/i.test(lower)
        ? 'modern'
        : /средневек|портов|medieval/i.test(lower)
          ? 'medieval'
          : /готич|gothic/i.test(lower)
            ? 'gothic'
            : /пустын|desert/i.test(lower)
              ? 'desert'
              : 'alpine';

    const asymmetric = /асимметр|несимметр|asymmetric/i.test(lower);
    const strict = exactHouseCount !== null || forbid.length > 0 || /строго|только|не трогай|strict|only|preserve/i.test(lower);
    const preserve = [];
    if (/не трогай дороги|preserve roads/i.test(lower)) preserve.push('roads');
    if (/не трогай реку|не трогай воду|preserve river|preserve water/i.test(lower)) preserve.push('water');
    if (/не трогай здания за выделением|preserve outside/i.test(lower)) preserve.push('outside_selection');
    if (/поставленные мной блоки|manual blocks|my blocks/i.test(lower)) preserve.push('manual_edits');

    // Extract connected sketch regions as bounding polygons (preserving true geometry, NOT just single centers!)
    const sketchZones = [];
    if (typeof opts.sketch === 'string' && /^[0-7]{4096}$/.test(opts.sketch)) {
      const sz = requestedSize || 256;
      const r = sz >> 1;
      const visited = new Uint8Array(4096);
      const brushName = ['erase', 'water', 'forest', 'road', 'house', 'plaza', 'castle', 'hill'];
      for (let i = 0; i < 4096; i++) {
        const v = Number(opts.sketch[i]);
        if (!v || visited[i]) continue;
        const q = [i];
        visited[i] = 1;
        let minX = 64, maxX = 0, minZ = 64, maxZ = 0, sx = 0, szSum = 0;
        const cells = [];
        for (const k of q) {
          const cx = k % 64,
            cz = Math.floor(k / 64);
          cells.push([cx, cz]);
          minX = Math.min(minX, cx);
          maxX = Math.max(maxX, cx);
          minZ = Math.min(minZ, cz);
          maxZ = Math.max(maxZ, cz);
          sx += cx;
          szSum += cz;
          for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + ox,
              nz = cz + oz;
            if (nx < 0 || nz < 0 || nx >= 64 || nz >= 64) continue;
            const nk = nz * 64 + nx;
            if (!visited[nk] && Number(opts.sketch[nk]) === v) {
              visited[nk] = 1;
              q.push(nk);
            }
          }
        }
        const toWorld = (c) => Math.floor(((c + 0.5) * sz) / 64) - r;
        sketchZones.push({
          brush: v,
          role: brushName[v],
          areaCells: cells.length,
          centerXZ: [toWorld(sx / cells.length), toWorld(szSum / cells.length)],
          bboxXZ: [toWorld(minX), toWorld(minZ), toWorld(maxX), toWorld(maxZ)]
        });
      }
    }

    // Detect conflicts (e.g., asking for bridge/river AND "no water")
    const conflicts = [];
    if (forbid.includes('water') && requireFeatures.includes('bridge')) {
      conflicts.push({ code: 'CONFLICT_WATER_BRIDGE', message: 'Prompt forbids water but requests a bridge.' });
    }
    if (forbid.includes('water') && requireFeatures.includes('dock')) {
      conflicts.push({ code: 'CONFLICT_WATER_DOCK', message: 'Prompt forbids water but requests docks.' });
    }
    if (forbid.includes('fountain') && /фонтан/i.test(lower.replace(/без фонтан\w*|никаких.*фонтан\w*/gi, ''))) {
      conflicts.push({ code: 'CONFLICT_FOUNTAIN', message: 'Prompt both requests and forbids a fountain.' });
    }
    if (exactHouseCount !== null && sketchZones.filter((z) => z.brush === 4).length > exactHouseCount) {
      conflicts.push({
        code: 'CONFLICT_HOUSE_COUNT',
        message: 'Sketch contains more house zones than requested limit (' + exactHouseCount + ').'
      });
    }

    return {
      size: requestedSize,
      urban: scale.urban,
      landmark: scale.landmark,
      theme,
      season,
      asymmetric,
      strict,
      exactHouseCount,
      greenery,
      forbid,
      requireFeatures,
      preserve,
      sketchZones,
      selection: opts.selection || null,
      conflicts
    };
  }

  // Step 13: Command normalizer & unambiguous block-ID suggestion helper.
  function suggestBlock(id) {
    const raw = String(id || '').replace(/^minecraft:/, '').toLowerCase();
    const states = root.SchemBuildData?.states || {};
    if (Object.hasOwn(states, raw)) return { ok: true, id: raw, exact: true, candidates: [] };
    // Common alias map
    const aliases = {
      quartz: ['quartz_block'], smooth_quartz_block: ['smooth_quartz'], iron: ['iron_block'],
      gold: ['gold_block'], light_grey_concrete: ['light_gray_concrete'], grey_concrete: ['gray_concrete'],
      light_grey_stained_glass: ['light_gray_stained_glass'], grey_stained_glass: ['gray_stained_glass'],
      red_nether_brick_fence: ['red_nether_brick_wall', 'nether_brick_fence'],
      red_nether_brick_stairs: ['red_nether_brick_stairs'],
      cherry_fence: ['cherry_fence'],
      grass: ['short_grass', 'grass'],
      stained_glass: ['white_stained_glass', 'glass'],
      terracotta_tiles: ['terracotta', 'bricks'],
      wood_planks: ['oak_planks'],
      stone_brick: ['stone_bricks'],
      dark_oak_fence_wall: ['dark_oak_fence', 'cobblestone_wall']
    };
    if (aliases[raw]) {
      const cands = aliases[raw].filter((c) => Object.hasOwn(states, c));
      if (cands.length) return { ok: false, id: raw, exact: false, candidates: cands, unique: cands.length === 1 ? cands[0] : null };
    }
    const tokens = raw.split('_').filter((t) => t.length > 2);
    const allIds = Object.keys(states);
    const scored = [];
    for (const k of allIds) {
      let score = 0;
      for (const tk of tokens) if (k.includes(tk)) score += tk.length;
      if (raw.endsWith('_fence') && k.endsWith('_wall')) score += 2;
      if (k.startsWith(raw.slice(0, 6))) score += 2;
      if (score >= Math.max(4, Math.floor(raw.length * 0.45))) scored.push({ k, score });
    }
    scored.sort((a, b) => b.score - a.score);
    const candidates = scored.slice(0, 5).map((s) => s.k);
    return { ok: false, id: raw, exact: false, candidates, unique: null };
  }

  function normalizeStep(step, idx = 0, moduleId = 'root') {
    if (typeof step !== 'string') return { ok: false, error: `Module ${moduleId} step ${idx}: expected string` };
    const trimmed = step.trim().replace(/\s+/g, ' ');
    if (!trimmed) return { ok: false, error: `Module ${moduleId} step ${idx}: empty command` };
    const parts = trimmed.split(' ');
    const cmd = parts[0].toLowerCase();
    // Safe alias: fill x1 y1 z1 x2 y2 z2 block [rot] -> box ...
    if (cmd === 'fill' && (parts.length === 8 || parts.length === 9)) {
      parts[0] = 'box';
    }
    const normalizedCmd = parts[0].toLowerCase();
    const index = {box:7, shell:7, line:7, cylinder:6, sphere:5}[normalizedCmd];
    if (Number.isInteger(index) && parts.length > index) {
      const matToken = parts[index];
      const mats = matToken.split(',');
      const resolvedMats = [];
      for (const m of mats) {
        const s = suggestBlock(m);
        if (!s.ok) {
          if (s.unique) resolvedMats.push(s.unique);
          else {
            return {
              ok: false,
              moduleId,
              stepIndex: idx,
              command: trimmed,
              unknownId: s.id,
              candidates: s.candidates,
              error: `Module ${moduleId} step ${idx}: unknown block '${s.id}'` + (s.candidates.length ? `. Candidates: ${s.candidates.join(', ')}` : '')
            };
          }
        } else resolvedMats.push(s.id);
      }
      parts[index] = resolvedMats.join(',');
    }
    return { ok: true, step: parts.join(' '), original: trimmed, aliased: cmd !== normalizedCmd };
  }

  // Fit a primitive landmark in its own local frame. Translation also handles
  // a model accidentally using world coordinates. Never shrink an entire city.
  function compileLandmark(b, commands) {
    const build = steps => root.SchemBuildPlan.build(steps, [], b.seed);
    const parsed = commands.map(s => s.split(/\s+/));
    if (!parsed.every(([op]) => ['box','shell','line','sphere','cylinder'].includes(op))) return build(commands);
    const lo = [Infinity,Infinity,Infinity], hi = lo.map(n => -n);
    const include = (axis,v) => {
      if (!Number.isFinite(v) || Math.abs(v)>4096) throw Error('Invalid local landmark coordinate');
      lo[axis]=Math.min(lo[axis],v);
      hi[axis]=Math.max(hi[axis],v);
    };
    for (const [op,...a] of parsed) {
      for (let k=0;k<3;k++) {
        const c=Number(a[k]), r=Number(a[3]);
        if (op==='sphere' || op==='cylinder') {
          include(k,op==='cylinder' && k===1 ? c : c-r);
          include(k,op==='cylinder' && k===1 ? c+Number(a[4])-1 : c+r);
        } else {
          include(k,c);
          include(k,Number(a[k+3]));
        }
      }
    }
    const mid=lo.map((v,k)=>Math.floor((v+hi[k])/2));
    let scale=Math.min(1, (b.w-1)/Math.max(1,hi[0]-lo[0]), (b.d-1)/Math.max(1,hi[2]-lo[2]), 124/Math.max(1,hi[1]-lo[1]));
    for (let attempt=0;attempt<6;attempt++,scale*=0.75) {
      const local=parsed.map(row=>{
        const a=row.slice(), cylinder=a[0]==='cylinder', round=cylinder || a[0]==='sphere';
        for(let i=1;i<=(round ? cylinder?5:4 : 6);i++) {
          const value=Number(a[i]);
          a[i]=round && i>3 ? Math.max(1,Math.min(64,Math.round(value*scale))) : Math.round((value-mid[(i-1)%3])*scale);
        }
        return a.join(' ');
      });
      try { return build(local); }
      catch(e) { if (!/Build too large|1.24000 blocks|Outside grid/.test(e.message)) throw e; }
    }
    throw Error('Landmark '+b.id+' exceeds local geometry budget');
  }

  // Step 10: 2D Masterplan compiler & SVG renderer for interactive preview before/during build.
  function compileMasterplan(rawPlan) {
    const v = rawPlan?.type === TYPE_V2 && rawPlan.site ? { ok: true, plan: rawPlan, warnings: [] } : validatePlan(rawPlan);
    if (!v.ok) return { ok: false, errors: v.errors };
    const p = v.plan;
    const N = p.site.size;
    const r = p.site.r;
    const sampleStep = Math.max(1, Math.floor(N / 64));
    const gridN = Math.ceil(N / sampleStep);
    const heights = new Float32Array(gridN * gridN);
    const waterMask = new Uint8Array(gridN * gridN);
    const distToSeg = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax,
        dz = bz - az;
      const len2 = dx * dx + dz * dz;
      const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
      return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
    };
    const distToPolyline = (px, pz, pts) => {
      if (pts.length === 1) return Math.hypot(px - pts[0][0], pz - pts[0][1]);
      let best = Infinity;
      for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, distToSeg(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
      return best;
    };

    const pointInPoly = (x, z, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi || 1e-9) + xi) inside = !inside;
      }
      return inside;
    };

    for (let gz = 0; gz < gridN; gz++) {
      for (let gx = 0; gx < gridN; gx++) {
        const wx = -r + gx * sampleStep + sampleStep * 0.5;
        const wz = -r + gz * sampleStep + sampleStep * 0.5;
        let h = p.meta.baseY || 0;
        for (const t of p.terrain) {
          const d = t.xz.length >= 3 && ['plateau', 'sea', 'terrace', 'basin'].includes(t.kind) && pointInPoly(wx, wz, t.xz) ? 0 : distToPolyline(wx, wz, t.xz);
          const influence = Math.max(0, 1 - Math.max(0, d - t.width * 0.5) / Math.max(1, t.falloff));
          const smooth = influence * influence * (3 - 2 * influence);
          if (t.kind === 'valley' || t.kind === 'gorge' || t.kind === 'basin' || t.kind === 'sea') {
            h += (t.rise < 0 ? t.rise : -Math.abs(t.rise || 6)) * smooth;
          } else if (t.kind === 'slope') {
            const p0 = t.xz[0], p1 = t.xz[t.xz.length - 1];
            const vx = p1[0] - p0[0], vz = p1[1] - p0[1];
            const len2 = vx * vx + vz * vz || 1;
            const proj = Math.max(0, Math.min(1, ((wx - p0[0]) * vx + (wz - p0[1]) * vz) / len2));
            h += proj * (t.rise || 10) * smooth;
          } else {
            h += (t.rise || 8) * smooth;
          }
        }
        let isW = false;
        for (const w of p.hydrology) {
          if (w.xz.length >= 3 && ['lake', 'pond', 'sea', 'basin'].includes(w.kind) && pointInPoly(wx, wz, w.xz)) {
            isW = true;
            break;
          }
          if (distToPolyline(wx, wz, w.xz) <= w.width * 0.5) {
            isW = true;
            break;
          }
        }
        const i = gz * gridN + gx;
        heights[i] = Math.round(h * 10) / 10;
        waterMask[i] = isW ? 1 : 0;
      }
    }

    // Resolve building positions from parcels or direct xz
    const parcelMap = new Map(p.parcels.map((q) => [q.id, q]));
    const resolvedBuildings = p.buildings.map((b) => {
      const parcel = b.parcel ? parcelMap.get(b.parcel) : null;
      const xz = b.xz || parcel?.xz || [0, 0];
      return { id: b.id, archetype: b.archetype, xz, w: b.w, d: b.d, rot: b.rot ?? parcel?.rot ?? 0, floors: b.floors, roof: b.roof };
    });

    // Check duplicate silhouettes (footprint + roof + floors, ignoring materials/color!)
    const sigCounts = new Map();
    for (const b of resolvedBuildings) {
      if (['custom', 'gate_torii', 'portal'].includes(b.archetype)) continue;
      const sig = [b.archetype, Math.min(b.w, b.d), Math.max(b.w, b.d), b.floors, b.roof || 'auto'].join('|');
      sigCounts.set(sig, (sigCounts.get(sig) || 0) + 1);
    }
    const maxRepeat = Math.max(0, ...sigCounts.values());
    const duplicateRatio =
      resolvedBuildings.length > 1
        ? Number(([...sigCounts.values()].reduce((s, c) => s + Math.max(0, c - 1), 0) / resolvedBuildings.length).toFixed(2))
        : 0;

    return {
      ok: true,
      size: N,
      r,
      gridN,
      sampleStep,
      heights,
      waterMask,
      spawn: p.spawn,
      landmarks: p.landmarks,
      districts: p.districts,
      parcels: p.parcels,
      routes: p.routes,
      buildings: resolvedBuildings,
      sightlines: p.sightlines,
      duplicateRatio,
      maxRepeat,
      warnings: v.warnings
    };
  }

  function renderMasterplanSvg(mp, px = 384) {
    if (!mp?.ok) return '';
    const r = mp.r;
    const toX = (x) => ((x + r) / mp.size) * px;
    const toZ = (z) => ((z + r) / mp.size) * px;
    const cell = px / mp.gridN;
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" style="background:#14181e">`];
    for (let gz = 0; gz < mp.gridN; gz++) {
      for (let gx = 0; gx < mp.gridN; gx++) {
        const i = gz * mp.gridN + gx;
        const h = mp.heights[i];
        const shade = Math.max(24, Math.min(180, Math.round(56 + h * 4.5)));
        const fill = mp.waterMask[i] ? '#2e6fa8' : `rgb(${Math.round(shade * 0.72)},${shade},${Math.round(shade * 0.65)})`;
        parts.push(`<rect x="${(gx * cell).toFixed(1)}" y="${(gz * cell).toFixed(1)}" width="${(cell + 0.5).toFixed(1)}" height="${(cell + 0.5).toFixed(1)}" fill="${fill}"/>`);
      }
    }
    for (const d of mp.districts) {
      const pts = d.xz.map(([x, z]) => `${toX(x).toFixed(1)},${toZ(z).toFixed(1)}`).join(' ');
      parts.push(`<polygon points="${pts}" fill="rgba(244,189,68,0.12)" stroke="#f4bd44" stroke-width="1" stroke-dasharray="3 2"/>`);
    }
    for (const rt of mp.routes) {
      if (rt.xz.length >= 2) {
        const pts = rt.xz.map(([x, z]) => `${toX(x).toFixed(1)},${toZ(z).toFixed(1)}`).join(' ');
        const col = rt.kind.includes('bridge') ? '#d97706' : rt.kind === 'rail' ? '#94a3b8' : '#d6c5a3';
        parts.push(`<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${Math.max(2, (rt.width / mp.size) * px).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
    }
    for (const b of mp.buildings) {
      const bw = Math.max(5, (b.w / mp.size) * px);
      const bd = Math.max(5, (b.d / mp.size) * px);
      const col = b.archetype === 'gate_torii' ? '#dc2626' : b.archetype === 'pagoda' ? '#7c3aed' : b.archetype === 'portal' ? '#9333ea' : '#e2e8f0';
      parts.push(`<rect x="${(toX(b.xz[0]) - bw / 2).toFixed(1)}" y="${(toZ(b.xz[1]) - bd / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bd.toFixed(1)}" fill="${col}" fill-opacity="0.75" stroke="#0b0e14" stroke-width="0.8"/>`);
    }
    if (mp.spawn) {
      const sx = toX(mp.spawn.xz[0]), sz = toZ(mp.spawn.xz[1]);
      parts.push(`<circle cx="${sx.toFixed(1)}" cy="${sz.toFixed(1)}" r="5" fill="#22c55e" stroke="#052e16" stroke-width="1.5"/>`);
      const target = mp.landmarks.find((l) => l.id === mp.spawn.lookAt) || mp.buildings.find((b) => b.id === mp.spawn.lookAt);
      if (target) {
        parts.push(`<line x1="${sx.toFixed(1)}" y1="${sz.toFixed(1)}" x2="${toX(target.xz[0]).toFixed(1)}" y2="${toZ(target.xz[1]).toFixed(1)}" stroke="#22c55e" stroke-width="1.4" stroke-dasharray="4 3"/>`);
      }
    }
    parts.push('</svg>');
    return parts.join('');
  }

  // Step 14: Comprehensive ready-map validator on actual generated voxels.
  function validateWorld(w, planV2 = null) {
    const issues = [];
    const add = (severity, code, x, y, z, zoneId, expected, actual, suggestion) => {
      if (issues.length >= 250) return;
      issues.push({ severity, code, x, y, z, zoneId: zoneId || 'world', expected, actual, suggestion });
    };
    const getId = (x, y, z) => {
      const c = w.get(x, y, z);
      return c ? String(w.palette[c]).replace(/^minecraft:/, '').split('[')[0] : 'air';
    };
    const isPlant = id => root.SchemCityMaterials?.isPlant(id);
    const isSolidFloor = (x, y, z) => {
      const id = getId(x, y, z);
      if (id === 'air' || id === 'cave_air' || id === 'void_air') return false;
      if (id === 'water' || id === 'lava' || id === 'nether_portal' || /_(door|wall|fence|fence_gate)$/.test(id)) return false;
      if (isPlant(id) || /_leaves$|_carpet$|_flower|^poppy$|^dandelion$|^grass$|^tall_grass$|^fern$|^torch$|^lantern$/.test(id)) return false;
      return true;
    };
    const isWalkClear = (x, y, z) => {
      const id = getId(x, y, z);
      if (id === 'air' || id === 'cave_air' || id === 'void_air') return true;
      if (isPlant(id) || id.endsWith('_door') || id.endsWith('_fence_gate') || id.endsWith('_carpet') || id.endsWith('_pressure_plate') || id === 'poppy' || id === 'dandelion' || id === 'grass' || id === 'tall_grass') return true;
      // Slabs and stairs can support a player, but are not headroom.
      return false;
    };
    const isWalkable = (x, y, z) => w.inside(x, y, z) && isSolidFloor(x, y - 1, z) && isWalkClear(x, y, z) && isWalkClear(x, y + 1, z);

    // 1. Unknown materials check
    const M = root.SchemCityMaterials;
    if (M) {
      const matAudit = M.audit(w.palette, w.totals);
      for (const u of matAudit.unknownMaterials) {
        add('error', 'UNKNOWN_MATERIAL', 0, 0, 0, 'materials', 'Known Java 1.20.1 block ID', `${u.id} (${u.count} blocks)`, 'Map or replace material ID');
      }
    }

    // 2. Spawn safety & yaw metadata
    let [sx, sy, sz] = w.spawn || [0, 1, 0];
    if (!isWalkable(sx, sy, sz)) {
      let found = null;
      for (let dy = 3; dy >= -6; dy--) {
        if (isWalkable(sx, sy + dy, sz)) {
          found = sy + dy;
          break;
        }
      }
      if (found === null) {
        add('error', 'SPAWN_BLOCKED', sx, sy, sz, 'spawn', 'Solid floor + 2 clear headroom blocks', `${getId(sx, sy - 1, sz)} / ${getId(sx, sy, sz)} / ${getId(sx, sy + 1, sz)}`, 'Clear spawn headroom and add solid footing');
      } else {
        sy = found;
        add('warn', 'SPAWN_Y_ADJUSTED', sx, sy, sz, 'spawn', `Y=${w.spawn[1]}`, `Y=${found}`, 'Update spawn.y to surface height');
      }
    }
    const lookTarget =
      w.spawnTarget ||
      (planV2?.spawn?.lookAt &&
        [...(planV2.landmarks || []), ...(w.sites || [])].find((l) => l.id === planV2.spawn.lookAt)) ||
      (w.sites || []).find((s) => ['gate_torii', 'torii', 'pagoda', 'castle', 'keep'].includes(s.kind || s.archetype)) ||
      null;
    let spawnYaw = 0;
    let sightlineOk = true;
    if (lookTarget) {
      const tx = lookTarget.xz ? lookTarget.xz[0] : lookTarget.x;
      const tz = lookTarget.xz ? lookTarget.xz[1] : lookTarget.z;
      const ty = (lookTarget.y ?? sy) + 4;
      // Minecraft Java yaw: 0=+Z (south), 90=-X (west), 180=-Z (north), -90=+X (east)
      spawnYaw = Math.round(((Math.atan2(-(tx - sx), tz - sz) * 180) / Math.PI) * 10) / 10;
      const dist = Math.hypot(tx - sx, tz - sz);
      if (dist > 3) {
        const steps = Math.ceil(dist * 1.5);
        let hit = null;
        for (let i = 3; i < steps - 4; i++) {
          const t = i / steps;
          const rx = Math.round(sx + (tx - sx) * t);
          const ry = Math.round(sy + 1.6 + (ty - (sy + 1.6)) * t);
          const rz = Math.round(sz + (tz - sz) * t);
          const id = getId(rx, ry, rz);
          if (id !== 'air' && !id.includes('glass') && !id.endsWith('_leaves') && id !== 'water' && !id.endsWith('_fence') && !id.endsWith('_bars') && !id.endsWith('_slab')) {
            // Check if we already entered the target building footprint
            if (Math.hypot(rx - tx, rz - tz) > (lookTarget.a || lookTarget.radius || 8) + 1) {
              hit = [rx, ry, rz, id];
              break;
            }
          }
        }
        if (hit) {
          sightlineOk = false;
          add('warn', 'SIGHTLINE_BLOCKED', hit[0], hit[1], hit[2], 'sightline', `Clear line from spawn to ${lookTarget.id || lookTarget.kind}`, `Blocked by ${hit[3]}`, 'Lower obstruction or adjust spawn/lookAt');
        }
      }
    }

    // 3. Fluid leak audit
    let fluidReport = null;
    if (root.SchemCityFluids) {
      fluidReport = root.SchemCityFluids.inspect(w);
      for (const b of fluidReport.breaches.slice(0, 24)) {
        add(b.severity, b.code, b.x, b.y, b.z, b.region, 'Contained fluid basin', `${b.fluid} open neighbor`, b.suggestion);
      }
    }

    // 4. 3D walkable surface BFS from spawn (step height <= 1, headroom >= 2)
    const visited = new Set();
    const key = (x, y, z) => x + ',' + y + ',' + z;
    const queue = [[sx, sy, sz]];
    visited.add(key(sx, sy, sz));
    const maxVisit = Math.min(400000, w.N * w.N * 2);
    let head = 0;
    while (head < queue.length && visited.size < maxVisit) {
      const [cx, cy, cz] = queue[head++];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx,
          nz = cz + dz;
        if (!w.inside(nx, cy, nz)) continue;
        for (const dy of [0, 1, -1]) {
          const ny = cy + dy;
          const k = key(nx, ny, nz);
          if (visited.has(k)) continue;
          if (isWalkable(nx, ny, nz)) {
            visited.add(k);
            queue.push([nx, ny, nz]);
            break;
          }
        }
      }
    }
    const reachableXZ = new Map();
    for (const k of visited) {
      const [x, y, z] = k.split(',').map(Number);
      const xz = x + ',' + z;
      if (!reachableXZ.has(xz)) reachableXZ.set(xz, []);
      reachableXZ.get(xz).push(y);
    }

    // Check every site entrance reachability (3-block tolerance around entrance point)
    let unreachableSites = 0;
    for (const s of w.sites || []) {
      const kind = s.kind || s.archetype || 'house';
      if (['park', 'garden', 'grove', 'rock_garden'].includes(kind)) continue;
      const ex = s.entranceXZ ? s.entranceXZ[0] : s.x ?? s.xz?.[0] ?? 0;
      const ez = s.entranceXZ ? s.entranceXZ[1] : (s.z ?? s.xz?.[1] ?? 0) + (s.a || Math.floor((s.d || 8) / 2)) + 1;
      const ey = s.y ?? 0;
      let ok = false;
      if (s.house) {
        const [dx,dz] = [[0,1],[-1,0],[0,-1],[1,0]][s.rot/90];
        const doorX = ex-dx, doorZ = ez-dz;
        ok = getId(doorX,ey+2,doorZ).endsWith('_door') &&
          visited.has(key(doorX,ey+2,doorZ)) && visited.has(key(ex,ey+1,ez));
      }
      for (let ox = -3; !s.house && ox <= 3 && !ok; ox++) {
        for (let oz = -3; oz <= 3 && !ok; oz++) {
          const ys = reachableXZ.get(ex + ox + ',' + (ez + oz));
          if (ys && ys.some((yy) => Math.abs(yy - ey) <= 6)) ok = true;
        }
      }
      if (!ok) {
        unreachableSites++;
        add('warn', 'ENTRANCE_UNREACHABLE', ex, ey, ez, s.id || kind, 'Walkable route from spawn', s.house ? 'No walkable path through door' : 'No walkable path within 3 blocks', 'Connect route or terrace stairs to entrance');
      }
    }

    // 5. Roof/footprint overlap & floating check on sites
    const sites = w.sites || [];
    for (let i = 0; i < sites.length; i++) {
      const a = sites[i];
      const ax = a.x ?? a.xz?.[0] ?? 0, az = a.z ?? a.xz?.[1] ?? 0, ar = a.a || Math.floor(Math.max(a.w || 6, a.d || 6) / 2);
      const ay = a.y ?? 0;
      // Check ground support under center and four corners
      if (!['gate_torii', 'torii', 'bridge', 'suspension_bridge'].includes(a.kind || a.archetype)) {
        const support = isSolidFloor(ax, ay - 1, az) || isSolidFloor(ax, ay, az) || isSolidFloor(ax, ay - 2, az);
        if (!support) {
          add('warn', 'FLOATING_STRUCTURE', ax, ay, az, a.id || a.kind, 'Solid foundation support', 'Air underneath center', 'Extend foundation plinth downward to terrain');
        }
      }
    }

    // 6. Portal accessibility check
    for (const s of sites.filter(s => (s.kind || s.archetype) === 'portal')) {
      const alongZ = s.rot % 180 !== 0;
      let active = 0, frame = 0;
      for (let u=-3;u<=3;u++) for (let v=1;v<=8;v++) {
        const x=s.x+(alongZ?0:u), z=s.z+(alongZ?u:0);
        const id=getId(x,s.y+v,z);
        if (Math.abs(u)===3 || v===1 || v===8) {
          if (id==='obsidian') frame++;
        } else if (id==='nether_portal' && w.getProps(x,s.y+v,z).axis===(alongZ?'z':'x')) active++;
      }
      if (active!==30 || frame!==26) add('error','PORTAL_MISSING',s.x,s.y,s.z,s.id,
        'Complete obsidian frame with 30 active cells',active+' active, '+frame+' frame','Restore portal and frame');
    }

    const errors = issues.filter((i) => i.severity === 'error');
    const warns = issues.filter((i) => i.severity === 'warn');
    const minCorner = w.info().min;
    return {
      ok: errors.length === 0,
      blockingErrors: errors.length,
      warningCount: warns.length,
      issues,
      reachableCells: visited.size,
      unreachableSites,
      sightlineOk,
      fluidReport,
      spawnMeta: {
        worldPos: [sx, sy, sz],
        relativeToMin: [sx - minCorner[0], sy - minCorner[1], sz - minCorner[2]],
        yaw: spawnYaw,
        pitch: 0,
        lookAt: lookTarget ? { id: lookTarget.id || lookTarget.kind, xz: lookTarget.xz || [lookTarget.x, lookTarget.z] } : null,
        command: `/tp @s ${sx - minCorner[0]} ${sy - minCorner[1]} ${sz - minCorner[2]} ${spawnYaw} 0`
      }
    };
  }

  root.SchemCityPlanV2 = {
    SCHEMA_VERSION,
    GENERATOR_VERSION,
    CATALOG_VERSION,
    TYPE_V2,
    THEMES,
    SEASONS,
    TERRAIN_KINDS,
    HYDRO_KINDS,
    ROUTE_KINDS,
    ARCHETYPES,
    ROOF_TYPES,
    DECO_KINDS,
    LIMITS,
    hashSeed,
    validatePlan,
    extractConstraints,
    requestScale,
    suggestBlock,
    normalizeStep,
    compileLandmark,
    compileMasterplan,
    renderMasterplanSvg,
    validateWorld
  };
})(typeof window !== 'undefined' ? window : globalThis);
