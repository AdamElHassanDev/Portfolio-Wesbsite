import { LIGHT, type Hole, type Style } from '../builder.ts';
import { cross, dot, mix, norm, type Vec } from '../math.ts';
import { ALUMINIUM, DRESSED, INSIDE, IRON, STEEL } from './materials.ts';
import type { Scene } from './scene.ts';

export interface Opening {
  from: number;
  to: number;
  low: number;
  high: number;
  kind: 'window' | 'grille' | 'door' | 'slide' | 'shut';
  panes?: number;
  /** The width of the curtain at either end, in metres. */
  curtains?: [number, number];
}

export interface Wall {
  /** The direction the wall runs in, and its place on the other axis. */
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  low: number;
  high: number;
  /** Which way it faces along the other axis. */
  out: 1 | -1;
  outside: Style;
  open?: Opening[];
  /** The upper edge of the inner face, if it is not the same; 0 leaves the face out. */
  inside?: number;
}

/** Turns places on a wall into places in the scene: metres along it, height, and depth behind its outer face. */
interface Place {
  point: (s: number, y: number, depth: number) => Vec;
  along: (d: number) => Vec;
  outwards: Vec;
  /** True where walking to the right, seen from outside, means going back along the axis. */
  flip: boolean;
}

const THICK = 0.22;
/** Frames sit this deep in the wall. */
const DEEP = 0.1;
const FRAME = 0.05;

/** A wall with thickness, its openings, and what is in them. */
export function wall(scene: Scene, w: Wall) {
  const { axis, at, from, to, low, high, out, outside, open = [], inside = high } = w;
  const b = scene.solid;
  const alongX = axis === 'x';
  const place: Place = {
    point: (s, y, depth) => (alongX ? [s, y, at - out * depth] : [at - out * depth, y, s]),
    along: (d) => (alongX ? [d, 0, 0] : [0, 0, d]),
    outwards: alongX ? [0, 0, out] : [out, 0, 0],
    flip: alongX ? out < 0 : out > 0,
  };
  const { point, along, flip } = place;
  const length = to - from;
  const holes = (reverse: boolean) =>
    open.map((o): Hole =>
      reverse
        ? [to - o.to, o.low - low, to - o.from, o.high - low]
        : [o.from - from, o.low - low, o.to - from, o.high - low],
    );

  b.face(point(flip ? to : from, low, 0), along(flip ? -length : length), [0, high - low, 0], outside, holes(flip));
  if (inside)
    b.face(
      point(flip ? from : to, low, THICK),
      along(flip ? length : -length),
      [0, inside - low, 0],
      INSIDE,
      holes(!flip),
    );
  for (const o of open) {
    reveals(scene, o, place);
    fill(scene, o, place);
    curtains(scene, o, place);
  }
}

/** Under these windows lies a sill that reaches back to the frame. */
const hasSill = ({ kind }: Opening) => kind === 'grille' || kind === 'window';

/** The four narrow sides of an opening, before and behind its frame. */
function reveals(scene: Scene, o: Opening, { point, along, outwards }: Place) {
  const b = scene.solid;
  const wide = o.to - o.from;
  const up = o.high - o.low;
  const style: Style = { ...DRESSED, light: LIGHT.few };
  const quad = (origin: Vec, u: Vec, v: Vec, towards: Vec) =>
    dot(cross(u, v), towards) > 0 ? b.face(origin, u, v, style) : b.face(origin, v, u, style);
  for (const [start, deep] of [
    [0, DEEP],
    [DEEP + FRAME, THICK - DEEP - FRAME],
  ]) {
    const inward = outwards.map((x) => -x * deep) as Vec;
    quad(point(o.from, o.low, start), inward, [0, up, 0], along(1));
    quad(point(o.to, o.low, start), inward, [0, up, 0], along(-1));
    if (start || !hasSill(o)) quad(point(o.from, o.low, start), inward, along(wide), [0, 1, 0]);
    quad(point(o.from, o.high, start), inward, along(wide), [0, -1, 0]);
  }
}

/** Frame, glass, bars and sill of one opening. */
function fill(scene: Scene, o: Opening, { point, along, outwards, flip }: Place) {
  const { from, to, low, high, kind } = o;
  const f = FRAME;
  const slab = (s0: number, y0: number, s1: number, y1: number, d0: number, d1: number, style: Style) => {
    const [p, q] = [point(s0, y0, d0), point(s1, y1, d1)];
    const probe = outwards.map((x) => x * 0.12) as Vec;
    scene.solid.box(Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), {
      probe,
      ...style,
    });
  };
  const frame: Style = kind === 'door' ? { ...IRON, colour: '#33383a' } : ALUMINIUM;
  const front = DEEP + f;
  // The upright parts go through, the others end at them.
  slab(from, low, from + f, high, DEEP, front, frame);
  slab(to - f, low, to, high, DEEP, front, frame);
  slab(from + f, high - f, to - f, high, DEEP, front, frame);
  slab(from + f, low, to - f, low + f, DEEP, front, frame);

  if (kind === 'shut') {
    // Closed shutters: slats between the sides of the frame.
    const slat: Style = { colour: '#8b8f86', light: LIGHT.one };
    for (let y = low + f; y < high - f; y += 0.075)
      slab(from + f, y, to - f, y + 0.06, DEEP + 0.005, front - 0.005, slat);
    return;
  }

  // The lower half of a door is closed, its glass begins above.
  const glassFrom = kind === 'door' ? low + 0.98 : low;
  if (kind === 'door') {
    slab(from + f, low + f, to - f, glassFrom, DEEP + 0.015, front - 0.01, frame);
    slab(from + 0.15, low + 0.17, to - 0.15, glassFrom - 0.13, DEEP + 0.002, DEEP + 0.02, frame);
    slab(from + f, glassFrom - 0.03, to - f, glassFrom + 0.04, DEEP, front, frame);
    for (const k of [0.25, 0.5, 0.75]) {
      const s = mix(from, to, k);
      slab(s - 0.009, glassFrom + 0.04, s + 0.009, high - f, DEEP, DEEP + 0.018, frame);
    }
    slab(to - 0.12, low + 0.9, to - 0.095, low + 1.12, DEEP - 0.045, DEEP - 0.02, STEEL);
  } else {
    const panes = o.panes ?? 2;
    for (let i = 1; i < panes; i++) {
      const s = mix(from, to, i / panes);
      slab(s - f / 2, low + f, s + f / 2, high - f, DEEP, front, frame);
    }
  }
  scene.glass.push({
    origin: point(flip ? to : from, glassFrom, DEEP + 0.02),
    u: along(flip ? from - to : to - from),
    v: [0, high - glassFrom, 0],
  });

  if (kind === 'grille') {
    for (let s = from + 0.12; s < to - 0.05; s += 0.13) slab(s - 0.008, low, s + 0.008, high, -0.03, -0.014, IRON);
    for (const k of [0.3, 0.7]) {
      const y = mix(low, high, k);
      slab(from, y - 0.01, to, y + 0.01, -0.034, -0.012, IRON);
    }
  }
  // The sill carries the stones on both sides of the window.
  if (hasSill(o)) slab(from - 0.2, low - 0.07, to + 0.2, low, -0.07, 0.1, { ...DRESSED, light: LIGHT.one });
}

/** Cloth hangs in folds behind the glass. It takes the light of the room, so it glows in the evening. */
function curtains(scene: Scene, { from, to, low, high, curtains: widths }: Opening, place: Place) {
  if (!widths) return;
  const { point, along, outwards, flip } = place;
  const [first, last] = [from + widths[0], to - widths[1]];
  for (const [s0, s1] of [
    [from - 0.04, first],
    [last, to + 0.04],
  ]) {
    const folds = Math.round((s1 - s0) * 8);
    const depth = 0.38;
    scene.solid.surface(
      folds * 4,
      1,
      (u, v) => {
        const a = u * folds * Math.PI * 2;
        const lean = along(Math.cos(a) * (flip ? -0.6 : 0.6));
        const n = norm([lean[0] + outwards[0], 0, lean[2] + outwards[2]]);
        return [
          point(flip ? mix(s1, s0, u) : mix(s0, s1, u), mix(low + 0.03, high + 0.05, v), depth + Math.sin(a) * 0.03),
          n,
        ];
      },
      { colour: '#e6dfd1', probeAt: [point((s0 + s1) / 2, (low + high) / 2, depth + 0.12), [0, 0, 0]] },
    );
  }
}

/**
 * The inside of a room, seen through its windows: floor, ceiling and walls. The south wall has its own inner face, with
 * holes for the windows, and so has the east wall if `skip` says so.
 */
export function room(scene: Scene, [x0, y0, z0]: Vec, [x1, y1, z1]: Vec, floor: string, skip: 'x+' | '' = '') {
  const b = scene.solid;
  const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
  b.face([x0, y0, z1], [dx, 0, 0], [0, 0, -dz], { ...INSIDE, colour: floor });
  b.face([x0, y1, z0], [dx, 0, 0], [0, 0, dz], INSIDE);
  b.face([x0, y0, z0], [dx, 0, 0], [0, dy, 0], INSIDE);
  b.face([x0, y0, z1], [0, 0, -dz], [0, dy, 0], INSIDE);
  if (!skip) b.face([x1, y0, z0], [0, 0, dz], [0, dy, 0], INSIDE);
}
