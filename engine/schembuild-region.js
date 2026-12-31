/* Inclusive Minecraft cell bounds. Selection is editor state, never part of a schematic. */
(() => {
  'use strict';
  const tools = window.BurnStudioSceneBlocks;
  const box = (a, b) => ({
    min: a.map((v, i) => Math.min(v, b[i])),
    max: a.map((v, i) => Math.max(v, b[i]))
  });
  const dimensions = (area) => area.max.map((v, i) => v - area.min[i] + 1);
  function connected(start, occupied) {
    if (!start || !occupied.has(start.join())) return null;
    const queue = [start],
      members = new Set([start.join()]);
    const area = box(start, start);
    for (const cell of queue) {
      for (let i = 0; i < 3; i++) {
        area.min[i] = Math.min(area.min[i], cell[i]);
        area.max[i] = Math.max(area.max[i], cell[i]);
        for (const offset of [-1, 1]) {
          const neighbor = cell.slice();
          neighbor[i] += offset;
          const key = neighbor.join();
          if (!members.has(key) && occupied.has(key)) {
            members.add(key);
            queue.push(neighbor);
          }
        }
      }
    }
    return { ...area, members };
  }

  // A door or bed intersecting the boundary belongs entirely to the protected side.
  function partition(blocks, defs, area) {
    if (!area) return { editable: blocks, fixed: [], allows: () => true };
    const editable = [],
      fixed = [],
      locked = new Set();
    const inside = (cell) =>
      area.members ? area.members.has(cell.join()) : cell.every((v, i) => v >= area.min[i] && v <= area.max[i]);
    for (const block of blocks) {
      const cells = tools.footprint(block, defs);
      if (cells.every(inside)) editable.push(block);
      else {
        fixed.push(block);
        for (const cell of cells) locked.add(cell.join());
      }
    }
    const allows = (cell) => inside(cell) && !locked.has(cell.join());
    return { editable, fixed, allows };
  }

  // Compress the actual hand-built geometry into disjoint same-material cuboids.
  function describe(blocks, area) {
    const cells = new Map(blocks.map((b) => [b.cell.join(), b]));
    const pieces = [];
    for (const first of blocks) {
      if (!cells.has(first.cell.join())) continue;
      const lo = first.cell,
        hi = lo.slice();
      const matches = (x, y, z) => {
        const b = cells.get(x + ',' + y + ',' + z);
        return b && b.id === first.id && b.rot === first.rot && b.half === first.half;
      };
      while (matches(hi[0] + 1, lo[1], lo[2])) hi[0]++;
      rows: while (true) {
        for (let x = lo[0]; x <= hi[0]; x++) if (!matches(x, hi[1] + 1, lo[2])) break rows;
        hi[1]++;
      }
      layers: while (true) {
        for (let x = lo[0]; x <= hi[0]; x++)
          for (let y = lo[1]; y <= hi[1]; y++) if (!matches(x, y, hi[2] + 1)) break layers;
        hi[2]++;
      }
      for (let x = lo[0]; x <= hi[0]; x++)
        for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) cells.delete(x + ',' + y + ',' + z);
      pieces.push({
        volume: hi.reduce((n, v, i) => n * (v - lo[i] + 1), 1),
        line: [...lo, ...hi, first.id, first.rot, first.half || ''].join(' ').trim()
      });
    }
    const cap = 280;
    if (pieces.length > cap) pieces.sort((a, b) => b.volume - a.volume);
    return {
      selection: area ? { min: area.min, max: area.max, connectedOnly: !!area.members } : null,
      blockCount: blocks.length,
      format: 'inclusive x1 y1 z1 x2 y2 z2 id rotation [half]',
      omitted: Math.max(0, pieces.length - cap),
      boxes: pieces.slice(0, cap).map((p) => p.line)
    };
  }

  function merge(scope, result, defs) {
    for (const block of result) {
      if (!tools.footprint(block, defs).every(scope.allows))
        throw Error('Block crosses the selection boundary: ' + block.id);
    }
    const original = new Map(scope.editable.map((b) => [b.cell.join(), b]));
    if (
      result.length === original.size &&
      result.every((b) => {
        const old = original.get(b.cell.join());
        return old && old.id === b.id && old.rot === b.rot && old.half === b.half;
      })
    )
      throw Error('Nothing changed inside the selection. Use current.geometry coordinates.');
    return scope.fixed.concat(result);
  }
  function cosmetic(request) {
    return (
      /улучш|красивее|детализац|добавь детал|состар|приукра|украс|отделк|improve|prettier|beautif|add detail|refine|weather the/i.test(
        request
      ) && !/с нуля|полностью перестрой|заново|from scratch|rebuild|new build/i.test(request)
    );
  }
  function checkEdit(before, after, request) {
    if (!before.length) return;
    const previous = new Map(before.map((b) => [b.cell.join(), b.id]));
    const colors = new Set();
    let ornate = 0,
      retained = 0;
    const protect = cosmetic(request) && !/замени окна|убери окна|удали|remove|demolish|replace windows/i.test(request);
    for (const { id, cell } of after) {
      const old = previous.get(cell.join());
      if (old) {
        retained++;
        previous.delete(cell.join());
      }
      if (old === id) continue;
      if (protect && old && /glass|_door$/.test(old) && !/glass|_door$/.test(id))
        throw Error('Keep existing glazing and openings. Use accent on opaque walls.');
      if (/glazed_terracotta|^gold_block$/.test(id)) ornate++;
      const hue =
        /^(red|orange|yellow|lime|green|cyan|blue|light_blue|purple|magenta|pink)_(?:wool|concrete|terracotta|glazed_terracotta)$/.exec(
          id
        );
      if (hue) colors.add(hue[1]);
    }
    if (protect && [...previous.values()].some((id) => /glass|_door$/.test(id)))
      throw Error('Restore the original windows and doors. Use accent on opaque walls.');
    if (protect && retained < before.length * 0.8)
      throw Error('This edit removes too much of the existing structure. Keep geometry and improve details in place.');
    if (
      protect &&
      (colors.size > 2 || ornate > 0) &&
      !/радуг|разноцвет|пёстр|пестр|ярк|золот|глазур|rainbow|multi.?colou?r|vibrant|gold|glazed/i.test(request)
    )
      throw Error(
        'Too many unrelated colors or ornate blocks. Keep existing hues. Use accent base_id with current.accents.'
      );
  }
  window.SchemBuildRegion = { box, dimensions, connected, partition, describe, merge, checkEdit, cosmetic };
})();
