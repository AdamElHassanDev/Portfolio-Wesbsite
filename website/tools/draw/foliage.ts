// Trees and bushes as a pen draws them: a loose row of arcs around the crown and a few marks inside.
import { TAU, random, sub, type Vec } from '../../src/world/math.ts';
import type { Card } from '../../src/world/scene/scene.ts';
import type { Point } from './model.ts';
import { sizeOf, type Flat } from './paper.ts';
import { along, type Arc } from './pen.ts';
import type { View } from './view.ts';

/** Here and there the pen leaves the paper and skips an arc, but never soon after the last time. */
const SKIP = { chance: 0.16, after: 3 };

/** A cushion of leaves of the scene: half of its width, and half of its height. */
export interface Puff {
  middle: Vec;
  radius: number;
  high: number;
}

/** A cushion of leaves on the sheet. */
interface Disc {
  x: number;
  y: number;
  r: number;
  /** Nearness of its front. */
  near: number;
}

/**
 * The plants of the scene. Leaves of one cushion share a place in the light texture, and the places of one plant follow
 * each other.
 */
export function plants(cards: Card[]): Puff[][] {
  const places = new Map<number, Card[]>();
  for (const card of cards) places.set(card.chart, [...(places.get(card.chart) ?? []), card]);
  const out: Puff[][] = [];
  let last = -1;
  for (const chart of [...places.keys()].sort((a, b) => a - b)) {
    const next = cushions(places.get(chart)!);
    const plant = out[out.length - 1];
    // Now and then a place has no leaves.
    if (chart === last + 1 || (chart === last + 2 && isAbove(plant[plant.length - 1], next[0]))) plant.push(...next);
    else out.push(next);
    last = chart;
  }
  return out;
}

const isAbove = ({ middle: [x, , z], radius }: Puff, { middle: [a, , c] }: Puff) => Math.hypot(a - x, c - z) < radius;

/** Leaves in a long row, as on a wall or in a bed, make several cushions. */
function cushions(cards: Card[]): Puff[] {
  const leaf = Math.hypot(...cards[0].right) * 0.6;
  const [x, y, z] = [0, 1, 2].map((k) => {
    const all = cards.map((c) => c.at[k]);
    const [low, high] = [Math.min(...all), Math.max(...all)];
    return { low, middle: (low + high) / 2, half: (high - low) / 2 + leaf };
  });
  const [k, long, wide] = x.half > z.half ? [0, x, z] : [2, z, x];
  const count = Math.round(long.half / wide.half);
  if (count < 2) return [{ middle: [x.middle, y.middle, z.middle], radius: (x.half + z.half) / 2, high: y.half }];
  const rows = Array.from({ length: count }, (): Card[] => []);
  const step = (2 * (long.half - leaf)) / count;
  for (const card of cards) rows[Math.min(count - 1, Math.floor((card.at[k] - long.low) / step))].push(card);
  return rows.filter((row) => row.length).flatMap(cushions);
}

export interface Forest {
  crowns: Flat[];
  /** The set of the tree that a trunk belongs to: null if that tree is not drawn, undefined if there is none. */
  treeOn: (trunk: Vec[]) => string | null | undefined;
}

/** The trees as they look from here. One that is too small to be drawn must not hide anything either. */
export function forest(trees: Puff[][], view: View, name: string): Forest {
  const crowns = trees.flatMap((tree, i) => {
    const flat = crown(tree, view, i + 1);
    const large = flat && sizeOf(flat.shape, view.sheet) > 22 * view.sheet.pixel;
    return large ? [{ ...flat, set: `${name} ${i}` }] : [];
  });
  const standing = new Set(crowns.map((c) => c.set));
  return {
    crowns,
    treeOn: (trunk) => {
      const tree = nearest(trees, trunk[trunk.length - 1]);
      return tree < 0 ? undefined : standing.has(`${name} ${tree}`) ? `${name} ${tree}` : null;
    },
  };
}

/** The tree whose leaves are not far from the end of a trunk. */
function nearest(trees: Puff[][], [x, y, z]: Vec) {
  const far = trees.map((tree) =>
    Math.min(...tree.map(({ middle: [a, b, c], radius }) => Math.hypot(a - x, b - y, c - z) - radius)),
  );
  const least = Math.min(...far);
  return least < 1.5 ? far.indexOf(least) : -1;
}

/** Shortest and longest bow of leaves, in pixels. */
const BOW = [9, 32];

function crown(plant: Puff[], view: View, seed: number): Flat | null {
  const flat = flatness(plant, view);
  const discs = plant.flatMap(({ middle, radius }): Disc[] => {
    const spot = view.spot(middle);
    if (!spot) return [];
    const front = Math.max(1 / spot[2] - radius, 0.1);
    return [{ x: spot[0], y: spot[1] / flat, r: radius * view.scale(middle), near: 1 / front }];
  });
  if (discs.length < plant.length) return null;
  const { width, height, pixel } = view.sheet;
  const above = (d: Disc) => (d.y + d.r) * flat < 0;
  const below = (d: Disc) => (d.y - d.r) * flat > height;
  if (discs.every((d) => d.x + d.r < 0 || d.x - d.r > width || above(d) || below(d))) return null;

  const edge = around(discs).map(([x, y]): Point => [x, y * flat]);
  // About fifteen bows go around a small bush.
  const most = Math.min(BOW[1] * pixel, Math.max(...discs.map((d) => d.r)), sizeOf(edge, view.sheet) / 4.5);
  const bow = Math.max(BOW[0] * pixel, most);
  const leaves = leafy(bridged(edge, bow), bow, seed);
  return leaves && { ...leaves, near: Math.max(...discs.map((d) => d.near)) };
}

/** The height of a cushion on the sheet in relation to its width: flat from the side, round from above. */
function flatness(plant: Puff[], { eye }: View) {
  const each = plant.map(({ middle, radius, high }) => {
    const [x, y, z] = sub(eye, middle);
    const up = Math.atan2(y, Math.hypot(x, z));
    return Math.hypot(high * Math.cos(up), radius * Math.sin(up)) / radius;
  });
  return each.reduce((a, b) => a + b) / each.length;
}

/** Puts a row of arcs along any closed line that runs clockwise on the sheet. */
export function leafy(edge: Point[], bump: number, seed: number) {
  const r = random(seed);
  const corners = spaced(edge, bump, r);
  if (corners.length < 5) return null;
  const arcs = corners.map((a, i): Arc => {
    const b = corners[(i + 1) % corners.length];
    const swell = r.between(0.36, 0.8);
    return [a, [(a[0] + b[0]) / 2 + (b[1] - a[1]) * swell, (a[1] + b[1]) / 2 - (b[0] - a[0]) * swell], b];
  });
  let drawn = 0;
  const isDrawn = () => {
    drawn = drawn >= SKIP.after && r() < SKIP.chance ? 0 : drawn + 1;
    return drawn > 0;
  };
  return {
    shape: arcs.flatMap((arc) => [0, 0.25, 0.5, 0.75].map((t) => along(arc, t))),
    arcs: arcs.filter(isDrawn),
  };
}

/** One step along an outline, in units of the drawing. */
const STEP = 2;

/** The outline of all discs that hang together with the highest one, clockwise on the sheet. */
function around(discs: Disc[]): Point[] {
  let disc = discs.reduce((a, b) => (b.y - b.r < a.y - a.r ? b : a));
  let turn = -TAU / 4;
  const line: Point[] = [[disc.x, disc.y - disc.r]];
  const most = (discs.reduce((sum, d) => sum + d.r, 0) * TAU) / STEP;
  while (line.length < most) {
    turn += STEP / disc.r;
    const [x, y] = [disc.x + Math.cos(turn) * disc.r, disc.y + Math.sin(turn) * disc.r];
    // Where the way leads into another disc, it goes on along that one.
    const inside = (d: Disc) => (d === disc ? 0 : d.r - Math.hypot(x - d.x, y - d.y));
    const next = discs.reduce((a, b) => (inside(b) > inside(a) ? b : a), disc);
    if (next !== disc) [disc, turn] = [next, Math.atan2(y - next.y, x - next.x)];
    if (line.length > 4 && Math.hypot(x - line[0][0], y - line[0][1]) < STEP) break;
    line.push([x, y]);
  }
  return line;
}

/** Steps over the gaps in an outline that are narrower than `width`, as an eye does that sees the whole tree. */
function bridged(line: Point[], width: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < line.length; i++) {
    out.push(line[i]);
    for (let k = Math.min(line.length - 1, i + (line.length >> 1)); k > i + 1; k--) {
      if (Math.hypot(line[k][0] - line[i][0], line[k][1] - line[i][1]) > width || !isGap(line, i, k)) continue;
      i = k - 1;
      break;
    }
  }
  return out;
}

/** Whether the outline goes inwards between two of its points, and not around the tip of a branch. */
function isGap(line: Point[], from: number, to: number) {
  let area = 0;
  for (let i = from; i <= to; i++) {
    const [a, b] = [line[i], line[i < to ? i + 1 : from]];
    area += a[0] * b[1] - a[1] * b[0];
  }
  return area < 0;
}

/** Points along a closed line at uneven distances, as a hand would set them. */
function spaced(edge: Point[], step: number, r: ReturnType<typeof random>): Point[] {
  const out: Point[] = [];
  let left = 0;
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let at = left;
    while (at < long) {
      out.push([a[0] + ((b[0] - a[0]) * at) / long, a[1] + ((b[1] - a[1]) * at) / long]);
      at += step * r.between(0.6, 1.5);
    }
    left = at - long;
  });
  return out;
}
