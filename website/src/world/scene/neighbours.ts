import { LIGHT, type Style } from '../builder.ts';
import { add, cross, mul, norm, random, sub, type Random, type Vec } from '../math.ts';
import { HOMES, type Home } from './homes.ts';
import { CONCRETE, IRON, MATERIAL, PLASTIC, ROOF } from './materials.ts';
import type { Scene } from './scene.ts';
import { ground } from './terrain.ts';

export { HOMES };

/** The houses around: walls of stone or plaster, balconies, shutters, and a tank on every flat roof. */
export function neighbours(scene: Scene) {
  HOMES.forEach((h, i) => building(scene, h, 100 + i));
}

const FLOOR = 3.1;
/** The slab of every floor sticks out of the walls this far. */
const EDGE = 0.08;
const SLAB: Style = { ...CONCRETE, colour: '#bbb5a7' };
const PLASTER = ['#d3ccbd', '#d9d5ca', '#cbbca9', '#c5bfb2', '#d1c4b6'];
const LIMESTONE = ['#cfc3a9', '#c9bda6', '#d3c9b4'];
const SHUTTERS = ['#5f6b5e', '#7b6a57', '#8f8f88', '#59646a'];
const PALE: Style = { colour: '#d8d3c6', light: LIGHT.one };

/** One side of a house: a point on it by metres to the right, height, and distance from the wall. */
interface Side {
  at: (right: number, height: number, off: number) => Vec;
  right: Vec;
  half: number;
  front: boolean;
}

interface Look {
  /** Further away, the small parts are left out: 2 close, 1 in sight, 0 far. */
  detail: number;
  shutters: string | null;
  arches: boolean;
  railing: 'iron' | 'wall';
}

function building(scene: Scene, h: Home, seed: number) {
  const b = scene.solid;
  const r = random(seed);
  const [W, D] = [h.wide / 2, h.deep / 2];
  const tall = h.floors * FLOOR + 0.4;
  const far = Math.hypot(h.x, h.z);
  const look: Look = {
    detail: far < 80 ? 2 : far < 125 ? 1 : 0,
    shutters: r() < 0.65 ? r.pick(SHUTTERS) : null,
    arches: h.roof === 'red',
    railing: r() < 0.6 ? 'iron' : 'wall',
  };
  const built = r() < 0.5;
  const walls: Style = {
    colour: r.pick(built ? LIMESTONE : PLASTER),
    material: built ? MATERIAL.stone : MATERIAL.plaster,
  };

  b.within([h.x, ground(h.x, h.z), h.z], h.angle, () => {
    b.box(-W, -1.5, -D, W, tall, D, { ...walls, density: 0.13, light: LIGHT.map }, 'y-y+');
    for (let f = 1; f <= h.floors; f++) {
      const top = f === h.floors;
      const y = f * FLOOR + (top ? 0.2 : 0);
      const slab: Style = { ...SLAB, light: LIGHT.one, probe: [W + 0.6, 0, 0] };
      if (look.detail || top) b.box(-W - EDGE, y, -D - EDGE, W + EDGE, y + 0.2, D + EDGE, slab, top ? 'y-y+' : 'y-');
    }
    const sides: Side[] = [
      { at: (s, y, off) => [s, y, D + off], right: [1, 0, 0], half: W, front: true },
      { at: (s, y, off) => [W + off, y, -s], right: [0, 0, -1], half: D, front: false },
      { at: (s, y, off) => [-s, y, -D - off], right: [-1, 0, 0], half: W, front: false },
    ];
    for (const side of sides) facade(scene, side, h.floors, look, r);
    if (h.roof === 'red') hippedRoof(scene, W, D, tall, r.pick(['#944631', '#9b503a', '#8a422d']));
    else flatRoof(scene, W, D, tall, walls, look, r);
  });
}

/** Windows stand above each other in even bays. The front has balconies, and in old houses three arches in the middle. */
function facade(scene: Scene, side: Side, floors: number, look: Look, r: Random) {
  const b = scene.solid;
  const { at, right, half, front } = side;
  const bays = Math.round((half * 2) / 3.2);
  const bay = (half * 2) / bays;
  const middle = Math.floor(bays / 2);
  const wide = r.between(1.05, 1.35);
  const deep = 1.35;
  const open = front && look.detail > 0;
  // The balcony takes the middle bays, or all but the last.
  const [first, last] = r() < 0.5 && bays > 3 ? [0, bays - 2] : [middle - 1, middle + (bays % 2)];

  for (let f = 0; f < floors; f++) {
    const y = f * FLOOR;
    const chart = b.single(at(0, y + 1.6, front && f > 0 ? 0.7 : 0.4));
    const pane = (centre: number, width: number, low: number, high: number, arch = false) => {
      const lit: Style = { colour: '#39424b', material: MATERIAL.farWindow, extra: Math.floor(r() * 255), chart };
      const rise = arch ? width / 2 : 0;
      const shape: [number, number][] = [
        [0, 0],
        [1, 0],
        ...(arch
          ? round(rise / (high - low))
          : ([
              [1, 1],
              [0, 1],
            ] satisfies [number, number][])),
      ];
      const edge = 0.09;
      const frame = { ...PALE, chart };
      const [w, tall] = [width + 2 * edge, high - low + 2 * edge];
      b.plate(at(centre - w / 2, low - edge, 0.02), mul(right, w), [0, tall, 0], shape, frame);
      b.plate(at(centre - width / 2, low, 0.035), mul(right, width), [0, high - low, 0], shape, lit);
      if (!look.shutters || !look.detail || arch) return;
      for (const s of [centre - width - 0.1, centre + width / 2 + 0.1])
        b.face(at(s, low, 0.05), mul(right, width / 2), [0, high - low, 0], { colour: look.shutters, chart });
    };
    for (let i = 0; i < bays; i++) {
      const centre = -half + (i + 0.5) * bay;
      const onBalcony = front && f > 0 && i >= first && i <= last;
      if (front && look.arches && f === floors - 1 && i === middle) {
        for (const s of [-1.05, 0, 1.05]) pane(centre + s, 0.86, y + 0.35, y + 2.75, true);
        continue;
      }
      if (front && f === 0 && i === middle) {
        b.face(at(centre - 0.6, 0, 0.03), mul(right, 1.2), [0, 2.3, 0], { colour: '#5b4838', chart });
        continue;
      }
      if (front && f === 0 && i === bays - 1 && r() < 0.6) {
        b.face(at(centre - 1.25, 0, 0.03), mul(right, 2.5), [0, 2.35, 0], { colour: '#83888a', chart });
        continue;
      }
      // Between two doors there is room for the open shutters of both.
      pane(centre, onBalcony ? Math.min(1.5, bay * 0.46) : wide, y + (onBalcony ? 0.3 : 1), y + 2.4);
    }
    if (open && f > 0)
      balcony(scene, side, -half + first * bay + 0.3, -half + (last + 1) * bay - 0.3, y, deep, look, chart);
  }
}

/** The upper edge of an arch, from right to left, as shares of width and height. */
const round = (rise: number): [number, number][] =>
  Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * Math.PI;
    return [0.5 + Math.cos(a) / 2, 1 - rise + Math.sin(a) * rise];
  });

function balcony(
  scene: Scene,
  side: Side,
  from: number,
  to: number,
  y: number,
  deep: number,
  look: Look,
  chart: number,
) {
  const b = scene.solid;
  const { at } = side;
  const box = (s0: number, y0: number, o0: number, s1: number, y1: number, o1: number, style: Style) => {
    const [p, q] = [at(s0, y0, o0), at(s1, y1, o1)];
    b.box(p[0], y0, p[2], q[0], y1, q[2], { light: LIGHT.one, ...style });
  };
  const concrete: Style = { ...CONCRETE, colour: '#bdb7a9', probe: [0, 0.2, 0.9] };
  box(from, y + 0.02, EDGE, to, y + 0.2, deep, concrete);
  if (look.railing === 'wall') {
    box(from, y + 0.2, deep - 0.1, to, y + 1.05, deep, concrete);
    box(from, y + 0.2, 0, from + 0.1, y + 1.05, deep - 0.1, concrete);
    box(to - 0.1, y + 0.2, 0, to, y + 1.05, deep - 0.1, concrete);
    return;
  }
  const iron: Style = { ...IRON, colour: '#3b3c3b', chart };
  for (const h of [0.32, 1.08]) {
    b.bar(at(from, y + h, deep - 0.05), at(to, y + h, deep - 0.05), 0.05, iron);
    for (const s of [from, to]) b.bar(at(s, y + h, 0), at(s, y + h, deep - 0.05), 0.05, iron);
  }
  const bars = Math.round((to - from) / (look.detail > 1 ? 0.24 : 0.5));
  for (let i = 0; i <= bars; i++) {
    const s = from + ((to - from) * i) / bars;
    b.face(at(s - 0.015, y + 0.3, deep - 0.05), mul(side.right, 0.03), [0, 0.8, 0], iron);
  }
}

/** Parapet, stair room, water tanks, and sometimes the columns of a floor that will be built one day. */
function flatRoof(scene: Scene, W: number, D: number, tall: number, walls: Style, look: Look, r: Random) {
  const b = scene.solid;
  const [w, d] = [W + EDGE, D + EDGE];
  b.face([-w, tall, d], [2 * w, 0, 0], [0, 0, -2 * d], { ...SLAB, density: 0.13 });
  const rim: Style = { ...walls, light: LIGHT.one };
  const t = 0.18;
  for (const [x0, z0, x1, z1] of [
    [-W, D - t, W, D],
    [-W, -D, W, -D + t],
    [-W, -D + t, -W + t, D - t],
    [W - t, -D + t, W, D - t],
  ])
    b.box(x0, tall, z0, x1, tall + 0.75, z1, { ...rim, probe: [0, 0.5, 0] }, 'y-');
  const [x, z] = [-W * r.between(0.35, 0.6), -D * 0.45];
  b.box(x - 1.5, tall, z - 1.6, x + 1.5, tall + 2.4, z + 1.6, { ...walls, light: LIGHT.few }, 'y-y+');
  b.box(x - 1.7, tall + 2.4, z - 1.8, x + 1.7, tall + 2.56, z + 1.8, { ...CONCRETE, light: LIGHT.one });
  b.face([x - 0.5, tall, z + 1.62], [0.95, 0, 0], [0, 2, 0], {
    colour: '#6a5346',
    light: LIGHT.one,
    probe: [0, 0, 0.2],
  });
  const sides = look.detail > 1 ? 14 : 8;
  const tank = (tx: number, ty: number, tz: number, k: number, colour: string) =>
    b.turned(
      [tx, ty, tz],
      [
        [0.58 * k, 0],
        [0.58 * k, 1.05 * k],
        [0.4 * k, 1.28 * k],
        [0.14 * k, 1.34 * k],
        [0, 1.4 * k],
      ],
      sides,
      { ...PLASTIC, colour, light: LIGHT.one },
    );
  tank(x - 0.7, tall + 2.56, z, 1, '#c6ccce');
  tank(x + 0.75, tall + 2.56, z + 0.2, 0.9, r.pick(['#c6ccce', '#7d8c96', '#3c4144']));
  if (!look.detail) return;
  if (r() < 0.6)
    for (const cx of [-W + 0.5, 0.2, W - 0.5])
      for (const cz of [-D + 0.5, D - 0.5])
        b.box(cx - 0.18, tall, cz - 0.18, cx + 0.18, tall + 1.5, cz + 0.18, { ...CONCRETE, light: LIGHT.one }, 'y-');
  else heater(scene, W * 0.45, tall, D * 0.1);
}

/** Hot water from the sun: a dark collector under its tank. */
function heater(scene: Scene, x: number, y: number, z: number) {
  const b = scene.solid;
  b.face([x - 0.95, y + 0.3, z + 0.7], [1.9, 0, 0], [0, 0.85, -1.05], {
    colour: '#232c35',
    material: MATERIAL.metal,
    light: LIGHT.one,
  });
  const axle = (s: number): Vec => [x + s, y + 1.3, z - 0.45];
  b.drum(axle(-1.05), axle(1.05), 0.24, PLASTIC, 9);
  for (const s of [-0.85, 0.85])
    b.bar([x + s, y, z - 0.45], [x + s, y + 1.1, z - 0.45], 0.06, { ...IRON, colour: '#8a8f90' });
}

function hippedRoof(scene: Scene, W: number, D: number, tall: number, colour: string) {
  const b = scene.solid;
  const e = 0.55;
  const ridge = Math.max(0, W - D);
  const style: Style = { ...ROOF, colour, light: LIGHT.one };
  const y = tall - 0.05;
  const eaves: Vec[] = [
    [-W - e, y, D + e],
    [W + e, y, D + e],
    [W + e, y, -D - e],
    [-W - e, y, -D - e],
  ];
  const top = tall + Math.min(W, D) * 0.62;
  const [west, east]: Vec[] = [
    [-ridge, top, 0],
    [ridge, top, 0],
  ];
  const plane = (points: Vec[]) => {
    const n = norm(cross(sub(points[1], points[0]), sub(points[points.length - 1], points[0])));
    const chart = b.single(add(mul(points.reduce(add), 1 / points.length), mul(n, 0.2)), n);
    const v = points.map((p) => b.vertex(p, n, style, chart, 0, 0));
    for (let i = 1; i < v.length - 1; i++) b.triangle(v[0], v[i], v[i + 1]);
  };
  plane([eaves[0], eaves[1], east, west]);
  plane([eaves[1], eaves[2], east]);
  plane([eaves[2], eaves[3], west, east]);
  plane([eaves[3], eaves[0], west]);
  // Boards under the edge, and the chimney.
  b.box(
    -W - e,
    y - 0.16,
    -D - e,
    W + e,
    y - 0.005,
    D + e,
    { ...PALE, colour: '#c9bfae', probe: [0, 0, D + e + 0.3] },
    'y+',
  );
  const [cx, cz] = [W * 0.35, -D * 0.4];
  b.box(cx, top - D * 0.42, cz, cx + 0.46, top + 0.5, cz + 0.46, { ...PALE, material: MATERIAL.plaster }, 'y-');
  b.box(cx - 0.07, top + 0.5, cz - 0.07, cx + 0.53, top + 0.58, cz + 0.53, { ...CONCRETE, light: LIGHT.one });
}
