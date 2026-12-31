// Shared fluid basin modeling, bounded leak detection, repair, and NBT audit.
// Works on both burnstudio-city-v1 and burnstudio-city-v2 worlds plus decoded volumes.
(function (root) {
  'use strict';
  const DIRS = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1]
  ];
  const FLUID_IDS = new Set(['water', 'lava', 'bubble_column']);

  function baseId(raw) {
    if (!raw) return 'air';
    return String(raw).replace(/^minecraft:/, '').split('[')[0];
  }

  function parseProps(raw) {
    const s = String(raw || '');
    const i = s.indexOf('[');
    if (i < 0) return {};
    const body = s.slice(i + 1, s.endsWith(']') ? -1 : s.length);
    if (!body) return {};
    const out = {};
    for (const pair of body.split(',')) {
      const eq = pair.indexOf('=');
      if (eq > 0) out[pair.slice(0, eq)] = pair.slice(eq + 1);
    }
    return out;
  }

  function isFluidId(id) {
    return FLUID_IDS.has(baseId(id));
  }

  function isWaterlogged(raw) {
    return parseProps(raw).waterlogged === 'true';
  }

  // Conservative permeability check: full opaque cubes, closed trapdoors/doors, double slabs block horizontal flow.
  // Air, plants, torches, signs, fences, stairs (partially), open gates/doors, and fluid levels allow flow.
  function blocksHorizontalFlow(id, props = {}, dir = null) {
    const b = baseId(id);
    if (!b || b === 'air' || b === 'cave_air' || b === 'void_air') return false;
    if (isFluidId(b)) return false;
    if (props.waterlogged === 'true') return false;
    if (b.endsWith('_slab')) return props.type === 'double';
    if (b.endsWith('_stairs')) return false;
    if (b.endsWith('_trapdoor')) return props.open === 'true';
    if (b.endsWith('_door')) return props.open !== 'true';
    if (b.endsWith('_fence_gate')) return false;
    if (b.endsWith('_fence') || b.endsWith('_wall') || b.endsWith('_pane') || b === 'iron_bars' || b === 'chain')
      return false;
    if (/^(glass|.*stained_glass|ice|packed_ice|blue_ice)$/.test(b)) return true;
    const M = root.SchemCityMaterials;
    if (M) return M.isFullCubeShape(b);
    return !/(leaves|torch|lantern|sign|button|pressure_plate|carpet|flower|poppy|dandelion|grass|fern|sapling|rail|ladder|vine|portal|campfire|pot|banner|head|skull)/.test(b);
  }

  function blocksVerticalFlow(id, props = {}) {
    const b = baseId(id);
    if (!b || b === 'air' || b === 'cave_air' || b === 'void_air') return false;
    if (isFluidId(b)) return false;
    if (props.waterlogged === 'true') return false;
    if (b.endsWith('_slab')) return props.type === 'double' || props.type === 'top' || props.type === 'bottom';
    if (b.endsWith('_stairs')) return true;
    if (b.endsWith('_trapdoor')) return props.open !== 'true';
    if (/^(glass|.*stained_glass|ice|packed_ice|blue_ice)$/.test(b)) return true;
    const M = root.SchemCityMaterials;
    if (M) return M.isFullCubeShape(b);
    return true;
  }

  function stateOf(w, x, y, z) {
    if (!w.inside(x, y, z)) return { id: 'air', props: {}, outside: true };
    const code = w.get(x, y, z);
    if (!code) return { id: 'air', props: {}, outside: false };
    const raw = w.palette[code];
    const id = baseId(raw);
    const props = w.getProps ? w.getProps(x, y, z) : parseProps(raw);
    return { id, props, outside: false };
  }

  function isPassableForFluid(st, vertical) {
    if (st.outside) return true;
    if (st.id === 'air' || st.id === 'cave_air' || st.id === 'void_air') return true;
    if (isFluidId(st.id)) return true;
    return vertical ? !blocksVerticalFlow(st.id, st.props) : !blocksHorizontalFlow(st.id, st.props);
  }

  // Optional waterZones: Array<{ id, kind, min:[x,y,z], max:[x,y,z], allowFall?:bool, catchY?:number, waterY?:number }>
  function inAllowedZone(zones, x, y, z) {
    if (!zones || !zones.length) return null;
    for (const zDef of zones) {
      const [x0, y0, z0] = zDef.min;
      const [x1, y1, z1] = zDef.max;
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1) return zDef;
    }
    return null;
  }

  // Check whether a falling column from (x, y, z) lands cleanly inside a catch basin (e.g., fountain jet).
  function landsInCatchBasin(w, x, y, z, maxDrop = 16) {
    for (let dy = 1; dy <= maxDrop; dy++) {
      const ny = y - dy;
      if (!w.inside(x, ny, z)) return false;
      const st = stateOf(w, x, ny, z);
      if (st.id === 'water' || st.id === 'bubble_column') {
        // Confirm there is a solid rim around this basin level within radius 7 or solid beneath.
        const below = stateOf(w, x, ny - 1, z);
        if (blocksVerticalFlow(below.id, below.props) || below.id === 'water') return { y: ny, contained: true };
      }
      if (blocksVerticalFlow(st.id, st.props)) return { y: ny, contained: false };
    }
    return { y: y - maxDrop, contained: false };
  }

  function keyOf(x, y, z) {
    return x + ',' + y + ',' + z;
  }

  function inspect(w, opts = {}) {
    const maxFlowSteps = opts.maxFlowSteps ?? 2000;
    const zones = opts.zones || w.waterZones || null;
    const protectedSet = opts.protectedSet || null;
    const breaches = [];
    const seenBreach = new Set();
    let totalSources = 0;
    let totalFlowing = 0;
    let openSideCount = 0;
    let openBelowCount = 0;
    let mapEdgeCount = 0;
    let fountainJetCount = 0;

    // Collect fluid cells
    const sources = [];
    w.each((x, y, z, code) => {
      const raw = w.palette[code];
      const id = baseId(raw);
      if (id !== 'water' && id !== 'lava') return;
      const props = w.getProps ? w.getProps(x, y, z) : parseProps(raw);
      const level = props.level !== undefined ? Number(props.level) : 0;
      if (level === 0) totalSources++;
      else totalFlowing++;
      if (level === 0) sources.push([x, y, z, id]);
    });

    // Bounded flow simulation from every exposed source edge.
    const checkedFlow = new Set();
    for (const [sx, sy, sz, fluidId] of sources) {
      const zone = inAllowedZone(zones, sx, sy, sz);
      const isEdge = DIRS.some(([dx, , dz]) => !w.inside(sx + dx, sy, sz + dz));
      if (isEdge) {
        mapEdgeCount++;
        const k = 'edge:' + keyOf(sx, sy, sz);
        if (!seenBreach.has(k) && breaches.length < 256) {
          seenBreach.add(k);
          breaches.push({
            code: 'FLUID_MAP_EDGE',
            severity: 'error',
            fluid: fluidId,
            x: sx,
            y: sy,
            z: sz,
            source: [sx, sy, sz],
            path: [[sx, sy, sz]],
            region: zone?.id || 'border',
            risk: 'high',
            suggestion: 'Add a retaining bank or shift basin inside map bounds.'
          });
        }
      }

      const below = stateOf(w, sx, sy - 1, sz);
      const openBelow = !below.outside && isPassableForFluid(below, true) && !isFluidId(below.id);
      if (openBelow) {
        openBelowCount++;
        const landing = landsInCatchBasin(w, sx, sy, sz);
        if (!landing.contained) {
          const k = 'below:' + keyOf(sx, sy, sz);
          if (!seenBreach.has(k) && breaches.length < 256) {
            seenBreach.add(k);
            breaches.push({
              code: 'FLUID_OPEN_BELOW',
              severity: 'error',
              fluid: fluidId,
              x: sx,
              y: sy - 1,
              z: sz,
              source: [sx, sy, sz],
              path: [[sx, sy, sz], [sx, sy - 1, sz]],
              region: zone?.id || 'basin',
              risk: 'high',
              suggestion: 'Seal the basin bed with a solid block beneath ' + [sx, sy, sz].join(',')
            });
          }
        } else {
          fountainJetCount++;
        }
      }

      for (const [dx, , dz] of DIRS) {
        const nx = sx + dx,
          nz = sz + dz;
        if (!w.inside(nx, sy, nz)) continue;
        const st = stateOf(w, nx, sy, nz);
        if (isFluidId(st.id) || blocksHorizontalFlow(st.id, st.props)) continue;
        // Open horizontal neighbor!
        openSideCount++;
        // Check if this is an intentional vertical fountain jet (fluid continues downward into catch basin).
        const landingHere = landsInCatchBasin(w, sx, sy, sz);
        const landingAdj = landsInCatchBasin(w, nx, sy, nz);
        const isAllowedJet =
          (zone?.allowFall && landingAdj.contained) ||
          (below.id === fluidId && landingHere.contained && landingAdj.contained);
        if (isAllowedJet) {
          fountainJetCount++;
          continue;
        }
        // Trace bounded spread to see where water escapes.
        const traceKey = keyOf(nx, sy, nz);
        if (checkedFlow.has(traceKey)) continue;
        const q = [[nx, sy, nz, 1, [[sx, sy, sz], [nx, sy, nz]]]];
        checkedFlow.add(traceKey);
        let escaped = false;
        let escapeInfo = null;
        let steps = 0;
        while (q.length && steps++ < Math.min(48, maxFlowSteps)) {
          const [cx, cy, cz, dist, path] = q.shift();
          const curZone = inAllowedZone(zones, cx, cy, cz);
          const under = stateOf(w, cx, cy - 1, cz);
          if (under.outside) {
            escaped = true;
            escapeInfo = { x: cx, y: cy, z: cz, path, reason: 'map_edge' };
            break;
          }
          if (isPassableForFluid(under, true) && !isFluidId(under.id)) {
            const drop = landsInCatchBasin(w, cx, cy, cz);
            if (!drop.contained || !curZone?.allowFall) {
              if (!curZone || !curZone.allowFall) {
                escaped = true;
                escapeInfo = { x: cx, y: cy, z: cz, path, reason: 'spill_down' };
                break;
              }
            }
          }
          if (dist < (fluidId === 'lava' ? 3 : 7) && (!zone || !curZone)) {
            escaped = true;
            escapeInfo = { x: cx, y: cy, z: cz, path, reason: 'outside_basin' };
            break;
          }
          if (dist < 4 && !blocksVerticalFlow(under.id, under.props)) {
            const nextKey = keyOf(cx, cy - 1, cz);
            if (!checkedFlow.has(nextKey) && path.length < 10) {
              checkedFlow.add(nextKey);
              q.push([cx, cy - 1, cz, dist + 1, [...path, [cx, cy - 1, cz]]]);
            }
          }
          if (dist < (fluidId === 'lava' ? 3 : 7) && q.length < 32) {
            for (const [ox, , oz] of DIRS) {
              const tx = cx + ox,
                tz = cz + oz;
              if (!w.inside(tx, cy, tz)) continue;
              const tk = keyOf(tx, cy, tz);
              if (checkedFlow.has(tk)) continue;
              const tst = stateOf(w, tx, cy, tz);
              if (isPassableForFluid(tst, false) && !isFluidId(tst.id) && path.length < 10) {
                checkedFlow.add(tk);
                q.push([tx, cy, tz, dist + 1, [...path, [tx, cy, tz]]]);
              }
            }
          }
        }
        if (escaped || !isAllowedJet) {
          const ex = escapeInfo || { x: nx, y: sy, z: nz, path: [[sx, sy, sz], [nx, sy, nz]], reason: 'open_side' };
          const bk = 'side:' + keyOf(sx, sy, sz) + '->' + keyOf(nx, sy, nz);
          if (!seenBreach.has(bk) && breaches.length < 256) {
            seenBreach.add(bk);
            const isProt = protectedSet?.has(keyOf(nx, sy, nz)) || false;
            breaches.push({
              code: 'FLUID_BREACH_SIDE',
              severity: isProt ? 'warn' : 'error',
              fluid: fluidId,
              x: ex.x,
              y: ex.y,
              z: ex.z,
              breachAt: [nx, sy, nz],
              source: [sx, sy, sz],
              path: ex.path,
              region: zone?.id || (sy < 0 ? 'river' : 'water_body'),
              risk: ex.reason === 'map_edge' || ex.reason === 'spill_down' ? 'high' : 'medium',
              protected: isProt,
              suggestion: isProt
                ? 'Protected zone: confirm retaining curb at ' + [nx, sy, nz].join(',')
                : 'Add retaining bank/bed block at ' + [nx, sy, nz].join(',')
            });
          }
        }
      }
    }

    // Group breaches by region for concise summary.
    const byRegion = {};
    for (const b of breaches) byRegion[b.region] = (byRegion[b.region] || 0) + 1;

    return {
      ok: breaches.length === 0,
      sources: totalSources,
      flowing: totalFlowing,
      openSide: openSideCount,
      openBelow: openBelowCount,
      mapEdge: mapEdgeCount,
      fountainJets: fountainJetCount,
      breaches,
      byRegion
    };
  }

  // Repair the CAUSE (missing bank/bed blocks) instead of deleting water.
  // Respects protected/user-edited cells unless allowProtected=true.
  function repair(w, opts = {}) {
    const bankBlock = opts.bankBlock || 'stone_bricks';
    const bedBlock = opts.bedBlock || 'sand';
    const protectedSet = opts.protectedSet || new Set();
    const allowProtected = !!opts.allowProtected;
    const report = inspect(w, { ...opts, protectedSet });
    const changes = [];
    const skippedProtected = [];
    const placed = new Set();

    const tryPlace = (x, y, z, id, reason) => {
      if (!w.inside(x, y, z)) return;
      const k = keyOf(x, y, z);
      if (placed.has(k)) return;
      if (protectedSet.has(k) && !allowProtected) {
        skippedProtected.push({ x, y, z, suggested: id, reason });
        return;
      }
      const cur = stateOf(w, x, y, z);
      if (cur.id !== 'air' && !isFluidId(cur.id)) return;
      placed.add(k);
      w.set(x, y, z, id);
      changes.push([x, y, z, id, reason]);
    };

    for (const b of report.breaches) {
      if (b.code === 'FLUID_OPEN_BELOW') {
        tryPlace(b.x, b.y, b.z, bedBlock, 'seal_bed');
      } else if (b.code === 'FLUID_BREACH_SIDE' || b.code === 'FLUID_MAP_EDGE') {
        const [bx, by, bz] = b.breachAt || [b.x, b.y, b.z];
        // For map edge breaches, place curb on the inside cell (the source cell stays water only if shifted;
        // better to replace the outermost boundary cell itself with a bank wall to stop void spilling).
        if (b.code === 'FLUID_MAP_EDGE') {
          const [sx, sy, sz] = b.source;
          if (!protectedSet.has(keyOf(sx, sy, sz)) || allowProtected) {
            w.set(sx, sy, sz, bankBlock);
            changes.push([sx, sy, sz, bankBlock, 'seal_edge']);
          } else {
            skippedProtected.push({ x: sx, y: sy, z: sz, suggested: bankBlock, reason: 'seal_edge' });
          }
        } else {
          // Only seal genuine empty perimeter cells directly adjacent to the water surface.
          // If the block is a bridge deck opening above water, lower bank curb to match ground/river rim.
          const under = stateOf(w, bx, by - 1, bz);
          if (under.id === 'air') tryPlace(bx, by - 1, bz, bedBlock, 'support_curb');
          tryPlace(bx, by, bz, bankBlock, 'seal_bank');
        }
      }
    }

    const after = inspect(w, { ...opts, protectedSet });
    return {
      before: report,
      after,
      changesCount: changes.length,
      changes: changes.slice(0, 500),
      skippedProtected
    };
  }

  // Post-export NBT volume fluid audit (reads decoded palette names including [level=N]).
  function auditVolume(vol) {
    const [W, H, L] = vol.size;
    const idxAt = (x, y, z) => (y * L + z) * W + x;
    const waterStates = vol.names.filter((n) => n.startsWith('minecraft:water') || n.startsWith('minecraft:lava'));
    let sources = 0,
      flowing = 0,
      openSide = 0,
      openBelow = 0,
      edge = 0;
    const sampleBreaches = [];
    for (let y = 0; y < H; y++) {
      for (let z = 0; z < L; z++) {
        for (let x = 0; x < W; x++) {
          const code = vol.indices[idxAt(x, y, z)];
          if (!code) continue;
          const raw = vol.names[code];
          const id = baseId(raw);
          if (id !== 'water' && id !== 'lava') continue;
          const props = parseProps(raw);
          const lvl = props.level !== undefined ? Number(props.level) : 0;
          if (lvl === 0) sources++;
          else flowing++;
          if (y === 0) {
            openBelow++;
          } else {
            const belowRaw = vol.names[vol.indices[idxAt(x, y - 1, z)]];
            if (!isFluidId(belowRaw) && !blocksVerticalFlow(baseId(belowRaw), parseProps(belowRaw))) {
              openBelow++;
              if (sampleBreaches.length < 32) sampleBreaches.push({ type: 'open_below', pos: [x, y, z], state: raw });
            }
          }
          for (const [dx, , dz] of DIRS) {
            const nx = x + dx,
              nz = z + dz;
            if (nx < 0 || nz < 0 || nx >= W || nz >= L) {
              edge++;
              if (sampleBreaches.length < 32) sampleBreaches.push({ type: 'map_edge', pos: [x, y, z], state: raw });
              break;
            }
            const nRaw = vol.names[vol.indices[idxAt(nx, y, nz)]];
            if (!isFluidId(nRaw) && !blocksHorizontalFlow(baseId(nRaw), parseProps(nRaw))) {
              openSide++;
              if (sampleBreaches.length < 32) sampleBreaches.push({ type: 'open_side', pos: [x, y, z], adj: [nx, y, nz], state: raw });
            }
          }
        }
      }
    }
    return { waterStates, sources, flowing, openSide, openBelow, edge, sampleBreaches };
  }

  root.SchemCityFluids = {
    version: '2.0.0',
    isFluidId,
    isWaterlogged,
    blocksHorizontalFlow,
    blocksVerticalFlow,
    inspect,
    repair,
    auditVolume,
    parseProps,
    baseId
  };
})(typeof window !== 'undefined' ? window : globalThis);
