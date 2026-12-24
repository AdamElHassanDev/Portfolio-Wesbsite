// Trees and bushes as a pen draws them: a loose row of arcs around the crown and a few marks inside.
import { TAU, random, type Vec } from '../../src/world/math.ts';
import type { Card } from '../../src/world/scene/scene.ts';
import type { Point } from './model.ts';
import { sizeOf, type Flat } from './paper.ts';
import { along, type Arc } from './pen.ts';
import type { View } from './view.ts';

/** Here and there the pen leaves the paper: this share of the arcs is left out. */
const OPEN = 0.12;

/** A ball of leaves of the scene. */
export interface Puff {
  middle: Vec;
  radius: number;
  sprite: number;
}

/** A ball of leaves on the sheet. */
interface Disc {
  x: number;
  y: number;
  r: number;
  near: number;
}

/** Cards of one ball share a place in the light texture. */
export function puffs(cards: Card[]): Puff[] {
  const groups = new Map<number, Card[]>();
  for (const card of cards) groups.set(card.chart, [...(groups.get(card.chart) ?? []), card]);
  return [...groups.values()].map((group) => {
    const middle = [0, 1, 2].map((k) => group.reduce((sum, c) => sum + c.at[k], 0) / group.length);
    const off = (c: Card) => Math.hypot(...c.at.map((x, k) => x - middle[k]));
    const size = Math.hypot(...group[0].right);
    return {
      middle,
      radius: Math.sqrt(group.reduce((sum, c) => sum + off(c) ** 2, 0) / group.length) + size * 0.7,
      sprite: group[0].sprite,
    };
  });
}

/** Balls of leaves that touch belong to one plant. */
export function plants(all: Puff[]): Puff[][] {
  const root = all.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  all.forEach((a, i) => {
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j];
      if (a.sprite !== b.sprite) continue;
      const [x, y, z] = a.middle.map((v, k) => Math.abs(v - b.middle[k]));
      const reach = a.radius + b.radius;
      // Tall slim trees often touch each other; only what stands on the same foot is one of them.
      const upright = y > Math.hypot(x, z) * 2;
      if (Math.hypot(x, y, z) < reach * (upright || a.radius > 0.8 ? 1.2 : 0.8)) root[find(j)] = find(i);
    }
  });
  const out = new Map<number, Puff[]>();
  all.forEach((p, i) => out.set(find(i), [...(out.get(find(i)) ?? []), p]));
  return [...out.values()];
}

export interface Forest {
  crowns: Flat[];
  /** The set of the tree that a trunk belongs to. It is null if the tree is not drawn, and undefined if there is none. */
  treeOn: (trunk: Vec[]) => string | null | undefined;
}

/** The trees as they look from here. One that is too small to be drawn must not hide anything either. */
export function forest(trees: Puff[][], view: View, name: string): Forest {
  const crowns = trees.flatMap((tree, i) => {
    const flat = crown(tree, view, i + 1);
    const large = flat && sizeOf(flat.shape, view.sheet) > 26 * view.sheet.pixel;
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
  const discs = plant.flatMap(({ middle, radius }): Disc[] => {
    const spot = view.spot(middle);
    return spot ? [{ x: spot[0], y: spot[1], r: radius * view.scale(middle), near: spot[2] }] : [];
  });
  if (discs.length < plant.length) return null;
  const { width, height, pixel } = view.sheet;
  if (discs.every((d) => d.x + d.r < 0 || d.x - d.r > width || d.y + d.r < 0 || d.y - d.r > height)) return null;

  const edge = around(discs);
  // About fifteen bows go around a small bush.
  const most = Math.min(BOW[1] * pixel, Math.max(...discs.map((d) => d.r)), sizeOf(edge, view.sheet) / 4.5);
  const bow = Math.max(BOW[0] * pixel, most);
  const leaves = leafy(bridged(edge, bow), bow, seed);
  return leaves && { ...leaves, near: Math.max(...discs.map((d) => d.near)) };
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
  return {
    shape: arcs.flatMap((arc) => [0, 0.25, 0.5, 0.75].map((t) => along(arc, t))),
    arcs: arcs.filter(() => r() > OPEN),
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
