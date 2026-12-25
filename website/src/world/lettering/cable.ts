// Three cables on the west wall. They begin as the usual tangle and pull themselves straight into a word.
import { TAU, clamp, dot, mix, norm, smooth, sub, type Vec } from '../math.ts';
import { TERRACE, WEST } from '../scene/plan.ts';
import { route, type Lane } from './cableRoute.ts';
import { MOMENTS, calculate, laid, type Loose, type Moments } from './slack.ts';
import { MESS } from './tangle.ts';

export interface Cable {
  /** Every vertex knows its ring, its angle and its cable. The round ends of the bands add 8 for each corner, see CORNER. */
  vertices: Float32Array<ArrayBuffer>;
  /** First the round cables, then the flat bands on the wall behind them, and how many numbers belong to each. */
  index: Uint32Array<ArrayBuffer>;
  round: number;
  flat: number;
  /** Radius of a cable and length of the live one in metres. */
  radius: number;
  length: number;
  /** How many metres along the cable every ring is. */
  along: Float32Array<ArrayBuffer>;
  /** The finished word, as rows of the table. */
  word: Float32Array<ArrayBuffer>;
  loose: Loose[];
  moments: Moments;
}

const RINGS = 960;
const SIDES = 18;
/** Metres of cable between two points of the calculation. */
const STEP = 0.15;

/**
 * What the graphics card reads, one column for each ring. Three rows for each cable: the place of the ring with its bend
 * (one through the radius, positive to the left of the way it runs on the wall), the direction away from the wall with
 * the metres along the live cable beside this ring, and the direction across with a number: 0 where the cable is loose,
 * 1 where it is laid on the wall, 2 where it runs inside the wall from one stroke to the next.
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
  const { lanes, radius, fixed, ends: from } = route(text);
  const nodes = Math.round(lanes[1].used[lanes[1].used.length - 1] / STEP);
  const loose = lanes.map((lane, l): Loose => {
    const step = lane.used[lane.used.length - 1] / nodes;
    const goal = Array.from({ length: nodes + 1 }, (_, i) => reach(lane, i * step));
    return { goal, step, hangs: MESS[from[0] === 'roof' ? 'roof' : 'board'][l], fixed, time: TIMES[l] };
  });
  const along = new Float32Array(RINGS * 3);
  const word = new Float32Array(TABLE.width * TABLE.height * 4);
  const live = lanes[1].used;
  const ends = lanes.map((lane, l) => {
    along.set(rings(lane), l * RINGS);
    for (let i = 0; i < RINGS; i++) {
      const [low, k] = find(lane, along[l * RINGS + i]);
      places.set(between(lane, low, k), i * 3);
      word[((l * 3 + 1) * RINGS + i) * 4 + 3] = mix(live[low], live[low + 1], k);
      word[((l * 3 + 2) * RINGS + i) * 4 + 3] = 1;
    }
    turn(word, l, 0);
    const found = strokeEnds(word, l, radius * 0.01);
    found.forEach(([ring, way], e) => {
      if (way < 0) return;
      const next = found[e + 1]?.[0] ?? RINGS;
      for (let i = ring + 1; i < next; i++) word[((l * 3 + 2) * RINGS + i) * 4 + 3] = 2;
    });
    return found;
  });
  return {
    ...tubes(ends),
    radius,
    length: live[live.length - 1],
    along,
    word,
    loose,
    moments: calculate(loose, WALL, radius, 5),
  };
}

/** The point of a lane before the given metre, and how far the way to the next point is done there. */
function find({ used }: Lane, metres: number): [low: number, k: number] {
  let [low, high] = [0, used.length - 1];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (used[middle] < metres) low = middle;
    else high = middle;
  }
  return [low, clamp((metres - used[low]) / (used[high] - used[low] || 1))];
}

const between = ({ points }: Lane, low: number, k: number): Vec =>
  [0, 1, 2].map((c) => mix(points[low][c], points[low + 1][c], k));

/** The place some metres along a cable. */
const reach = (lane: Lane, metres: number) => between(lane, ...find(lane, metres));

/**
 * Where along the cable its rings are: many where it bends in the word, most of all near the board, where the camera
 * comes close, fewer where it is straight or in the wall.
 */
function rings({ points, used }: Lane) {
  const weight = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const seen = c && b[0] < WEST + 0.06;
    const bend = seen ? Math.acos(clamp(dot(norm(sub(b, a)), norm(sub(c, b))), -1, 1)) : 0;
    const fine = mix(0.14, 0.08, smooth(-1, 5, b[2]));
    weight.push(weight[i - 1] + Math.max((used[i] - used[i - 1]) / 0.08, bend / fine));
  }
  let j = 0;
  return Array.from({ length: RINGS }, (_, i) => {
    const w = (i / (RINGS - 1)) * weight[weight.length - 1];
    while (j < weight.length - 2 && weight[j + 1] < w) j++;
    return mix(used[j], used[j + 1], clamp((w - weight[j]) / (weight[j + 1] - weight[j] || 1)));
  });
}

/** So far behind the plaster nothing of a cable can be seen. */
const DEEP = 0.06;

const [before, after, shift] = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];

/** A point on the soft curve through the nodes of one cable at one moment. */
function curve(moments: Moments, start: number, count: number, node: number, out: Float64Array) {
  const i = clamp(Math.floor(node), 0, count - 2);
  const k = node - i;
  const far = 1 - k;
  const a = (far * far * far) / 6;
  const b = (4 + (3 * k - 6) * k * k) / 6;
  const d = (k * k * k) / 6;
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
      table[((l * 3 + 2) * RINGS + i) * 4 + 3] = 0;
      const near = 1 - smooth(0, 3, metres - front);
      const hold = 1 - smooth(0, 1, metres - front);
      curve(moments, one, count, (metres - back * near) / step, before);
      curve(moments, two, count, (metres + ahead * near) / step, after);
      for (let c = 0; c < 3; c++) places[i * 3 + c] = mix(before[c], after[c], later) + shift[c] * hold;
    }
    turn(table, l, Math.max(0, first - 1));
  });
  return table;
}

/**
 * Writes the places of one cable into the table from ring `first` on, with the two directions around every ring: `out`
 * leans away from the wall and turns as little as possible from ring to ring, the other stands across. Deep in the wall,
 * where nothing of the cable is seen, `out` starts afresh, so no cable is twisted when it comes out again.
 */
function turn(table: Float32Array, l: number, first: number) {
  const place = l * 3 * RINGS * 4;
  const [away, across] = [place + RINGS * 4, place + RINGS * 8];
  let [ox, oy, oz] = first ? table.subarray(away + first * 4 - 4, away + first * 4) : [-1, 0, 0];
  // A phone does this for thousands of rings in every picture, so it makes no lists.
  for (let i = first; i < RINGS; i++) {
    const p = i * 3;
    const a = Math.max(i - 1, 0) * 3;
    const b = Math.min(i + 1, RINGS - 1) * 3;
    const ax = places[p] - places[a];
    const ay = places[p + 1] - places[a + 1];
    const az = places[p + 2] - places[a + 2];
    const bx = places[b] - places[p];
    const by = places[b + 1] - places[p + 1];
    const bz = places[b + 2] - places[p + 2];
    const la = Math.sqrt(ax * ax + ay * ay + az * az) || 1e-6;
    const lb = Math.sqrt(bx * bx + by * by + bz * bz) || 1e-6;
    let dx = (ax * lb) / la + (bx * la) / lb;
    let dy = (ay * lb) / la + (by * la) / lb;
    let dz = (az * lb) / la + (bz * la) / lb;
    const ld = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    dx /= ld;
    dy /= ld;
    dz /= ld;
    if (places[p] > WEST + DEEP && dx * dx < 0.98) {
      ox = -1;
      oy = oz = 0;
    }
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
    table[place + n + 3] = (2 * (dy * (bz / lb - az / la) - dz * (by / lb - ay / la))) / (la + lb);
    table[away + n] = ox;
    table[away + n + 1] = oy;
    table[away + n + 2] = oz;
    table[across + n] = dy * oz - dz * oy;
    table[across + n + 1] = dz * ox - dx * oz;
    table[across + n + 2] = dx * oy - dy * ox;
  }
}

/** The last ring of every stroke before the cable dives into the wall, and whether the stroke lies before it (1) or behind it (-1). */
function strokeEnds(word: Float32Array, l: number, flat: number) {
  const x = (i: number) => word[(l * 3 * RINGS + i) * 4];
  const found: [ring: number, way: 1 | -1][] = [];
  let first = 0;
  while (x(first) > WEST) first++; // coming from the roof, the cable passes the edge of the house once before the word begins
  for (let i = first; i < RINGS - 1; i++) {
    if (x(i) > WEST === x(i + 1) > WEST) continue;
    const way = x(i + 1) > WEST ? 1 : -1;
    let ring = way > 0 ? i : i + 1;
    while (x(ring - way) < x(ring) - flat) ring -= way;
    found.push([ring, way]);
  }
  return found;
}

/** The same shapes with half the rings and fewer sides. Rings where a stroke ends stay, or its light would end too early. */
export function coarse({ vertices, index, round }: Cable, sides: 6 | 9 = 9) {
  const row = SIDES + 1;
  const side = SIDES / sides;
  const [tubes, bands]: number[][] = [[], []];
  let flat = round;
  for (let lane = 0, first = 0; lane < 3; lane++) {
    let last = first + RINGS * row;
    const kept = new Set(Array.from({ length: RINGS / 2 }, (_, i) => i * 2).concat(RINGS - 1));
    for (; vertices[last * 3 + 2] === lane; last++) for (const way of [-1, 0, 1]) kept.add(vertices[last * 3] + way);
    const rings = [...kept].filter((ring) => ring >= 0 && ring < RINGS).sort((a, b) => a - b);
    for (let i = 1; i < rings.length; i++)
      for (let k = 0; k < SIDES; k += side) {
        const [a, b] = [first + rings[i - 1] * row + k, first + rings[i] * row + k];
        tubes.push(a, a + side, b + side, a, b + side, b);
        if (k % (SIDES / 2) < 2) {
          const [c, d] = [
            first + rings[i - 1] * row + (k ? SIDES / 2 : 0),
            first + rings[i] * row + (k ? SIDES / 2 : 0),
          ];
          bands.push(c, c + SIDES / 2, d + SIDES / 2, c, d + SIDES / 2, d);
        }
      }
    const own = (RINGS - 1) * 2 * 6;
    const ends = (last - first - RINGS * row) * 2;
    bands.push(...index.subarray(flat + own, flat + own + ends));
    flat += own + ends;
    first = last;
  }
  return { round: new Uint32Array(tubes), flat: new Uint32Array(bands) };
}

/** Which corner of a round end a vertex is: beside the last ring, ahead of it, or behind it. */
const CORNER = { beside: 1, ahead: 2, behind: 3 };

/** The shapes: round tubes, and flat bands on the wall that end in half a circle where a stroke ends. */
function tubes(ends: [ring: number, way: 1 | -1][][]) {
  const vertices: number[] = [];
  const round: number[] = [];
  const flat: number[] = [];
  /** Two triangles from vertex `at` to `far` around the ring, and to the row that begins `next` later. */
  const strip = (at: number, far: number, next: number) => [
    at,
    at + far,
    at + next + far,
    at,
    at + next + far,
    at + next,
  ];
  for (let lane = 0; lane < 3; lane++) {
    for (let i = 0; i < RINGS; i++)
      for (let k = 0; k <= SIDES; k++) {
        const at = vertices.length / 3;
        vertices.push(i, (k / SIDES) * TAU, lane);
        if (i === RINGS - 1 || k === SIDES) continue;
        round.push(...strip(at, 1, SIDES + 1));
        if (k % (SIDES / 2) === 0) flat.push(...strip(at, SIDES / 2, SIDES + 1));
      }
    for (const [ring, way] of ends[lane]) {
      const at = vertices.length / 3;
      for (const corner of [CORNER.beside, way > 0 ? CORNER.ahead : CORNER.behind])
        for (const angle of [0, TAU / 2, TAU]) vertices.push(ring, angle + corner * 8, lane);
      flat.push(...strip(at, 1, 3), ...strip(at + 1, 1, 3));
    }
  }
  return {
    vertices: new Float32Array(vertices),
    index: new Uint32Array([...round, ...flat]),
    round: round.length,
    flat: flat.length,
  };
}
