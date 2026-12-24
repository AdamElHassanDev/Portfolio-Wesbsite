import type { Style } from '../builder.ts';
import { add, clamp, mix, mul, noise2, norm, random, type Vec } from '../math.ts';
import { ASPHALT, MATERIAL } from './materials.ts';
import { PLOT } from './plan.ts';
import type { Scene } from './scene.ts';
import { field } from './soil.ts';
import { capStones, stoneWall } from './stones.ts';
import { STEP, eastBend, ground, inPlot, isRoad, slope, southBend, terrace } from './terrain.ts';

export { ground, isRoad };

/** One corner of the net that lies over the land. */
interface Corner {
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

/** Lines of the net between two ends: a metre apart beside the garden, wider with distance, and exactly on every `fixed` line. */
function lines(from: number, to: number, near: [number, number], fixed: number[]) {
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
    const cells = Math.max(1, Math.round(b - a));
    for (let k = 1; k < cells; k++) out.push(place(mix(a, b, k / cells)));
    out.push(stops[i]);
  }
  return out;
}

const ACROSS = lines(-231, 119, [PLOT.x0 - 6, 21], [PLOT.x0, PLOT.x1, 14.8, 20.6]);
const DOWN = lines(-247, 65, [PLOT.z0 - 3, 26], [PLOT.z0, PLOT.z1, 19.4, 25.2]);

/** The net follows the bends of the roads, so their edges are always clean lines. */
function bent(x: number, z: number): [number, number] {
  const down = z + southBend(x);
  return [x + eastBend(down), down];
}

/**
 * The corners of the net, each calculated when it is first asked for. Beside the garden walls the land is asked for
 * twice: as the ground above the wall, and as the ground below it.
 */
function net() {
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

/**
 * The garden has its own light. Places under it or inside its walls take the light half a metre in front of the walls,
 * or their darkness would creep out over the land beside them.
 */
function beside([x, z]: [number, number]): [number, number] {
  const [x0, x1, z0, z1] = [PLOT.x0 - 0.5, PLOT.x1 + 0.5, PLOT.z0 - 0.5, PLOT.z1 + 0.5];
  const least = Math.min(x - x0, x1 - x, z - z0, z1 - z);
  if (least < 0) return [x, z];
  if (least === x - x0) return [x0, z];
  if (least === x1 - x) return [x1, z];
  return [x, least === z - z0 ? z0 : z1];
}

/** Fields, terraces and roads around the garden, down to the neighbours and up to the next hill. */
export function land(scene: Scene) {
  const b = scene.solid;
  const chart = b.addChart(200, 180, (u, v) => {
    const on = (list: number[], t: number) => {
      const i = Math.min(list.length - 2, Math.floor(t * (list.length - 1)));
      return mix(list[i], list[i + 1], t * (list.length - 1) - i);
    };
    const [x, z] = beside(bent(on(ACROSS, u), on(DOWN, v)));
    return [
      [x, ground(x, z) + 0.12, z],
      [0, 1, 0],
    ];
  });

  const draw = (c: Corner, level: number, road = false) => {
    const flat = 1 - 0.8 * c.strength;
    const n = norm([-c.east * flat, 1, -c.south * flat]);
    const style: Style = road ? ASPHALT : { colour: field(c.x, c.z, level, c.strength), material: MATERIAL.ground };
    return b.vertex([c.x, terrace(c.y, c.strength, level), c.z], n, style, chart, c.u, c.v);
  };

  const corner = net();
  const cuts: [Corner, Corner][] = [];
  for (let j = 0; j < DOWN.length - 1; j++)
    for (let i = 0; i < ACROSS.length - 1; i++) {
      const [mx, mz] = [(ACROSS[i] + ACROSS[i + 1]) / 2, (DOWN[j] + DOWN[j + 1]) / 2];
      if (inPlot(mx, mz)) continue;
      const below = (mx > PLOT.x1 && mz > PLOT.z0) || mz > PLOT.z1;
      const road = isRoad(...bent(mx, mz));
      const shared = (c: Corner) => (road ? (c.road ??= draw(c, c.level, true)) : (c.field ??= draw(c, c.level)));
      const on = (c: Corner, level: number) => (c.level === level ? shared(c) : draw(c, level));
      const [p, q, r, s] = [
        corner(i, j, below),
        corner(i, j + 1, below),
        corner(i + 1, j + 1, below),
        corner(i + 1, j, below),
      ];
      for (const three of [
        [p, q, r],
        [p, r, s],
      ]) {
        const [low, high] = [
          Math.min(three[0].level, three[1].level, three[2].level),
          Math.max(three[0].level, three[1].level, three[2].level),
        ];
        if (low === high || road || three.every((c) => c.strength === 0)) {
          b.triangle(shared(three[0]), shared(three[1]), shared(three[2]));
          continue;
        }
        let rest = three;
        for (let level = low; level <= high; level++) {
          const [piece, above, cut] = divide(rest, level + 1);
          if (piece.length > 2) {
            const at = piece.map((c) => on(c, level));
            for (let k = 1; k < at.length - 1; k++) b.triangle(at[0], at[k], at[k + 1]);
          }
          if (cut && level < high) cuts.push(cut);
          rest = above;
        }
      }
    }
  walls(scene, cuts, chart);
  edges(scene);
}

/** Where the garden and the western fields end above lower ground: old walls of field stones. */
function edges(scene: Scene) {
  const { x0, x1, z0, z1 } = PLOT;
  const beside = (x: number, z: number, below: boolean) => terrace(...slope(x, z, below));
  const on = (from: number, to: number) => (share: number) => mix(from, to, share);
  const z = on(z0, z1);
  stoneWall(scene, {
    from: [x0, 0, z0],
    to: [x0, 0, z1],
    low: (s) => beside(x0 - 0.3, z(s), false),
    high: () => 0.34,
    seed: 21,
  });
  scene.solid.box(x0, -0.1, z0, x0 + 0.4, 0.34, z1, { colour: '#a89d87', material: MATERIAL.stone }, 'x-y-');
  capStones(scene, { way: (s) => [x0 + 0.18, 0.34, z(s)], length: z1 - z0, deep: 0.5, seed: 22 });
  stoneWall(scene, {
    from: [x1, 0, z0],
    to: [x0, 0, z0],
    low: (s) => beside(mix(x1, x0, s), z0 - 0.3, false),
    high: () => 0,
    seed: 23,
    size: [0.36, 0.6],
  });

  // Along the road to the west the wall follows the ground on both sides.
  const steps = ACROSS.filter((x) => x <= x0);
  const near = steps.filter((x) => x > -52);
  const x = on(near[0], x0);
  const line = (px: number) => z1 + southBend(px);
  const road = (s: number) => beside(x(s), line(x(s)) + 0.2, true);
  const top = (s: number) => Math.max(beside(x(s), line(x(s)) - 0.1, false), road(s));
  stoneWall(scene, {
    from: [near[0], 0, line(near[0])],
    to: [x0, 0, line(x0)],
    way: (s) => [x(s), line(x(s))],
    low: road,
    high: (s) => top(s) + 0.05,
    seed: 24,
  });
  // They also cover the joint between the wall and the field behind it.
  capStones(scene, { way: (s) => [x(s), top(s), line(x(s)) - 0.14], length: x0 - near[0], deep: 0.5, seed: 25 });
  // Far away it is only a plain face, and where the road lies higher than the field it looks the other way.
  const b = scene.solid;
  const style: Style = { colour: '#a89d87', material: MATERIAL.stone };
  for (let i = 1; i < steps.length; i++) {
    const [p, q] = [steps[i - 1], steps[i]];
    const heights = (px: number) => [beside(px, line(px), true), beside(px, line(px), false)];
    const [below, above] = heights((p + q) / 2);
    const side = above > below ? 1 : -1;
    if (side > 0 && p >= near[0]) continue;
    const at = (px: number, top: boolean): Vec => {
      const y = top ? Math.max(...heights(px)) + 0.05 : Math.min(...heights(px)) - 0.1;
      return [px, y, line(px)];
    };
    const n: Vec = [0, 0, side];
    const chart = b.single(add(at(p, false), [0, 0.4, 0.4 * side]), n);
    const [k, l, m, o] = [at(p, false), at(q, false), at(q, true), at(p, true)].map((c) =>
      b.vertex(c, n, style, chart, 0, 0),
    );
    if (side > 0) b.quad(k, l, m, o);
    else b.quad(o, m, l, k);
  }
}

/**
 * Cuts a flat piece at the lower edge of a terrace: what lies below, what lies above, and the line between them, which
 * runs from left to right for somebody who stands below.
 */
function divide(piece: Corner[], level: number): [Corner[], Corner[], [Corner, Corner] | null] {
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

/** In places the grass has grown over the flat stones on the walls. */
const overgrown = ([x, , z]: Vec) => noise2(x * 0.23, z * 0.23 + 30) > 0.6;

/** Dry-stone walls with flat stones on top hold the terraces. Where a step is low, only a bank of grass is left. */
function walls(scene: Scene, cuts: [Corner, Corner][], chart: number) {
  const b = scene.solid;
  const r = random(61);
  for (const [from, to] of cuts) {
    const strength = Math.max(from.strength, to.strength);
    if (strength === 0) continue;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (length < 0.001) continue;
    const along: Vec = [(to.x - from.x) / length, 0, (to.z - from.z) / length];
    const out: Vec = [-along[2], 0, along[0]];
    const level = Math.round(from.y / STEP) - 1;
    const at = (t: number, up: number, deep: number): Vec => [
      mix(from.x, to.x, t) - out[0] * deep,
      mix(terrace(from.y, from.strength, level + up), terrace(to.y, to.strength, level + up), t),
      mix(from.z, to.z, t) - out[2] * deep,
    ];
    const place = (t: number): [number, number] => [mix(from.u, to.u, t), mix(from.v, to.v, t)];
    const corner = (p: Vec, n: Vec, style: Style, t: number) => b.vertex(p, n, style, chart, ...place(t));
    // It stands upright, so that it shares its corners with the next piece and no gap opens where the wall bends.
    const face = (n: Vec, style: Style) =>
      b.quad(
        corner(add(at(0, 0, 0), [0, -0.1, 0]), n, style, 0),
        corner(add(at(1, 0, 0), [0, -0.1, 0]), n, style, 1),
        corner(at(1, 1, 0), n, style, 1),
        corner(at(0, 1, 0), n, style, 0),
      );
    if (strength < 0.12) {
      face(norm(add(out, [0, 1, 0])), { colour: field(from.x, from.z, level, strength), material: MATERIAL.ground });
      continue;
    }
    const tone = r.between(0.86, 1.02);
    face(out, { colour: [168 * tone, 156 * tone, 132 * tone], material: MATERIAL.stone });

    const far = Math.hypot(from.x, from.z);
    const near = far < 52;
    const stones = length < 0.05 ? 0 : near ? Math.max(1, Math.round(length / 0.62)) : far < 90 ? 1 : 0;
    for (let i = 0; i < stones; i++) {
      const [s, t] = [(i + r.between(0, 0.04)) / stones, (i + r.between(0.95, 1)) / stones];
      const k = r.between(0.82, 1.1);
      const high = near ? r.between(0.04, 0.19) : r.between(0.02, 0.09);
      const deep = near ? r.between(0.26, 0.46) : 0.4;
      const pale: Style = { colour: [154 * k, 146 * k, 126 * k], material: MATERIAL.stone };
      const covered = (step: number) => overgrown(at((s + t) / 2 + step / stones, 1, 0));
      if (covered(0)) continue;
      const lift: Vec = [0, high, 0];
      const top = [at(s, 1, -0.05), at(t, 1, -0.05), at(t, 1, deep), at(s, 1, deep)].map((p) => add(p, lift));
      const ends = [s, t, t, s];
      const flat = top.map((p, n) => corner(p, norm([out[0] * 0.15, 1, out[2] * 0.15]), pale, ends[n]));
      b.quad(flat[0], flat[1], flat[2], flat[3]);
      const side = (a: number, c: number, n: Vec) =>
        b.quad(
          corner(add(top[a], [0, -high - 0.05, 0]), n, pale, ends[a]),
          corner(add(top[c], [0, -high - 0.05, 0]), n, pale, ends[c]),
          corner(top[c], n, pale, ends[c]),
          corner(top[a], n, pale, ends[a]),
        );
      if (!near) continue;
      side(0, 1, out);
      side(2, 3, mul(out, -1));
      if (covered(-1)) side(3, 0, mul(along, -1));
      if (covered(1)) side(1, 2, along);
    }
  }
}
