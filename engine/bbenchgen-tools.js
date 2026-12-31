export function bbTools() {
  const lantern = [
    'mat bronze #A76334 metal', 'mat edge #E4A956 metal', 'mat light #63DACE glow',
    'group lamp - 0 0 0', 'group handle lamp 0 10 0',
    'box base lamp bronze 0 1 0 8 2 8',
    'box crystal lamp light 0 5 0 6 6 6',
    'box roof lamp bronze 0 9 0 8 2 8',
    'box crown lamp edge 0 10.5 0 4 1 4',
    'box left handle bronze -1.5 12 0 1 2 2',
    'box right handle bronze 1.5 12 0 1 2 2',
    'box bridge handle bronze 0 13.5 0 4 1 2',
    'paint base all 0 0 16 4 #D69248',
    'paint crystal south 3 3 2 5 #D8FFF0'
  ];
  const headphones = [
    'mat band #454A58 cloth', 'mat shell #393F50 metal', 'mat pad #262831 cloth',
    'group frame - 0 12 0',
    'box bridge frame band 0 13 0 14 2 2',
    ...[-1, 1].flatMap(s => [
      `box arm${s} frame band ${s * 6} 9 0 2 6 2`,
      `box housing${s} frame shell ${s * 6} 3 0 2 6 6`,
      `box pad${s} frame pad ${s * 4} 3 0 2 6 6`,
      `paint pad${s} ${s < 0 ? 'east' : 'west'} 6 4 4 8 #141822`,
      `paint housing${s} ${s < 0 ? 'west' : 'east'} 6 6 4 4 #ADC57D`
    ])
  ];
  const camera = [
    'mat body #464A57 metal', 'mat grip #30323D cloth', 'mat lens #303541 metal',
    'mat shutter #D9634E metal',
    'group camera - 0 0 0',
    'box body camera body 0 5 0 16 10 4',
    'box grip camera grip -6 5 3 4 10 2',
    'box finder camera body 1 11 0 6 2 4',
    'box shutter camera shutter -6 10.5 1 2 1 2',
    'box lens camera lens 1 5 4.5 8 8 5',
    'paint finder south 3 0 10 8 #EAE6D3',
    'paint finder south 3 8 10 8 #AAB7BD',
    'paint finder north 5 0 6 16 #1C2330',
    'paint body south 13 2 2 1 #BECBD2',
    'paint body south 14 5 1 1 #E07250',
    'paint body north 1 2 10 12 #202431',
    'paint body north 2 4 8 8 #3E6273',
    'paint body north 2 4 4 2 #668E99',
    'paint body north 2 6 2 2 #668E99',
    'paint body north 12 4 2 2 #9096A0',
    'paint body north 12 10 2 1 #222532',
    'paint lens east 0 0 3 16 #1F232E',
    'paint lens west 13 0 3 16 #1F232E',
    'paint lens up 0 13 16 3 #404654',
    'paint lens up 4 4 8 2 #777E89',
    'paint lens south 0 0 16 16 #191E29',
    'paint lens south 2 2 12 12 #254153',
    'paint lens south 4 2 8 2 #548998',
    'paint lens south 2 4 2 6 #548998',
    'paint lens south 4 4 8 8 #152A3B',
    'paint lens south 6 6 4 4 #101924',
    'paint lens south 4 4 4 2 #93D9CE',
    'paint lens south 4 4 2 2 #D9F9E6',
    'paint lens south 4 6 2 2 #578D9C',
    'paint lens south 10 8 2 4 #3F838E',
    'paint lens south 6 10 4 2 #3F838E',
    'paint lens south 8 12 4 2 #549AA0'
  ];

  // Local face axes point to the right and down on the atlas.
  const axes = {
    south: [1, -2, 3],
    north: [-1, -2, -3],
    east: [-3, -2, 1],
    west: [3, -2, -1],
    up: [1, 3, 2],
    down: [1, -3, -2]
  };
  function geometry(spec) {
    const points = [],
      tiles = [];
    const lo = [Infinity, Infinity, Infinity],
      hi = lo.map((n) => -n);
    const groups = new Map(spec.groups.map((g) => [g.key, g]));
    for (const box of spec.boxes) {
      const chain = [{ pivot: box.origin || box.center, rotation: box.rot }];
      for (let group = groups.get(box.group); group; group = groups.get(group.parent)) {
        if (group.rotation?.some(Boolean)) chain.push(group);
      }
      function rotate(p, point = false) {
        for (const { rotation, pivot } of chain) {
          if (point) for (let i = 0; i < 3; i++) p[i] -= pivot[i];
          rotation.forEach((degrees, i) => {
            if (!degrees) return;
            const angle = (degrees * Math.PI) / 180;
            const j = (i + 1) % 3,
              k = (i + 2) % 3,
              c = Math.cos(angle),
              s = Math.sin(angle);
            [p[j], p[k]] = [p[j] * c - p[k] * s, p[j] * s + p[k] * c];
          });
          if (point) for (let i = 0; i < 3; i++) p[i] += pivot[i];
        }
        return p;
      }
      for (const [side, dirs] of Object.entries(axes)) {
        if (box.disabledFaces?.includes(side)) continue;
        const rect = box.uv[side],
          index = tiles.push({ rect, key: box.key });
        const n = [0, 0, 0];
        n[Math.abs(dirs[2]) - 1] = Math.sign(dirs[2]);
        rotate(n);
        const len = Math.hypot(n[0], n[1], n[2]) || 1;
        n[0] /= len; n[1] /= len; n[2] /= len;
        for (const [u, v] of [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
          [1, 1],
          [0, 1]
        ]) {
          const p = [0, 0, 0];
          dirs.forEach((d, i) => {
            const a = Math.abs(d) - 1;
            p[a] = Math.sign(d) * box.size[a] * [u - 0.5, v - 0.5, 0.5][i];
          });
          for (let i = 0; i < 3; i++) p[i] += box.center[i];
          rotate(p, true).forEach((value, i) => {
            lo[i] = Math.min(lo[i], p[i]);
            hi[i] = Math.max(hi[i], p[i]);
          });
          points.push(...p, ...n, rect[2 * u], rect[2 * v + 1], index);
        }
      }
    }
    const center = lo.map((x, i) => (x + hi[i]) / 2);
    let radius = 0;
    for (let i = 0; i < points.length; i += 9) {
      for (let j = 0; j < 3; j++) points[i + j] -= center[j];
      radius = Math.max(radius, Math.hypot(points[i], points[i + 1], points[i + 2]));
    }
    radius = Math.max(2, radius);
    const floorY = -center[1] - 0.04;
    const step = radius <= 10 ? 4 : radius <= 28 ? 8 : 16;
    const gridHalf = Math.min(96, Math.max(step * 2, Math.ceil((radius * 1.35) / step) * step));
    const grid = [];
    for (let v = -gridHalf; v <= gridHalf; v += step) {
      const major = v % 16 === 0;
      const isAxis = v === 0;
      const colZ = isAxis ? [0.28, 0.58, 0.92] : major ? [0.48, 0.52, 0.60] : [0.40, 0.44, 0.52];
      const alphaZ = isAxis ? 0.52 : major ? 0.34 : 0.17;
      grid.push(
        v, floorY, -gridHalf, ...colZ, 0, 0, alphaZ,
        v, floorY, gridHalf, ...colZ, 0, 0, alphaZ
      );
      const colX = isAxis ? [0.88, 0.36, 0.36] : major ? [0.48, 0.52, 0.60] : [0.40, 0.44, 0.52];
      const alphaX = isAxis ? 0.52 : major ? 0.34 : 0.17;
      grid.push(
        -gridHalf, floorY, v, ...colX, 0, 0, alphaX,
        gridHalf, floorY, v, ...colX, 0, 0, alphaX
      );
    }
    const camDist = Math.max(radius * 3.5, Math.hypot(gridHalf, floorY, gridHalf) * 2.25);
    return {
      tiles,
      vertices: new Float32Array(points),
      gridVertices: new Float32Array(grid),
      radius,
      camDist
    };
  }

return {geometry,headphones,camera,lantern};
}
