import { LIGHT, curved, type Builder, type Style } from '../../builder.ts';
import { TAU, mix } from '../../math.ts';
import { MATERIAL } from '../materials.ts';
import { ARCH, AXLES } from './body.ts';
import { BODY, GLASS, TRIM, belt, place, skin, stretch, type Way } from './skin.ts';
import { RADIUS } from './wheel.ts';

const { beside, behind, ahead } = BODY;
const x = (angle: number) => BODY.at(angle)[0];
const level =
  (y: number): Way =>
  () =>
    y;

const RED: Style = { colour: '#6e1d18', material: MATERIAL.metal };
const CLEAR: Style = { colour: '#c9cdca', material: MATERIAL.metal };
const PLATE: Style = { colour: '#d9d7ce' };
/** The joints are wider than real ones and not as dark: a fine black line would break into dots a few metres away. */
const JOINT: Style = { colour: '#343a3e' };
const GAP = 0.013;

/** The right half of lamps, grilles, plates and joints, a mirror and two handles. All flat ones are pieces of the skin that lie a little outside of it. */
export function details(b: Builder, paint: Style) {
  const piece = (style: Style, columns: number, rows: number, way: Way, low: Way, high: Way, out = 0.004) =>
    b.surface(columns, rows, (u, v) => skin(way(u), mix(low(u), high(u), v), out), style);

  // The lamps reach around the corners and follow the edge of the bonnet.
  const lamp = stretch(beside(1.6), ahead(0.37));
  const under = (gap: number) => (u: number) => belt(x(lamp(u))) - gap;
  piece(GLASS, 8, 2, lamp, (u) => mix(0.775, 0.61, Math.min(1, u * 1.6)), under(0.035));
  const inner = stretch(ahead(0.62), ahead(0.42));
  piece(CLEAR, 3, 2, inner, level(0.632), (u) => belt(x(inner(u))) - 0.052, 0.007);
  const tail = stretch(behind(0.4), beside(-1.76));
  piece(RED, 7, 2, tail, level(0.755), level(0.915));

  const nose = (half: number) => stretch(ahead(half), Math.PI);
  const back = (half: number) => stretch(0, behind(half));
  piece(TRIM, 5, 1, nose(0.36), level(0.6), level(0.655));
  piece(TRIM, 6, 2, nose(0.56), level(0.27), level(0.42));
  piece(PLATE, 3, 1, nose(0.25), level(0.45), level(0.55), 0.008);
  piece(TRIM, 4, 1, back(0.285), level(0.638), level(0.762));
  piece(PLATE, 3, 1, back(0.25), level(0.65), level(0.75), 0.008);

  // Joints around the doors and the tailgate.
  const joint = (from: number, low: number) =>
    piece(
      JOINT,
      1,
      14,
      (u) => beside(from + GAP * u),
      level(low),
      (u) => belt(x(beside(from + GAP * u))) - 0.01,
      0.009,
    );
  joint(0.72, 0.29);
  joint(-0.37, 0.29);
  joint(-1.06, RADIUS + Math.sqrt(ARCH ** 2 - (AXLES[0] + 1.06) ** 2) + 0.004);
  piece(JOINT, 6, 1, back(0.7), level(0.566), level(0.566 + GAP), 0.009);
  const part: Style = { ...paint, light: LIGHT.one };
  for (const [from, y] of [
    [-0.27, 0.815],
    [-0.98, 0.83],
  ]) {
    const z = place(beside(from), y)[2];
    b.box(from, y - 0.013, z - 0.01, from + 0.17, y + 0.013, z + 0.024, { ...part, probe: [0, 0, 0.06] }, 'z-');
  }
  mirror(b, part);
}

/** A mirror on its foot: a smooth shell that is cut flat at the back, where the glass is. */
function mirror(b: Builder, part: Style) {
  const [mx, my, mz] = [0.56, 1.02, 0.9];
  const chart = b.single([mx + 0.03, my, mz + 0.16]);
  /** A point on an ellipse so far in front of the glass. */
  const around = (u: number, front: number, wide: number) => {
    const angle = -u * TAU;
    return [mx + front, my + 0.058 * wide * Math.sin(angle), mz + 0.09 * wide * Math.cos(angle)];
  };
  const shell = curved((u, v) => around(u, 0.1 * v, Math.sqrt(Math.max(0, 1 - v ** 3))));
  b.surface(14, 5, shell, { ...part, chart });
  b.surface(14, 1, (u, v) => [around(u, 0, v), [-1, 0, 0]], { ...GLASS, chart });
  b.box(mx + 0.015, my - 0.085, mz - 0.16, mx + 0.065, my - 0.05, mz, { ...TRIM, chart });
}
