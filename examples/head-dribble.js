// Usage: node examples/head-dribble.js <one slim actor .scene.json> [outputDir] [project|mp4]
import { connect, call } from './client.js';
import { resolve } from 'node:path';
import { add, sub, mul, lerp, curve, joint, pointDown, ramp, fmt, reduce, batch } from './motion.js';

// Scores are in 30 Hz beats. Render at half-beat intervals.
const weight = curve([
  // hips x, drop, hip depth, forward lean, twist, bank
  [0, 0, 0, 0, 0, 0, 0],
  [8, -0.4, 0.15, 0, 4, 9, 2],
  [15, -0.72, 0.7, -0.35, 8, -11, 5],
  [23, 0.1, 0.18, 0, 1, 0, 0],
  [30, 0, 0.96, -0.3, 6, 0, -1],
  [36, 0.2, 0.04, 0.3, -5, 2, -1],
  [46, -0.25, 0.25, 0, -3, -9, 4],
  [57, -1, 0.87, -0.25, 4, -13, 7],
  [66, -0.48, 0.3, 0, -1, -9, 4],
  [78, -0.22, 0.55, 0, 2, -15, 2],
  [87, -0.7, 0.74, 0, 3, -12, 5],
  [94, -0.35, 0.2, 0.3, -4, -12, 4],
  [101, 1, 0.62, 0, 3, -17, -5],
  [111, 1.66, 1.75, -1, 18, -7, -13],
  [118, 1.1, 1.05, -0.8, 11, -18, -9],
  [123, 0.9, 0.72, -0.3, 9, -14, -8],
  [131, 1.66, 1.96, -1, 24, -19, -13],
  [139, 1.22, 1.45, -1, 14, -23, -10],
  [145, 0.28, 1.6, -1.2, 19, -27, -6],
  [153, -1.65, 2.25, -1.4, 22, 17, 14],
  [162, -1.2, 1.5, -1, 16, 24, 10],
  [169, 0.33, 1.97, -1, 24, 0, -2],
  [177, 1.51, 1.48, -1, 14, -17, -11],
  [184, 0.93, 0.8, 0, 7, -9, -5],
  [191, 1.05, 1.51, -0.65, 19, -13, -10],
  [199, 0.15, 0.07, 0.45, -8, -11, 3],
  [206, -0.3, 0.12, 0.1, -6, -2, 2],
  [212, 0.1, 1.23, -0.53, 8, 2, -2],
  [218, -0.3, 0.5, 0, -2, -4, 2],
  [226, 0.3, 0.22, 0.1, 2, 6, -2],
  [235, -0.05, 0.08, 0, 1, -1, 0.3],
  [239.5, 0, 0, 0, 0, 0, 0]
]);
const stride = curve([
  [0, 0, 0],
  [9, 0, 0],
  [17, 0, 1.1],
  [26, 1.8, 1.1],
  [52, 1.8, 1.1],
  [60, 2.7, 1.1],
  [92, 2.7, 1.1],
  [107, 2.7, 3.8],
  [142, 2.7, 3.8],
  [153, 4.1, 3.8],
  [194, 4.1, 3.8],
  [208, 2, 3.8],
  [214, 2, 3.8],
  [224, 2, 0],
  [234, 0, 0],
  [239.5, 0, 0]
]);
const look = curve([
  [0, 0, 0, 0],
  [7, 4, 20, -7],
  [14, 2, -16, 4],
  [22, -3, 1, 0],
  [29, 5, 0, 0],
  [36, -1, 0, 0],
  [44, -4, 42, 6],
  [56, 0, 199, 0],
  [64, 0, 372, 0],
  [79, 0, 766, 0],
  [92, 0, 1063, 0],
  [101, 0, 1095, 0],
  [111, 0, 1080, 0],
  [122, 0, 1135, 0],
  [131, 0, 1170, 0],
  [140, 0, 1150, 0],
  [152, 0, 1065, 0],
  [161, 0, 1050, 0],
  [171, 0, 1100, 0],
  [183, 0, 1125, 0],
  [191, -3, 1140, 3],
  [199, 0, 1260, -6],
  [205, 0, 1390, 4],
  [211, 0, 1440, 0],
  [214, 13, 1444, -3],
  [220, -5, 1426, 5],
  [227, 6, 1460, -5],
  [235, -2, 1436, 2],
  [239.5, 0, 1440, 0]
]);
// Free hand counterbalances the load; the two hands meet the head at different times.
const handL = curve([
  [0, 0, 6],
  [9, 14, 10],
  [15, -13, 48],
  [20, -17, 119],
  [27, 0, 178],
  [36, -3, 177],
  [42, -17, 152],
  [48, -17, 110],
  [55, -12, 83],
  [61, -9, 96],
  [75, -10, 91],
  [84, -12, 94],
  [90, -14, 86],
  [95, -21, 112],
  [100, -19, 116],
  [107, -22, 41],
  [112, -12, 32],
  [119, -20, 69],
  [123, -19, 76],
  [129, -12, 38],
  [134, -28, 58],
  [139, -43, 73],
  [146, -66, 10],
  [153, -31, 39],
  [160, 3, 44],
  [166, -38, 55],
  [173, -67, 47],
  [180, -25, 59],
  [186, -17, 77],
  [192, -12, 71],
  [198, -15, 118],
  [204, -15, 137],
  [209, -3, 177],
  [214, 0, 175],
  [221, -13, 114],
  [229, 13, 24],
  [234, 5, 2],
  [239.5, 0, 6]
]);
const handR = curve([
  [0, 0, -6],
  [8, -9, -9],
  [16, 8, -39],
  [22, -10, -134],
  [28, 0, -178],
  [36, -1, -177],
  [41, -22, -152],
  [51, -26, -47],
  [59, 15, -26],
  [73, 6, -16],
  [85, -11, -22],
  [96, 8, -42],
  [108, -6, -64],
  [121, -19, -36],
  [132, -23, -48],
  [141, -15, -67],
  [147, -53, -54],
  [154, -32, -53],
  [160, -30, -66],
  [166, -58, -19],
  [174, -36, -52],
  [181, 8, -45],
  [192, 10, -62],
  [200, -16, -98],
  [205, -16, -135],
  [210, 1, -178],
  [215, -9, -172],
  [219, -19, -120],
  [227, 7, -27],
  [232, 8, -9],
  [237, -3, -4],
  [239.5, 0, -6]
]);
// Centre of the head, not the neck joint. Each airborne interval is its own parabola.
// The two crossover passes travel in front of the chest.
const bounce = [
  [102, 22.7, 23.5, 5],
  [111, 22.2, 4.5, 5],
  [122, 21.1, 14.4, 5.1],
  [131, 22.4, 4.5, 6.8],
  [140, 19.5, 12.9, 9.5],
  [151, -4, 4.5, 11],
  [160, -20.3, 13.7, 8.5],
  [170, 1.8, 4.5, 12],
  [181, 21.8, 17.3, 6],
  [186, 22.3, 19.8, 5],
  [191, 21.8, 19, 4],
  [198, 16.7, 30.7, 4],
  [203, 10.8, 37.2, 2],
  [207, 3.6, 35.6, 1],
  [212, 0, 28, 0]
];
const pass = curve(bounce),
  lift = curve([
    [26, 0, 28, 0],
    [30, 0, 27, 0],
    [36, 0, 32.9, 0],
    [41, 2.7, 36, 1],
    [48, 11, 33.1, 2],
    [56, 15, 27, 3],
    [84, 15, 27, 3],
    [92, 15, 28, 3],
    [96, 17.9, 31, 3.6],
    [102, 22.7, 23.5, 5]
  ]);
function airborne(t) {
  for (let i = 0; i < 8; i++) {
    const [f, ...a] = bounce[i],
      [g, ...b] = bounce[i + 1];
    if (t < f || t > g) continue;
    const u = (t - f) / (g - f),
      p = lerp(a, b, u);
    p[1] += Math.abs(b[1] - a[1]) * u * (1 - u);
    return p;
  }
  return pass(t);
}
function frame(t) {
  const [x, drop, z, lean, yaw, roll] = weight(t);
  const hip = [x, 12 - drop, z],
    body = [lean, yaw, roll],
    R = joint(body),
    neck = add(hip, R([0, 12, 0]));
  const result = { body: [...sub(hip, [0, 12, 0]), ...body] },
    arms = {};
  for (let side of [-1, 1]) {
    const j = side === -1 ? 0 : 1,
      limb = j ? 'left' : 'right';
    const anchor = [side * 2.02, 12, 0],
      pivot = add(hip, [side * 2.02, 0, 0]);
    const foot = [side * (2.02 + stride(t)[j]), 0, side * 0.56 * stride(t)[j]];
    for (const [a, b] of j
      ? [
          [9, 17],
          [92, 107],
          [214, 224]
        ]
      : [
          [17, 26],
          [52, 60],
          [142, 153],
          [194, 208],
          [224, 234]
        ])
      if (t > a && t < b) foot[1] += Math.sin((Math.PI * (t - a)) / (b - a)) * 0.94;
    const d = sub(foot, pivot),
      leg = pointDown(d, side);
    const corner = joint(leg),
      extra = Math.abs(corner([2, 0, 0])[1]) + Math.abs(corner([0, 0, 2])[1]);
    result[limb + 'Leg'] = [
      ...sub(pivot, anchor),
      ...leg,
      1,
      (Math.hypot(...d) / 12) * (1 - extra / Math.abs(d[1])),
      1
    ];
    const shoulder = add(hip, R([side * 5.5, 10, 0]));
    const [pitch, bank] = (j ? handL : handR)(t);
    arms[limb] = { shoulder, rot: [pitch, 0, bank], side };
  }
  const rot = look(t),
    up = joint(rot)([0, 4, 0]),
    attached = add(neck, up);
  const palm = add(arms.left.shoulder, joint(arms.left.rot)([0, -9, 0]));
  const spin = add(palm, [0, 6.28, 0]);
  let center = t < 102 ? lift(t) : airborne(t);
  center = lerp(center, attached, 1 - ramp(29, 37, t) + ramp(206, 212, t));
  center = lerp(center, spin, ramp(47, 55, t) * (1 - ramp(91, 97, t)));
  for (const [limb, { shoulder, rot, side }] of Object.entries(arms)) {
    let reach = 0;
    for (const [a, peak, b] of side > 0
      ? [
          [98, 103, 111],
          [112, 122, 131],
          [132, 140, 148],
          [171, 181, 187]
        ]
      : [[150, 160, 169]])
      reach = Math.max(reach, ramp(a, peak - 2, t) * (1 - ramp(peak + 2, b, t)));
    const dir = sub(center, shoulder),
      aim = pointDown(dir, side);
    const target = lerp(rot, aim, reach);
    const grip = 1 - ramp(2, 5, Math.min(Math.abs(t - 31), Math.abs(t - 210)));
    const off = sub(shoulder, [side * 5.5, 22, 0]);
    off[0] += side * grip * 0.7;
    // Reach to the surface, allowing for the diagonal of the turning cube.
    const normal = mul(dir, 1 / Math.hypot(...dir));
    const local = joint([0, -look(t)[1], 0])(normal);
    const length = (Math.hypot(...dir) - 4.5 / Math.max(...local.map(Math.abs))) / 10;
    result[limb + 'Arm'] = [...off, ...target, 1, 1 + reach * (Math.max(0.9, Math.min(1.06, length)) - 1), 1];
  }
  result.head = [...sub(sub(center, up), [0, 24, 0]), ...rot];
  return result;
}
const frames = Array.from({ length: 480 }, (_, i) => frame(i / 2));
const groups = [['duration 480', 'camera 1.8 18.4 0 3 1 79 38']];
for (const part of Object.keys(frames[0])) {
  const samples = frames.map((p) => p[part]);
  const tol = [0.048, 0.048, 0.048, 0.65, 0.65, 0.65, 0.005, 0.005, 0.005].slice(0, samples[0].length);
  const locked = part === 'head' ? bounce.map(([f]) => 2 * f) : [];
  for (const f of reduce(samples, tol, locked)) {
    const v = fmt(samples[f]);
    if (!v.every(Number.isFinite)) throw Error([part, f, ...v].join(' '));
    groups.push(
      ['position', 'rotation', 'scale']
        .slice(0, v.length / 3)
        .map((prop, k) => ['key', f, 'c1', part, prop, ...v.slice(k * 3, k * 3 + 3), 'linear'].join(' '))
    );
  }
}
const [source, outputDir, format = 'mp4'] = process.argv.slice(2);
const client = await connect();
try {
  const args = {
    prompt: 'Gareld spins his own head, dribbles across his body and catches it.',
    source: resolve(source),
    name: 'Gareld Head Dunk Flow',
    clearAnimation: true,
    format: 'project',
    preview: false,
    frame: 156,
    fps: 60,
    width: 1280,
    height: 720,
    ...(outputDir ? { outputDir: resolve(outputDir) } : {})
  };
  let plan = (await call(client, 'scenecreator_prepare', args)).data;
  if (!plan.current || plan.current.players.length !== 1 || plan.current.players[0].model !== 'slim')
    throw Error('Expected configured scene with one slim player');
  let file = args.source;
  for (const [i, steps] of batch(groups).entries()) {
    const info = (
      await call(client, 'scenecreator_render', { ...plan.renderArgs, source: file, clearAnimation: !i, steps })
    ).data;
    file = info.files.project;
  }
  console.log(file);
  if (format === 'mp4') {
    const response = await client.callTool(
      {
        name: 'scenecreator_export',
        arguments: {
          source: file,
          format,
          frame: 156,
          width: 1280,
          height: 720,
          preview: false,
          ...(outputDir ? { outputDir: resolve(outputDir) } : {})
        }
      },
      undefined,
      { timeout: 600000 }
    );
    if (response.isError) throw Error(response.content[0].text);
    console.log(response.content[0].text);
  }
} finally {
  await client.close();
}
