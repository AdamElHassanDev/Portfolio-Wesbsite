// Three cables on the west wall. They begin as the usual tangle and pull themselves straight into a word.
import { TAU, clamp, dot, mix, norm, smooth, sub, type Vec } from '../math.ts';
import { TERRACE, WEST } from '../scene/plan.ts';
import { route, type Lane } from './cableRoute.ts';
import { MOMENTS, calculate, laid, type Loose, type Moments } from './slack.ts';
import { MESS } from './tangle.ts';

export interface Cable {
  /** Every vertex knows its ring, its angle and its cable. */
  vertices: Float32Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
  /** Radius of a cable in metres. */
  radius: number;
  /** How many metres along the cable every ring is. */
  along: Float32Array<ArrayBuffer>;
  /** The finished word, as rows of the table. */
  word: Float32Array<ArrayBuffer>;
  loose: Loose[];
  moments: Moments;
}

const RINGS = 1024;
const SIDES = 8;
/** Metres of cable between two points of the calculation. */
const STEP = 0.15;

/**
 * What the graphics card reads, one column for each ring. Three rows for each cable: the place of the ring and how loose
 * the cable is there, the direction away from the wall and the place along the cable, and the direction across.
 */
export const TABLE = { width: RINGS, height: 9 };
const places = new Float32Array(RINGS * 3);

/** The cables are laid one after another. */
const TIMES: [number, number][] = [
  [0, 0.62],
  [0.19, 0.81],
  [0.38, 1],
];

/** The edge of the terrace floor stands out a little from the wall. */
const WALL = {
  face: (y: number, z: number) => (z > 3.3 ? WEST - 0.1 * clamp(1.6 - Math.abs(y - TERRACE + 0.09) / 0.15) : WEST),
  ground: 0.3,
};

export function createCable(text: string): Cable {
  const { lanes, radius, fixed, ends } = route(text);
  const nodes = Math.round(lanes[1].used[lanes[1].used.length - 1] / STEP);
  const loose = lanes.map((lane, l): Loose => {
    const step = lane.used[lane.used.length - 1] / nodes;
    const goal = Array.from({ length: nodes + 1 }, (_, i) => reach(lane, i * step));
    return { goal, step, hangs: MESS[ends[0] === 'roof' ? 'roof' : 'board'][l], fixed, time: TIMES[l] };
  });
  const along = new Float32Array(RINGS * 3);
  const word = new Float32Array(TABLE.width * TABLE.height * 4);
  lanes.forEach((lane, l) => {
    along.set(rings(lane), l * RINGS);
    for (let i = 0; i < RINGS; i++) places.set(reach(lane, along[l * RINGS + i]), i * 3);
    turn(word, along, l, 0);
  });
  return { ...tubes(), radius, along, word, loose, moments: calculate(loose, WALL, radius, 5) };
}

/** The place some metres along a cable. */
function reach({ points, used }: Lane, metres: number): Vec {
  let [low, high] = [0, used.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (used[middle] < metres) low = middle;
    else high = middle;
  }
  const k = clamp((metres - used[low]) / (used[high] - used[low] || 1));
  return [0, 1, 2].map((c) => mix(points[low][c], points[high][c], k));
}

/** Where along the cable its rings are: many where it bends in the word, fewer where it is straight. */
function rings({ points, used }: Lane) {
  const weight = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[Math.min(i + 1, points.length - 1)]];
    const bend = Math.acos(clamp(dot(norm(sub(b, a)), norm(sub(c, b))), -1, 1)) || 0;
    weight.push(weight[i - 1] + Math.max((used[i] - used[i - 1]) / 0.11, bend / 0.14));
  }
  let j = 0;
  return Array.from({ length: RINGS }, (_, i) => {
    const w = (i / (RINGS - 1)) * weight[weight.length - 1];
    while (j < weight.length - 2 && weight[j + 1] < w) j++;
    return mix(used[j], used[j + 1], clamp((w - weight[j]) / (weight[j + 1] - weight[j] || 1)));
  });
}

const [before, after, shift] = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];

/** A point on the soft curve through the nodes of one cable at one moment. */
function curve(moments: Moments, start: number, count: number, node: number, out: Float64Array) {
  const i = clamp(Math.floor(node), 0, count - 2);
  const k = node - i;
  const a = (1 - k) ** 3 / 6;
  const b = (4 + (3 * k - 6) * k * k) / 6;
  const d = k ** 3 / 6;
  const first = start + Math.max(i - 1, 0) * 3;
  const last = start + Math.min(i + 2, count - 1) * 3;
  for (let x = 0; x < 3; x++)
    out[x] =
      a * moments[first + x] +
      b * moments[start + i * 3 + x] +
      (1 - a - b - d) * moments[start + i * 3 + 3 + x] +
      d * moments[last + x];
}

/** The cables after a share `pull` of the work, written into the table. */
export function pose({ along, word, loose, moments }: Cable, pull: number, table: Float32Array<ArrayBuffer>) {
  table.set(word);
  const share = clamp(pull);
  const moment = Math.min(MOMENTS - 2, Math.floor(share * (MOMENTS - 1)));
  const later = share * (MOMENTS - 1) - moment;
  loose.forEach((cable, l) => {
    const { goal, step, fixed } = cable;
    const count = goal.length;
    const end = (count - 1) * step - fixed[1];
    const front = laid(cable, share);
    if (front >= end) return;
    // Close to the hand that lays the cable, the two nearest moments are compared at the same distance from the hand.
    const back = front - laid(cable, moment / (MOMENTS - 1));
    const ahead = laid(cable, (moment + 1) / (MOMENTS - 1)) - front;
    const one = (moment * loose.length + l) * count * 3;
    const two = one + loose.length * count * 3;
    curve(moments, one, count, (front - back) / step, before);
    curve(moments, two, count, (front + ahead) / step, after);
    const node = Math.min(count - 2, Math.floor(front / step));
    for (let c = 0; c < 3; c++)
      shift[c] = mix(goal[node][c], goal[node + 1][c], front / step - node) - mix(before[c], after[c], later);

    let first = RINGS;
    for (let i = 0; i < RINGS; i++) {
      const metres = along[l * RINGS + i];
      if (metres <= front || metres >= end) {
        for (let c = 0; c < 3; c++) places[i * 3 + c] = word[(l * 3 * RINGS + i) * 4 + c];
        continue;
      }
      first = Math.min(first, i);
      const near = 1 - smooth(0, 3, metres - front);
      const hold = 1 - smooth(0, 1, metres - front);
      curve(moments, one, count, (metres - back * near) / step, before);
      curve(moments, two, count, (metres + ahead * near) / step, after);
      for (let c = 0; c < 3; c++) places[i * 3 + c] = mix(before[c], after[c], later) + shift[c] * hold;
    }
    turn(table, along, l, Math.max(0, first - 1));
  });
  return table;
}

/**
 * Writes the places of one cable into the table from ring `first` on, with the two directions around every ring: `out`
 * turns as little as possible from ring to ring and leans away from the wall, the other stands across.
 */
function turn(table: Float32Array, along: Float32Array, l: number, first: number) {
  const place = l * 3 * RINGS * 4;
  const [away, across] = [place + RINGS * 4, place + RINGS * 8];
  let [ox, oy, oz] = first ? table.subarray(away + first * 4 - 4, away + first * 4) : [-1, 0, 0];
  for (let i = first; i < RINGS; i++) {
    const [a, p, b] = [Math.max(i - 1, 0) * 3, i * 3, Math.min(i + 1, RINGS - 1) * 3];
    const [ax, ay, az] = [places[p] - places[a], places[p + 1] - places[a + 1], places[p + 2] - places[a + 2]];
    const [bx, by, bz] = [places[b] - places[p], places[b + 1] - places[p + 1], places[b + 2] - places[p + 2]];
    const la = Math.sqrt(ax * ax + ay * ay + az * az) || 1e-6;
    const lb = Math.sqrt(bx * bx + by * by + bz * bz) || 1e-6;
    let [dx, dy, dz] = [
      (ax * lb) / la + (bx * la) / lb,
      (ay * lb) / la + (by * la) / lb,
      (az * lb) / la + (bz * la) / lb,
    ];
    const ld = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    dx /= ld;
    dy /= ld;
    dz /= ld;
    ox -= 0.15;
    const d = ox * dx + oy * dy + oz * dz;
    ox -= dx * d;
    oy -= dy * d;
    oz -= dz * d;
    const lo = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1e-6;
    ox /= lo;
    oy /= lo;
    oz /= lo;
    const n = i * 4;
    table[place + n] = places[p];
    table[place + n + 1] = places[p + 1];
    table[place + n + 2] = places[p + 2];
    table[away + n] = ox;
    table[away + n + 1] = oy;
    table[away + n + 2] = oz;
    table[away + n + 3] = along[l * RINGS + i] / along[l * RINGS + RINGS - 1];
    table[across + n] = dy * oz - dz * oy;
    table[across + n + 1] = dz * ox - dx * oz;
    table[across + n + 2] = dx * oy - dy * ox;
  }
}

function tubes() {
  const vertices = new Float32Array(3 * RINGS * (SIDES + 1) * 3);
  const index = new Uint32Array(3 * (RINGS - 1) * SIDES * 6);
  let [v, n] = [0, 0];
  for (let lane = 0; lane < 3; lane++)
    for (let i = 0; i < RINGS; i++)
      for (let k = 0; k <= SIDES; k++) {
        const at = v / 3;
        vertices.set([i, (k / SIDES) * TAU, lane], v);
        v += 3;
        if (i === RINGS - 1 || k === SIDES) continue;
        index.set([at, at + 1, at + SIDES + 2, at, at + SIDES + 2, at + SIDES + 1], n);
        n += 6;
      }
  return { vertices, index };
}
