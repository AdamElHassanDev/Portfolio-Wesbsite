import { LIGHT, type Hole, type Style } from '../builder.ts';
import { cross, dot, mix, type Vec } from '../math.ts';
import { ALUMINIUM, INSIDE, IRON, WHITE } from './materials.ts';
import type { Scene } from './scene.ts';

export interface Opening {
  from: number;
  to: number;
  low: number;
  high: number;
  kind: 'window' | 'grille' | 'door' | 'slide';
  panes?: number;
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
  thick?: number;
  innerFace?: boolean;
}

/** A wall with thickness, its openings, and what is in them. */
export function wall(scene: Scene, w: Wall) {
  const { axis, at, from, to, low, high, out, outside, open = [], thick = 0.22, innerFace = true } = w;
  const b = scene.solid;
  const alongX = axis === 'x';
  const length = to - from;
  const tall = high - low;
  const flip = alongX ? out < 0 : out > 0;
  const point = (s: number, y: number, depth: number): Vec =>
    alongX ? [s, y, at - out * depth] : [at - out * depth, y, s];
  const along = (d: number): Vec => (alongX ? [d, 0, 0] : [0, 0, d]);
  const holes = (reverse: boolean) =>
    open.map((o): Hole =>
      reverse
        ? [to - o.to, o.low - low, to - o.from, o.high - low]
        : [o.from - from, o.low - low, o.to - from, o.high - low],
    );

  b.face(point(flip ? to : from, low, 0), along(flip ? -length : length), [0, tall, 0], outside, holes(flip));
  if (innerFace)
    b.face(point(flip ? from : to, low, thick), along(flip ? length : -length), [0, tall, 0], INSIDE, holes(!flip));

  for (const o of open) {
    const wide = o.to - o.from;
    const up = o.high - o.low;
    const reveal: Style = { ...outside, light: LIGHT.few };
    const quad = (origin: Vec, u: Vec, v: Vec, towards: Vec) =>
      dot(cross(u, v), towards) > 0 ? b.face(origin, u, v, reveal) : b.face(origin, v, u, reveal);
    for (const [start, deep] of [
      [0, 0.1],
      [0.15, thick - 0.15],
    ]) {
      const inward: Vec = alongX ? [0, 0, -out * deep] : [-out * deep, 0, 0];
      quad(point(o.from, o.low, start), inward, [0, up, 0], along(1));
      quad(point(o.to, o.low, start), inward, [0, up, 0], along(-1));
      quad(point(o.from, o.low, start), inward, along(wide), [0, 1, 0]);
      quad(point(o.from, o.high, start), inward, along(wide), [0, -1, 0]);
    }
    fill(scene, o, point, along, out, alongX);
  }
}

/** Frame, glass, bars and sill of one opening. */
function fill(
  scene: Scene,
  o: Opening,
  point: (s: number, y: number, depth: number) => Vec,
  along: (d: number) => Vec,
  out: number,
  alongX: boolean,
) {
  const b = scene.solid;
  const wide = o.to - o.from;
  const up = o.high - o.low;
  const deep = 0.1;
  const f = 0.05;
  const slab = (s0: number, y0: number, s1: number, y1: number, d0: number, d1: number, style: Style) => {
    const p = point(s0, y0, d0);
    const q = point(s1, y1, d1);
    const probe: Vec = alongX ? [0, 0, out * 0.12] : [out * 0.12, 0, 0];
    b.box(Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), {
      probe,
      ...style,
    });
  };

  const frame: Style = o.kind === 'door' ? { ...IRON, colour: '#2b2f33' } : ALUMINIUM;
  slab(o.from, o.low, o.from + f, o.high, deep, deep + f, frame);
  slab(o.to - f, o.low, o.to, o.high, deep, deep + f, frame);
  slab(o.from, o.high - f, o.to, o.high, deep, deep + f, frame);
  slab(o.from, o.low, o.to, o.low + f, deep, deep + f, frame);
  const panes = o.panes ?? 2;
  for (let i = 1; i < panes; i++) {
    const s = mix(o.from, o.to, i / panes);
    slab(s - f / 2, o.low, s + f / 2, o.high, deep, deep + f, frame);
  }

  const flip = alongX ? out < 0 : out > 0;
  scene.glass.push({
    origin: point(flip ? o.to : o.from, o.low, deep + 0.02),
    u: along(flip ? -wide : wide),
    v: [0, up, 0],
  });

  if (o.kind === 'grille') {
    for (let s = o.from + 0.12; s < o.to - 0.05; s += 0.13)
      slab(s - 0.008, o.low, s + 0.008, o.high, -0.03, -0.014, IRON);
    for (const y of [o.low + up * 0.3, o.low + up * 0.7]) slab(o.from, y - 0.01, o.to, y + 0.01, -0.034, -0.012, IRON);
  }
  if (o.kind === 'grille' || o.kind === 'window')
    slab(o.from - 0.08, o.low - 0.07, o.to + 0.08, o.low, -0.07, 0.1, { ...WHITE, light: LIGHT.one });
}

/** The inside of a room, seen through its windows: floor, ceiling and three walls. The south wall has its own inner face. */
export function room(
  scene: Scene,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  floor = '#8b7a66',
) {
  const b = scene.solid;
  const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
  b.face([x0, y0, z1], [dx, 0, 0], [0, 0, -dz], { ...INSIDE, colour: floor });
  b.face([x0, y1, z0], [dx, 0, 0], [0, 0, dz], INSIDE);
  b.face([x0, y0, z0], [dx, 0, 0], [0, dy, 0], INSIDE);
  b.face([x0, y0, z1], [0, 0, -dz], [0, dy, 0], INSIDE);
  b.face([x1, y0, z0], [0, 0, dz], [0, dy, 0], INSIDE);
}
