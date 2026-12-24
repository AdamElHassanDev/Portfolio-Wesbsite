import { LIGHT, curved, type Builder, type Style } from '../../builder.ts';
import { lerp, mix } from '../../math.ts';
import { through } from './outline.ts';
import { BODY, DARK, TRIM, belt, place, sill, skin, stretch, type Way } from './skin.ts';
import { RADIUS } from './wheel.ts';

/** Where the axles are, and how wide the arches over the wheels are cut. */
export const AXLES = [-1.27, 1.33];
export const ARCH = 0.368;
/** An arch has so many corners, in the skin and in the well behind it. */
const ROUND = 18;
/** The wheels stand in wells that reach so far towards the middle of the car, down to the height of its floor. */
const WELL = 0.56;
const FLOOR = 0.19;

const { beside } = BODY;
const x = (angle: number) => BODY.at(angle)[0];

interface Part {
  columns: number;
  way: Way;
  /** Over a wheel the skin begins at the edge of the arch, elsewhere it goes on below. */
  arch?: Way;
}
const arch = (axle: number): Part => ({
  columns: ROUND,
  way: (u) => beside(axle - ARCH * Math.cos(u * Math.PI)),
  arch: (u) => RADIUS + ARCH * Math.sin(u * Math.PI),
});

/** The right side in five parts, from the middle of the tail over both wheels to the middle of the nose. */
const PARTS: Part[] = [
  { columns: 8, way: stretch(0, beside(AXLES[0] - ARCH)) },
  arch(AXLES[0]),
  { columns: 6, way: (u) => beside(mix(AXLES[0] + ARCH, AXLES[1] - ARCH, u)) },
  arch(AXLES[1]),
  { columns: 9, way: stretch(beside(AXLES[1] + ARCH), Math.PI) },
];

/** The right half of the body. */
export function side(b: Builder, paint: Style) {
  for (const part of PARTS) wall(b, part, paint);
  for (const axle of AXLES) well(b, axle);
  ledge(b, paint);
}

/** The skin up to the windows. Beside the wheels it has a strip of dark plastic, and a floor that closes the car below. */
function wall(b: Builder, { columns, way, arch }: Part, paint: Style) {
  const band = (rows: number, low: Way, high: Way, style: Style, size: [number, number]) =>
    b.surface(columns, rows, (u, v) => skin(way(u), mix(low(u), high(u), v)), style, size);
  const lowest: Way = (u) => sill(x(way(u)));
  const strip: Way = (u) => lowest(u) + 0.075;
  const waist: Way = arch ?? ((u) => Math.max(RADIUS, strip(u) + 0.025));
  const top: Way = (u) => belt(x(way(u)));
  // The rows stand closer towards the upper edge, where the sheet is bent.
  const height = (u: number, v: number) => mix(waist(u), top(u), 1 - (1 - v) ** 1.6);
  b.surface(columns, 7, (u, v) => skin(way(u), height(u, v)), paint, [6, 4]);
  if (arch) return;
  band(1, strip, waist, paint, [6, 1]);
  band(2, lowest, strip, TRIM, [6, 1]);

  const inner = (u: number) => {
    const [px, , pz] = place(way(u), lowest(u));
    const [nx, nz] = BODY.outwards(way(u));
    return [px - nx * 0.14, FLOOR, pz - nz * 0.14];
  };
  const edge = curved((u, v) => lerp(inner(u), place(way(u), lowest(u)), v));
  b.surface(columns, 1, edge, DARK);
  const floor = (u: number, v: number) => {
    const [px, py, pz] = inner(u);
    return [px, py, pz * v];
  };
  b.surface(columns, 1, (u, v) => [floor(u, v), [0, -1, 0]], DARK);
}

/** The dark inside of an arch, closed towards the middle of the car. */
function well(b: Builder, axle: number) {
  const columns = ROUND + 2;
  /** Up at the back of the wheel, over it and down again. */
  const edge = (u: number): [number, number] => {
    const k = u * columns;
    if (k < 1) return [axle - ARCH, mix(FLOOR, RADIUS, k)];
    if (k > columns - 1) return [axle + ARCH, mix(RADIUS, FLOOR, k - columns + 1)];
    const angle = ((k - 1) / ROUND) * Math.PI;
    return [axle - ARCH * Math.cos(angle), RADIUS + ARCH * Math.sin(angle)];
  };
  const inside = curved((u, v) => {
    const [px, py] = edge(u);
    const [ox, , oz] = place(beside(px), py);
    return [mix(px, ox, v), py, mix(WELL, oz, v)];
  });
  b.surface(columns, 1, inside, DARK);
  const style: Style = { ...DARK, light: LIGHT.one };
  b.face([axle - ARCH, FLOOR, WELL], [ARCH * 2, 0, 0], [0, 0.5, 0], style);
  // The floor beside it reaches a little into the arch, so this piece lies above it.
  b.face([axle - ARCH, FLOOR + 0.004, 0], [ARCH * 2, 0, 0], [0, 0, WELL], style);
}

/** The corners of the upper edge: ledge and bonnet begin at the same ones, so no gap opens between them. */
const EDGE = PARTS.flatMap(({ columns, way }, i) =>
  Array.from({ length: columns + (i === PARTS.length - 1 ? 1 : 0) }, (_, k) => way(k / columns)),
);
/** The bonnet begins under the windscreen. Its last line is a little wider than the point where both sides meet. */
const BEGIN = EDGE.findIndex((angle) => x(angle) > 0.5);
const LAST = Math.PI - 0.004;

/** Goes along a list of angles, corner by corner. */
export const list =
  (angles: number[]): Way =>
  (u) => {
    const k = u * (angles.length - 1);
    const i = Math.min(angles.length - 2, Math.max(0, Math.floor(k)));
    return mix(angles[i], angles[i + 1], k - i);
  };

/** How high the bonnet rises in its middle above the edges of the body, down to nothing at the nose. */
export const rise = through([
  [0.6, 0.05],
  [1.35, 0.045],
  [1.75, 0.026],
  [1.965, 0],
]);

/** The bonnet is drawn in lines from one side to the other. */
export function bonnet(b: Builder, paint: Style) {
  const angles = EDGE.slice(BEGIN).map((angle) => Math.min(angle, LAST));
  const way = list(angles);
  const sheet = curved((u, v) => {
    const angle = way(v);
    const [px, py, pz] = place(angle, belt(x(angle)));
    const across = u * 2 - 1;
    return [px, py + rise(px) * (1 - across ** 4), pz * across];
  });
  b.surface(8, angles.length - 1, sheet, paint, [5, 4]);
}

/** A narrow ledge under the windows and around the tail. It ends below the bonnet. */
function ledge(b: Builder, paint: Style) {
  const angles = EDGE.slice(0, BEGIN + 2);
  const way = list(angles);
  const sheet = curved((u, v) => {
    const angle = way(u);
    const [px, py, pz] = place(angle, belt(x(angle)));
    const [nx, nz] = BODY.outwards(angle);
    return [px - nx * 0.14 * v, py + 0.004 * v, pz - nz * 0.14 * v];
  });
  b.surface(angles.length - 1, 1, sheet, paint, [8, 1]);
}
