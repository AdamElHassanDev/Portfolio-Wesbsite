import { LIGHT, type Style } from '../builder.ts';
import { add, cross, mix, mul, norm, sub, type Vec } from '../math.ts';
import { CONCRETE, PAINT, STEEL, ROOF as TILES, WOOD } from './materials.ts';
import { INNER, LIVING_SOUTH, NOTCH, UPPER_SOUTH, WEST } from './plan.ts';
import type { Scene } from './scene.ts';

/** The tiles fall 36 cm in every metre, as measured on the real roof. */
const TOP = { y: 7.35, z: -1.72 };
const LOW = { y: 5.3, z: 3.96 };
const OVERHANG = 0.3;

/** The height of the slab at a distance to the south; its upper side carries the tiles. */
export const roofAt = (z: number) => mix(TOP.y, LOW.y, (z - TOP.z) / (LOW.z - TOP.z));

const DOWN = norm([0, LOW.y - TOP.y, LOW.z - TOP.z]);
const UP = cross(DOWN, [1, 0, 0]);
/** A place on the roof: to the east, to the south, and above the slab. */
const on = (x: number, z: number, lift: number): Vec => add([x, roofAt(z), z], mul(UP, lift));

/** Clay tiles over the living room, the painted kerbs that seal their edges, the wood under them, and a stove pipe. */
export function clayRoof(scene: Scene) {
  tiles(scene);
  kerbs(scene);
  eave(scene);
  stovePipe(scene);
}

/** Each course lies a little over the next. */
function tiles(scene: Scene) {
  const b = scene.solid;
  const [x0, x1] = [WEST - OVERHANG, NOTCH];
  const chart = b.addChart(80, 54, (u, v) => [on(mix(x0, x1, u), mix(TOP.z, LOW.z, v), 0.09), UP]);
  const style: Style = { ...TILES, extra: 1 };
  const tilt = norm(add(UP, mul(DOWN, -0.12)));
  const courses = 18;
  for (let k = 0; k < courses; k++) {
    const [v0, v1] = [k / courses, (k + 1) / courses];
    const corner = (u: number, v: number, lift: number, n: Vec) =>
      b.vertex(on(mix(x0, x1, u), mix(TOP.z, LOW.z, v), lift), n, style, chart, u, v);
    b.quad(
      corner(0, v1, 0.055, tilt),
      corner(1, v1, 0.055, tilt),
      corner(1, v0, 0.01, tilt),
      corner(0, v0, 0.01, tilt),
    );
    b.quad(corner(0, v1, 0, DOWN), corner(1, v1, 0, DOWN), corner(1, v1, 0.055, DOWN), corner(0, v1, 0.055, DOWN));
  }
}

/** Red paint seals the ridge, both edges, and the joint where the tiles meet the higher wall. */
function kerbs(scene: Scene) {
  const b = scene.solid;
  const paint: Style = { ...PAINT, light: LIGHT.few };
  const strip = (x0: number, x1: number, z0: number, z1: number, low: number, high: number) =>
    b.block(on(x0, z1, low), [x1 - x0, 0, 0], sub(on(x0, z0, 0), on(x0, z1, 0)), mul(UP, high - low), paint);
  const west = WEST - OVERHANG - 0.02;
  strip(west, west + 0.17, TOP.z, LOW.z + 0.03, -0.17, 0.085);
  strip(NOTCH - 0.11, NOTCH + 0.06, UPPER_SOUTH, LOW.z + 0.03, -0.17, 0.085);
  strip(NOTCH - 0.035, NOTCH, TOP.z, UPPER_SOUTH, 0, 0.2);
  // The ridge sticks out a little over the strips that run into it.
  b.box(west - 0.01, 7.08, TOP.z - 0.16, NOTCH + 0.19, 7.45, TOP.z + 0.16, paint);
}

/** The painted board along the low edge, and the wooden ceiling of the overhang. */
function eave(scene: Scene) {
  const b = scene.solid;
  const [x0, x1] = [WEST - OVERHANG, NOTCH];
  b.box(x0, LOW.y - 0.2, LOW.z - 0.02, x1, LOW.y + 0.035, LOW.z + 0.02, { ...PAINT, light: LIGHT.few });
  const wood: Style = { ...WOOD, light: LIGHT.few };
  const south = on(x0, LIVING_SOUTH, -0.12);
  b.face(south, [x1 - x0, 0, 0], sub(on(x0, LOW.z, -0.12), south), wood);
  const side = on(x0, INNER, -0.12);
  b.face(side, [OVERHANG, 0, 0], sub(south, side), wood);
}

/** The usual sight on a mountain house: a pipe with its joints, and a dark hat on three feet. */
function stovePipe(scene: Scene) {
  const b = scene.solid;
  const [x, y, z]: Vec = [-4.66, 6.2, 1.09];
  const r = 0.125;
  const zinc: Style = { ...STEEL, colour: '#8c9294' };
  const dark: Style = { ...STEEL, colour: '#4e4a47' };
  const joint = (at: number): [number, number][] => [
    [r, at - 0.03],
    [r + 0.014, at - 0.015],
    [r + 0.014, at + 0.015],
    [r, at + 0.03],
  ];
  b.turned([x, y, z], [[r, 0], ...joint(0.95), ...joint(1.9), [r, 2.9], [r - 0.012, 2.9], [r - 0.012, 2.6]], 14, zinc);
  // Cement around its foot keeps the rain out.
  b.turned(
    [x, y, z],
    [
      [0.33, 0],
      [0.15, 0.32],
      [r, 0.33],
    ],
    10,
    { ...CONCRETE, colour: '#9a7668', light: LIGHT.one },
  );
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 3;
    const out = (k: number, up: number): Vec => [x + Math.cos(a) * r * k, y + up, z + Math.sin(a) * r * k];
    b.bar(out(1, 2.78), out(1.1, 3.06), 0.018, dark);
  }
  b.within([x, y + 3.02, z], Math.PI / 4, () => {
    b.turned(
      [0, 0, 0],
      [
        [0.02, 0],
        [0.27, 0],
        [0.27, 0.02],
        [0.012, 0.17],
      ],
      4,
      dark,
    );
  });
}
