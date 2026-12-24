// Where the three cables run once everything is straight: from the roof through the word into the board, or in Arabic
// from the board through the word. Cheap to calculate, so the story uses it too.
import { TAU, clamp, len, mix, smooth, sub, type Vec } from '../math.ts';
import { BOARD, ROOF, WEST } from '../scene/plan.ts';
import { BAR, HALF, LANE, letter, type Corner, type Flat, type Stroke } from './cableLetters.ts';

/** How the end of a stroke looks: it goes into the wall, into the side of the board, or over the edge of the roof. */
type End = 'wall' | 'board' | 'roof';

/** A point of the middle line, how high it lies above the wall, and the direction from one cable to the next. */
interface Sample {
  z: number;
  y: number;
  depth: number;
  across: Flat;
  spread: number;
  hidden: boolean;
}

/** One cable: points close together, and how much cable has been used up to each of them. */
export interface Lane {
  points: Vec[];
  used: number[];
}

export interface Route {
  /** Upper or left cable, the live red one, lower or right cable. */
  lanes: Lane[];
  /** Radius of a cable in metres, and the size of one unit of the letters. */
  radius: number;
  size: number;
  /** Middles of the lamps that stand for the dots. */
  dots: Vec[];
  /** Corners of the word on the wall. */
  corners: Vec[];
  /** Where the cables begin and end, and how many metres of them never move there. */
  ends: [End, End];
  fixed: [number, number];
}

/** The cables enter the board from above through three glands, further apart than in the letters, so nobody reads them as one. */
export const GLANDS = { z: BOARD.z, y: BOARD.y + BOARD.height, gap: 0.26, depth: 0.1 };
/** They come out of the wall under the edge of the terrace floor. */
const BESIDE: Flat = [GLANDS.z, 2.86];

interface Placement {
  /** Left end of the word, its writing line, and the size of one unit, in metres. */
  z: number;
  y: number;
  size: number;
  strokes: (word: Stroke[], at: (p: Flat) => Flat) => Stroke[];
  ends: [End, End];
}

/** From the panels over the edge of the roof, down the wall, on as the middle bar of the E, and from the last letter to the board. */
const fromRoof = (size: number, z: number, y: number): Placement => ({
  z,
  y,
  size,
  ends: ['roof', 'board'],
  strokes: (word, at) => {
    const bar = at([BAR[0] + LANE + HALF, BAR[1]]);
    const lead: Corner[] = [[-7.35, ROOF + 0.3], [-7.35, bar[1], 0.55], bar];
    return [{ corners: lead }, ...word, { corners: [BESIDE, [GLANDS.z, GLANDS.y]] }];
  },
});

/** Out of the board, and into the word at its first letter. */
const fromBoard = (size: number, z: number, y: number): Placement => ({
  z,
  y,
  size,
  ends: ['board', 'wall'],
  strokes: (word) => [{ corners: [[GLANDS.z, GLANDS.y], BESIDE] }, ...word],
});

const PLACES: Record<string, Placement> = {
  Electrical: fromRoof(1.22, -5.4, 0.95),
  Électricité: fromRoof(1.07, -5.4, 0.95),
  كهرباء: fromBoard(1, 0.8, 1.1),
};

/** Metres between two points of a line, and the most a bend may turn from one point to the next. */
const STEP = 0.04;
const TURN = 0.035;

/** A line through the given corners, each rounded with its own radius: points with the direction of the line. */
function rounded(corners: Corner[]): [x: number, y: number, dx: number, dy: number][] {
  const out: [number, number, number, number][] = [];
  let from: Flat = [corners[0][0], corners[0][1]];
  const line = (to: Flat) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (long < 1e-6) return;
    const [dx, dy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const count = Math.max(1, Math.ceil(long / STEP));
    for (let j = out.length ? 1 : 0; j <= count; j++)
      out.push([mix(from[0], to[0], j / count), mix(from[1], to[1], j / count), dx, dy]);
    from = to;
  };
  for (let i = 1; i < corners.length; i++) {
    const [x, y, bend = 0] = corners[i];
    const next = corners[i + 1];
    if (!next || bend <= 0) {
      line([x, y]);
      continue;
    }
    const before = corners[i - 1];
    const [la, lb] = [Math.hypot(before[0] - x, before[1] - y), Math.hypot(next[0] - x, next[1] - y)];
    const u: Flat = [(before[0] - x) / la, (before[1] - y) / la];
    const v: Flat = [(next[0] - x) / lb, (next[1] - y) / lb];
    const half = Math.acos(clamp(u[0] * v[0] + u[1] * v[1], -1, 1)) / 2;
    const reach = bend / Math.tan(half);
    const away = bend / Math.sin(half) / Math.hypot(u[0] + v[0], u[1] + v[1]);
    const centre: Flat = [x + (u[0] + v[0]) * away, y + (u[1] + v[1]) * away];
    line([x + u[0] * reach, y + u[1] * reach]);
    const start = Math.atan2(from[1] - centre[1], from[0] - centre[0]);
    const side = Math.sign(u[1] * v[0] - u[0] * v[1]);
    const turn = side * (Math.PI - 2 * half);
    const count = Math.ceil(Math.max((Math.abs(turn) * bend) / STEP, Math.abs(turn) / TURN));
    for (let j = 1; j <= count; j++) {
      const a = start + (turn * j) / count;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      out.push([centre[0] + c * bend, centre[1] + s * bend, -s * side, c * side]);
    }
    from = [x + v[0] * reach, y + v[1] * reach];
  }
  return out;
}

/** The ends of a stroke bend into the wall. A cable that lies on top of another one first comes down. */
const DIVE = 2.2;
const DIVE_STEPS = 24;
/** How deep in the wall the cables run from one stroke to the next, and how much cable a metre of that takes. */
const INSIDE = -0.13;
const UNSEEN = 0.15;

/** Moves the first point towards the second, so that what can be seen after the bend into the wall ends where the letter ends. */
function shorten(corners: Corner[], by: number): Corner[] {
  const [[x, y], [u, v]] = corners;
  const long = Math.hypot(u - x, v - y);
  return [[x + ((u - x) / long) * by, y + ((v - y) / long) * by], ...corners.slice(1)];
}

/** One stroke on the wall as points of its middle line, both ends included. */
function lay(stroke: Stroke, ends: [End, End], radius: number, size: number): Sample[] {
  let { corners } = stroke;
  const cut = (2 * Math.sqrt(DIVE) - 1) * radius;
  if (ends[0] === 'wall') corners = shorten(corners, cut);
  if (ends[1] === 'wall') corners = shorten([...corners].reverse(), cut).reverse();
  const path = rounded(corners);
  const at = [0];
  for (let i = 1; i < path.length; i++)
    at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const long = at[at.length - 1];

  const crossings = (stroke.over ?? []).map(([x, y]) => {
    const away = path.map((p) => Math.hypot(p[0] - x, p[1] - y));
    return at[away.indexOf(Math.min(...away))];
  });
  const flat = (LANE + HALF) * size * 1.06;
  const near = (u: number, end: 'board' | 'roof', from: number, to: number) =>
    Math.max(ends[0] === end ? smooth(from, to, u) : 0, ends[1] === end ? smooth(from, to, long - u) : 0);
  const spread = ends.includes('board') ? GLANDS.gap : LANE * size;
  const samples = path.map(([z, y, dz, dy], i): Sample => {
    const hop = crossings.reduce((h, u) => Math.max(h, smooth(flat + 0.27 * size, flat, Math.abs(at[i] - u))), 0);
    const board = near(at[i], 'board', 0.7, 0.1);
    const roof = near(at[i], 'roof', 0.5, 0);
    return {
      z,
      y,
      depth: mix(radius * (1 + 2.06 * hop), GLANDS.depth, board) + CAP.out * roof,
      across: [dy, -dz],
      spread,
      hidden: false,
    };
  });
  const [first, last] = [samples[0], samples[samples.length - 1]];
  const before =
    ends[0] === 'roof' ? overRoof(first, radius) : ends[0] === 'wall' ? intoWall(first, -1, radius).reverse() : [];
  const after = ends[1] === 'wall' ? intoWall(last, 1, radius) : [];
  return [...before, ...samples, ...after];
}

/** From the end of a stroke through the plaster. `way` is 1 at the end of a stroke and -1 at its beginning. */
function intoWall(end: Sample, way: number, radius: number): Sample[] {
  const bend = DIVE * radius;
  const [dy, dz] = [end.across[0], -end.across[1]];
  const turn = Array.from({ length: DIVE_STEPS }, (_, i): Sample => {
    const a = ((i + 1) / DIVE_STEPS) * (TAU / 4);
    const ahead = way * Math.sin(a) * bend;
    return { ...end, z: end.z + dz * ahead, y: end.y + dy * ahead, depth: end.depth - (1 - Math.cos(a)) * bend };
  });
  return [...turn, { ...turn[DIVE_STEPS - 1], depth: INSIDE, hidden: true }];
}

/** The parapet of the flat roof: its top, and how far its cap stands out from the wall. */
const CAP = { top: ROOF + 0.77, out: 0.055, behind: -0.36 };

/** From the roof, up behind the parapet and over it. */
function overRoof(first: Sample, radius: number): Sample[] {
  const [out, top] = [first.depth, CAP.top + radius];
  const path = rounded([
    [CAP.behind, ROOF + 0.05 + radius],
    [CAP.behind, top, 0.15],
    [out, top, 0.15],
    [out, first.y],
  ]);
  return path.slice(0, -1).map(([depth, y]) => ({ ...first, depth, y }));
}

/** Through the wall from the end of one stroke to the beginning of the next. */
function through(a: Sample, b: Sample): Sample[] {
  return [0.25, 0.5, 0.75].map((k) => ({
    z: mix(a.z, b.z, k),
    y: mix(a.y, b.y, k),
    depth: INSIDE,
    across: [mix(a.across[0], b.across[0], k), mix(a.across[1], b.across[1], k)],
    spread: a.spread,
    hidden: true,
  }));
}

const onWall = (z: number, y: number, depth: number): Vec => [WEST - depth, y, z];

/** One of the three cables beside the middle line. */
function lane(samples: Sample[], which: number): Lane {
  const points = samples.map(({ z, y, depth, across, spread }) =>
    onWall(z + across[0] * which * spread, y + across[1] * which * spread, depth),
  );
  const used = [0];
  for (let i = 1; i < points.length; i++) {
    const unseen = samples[i].hidden || samples[i - 1].hidden;
    used.push(used[i - 1] + len(sub(points[i], points[i - 1])) * (unseen ? UNSEEN : 1));
  }
  return { points, used };
}

const known = new Map<string, Route>();

/** The way of the cables for one of the words. The story asks for it in every picture, so it is calculated only once. */
export function route(text: string): Route {
  let found = known.get(text);
  if (!found) known.set(text, (found = plan(text)));
  return found;
}

function plan(text: string): Route {
  const { z, y, size, strokes: placed, ends } = PLACES[text];
  const word = letter(text);
  const at = ([a, b]: Flat): Flat => [z + a * size, y + b * size];
  const inMetres = ({ corners, over }: Stroke): Stroke => ({
    corners: corners.map(([a, b, bend]) => [...at([a, b]), bend && bend * size] as Corner),
    over: over?.map(at),
  });
  const radius = HALF * size;
  const strokes = placed(word.strokes.map(inMetres), at);
  const samples: Sample[] = [];
  strokes.forEach((stroke, i) => {
    const next = lay(stroke, [i ? 'wall' : ends[0], i < strokes.length - 1 ? 'wall' : ends[1]], radius, size);
    if (i) samples.push(...through(samples[samples.length - 1], next[0]));
    samples.push(...next);
  });
  const lanes = [-1, 0, 1].map((which) => lane(samples, which));
  const overRoofEdge = lanes[1].used[samples.findIndex((p) => p.depth > 0 && p.y < ROOF + 0.45)];
  return {
    lanes,
    radius,
    size,
    dots: word.dots.map((p) => onWall(...at(p), 0)),
    corners: [
      [0, word.bottom],
      [word.width, word.bottom],
      [word.width, word.top],
      [0, word.top],
    ].map(([a, b]) => onWall(...at([a, b]), 0)),
    ends,
    fixed: [ends[0] === 'roof' ? overRoofEdge : 0.4, 0.4],
  };
}
