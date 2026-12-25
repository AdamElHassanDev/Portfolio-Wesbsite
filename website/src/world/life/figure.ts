// What animals and people are made of: round limbs, and joints that turn them. Every figure looks along its x axis and
// stands on its origin.
import { TAU, cross, norm, sub, type Matrix, type Vec } from '../math.ts';
import type { Paint, Shapes } from '../render/shapes.ts';

/** One ring of a limb: its middle as seen from the side, and how far it reaches from there along that side and across. */
export type Ring = [x: number, y: number, high: number, wide: number];

/**
 * A round limb through rings, smooth like skin. Its middle line lies in one plane, `z` metres to the right. The paint may
 * change from ring to ring and around them: `up` goes from 1 on the upper side to -1 on the lower one.
 */
export function limb(
  s: Shapes,
  rings: Ring[],
  z: number,
  paint: Paint | ((ring: number, up: number) => Paint),
  sides = 8,
) {
  const last = rings.length - 1;
  const at = (i: number, k: number): Vec => {
    const [x, y, high, wide] = rings[i];
    const [a, b] = [rings[Math.max(0, i - 1)], rings[Math.min(last, i + 1)]];
    const [dx, dy] = norm([b[0] - a[0], b[1] - a[1], 0]);
    const angle = (k / sides) * TAU;
    const over = high * Math.cos(angle);
    return [x - dy * over, y + dx * over, z + wide * Math.sin(angle)];
  };
  const net = rings.map((_, i) => Array.from({ length: sides }, (_, k) => at(i, k)));
  /** Away from the limb, and at a closed end along it. */
  const normals = net.map((ring, i) =>
    ring.map((_, k) => {
      const [before, after] = [net[Math.max(0, i - 1)][k], net[Math.min(last, i + 1)][k]];
      const around = sub(ring[(k + 1) % sides], ring[(k + sides - 1) % sides]);
      if (rings[i][2] + rings[i][3] < 1e-3) {
        const end = i ? sub(rings[i], rings[i - 1]) : sub(rings[0], rings[1]);
        return norm([end[0], end[1], 0]);
      }
      return norm(cross(around, sub(after, before)));
    }),
  );
  for (let i = 0; i < last; i++)
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      const colour = typeof paint === 'function' ? paint(i, Math.cos(((k + 0.5) / sides) * TAU)) : paint;
      s.polygon([net[i][k], net[i][next], net[i + 1][next], net[i + 1][k]], colour, [
        normals[i][k],
        normals[i][next],
        normals[i + 1][next],
        normals[i + 1][k],
      ]);
    }
}

/**
 * A joint that hangs on another one. It turns around the point `pivot` of the figure: `bend` lifts what lies in front of
 * it, `turn` goes to the left, `roll` tips to the right.
 */
export function joint(parent: Matrix, [x, y, z]: Vec, bend: number, turn = 0, roll = 0): Matrix {
  const [cb, sb] = [Math.cos(bend), Math.sin(bend)];
  const [ct, st] = [Math.cos(turn), Math.sin(turn)];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  // Around the upright axis, then around the axis across, then around the one along the figure.
  const m = [
    ct * cb,
    sb,
    -st * cb,
    st * sr - ct * sb * cr,
    cb * cr,
    st * sb * cr + ct * sr,
    st * cr + ct * sb * sr,
    -cb * sr,
    ct * cr - st * sb * sr,
  ];
  const out = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1];
  for (let row = 0; row < 3; row++) {
    const a = parent[row];
    const b = parent[4 + row];
    const c = parent[8 + row];
    for (let k = 0; k < 3; k++) out[k * 4 + row] = a * m[k * 3] + b * m[k * 3 + 1] + c * m[k * 3 + 2];
    // The pivot stays where the parent has it.
    out[12 + row] = parent[12 + row] + (a - out[row]) * x + (b - out[4 + row]) * y + (c - out[8 + row]) * z;
  }
  return out;
}
