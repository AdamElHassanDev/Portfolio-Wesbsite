// The texels of the light texture: the patch of surface each stands for, and what is done to them after the calculation.
import type { Builder } from '../../src/world/builder.ts';
import { clamp, mul, sub, type Vec } from '../../src/world/math.ts';

/** Four numbers a texel in every list. */
export interface Texels {
  width: number;
  height: number;
  /** The middle of the patch, half of its two edges, and the direction it faces. */
  at: Float32Array;
  across: Float32Array;
  down: Float32Array;
  facing: Float32Array;
  /** The chart it belongs to, or -1 between the charts. */
  owner: Int32Array;
}

export function texels(b: Builder): Texels {
  const { width, height, charts } = b;
  const list = () => new Float32Array(width * height * 4);
  const [at, across, down, facing] = [list(), list(), list(), list()];
  const owner = new Int32Array(width * height).fill(-1);
  /** From where to where a texel reaches: half way to its neighbours, and never over the edge of the surface. */
  const reach = (k: number, count: number) =>
    count > 1 ? [clamp((k - 0.5) / (count - 1)), clamp((k + 0.5) / (count - 1))] : [0, 1];
  charts.forEach((c, i) => {
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const [[u0, u1], [v0, v1]] = [reach(x, c.width), reach(y, c.height)];
        const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
        const [p, n] = c.at(u, v);
        const half = (from: Vec, to: Vec) => mul(sub(to, from), 0.5);
        const o = (c.y + y) * width + c.x + x;
        at.set([...p, 1], o * 4);
        facing.set(n, o * 4);
        across.set(half(c.at(u0, v)[0], c.at(u1, v)[0]), o * 4);
        down.set(half(c.at(u, v0)[0], c.at(u, v1)[0]), o * 4);
        owner[o] = i;
      }
  });
  return { width, height, at, across, down, facing, owner };
}

const AROUND = [
  [1, 0, 0.6],
  [-1, 0, 0.6],
  [0, 1, 0.6],
  [0, -1, 0.6],
  [1, 1, 0.36],
  [-1, 1, 0.36],
  [1, -1, 0.36],
  [-1, -1, 0.36],
];

/** The texels around one, and their weight, from the same chart; a texel between the charts takes them from any. */
function* near({ width, height, owner }: Texels, i: number) {
  const [x, y] = [i % width, Math.floor(i / width)];
  for (const [dx, dy, weight] of AROUND) {
    const [u, v] = [x + dx, y + dy];
    const j = v * width + u;
    if (u >= 0 && v >= 0 && u < width && v < height && (owner[i] < 0 || owner[j] === owner[i])) yield [j, weight];
  }
}

/** A small part that lies wholly inside something takes the light of the nearest place that has some. */
export function borrow(t: Texels, b: Builder, layers: Float32Array[], good: Uint8Array) {
  const place = (i: number) => t.at.subarray(i * 4, i * 4 + 3);
  const lit = Array.from(good.keys()).filter((i) => good[i]);
  const hidden = b.charts.map((c) => c.y * t.width + c.x).filter((_, k) => isHidden(t, b, good, k));
  for (const i of hidden) {
    const [x, y, z] = place(i);
    let [best, distance] = [i, Infinity];
    for (const j of lit) {
      const p = place(j);
      const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2;
      if (d < distance) [best, distance] = [j, d];
    }
    good[i] = 1;
    for (const layer of layers) layer[i] = layer[best];
  }
}

function isHidden({ width }: Texels, { charts }: Builder, good: Uint8Array, chart: number) {
  const c = charts[chart];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) if (good[(c.y + y) * width + c.x + x]) return false;
  return true;
}

/** Texels that lie behind something, and the empty space between the charts, take the light of their neighbours. */
export function repair(t: Texels, layers: Float32Array[], good: Uint8Array) {
  for (let round = 0; round < 60; round++) {
    const fresh: [number, number[]][] = [];
    for (let i = 0; i < good.length; i++) {
      if (good[i]) continue;
      const values = layers.map(() => 0);
      let total = 0;
      for (const [j, weight] of near(t, i)) {
        if (!good[j]) continue;
        total += weight;
        layers.forEach((layer, k) => (values[k] += layer[j] * weight));
      }
      if (total) fresh.push([i, values.map((v) => v / total)]);
    }
    if (!fresh.length) return;
    for (const [i, values] of fresh) {
      good[i] = 1;
      values.forEach((v, k) => (layers[k][i] = v));
    }
  }
}

/** Brightness on a curve that keeps dark tones fine, from 0 to 255: the way the site reads it. */
export const code = (v: number) => (Math.log(1 + (500 * Math.min(v, 20)) / 20) / Math.log(501)) * 255;

/** Texels as unlike as this many steps of brightness do not touch each other. */
const ALIKE = 3.5;

/** Evens out the last noise inside a chart. Shadow edges stay, because only texels of nearly the same light mix. */
export function calm(t: Texels, layers: Float32Array[]) {
  return layers.map((layer) => {
    const codes = layer.map(code);
    return layer.map((value, i) => {
      if (t.owner[i] < 0) return value;
      let [sum, total] = [value, 1];
      for (const [j, weight] of near(t, i)) {
        const w = weight * Math.exp(-(((codes[j] - codes[i]) / ALIKE) ** 2));
        sum += layer[j] * w;
        total += w;
      }
      return sum / total;
    });
  });
}
