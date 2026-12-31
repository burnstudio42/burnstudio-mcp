import { PNG } from 'pngjs';
import colors from '../engine/block-colors.json' with { type: 'json' };

const tints = {
  grass_block: [121,166,74], water: [55,137,203], lava: [250,94,15],
  spruce_leaves: [52,101,70], birch_leaves: [121,161,69], dark_oak_leaves: [59,105,38],
  lantern: [255,192,87], soul_lantern: [91,248,255], torch: [255,204,99],
  cobblestone: [126,125,124], glass: [139,199,219], grass: [90,149,58],
  smooth_stone: [159,158,158]
};

export function rgb(id) {
  if (tints[id]) return tints[id];
  if (id.endsWith('_leaves') && id !== 'cherry_leaves') return [84,140,51];
  const base = id.replace(/_(stairs|slab|wall|fence|fence_gate|door|trapdoor|pane|bed)$/, '');
  return colors[id] || colors[base] || colors[base + 's'] || colors[base + '_planks'] ||
    colors[base + '_wool'] || colors[base + '_side'] || colors[base + '_top'] ||
    colors[base.replace(/^(waxed_|smooth_)/, '')] || [148,139,125];
}

function shape(id, rot, half) {
  const full = [0,0,0,1,1,1];
  if (id.endsWith('_slab')) return [half === 'top' ? [0,.5,0,1,1,1] : [0,0,0,1,.5,1]];
  if (id.endsWith('_stairs')) {
    const upper = half === 'top';
    const step = [0, upper ? 0 : .5, 0, 1, upper ? .5 : 1, 1];
    step[[5,0,2,3][rot / 90]] = .5;
    return [[0, upper ? .5 : 0, 0, 1, upper ? 1 : .5, 1], step];
  }
  if (id.endsWith('_door')) return [rot % 180 ? [.4,0,0,.6,1,1] : [0,0,.4,1,1,.6]];
  if (/lantern$|torch$|poppy|dandelion/.test(id)) return [[.25,0,.25,.75,.7,.75]];
  if (id.endsWith('_bed')) return [[0,0,0,1,.56,1]];
  return [full];
}

// Orthographic projection. Each visible face is a parallelogram with a
// constant inverse transform from screen pixels to local block coordinates.
export function previewBuild(cells) {
  const width = 640, height = 512;
  const png = new PNG({ width, height });
  const pixels = png.data;
  const points = [...cells.values()];
  const u = [.84,0,-.54], v = [.235,-.9,.365];
  const project = ([x,y,z]) => [x*u[0]+z*u[2], x*v[0]+y*v[1]+z*v[2]];
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { cell } of points) {
    const [x,y] = project(cell);
    left = Math.min(left,x-.54); right = Math.max(right,x+.84);
    top = Math.min(top,y-.9); bottom = Math.max(bottom,y+.6);
  }
  const scale = Math.min(80, (width-54)/(right-left), (height-54)/(bottom-top));
  const cx = (width-scale*(left+right))/2, cy = (height-scale*(top+bottom))/2;
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const i = 4*(y*width+x);
    const t = 12*y/height - 13*((x/width-.5)**2 + (y/height-.5)**2);
    pixels[i] = 211+t; pixels[i+1] = 224+t; pixels[i+2] = 232+t; pixels[i+3] = 255;
  }
  const depth = new Float32Array(width*height).fill(-Infinity);
  const local = [0,0,0];
  const byId = new Map();
  for (const { id, cell, rot, half } of points) {
    if (!byId.has(id)) byId.set(id, {
      color: rgb(id), brick: /brick|tile|planks/.test(id), logs: /log|wood/.test(id),
      glow: /lantern|torch|glowstone/.test(id), glass: /glass|water/.test(id)
    });
    const m = byId.get(id);
    const [x,y,z] = cell;
    const [px,py] = project(cell);
    const seed = x*737 + y*373 + z*937;
    const boxes = shape(id, rot, half);
    const exposed = [!cells.has([x+1,y,z].join()), !cells.has([x,y+1,z].join()), !cells.has([x,y,z+1].join())];
    const shadow = cells.has([x-1,y+1,z+1].join()) || cells.has([x-2,y+3,z+2].join());
    for (const box of boxes) for (let a=0; a<3; a++) {
      if (!exposed[a] && box[a+3] === 1 && !/stairs|slab|door|lantern|torch/.test(cells.get(cell.map((p,i) => p+(i===a?1:0)).join()).id)) continue;
      const b = (a+1)%3, c = (a+2)%3;
      const det = u[b]*v[c] - u[c]*v[b];
      const ox = cx + scale*(px + u[a]*box[a+3]), oy = cy + scale*(py + v[a]*box[a+3]);
      const lowX = Math.max(0, Math.floor(ox + scale*(Math.min(0,u[b])+Math.min(0,u[c]))));
      const highX = Math.min(width-1, Math.ceil(ox + scale*(Math.max(0,u[b])+Math.max(0,u[c]))));
      const lowY = Math.max(0, Math.floor(oy + scale*(Math.min(0,v[b])+Math.min(0,v[c]))));
      const highY = Math.min(height-1, Math.ceil(oy + scale*(Math.max(0,v[b])+Math.max(0,v[c]))));
      const light = m.glow ? 1.15 : [.72,1.16,.98][a]*(shadow ? .82 : 1);
      local[a] = box[a+3];
      for (let j=lowY; j<=highY; j++) for (let i=lowX; i<=highX; i++) {
        const dx = (i+.5-ox)/scale, dy = (j+.5-oy)/scale;
        local[b] = (dx*v[c]-dy*u[c])/det;
        local[c] = (dy*u[b]-dx*v[b])/det;
        if (local[b]<box[b] || local[b]>box[b+3] || local[c]<box[c] || local[c]>box[c+3]) continue;
        const k = j*width+i, d = (x+local[0])*.54 + (y+local[1])*.485 + (z+local[2])*.84;
        if (d <= depth[k]) continue;
        depth[k] = d;
        const s = Math.floor(local[a===0?2:0]*12), t = Math.floor(local[a===1?2:1]*12);
        let shade = light + (((s*83 + t*31 + seed)*131 & 15)-7)*.006;
        if (m.brick && (t%6===0 || (s+Math.floor(t/6)*6)%12===0)) shade *= .82;
        if (m.logs && a!==1 && s%4===0) shade *= .8;
        if (m.glass) shade *= s===0 || t===0 || s===11 || t===11 || s+t===8 ? 1.18 : .75;
        for (let n=0;n<3;n++) pixels[k*4+n] = Math.min(255,Math.round(m.color[n]*shade + (n===2?6:2)));
      }
    }
  }
  return PNG.sync.write(png);
}
