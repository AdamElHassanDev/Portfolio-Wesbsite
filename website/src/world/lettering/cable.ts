// Three cables on the west wall. They begin as the usual tangle and pull themselves straight into a word.
import { TAU, add, clamp, len, mix, mul, norm, random, sub, type Vec } from '../math.ts';

/** x, y and the radius of the bend. One unit is the height of a small letter. */
type Corner = [x: number, y: number, bend?: number];
type Flat = [x: number, y: number];

interface Glyph {
  width: number;
  strokes: Corner[][];
  /** Number of the stroke that runs on to the end of the line. */
  tail?: number;
  /** Where the letter carries dots: the places of lamps. */
  dots?: Flat[];
}

const E: Corner[] = [
  [1, 1.3],
  [0, 1.3, 0.3],
  [0, 0, 0.3],
  [1, 0],
];
const SMALL_E: Corner[] = [
  [0.08, 0.5],
  [1.2, 0.5, 0.15],
  [1.2, 1, 0.34],
  [0, 1, 0.5],
  [0, 0, 0.5],
  [1.12, 0, 0.3],
  [1.17, 0.16],
];

/** Letters as an electrician would lay them: straight runs with round bends. The middle bar of the E is the line from the roof. */
const LETTERS: Record<string, Glyph> = {
  E: { width: 1, strokes: [E] },
  É: {
    width: 1,
    strokes: [
      E,
      [
        [0.42, 1.62],
        [0.78, 1.86],
      ],
    ],
  },
  l: {
    width: 0.32,
    strokes: [
      [
        [0, 1.36],
        [0, 0, 0.26],
        [0.32, 0],
      ],
    ],
  },
  e: { width: 1.2, strokes: [SMALL_E] },
  é: {
    width: 1.2,
    strokes: [
      SMALL_E,
      [
        [0.5, 1.3],
        [0.84, 1.54],
      ],
    ],
  },
  c: {
    width: 1.12,
    strokes: [
      [
        [1.12, 0.7],
        [1.12, 1, 0.29],
        [0, 1, 0.5],
        [0, 0, 0.5],
        [1.12, 0, 0.29],
        [1.12, 0.3],
      ],
    ],
  },
  t: {
    width: 0.78,
    strokes: [
      [
        [0.24, 1.36],
        [0.24, 0, 0.32],
        [0.78, 0],
      ],
      [
        [0, 1],
        [0.78, 1],
      ],
    ],
  },
  r: {
    width: 0.66,
    strokes: [
      [
        [0, 0],
        [0, 1, 0.36],
        [0.66, 1],
      ],
    ],
  },
  i: {
    width: 0,
    strokes: [
      [
        [0, 1],
        [0, 0],
      ],
    ],
    dots: [[0, 1.42]],
  },
  a: {
    width: 1.06,
    strokes: [
      [
        [0.06, 0.78],
        [0.06, 1, 0.2],
        [1.06, 1, 0.42],
        [1.06, 0],
      ],
      [
        [1, 0.58],
        [0, 0.58, 0.29],
        [0, 0, 0.29],
        [1, 0, 0.3],
        [1, 0.24],
      ],
    ],
  },
};
const GAP = 0.46;

/** كهرباء, written from the right in one go: kaf, heh with its two eyes, reh, beh with alef, and the hamza. */
const KAHRABA: Glyph = {
  width: 7.2,
  strokes: [
    [
      [7.2, 1.95],
      [6.7, 1.95, 0.3],
      [5.85, 1.3, 0.24],
      [6.95, 0.72, 0.3],
      [6.95, 0, 0.36],
      [3.55, 0, 0.5],
      [3.3, -0.62],
    ],
    [
      [5.05, 0],
      [5.05, 1, 0.52],
      [4, 1, 0.52],
      [4, -0.62, 0.52],
      [5.05, -0.62, 0.52],
      [5.05, 0],
    ],
    [
      [2.72, 0.92],
      [2.72, 0, 0.34],
      [1.62, 0, 0.34],
      [1.62, 1.95],
    ],
    [
      [0.98, 1.22],
      [0.12, 1.22, 0.32],
      [0.12, 0.56, 0.26],
      [0.72, 0.56],
    ],
  ],
  dots: [[2.17, -0.52]],
};

function compose(text: string): Glyph {
  if (text === 'كهرباء') return KAHRABA;
  let x = 0;
  const dots: Flat[] = [];
  let tail = 0;
  const strokes: Corner[][] = [];
  for (const c of text) {
    const glyph = LETTERS[c];
    tail = strokes.length;
    for (const s of glyph.strokes) strokes.push(s.map(([a, b, bend]) => [a + x, b, bend]));
    for (const [a, b] of glyph.dots ?? []) dots.push([a + x, b]);
    x += glyph.width + GAP;
  }
  return { width: x - GAP, strokes, dots, tail };
}

/** A line through the given corners, each rounded with its own radius, as evenly spaced points. */
function rounded(corners: Corner[], step: number): Flat[] {
  const out: Flat[] = [[corners[0][0], corners[0][1]]];
  let from: Flat = [corners[0][0], corners[0][1]];
  const line = (to: Flat) => {
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
    for (let j = 1; j <= count; j++) out.push([mix(from[0], to[0], j / count), mix(from[1], to[1], j / count)]);
    from = to;
  };
  for (let i = 1; i < corners.length; i++) {
    const c = corners[i];
    const next = corners[i + 1];
    const bend = c[2] ?? 0;
    if (!next || bend <= 0) {
      line([c[0], c[1]]);
      continue;
    }
    const before = corners[i - 1];
    const [la, lb] = [Math.hypot(before[0] - c[0], before[1] - c[1]), Math.hypot(next[0] - c[0], next[1] - c[1])];
    const u: Flat = [(before[0] - c[0]) / la, (before[1] - c[1]) / la];
    const v: Flat = [(next[0] - c[0]) / lb, (next[1] - c[1]) / lb];
    const angle = Math.acos(clamp(u[0] * v[0] + u[1] * v[1], -1, 1));
    const reach = Math.min(bend / Math.tan(angle / 2), la * 0.999, lb * 0.999);
    const radius = reach * Math.tan(angle / 2);
    const m: Flat = [u[0] + v[0], u[1] + v[1]];
    const away = radius / Math.sin(angle / 2) / Math.hypot(...m);
    const centre: Flat = [c[0] + m[0] * away, c[1] + m[1] * away];
    line([c[0] + u[0] * reach, c[1] + u[1] * reach]);
    const end: Flat = [c[0] + v[0] * reach, c[1] + v[1] * reach];
    const start = Math.atan2(from[1] - centre[1], from[0] - centre[0]);
    const turn = ((Math.atan2(end[1] - centre[1], end[0] - centre[0]) - start + Math.PI * 3) % TAU) - Math.PI;
    const steps = Math.max(3, Math.round((Math.abs(turn) * Math.max(radius, 0.12)) / step));
    for (let j = 1; j <= steps; j++)
      out.push([
        centre[0] + Math.cos(start + (turn * j) / steps) * radius,
        centre[1] + Math.sin(start + (turn * j) / steps) * radius,
      ]);
    from = end;
  }
  return out;
}

/** A line sampled at even distances, so cables slide and do not stretch. */
function evenly(line: Vec[], count: number, each: (i: number, piece: number, share: number) => void) {
  const reach = [0];
  for (let i = 1; i < line.length; i++) reach.push(reach[i - 1] + len(sub(line[i], line[i - 1])));
  const total = reach[reach.length - 1];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const d = (i / (count - 1)) * total;
    while (j < reach.length - 2 && reach[j + 1] < d) j++;
    each(i, j, clamp((d - reach[j]) / (reach[j + 1] - reach[j] || 1)));
  }
  return total;
}

export interface Place {
  /** The wall's x, and how far along it (z) the word may reach. */
  wall: number;
  from: number;
  to: number;
  /** Height of the writing line, and the largest size of a small letter in metres. */
  y: number;
  largest: number;
  /** Corners before and after the word, in metres on the wall: [z, y, bend]. */
  feed: (word: Written) => Corner[];
  end: (word: Written) => Corner[];
}

/** Where a word ended up: its left end and the size of one unit. */
export interface Written {
  z: number;
  y: number;
  size: number;
}

export interface Cable {
  /** Rows of a small float table: the word, its side directions, and one tangle for each cable. */
  data: Float32Array<ArrayBuffer>;
  width: number;
  height: number;
  /** Every vertex knows how far along the cable it is, its angle, and which cable it belongs to. */
  vertices: Float32Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
  /** Radius of a cable and distance between two of them, in metres. */
  size: [number, number];
  /** Places of the lamps that stand for the dots of the word. */
  dots: Vec[];
}

const COUNT = 1024;

export function createCable(text: string, place: Place): Cable {
  const { wall, y } = place;
  const glyph = compose(text);
  const size = Math.min(place.largest, (place.to - place.from) / glyph.width);
  const z = (place.from + place.to - glyph.width * size) / 2;
  const word: Written = { z, y, size };
  const local = ([cz, cy, bend]: Corner): Corner => [(cz - z) / size, (cy - y) / size, (bend ?? 0) / size];
  const feed = place.feed(word);
  const end = place.end(word);

  const strokes = glyph.strokes.map((s) => [...s]);
  if (glyph.tail === undefined) strokes.push(end.map(local));
  else {
    // The last letter runs on along the writing line, into the board.
    const last = strokes[glyph.tail];
    while (last.length > 2 && last[last.length - 1][1] > 0.01) last.pop();
    last[last.length - 1] = [last[last.length - 1][0], 0, 0];
    last.push(...end.map(local));
  }
  strokes.unshift(feed.map(local));

  const data = new Float32Array(COUNT * 5 * 4);
  const total = straight(
    strokes.map((s) => rounded(s, 0.09)),
    ([a, b], depth) => [wall - depth, y + b * size, z + a * size],
    data,
  );
  for (let lane = 0; lane < 3; lane++) tangle(lane, place, word, feed, end, total, glyph.width * size, data);

  const dots = (glyph.dots ?? []).map(([a, b]): Vec => [wall, y + b * size, z + a * size]);
  const thick = clamp(size / 1.3, 0.85, 1.25);
  return { data, width: COUNT, height: 5, ...tubes(), size: [0.058 * thick, 0.15 * thick], dots };
}

/** The finished word. Between two strokes the cables go through the wall, so every letter stands on its own. */
function straight(strokes: Flat[][], at: (p: Flat, depth: number) => Vec, data: Float32Array) {
  const line: Vec[] = [];
  const side: Vec[] = [];
  const normal = (s: Flat[], i: number): Vec => {
    const [a, b] = [s[Math.max(0, i - 1)], s[Math.min(s.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [0, (b[0] - a[0]) / l, -(b[1] - a[1]) / l];
  };
  const put = (p: Vec, n: Vec) => {
    line.push(p);
    side.push(n);
  };
  strokes.forEach((s, k) => {
    const end = s.length - 1;
    if (k > 0) for (const depth of [-0.25, -0.06, 0.03]) put(at(s[0], depth), normal(s, 0));
    s.forEach((p, i) => put(at(p, 0.07), normal(s, i)));
    if (k < strokes.length - 1) for (const depth of [0.03, -0.06, -0.25]) put(at(s[end], depth), normal(s, end));
  });
  return evenly(line, COUNT, (i, j, share) => {
    data.set(add(mul(line[j], 1 - share), mul(line[j + 1], share)), i * 4);
    data.set(norm(add(mul(side[j], 1 - share), mul(side[j + 1], share))), (COUNT + i) * 4);
  });
}

/** The same length of cable, thrown back and forth between a few old nails, sagging differently each time. */
function tangle(
  lane: number,
  place: Place,
  word: Written,
  feed: Corner[],
  end: Corner[],
  total: number,
  wide: number,
  data: Float32Array,
) {
  const r = random(40 + lane * 7);
  const [z0, z1] = [word.z - 0.6, word.z + wide + 0.8];
  const start = feed[0];
  const finish = end[end.length - 1];
  const rightwards = start[0] < finish[0];
  const nails: [z: number, y: number, sag: number][] = [
    [start[0], start[1], 0],
    [rightwards ? z0 + r.between(0.2, 1) : z1 - r.between(0.2, 1), place.y + r.between(1.9, 2.3), 0.3],
  ];
  let way = rightwards ? 1 : -1;
  let laid = Math.hypot(nails[1][0] - nails[0][0], nails[1][1] - nails[0][1]);
  while (laid < total * 0.93) {
    const last = nails[nails.length - 1];
    const go = r.between(1.4, 4.6);
    if (last[0] + way * go > z1 || last[0] + way * go < z0) way = -way;
    const next = clamp(last[0] + way * go, z0, z1);
    const sag = r.between(0.12, 0.75) * Math.abs(next - last[0]) * 0.42;
    const height = place.y + r.between(1.15, 2.5);
    nails.push([next, height, sag]);
    laid += Math.hypot(next - last[0], sag * 1.6) + Math.abs(height - last[1]) * 0.4;
    if (r() > 0.8) way = -way;
  }
  nails.push([finish[0], finish[1], 0.2]);

  let line: Vec[] = [];
  const coil = r.between(0.3, 0.7);
  for (let k = 0; k < nails.length - 1; k++) {
    const [a, b] = [nails[k], nails[k + 1]];
    const loop = r() > 0.72 ? r.between(0.16, 0.42) : 0;
    const lift = r.between(0.05, 0.3);
    for (let i = 0; i < 24; i++) {
      const t = i / 24;
      const bow = 4 * t * (1 - t);
      const turn = t * TAU * 2;
      line.push([
        place.wall - 0.08 - lift * bow * coil - lane * 0.03,
        mix(a[1], b[1], t) - b[2] * bow - Math.sin(turn) * loop * bow,
        mix(a[0], b[0], t) + (Math.cos(turn) - 1) * loop * bow,
      ]);
    }
  }
  line.push([place.wall - 0.08, finish[1], finish[0]]);
  // Cable does not bend sharply.
  for (let pass = 0; pass < 26; pass++)
    line = line.map((p, i) =>
      i === 0 || i === line.length - 1 ? p : p.map((v, k) => (line[i - 1][k] + v * 2 + line[i + 1][k]) / 4),
    );
  evenly(line, COUNT, (i, j, share) =>
    data.set(add(mul(line[j], 1 - share), mul(line[j + 1], share)), ((2 + lane) * COUNT + i) * 4),
  );
}

function tubes() {
  const [rings, sides] = [860, 7];
  const vertices: number[] = [];
  const index: number[] = [];
  for (let lane = -1; lane <= 1; lane++)
    for (let i = 0; i <= rings; i++)
      for (let k = 0; k <= sides; k++) {
        const n = vertices.length / 3;
        vertices.push(i / rings, (k / sides) * TAU, lane);
        if (i < rings && k < sides) index.push(n, n + 1, n + sides + 2, n, n + sides + 2, n + sides + 1);
      }
  return { vertices: new Float32Array(vertices), index: new Uint32Array(index) };
}
