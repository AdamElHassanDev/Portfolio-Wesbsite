// The net that lies over the land: its lines, its corners, and how it is cut at the edges of the terraces.
import { clamp, mix, type Vec } from '../math.ts';
import { PLOT } from './plan.ts';
import { STEP, eastBend, inPlot, slope, southBend, terrace } from './terrain.ts';

/** One corner of the net that lies over the land. */
export interface Corner {
  x: number;
  z: number;
  /** Height without terraces, the number of the terrace, and how strongly the land is terraced. */
  y: number;
  level: number;
  strength: number;
  /** How the height changes to the east and to the south. */
  east: number;
  south: number;
  /** Place in the light texture. */
  u: number;
  v: number;
  /** The corner of the finished shape, once as field and once as road. */
  field?: number;
  road?: number;
}

/**
 * Lines of the net between two ends: a metre apart beside the garden, wider with distance, exactly on every `fixed`
 * line, and twice as many between the two lines `fine`.
 */
function lines(from: number, to: number, near: [number, number], fixed: number[], fine?: [number, number]) {
  const [cell, growth] = [1.15, 0.062];
  const [low, high] = near;
  const far = (d: number) => Math.log(1 + (growth * d) / cell) / growth;
  const count = (x: number) =>
    x < low ? -far(low - x) : x > high ? (high - low) / cell + far(x - high) : (x - low) / cell;
  const place = (n: number) => {
    const away = (k: number) => ((Math.exp(k * growth) - 1) * cell) / growth;
    if (n < 0) return low - away(-n);
    const inside = (high - low) / cell;
    return n > inside ? high + away(n - inside) : low + n * cell;
  };
  const stops = [from, ...fixed, to];
  const out = [from];
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [count(stops[i - 1]), count(stops[i])];
    const often = fine && stops[i - 1] >= fine[0] && stops[i] <= fine[1] ? 2 : 1;
    const cells = Math.max(1, Math.round((b - a) * often));
    for (let k = 1; k < cells; k++) out.push(place(mix(a, b, k / cells)));
    out.push(stops[i]);
  }
  return out;
}

export const ACROSS = lines(-231, 119, [PLOT.x0 - 6, 21], [PLOT.x0, PLOT.x1, 14.8, 20.6]);
/** Here the road to the north winds around the neighbours. With wide cells its bends would have corners. */
const WINDING: [number, number] = [-100, -48];
export const DOWN = lines(-247, 65, [PLOT.z0 - 3, 26], [...WINDING, PLOT.z0, PLOT.z1, 19.4, 25.2], WINDING);

/** The net follows the bends of the roads, so their edges are always clean lines. */
export function bent(x: number, z: number): [number, number] {
  const down = z + southBend(x);
  return [x + eastBend(down), down];
}

/** Whether a cell of the net lies on the other side of the garden walls, where the roads are. */
export const isBelow = (x: number, z: number) => (x > PLOT.x1 && z > PLOT.z0) || z > PLOT.z1;

/**
 * The corners of the net, each calculated when it is first asked for. Beside the garden walls the land is asked for
 * twice: as the ground above the wall, and as the ground below it.
 */
export function net() {
  const wide = ACROSS.length;
  const heights: [number, number][] = [];
  const corners: Corner[] = [];
  const places: [number, number][] = [];
  const place = (i: number, j: number) => (places[j * wide + i] ??= bent(ACROSS[i], DOWN[j]));
  const height = (i: number, j: number, below: boolean) =>
    (heights[(j * wide + i) * 2 + Number(below)] ??= slope(...place(i, j), below));
  /** From one corner to another: to the east, to the south and up. */
  const way = (i0: number, j0: number, i1: number, j1: number, below: boolean): Vec => {
    const [[x0, z0], [x1, z1]] = [place(i0, j0), place(i1, j1)];
    return [x1 - x0, z1 - z0, height(i1, j1, below)[0] - height(i0, j0, below)[0]];
  };
  return (i: number, j: number, below: boolean) =>
    (corners[(j * wide + i) * 2 + Number(below)] ??= (() => {
      const [x, z] = place(i, j);
      const [y, strength] = height(i, j, below);
      // At the foot of a garden wall only the land in front of it counts.
      const west = below && inPlot(ACROSS[i - 1], DOWN[j]) ? i : Math.max(0, i - 1);
      const north = below && inPlot(ACROSS[i], DOWN[j - 1]) ? j : Math.max(0, j - 1);
      const [ax, az, ay] = way(west, j, Math.min(wide - 1, i + 1), j, below);
      const [bx, bz, by] = way(i, north, i, Math.min(DOWN.length - 1, j + 1), below);
      const size = ax * bz - az * bx;
      const east = clamp((ay * bz - az * by) / size, -1, 1);
      const south = clamp((ax * by - ay * bx) / size, -1, 1);
      const [u, v] = [i / (wide - 1), j / (DOWN.length - 1)];
      return { x, z, y, level: Math.floor(y / STEP), strength, east, south, u, v };
    })());
}

/** The cell of the net that holds a place, and how far the place lies between its two lines. */
function cell(stops: number[], at: number): [number, number] {
  const next = stops.findIndex((stop) => stop > at);
  const i = next < 0 ? stops.length - 2 : Math.max(0, next - 1);
  return [i, clamp((at - stops[i]) / (stops[i + 1] - stops[i]))];
}

/**
 * A place right above the land as it is drawn. Between the corners of the net the land is flat, so in a hollow or on a
 * crest it lies higher or lower than the hill itself, and light measured on the hill would be measured under the ground.
 */
export function above(corner: ReturnType<typeof net>, x: number, z: number): Vec {
  const [[i, s], [j, t]] = [cell(ACROSS, x), cell(DOWN, z)];
  const below = isBelow((ACROSS[i] + ACROSS[i + 1]) / 2, (DOWN[j] + DOWN[j + 1]) / 2);
  const [p, r] = [corner(i, j, below), corner(i + 1, j + 1, below)];
  // Every cell is drawn as two triangles, on both sides of the line from its first to its last corner.
  const q = s < t ? corner(i, j + 1, below) : corner(i + 1, j, below);
  const [most, least] = [Math.max(s, t), Math.min(s, t)];
  const between = (k: 'x' | 'y' | 'z' | 'strength') => mix(p[k], q[k], most) + (r[k] - q[k]) * least;
  // Where terraces run out into a meadow, the drawn land can lie higher than this by a third of the change.
  const strengths = [p.strength, q.strength, r.strength];
  const change = Math.max(...strengths) - Math.min(...strengths);
  return [between('x'), terrace(between('y'), between('strength')) + 0.1 + change * 0.34, between('z')];
}

/**
 * Cuts a flat piece at the lower edge of a terrace: what lies below, what lies above, and the line between them, which
 * runs from left to right for somebody who stands below.
 */
export function divide(piece: Corner[], level: number): [Corner[], Corner[], [Corner, Corner] | null] {
  const y = level * STEP;
  const [below, above, cut]: Corner[][] = [[], [], []];
  piece.forEach((c, i) => {
    const next = piece[(i + 1) % piece.length];
    (c.y < y ? below : above).push(c);
    if (c.y < y === next.y < y) return;
    const t = (y - c.y) / (next.y - c.y);
    const between = (k: 'x' | 'z' | 'strength' | 'east' | 'south' | 'u' | 'v') => mix(c[k], next[k], t);
    const on: Corner = {
      x: between('x'),
      z: between('z'),
      y,
      level,
      strength: between('strength'),
      east: between('east'),
      south: between('south'),
      u: between('u'),
      v: between('v'),
    };
    below.push(on);
    above.push(on);
    cut.push(on);
  });
  if (cut.length !== 2) return [below, above, null];
  const [a, c] = cut;
  const low = below.find((corner) => corner.y < y) ?? a;
  const toTheRight = (c.x - a.x) * (low.z - a.z) > (c.z - a.z) * (low.x - a.x);
  return [below, above, toTheRight ? [a, c] : [c, a]];
}
