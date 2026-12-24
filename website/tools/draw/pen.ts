// Goes along every line of the scene, keeps what the eye can see, and leaves out what would only blur the drawing.
import { dot, noise2, type Vec } from '../../src/world/math.ts';
import type { DepthPicture } from './depth.ts';
import { simple } from './curve.ts';
import type { Look, Point, Solid, Weight } from './model.ts';
import type { Sheet, Spot, View } from './view.ts';

/** A visible piece of a line on the sheet. */
export interface Piece {
  points: Point[];
  weight: Weight;
  /** Length of the visible line it is a part of. That line may go on in the other weight. */
  whole: number;
  round: boolean;
  rank: number;
  loose?: number;
  set?: string;
  /** How large the shape is that it belongs to, in units of the drawing. */
  size: number;
  /** The shape itself, if it is an edge of one. */
  solid?: Solid;
}

/** A swelling line, as for leaves: its start, the point it leans towards, and its end. */
export type Arc = [Point, Point, Point];

export const along = ([a, b, c]: Arc, t: number) =>
  a.map((x, k) => (1 - t) ** 2 * x + 2 * t * (1 - t) * b[k] + t * t * c[k]) as Point;

/** How finely somebody draws. All measures are pixels. */
export interface Hand {
  /** Smallest distance between two lines that run side by side. */
  gap: number;
  /** Lines shorter than this are left out. */
  shortest: number;
  /** Smaller shapes are left out as a whole. */
  smallest?: number;
}

/** Shapes from this rank on are always complete. */
export const COMPLETE = 2;
/** From this one on, no line gives way to another one that runs close beside it. */
const EXACT = 3;

/** A line that may be drawn. An edge shows only where the picture really changes beside it, a stroke wherever nothing hides it. */
export interface Candidate extends Look {
  points: Vec[];
  edge: boolean;
  size: number;
  solid?: Solid;
}

/** How far beside a line the pen looks, in units of the drawing. */
const BESIDE = 0.8;
/** Two surfaces with less than this angle between them (as a cosine) look like one. */
const FLAT = 0.985;

/** An edge that shows only in several pieces shorter than this, in pixels, lies in a crack narrower than the pen. */
const CRACK = 14;

/** A line is an outline when what lies behind it is farther away by at least this share. */
const STEP = 0.06;

/** 'quiet' is a place where nothing hides an edge, but the two sides look alike. */
type State = Weight | 'quiet' | null;

interface Sample {
  at: Point;
  state: State;
  corner: boolean;
}

/** Everything of a line that can be seen, cut where its weight changes. */
export function visible(line: Candidate, view: View, depth: DepthPicture): Piece[] {
  const pieces: Piece[] = [];
  const { rank = 0, loose, set, size, solid } = line;
  let run: Sample[] = [];
  const close = () => {
    for (const part of runs(run))
      pieces.push({ ...part, round: !!line.round && !straight(part.points), rank, loose, set, size, solid });
    run = [];
  };
  for (let i = 1; i < line.points.length; i++) {
    const segment = view.segment(line.points[i - 1], line.points[i]);
    const inside = segment && within(segment, view.sheet);
    if (!inside) {
      close();
      continue;
    }
    const [a, b] = inside;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-6) continue;
    const [dx, dy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const steps = Math.ceil(length);
    for (let k = run.length ? 1 : 0; k <= steps; k++) {
      const t = k / steps;
      const spot: Spot = [a[0] + dx * length * t, a[1] + dy * length * t, a[2] + (b[2] - a[2]) * t];
      // The very ends of an edge touch other surfaces, so the pen looks a little before them.
      const calm = Math.min(Math.max(t, 0.6 / steps), 1 - 0.6 / steps);
      const look: Spot = [a[0] + dx * length * calm, a[1] + dy * length * calm, a[2] + (b[2] - a[2]) * calm];
      run.push({
        at: [spot[0], spot[1]],
        state: state(line, look, dx, dy, depth, view.sheet.pixel),
        corner: k === steps,
      });
    }
    if (inside[1] !== segment[1]) close();
  }
  close();
  const flickers = pieces.length > 1 && line.hint === undefined;
  return flickers && pieces.every((p) => length(p.points) < CRACK * view.sheet.pixel) ? [] : pieces;
}

function state(line: Candidate, [x, y, near]: Spot, dx: number, dy: number, depth: DepthPicture, pixel: number): State {
  const distance = 1 / near;
  const slack = 0.02 + distance * 0.0006;
  const left = depth.at(x + dy * BESIDE, y - dx * BESIDE);
  const right = depth.at(x - dy * BESIDE, y + dx * BESIDE);
  const [a, b] = [depth.distance(left, x, y), depth.distance(right, x, y)];
  if (Math.max(a, b) < distance - slack) return null;
  const inner = line.edge && depth.owner(left) === depth.owner(right);
  if ((inner || !line.edge) && line.hint !== undefined && !hinted(line.hint, x, y, pixel)) return null;
  const step = Math.abs(a - b);
  if (line.edge && step < slack) {
    if (left === right || left < 0 || right < 0) return 'quiet';
    if (Math.abs(dot(depth.normal(left), depth.normal(right))) > FLAT) return 'quiet';
  }
  if (line.weight) return inner ? 'detail' : line.weight;
  return line.edge && step > distance * STEP ? 'outline' : 'detail';
}

/** Whether a line that is only hinted at is drawn here. The patches are wider than high, like rows of tiles. */
const hinted = (share: number, x: number, y: number, pixel: number) =>
  noise2(x / pixel / 70, y / pixel / 28 + 40) < 0.2 + share * 0.6;

const outside = ([x, y]: Point, { width, height }: DepthPicture) => x < 0 || y < 0 || x > width || y > height;
const hidden = ([x, y]: Point, near: number, depth: DepthPicture) =>
  depth.distance(depth.at(x, y), x, y) < 1 / near - 0.05;

/** The same for a line that was drawn directly on the sheet. */
export function visibleFlat(points: Point[], near: number, look: Look, depth: DepthPicture): Piece[] {
  const samples: Sample[] = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
    for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
      const at: Point = [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps];
      const seen = !outside(at, depth) && !hidden(at, near, depth);
      samples.push({ at, state: seen ? (look.weight ?? 'detail') : null, corner: k === steps });
    }
  }
  const { round = false, rank = 0, loose } = look;
  return runs(samples).map((part) => ({ ...part, round, rank, loose, size: length(points) }));
}

/** Rows of arcs of which nothing is hidden. */
export function visibleArcs(arcs: Arc[], near: number, depth: DepthPicture): Arc[][] {
  const rows: Arc[][] = [];
  for (const arc of arcs) {
    // At the edge of the sheet the paper ends, not the leaf.
    const inside = [0.15, 0.5, 0.85].map((t) => along(arc, t)).filter((p) => !outside(p, depth));
    if (!inside.length || inside.some((p) => hidden(p, near, depth))) continue;
    const row = rows[rows.length - 1];
    if (row?.at(-1)?.[2] === arc[0]) row.push(arc);
    else rows.push([arc]);
  }
  return rows;
}

/** Breaks up to these lengths are drawn over: where something hides the line, and where it is only hard to see. */
const [HIDDEN, QUIET] = [4, 14];

/** Cuts a row of samples into visible pieces of one weight. */
function runs(samples: Sample[]) {
  const out: Pick<Piece, 'points' | 'weight' | 'whole'>[] = [];
  let [from, to, hidden] = [-1, -1, false];
  const close = () => {
    if (from >= 0 && to > from)
      for (const { first, last, weight } of stretches(samples.slice(from, to + 1))) {
        const part = samples.slice(from + first, from + last + 1);
        const points = part.filter((s, k) => k === 0 || k === part.length - 1 || s.corner).map((s) => s.at);
        out.push({ points, weight, whole: to - from });
      }
    from = -1;
  };
  samples.forEach(({ state }, i) => {
    hidden ||= !state;
    if (!state || state === 'quiet') return;
    if (from >= 0 && i - to > (hidden ? HIDDEN : QUIET)) close();
    if (from < 0) from = i;
    [to, hidden] = [i, false];
  });
  close();
  return out;
}

/** A line does not change its weight for less than this many samples, which lie one unit apart, or this share of it. */
const STEADY = 14;
const SHARE = 0.2;

/** Where a visible line is an outline, and where it is not. Neighbours share the sample between them. */
function stretches(samples: Sample[]) {
  let list: { first: number; last: number; weight: Weight }[] = [];
  const add = (first: number, last: number, weight: Weight) => {
    const before = list[list.length - 1];
    if (before?.weight === weight) before.last = last;
    else list.push({ first: before ? before.last : first, last, weight });
  };
  samples.forEach(({ state }, i) => add(i, i, !state || state === 'quiet' ? list[list.length - 1].weight : state));
  const long = ({ first, last }: { first: number; last: number }) => last - first;
  const least = Math.max(STEADY, samples.length * SHARE);
  for (;;) {
    const short = list.reduce((a, b) => (long(b) < long(a) ? b : a));
    if (list.length === 1 || long(short) >= least) return list;
    short.weight = short.weight === 'outline' ? 'detail' : 'outline';
    const all = list;
    list = [];
    for (const { first, last, weight } of all) add(first, last, weight);
  }
}

/** The part of a segment on the sheet. Nearness is a straight function along it, so cutting is safe. */
function within([a, b]: [Spot, Spot], { width, height }: Sheet): [Spot, Spot] | null {
  let [from, to] = [0, 1];
  for (const [start, move, low, high] of [
    [a[0], b[0] - a[0], 0, width],
    [a[1], b[1] - a[1], 0, height],
  ]) {
    if (Math.abs(move) < 1e-9) {
      if (start < low || start > high) return null;
      continue;
    }
    const [p, q] = [(low - start) / move, (high - start) / move];
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  if (from >= to) return null;
  const at = (t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  return [from === 0 ? a : at(from), to === 1 ? b : at(to)];
}

/** The side of a round shape is often a straight line. */
const straight = (points: Point[]) => simple(points, 0.3).length === 2;

const length = (points: Point[]) =>
  points.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);

/**
 * Puts the pieces on the sheet, the most important ones first, and drops whatever would run too close beside them.
 * Each further hand gets a list of its own with what still fits between the lines that are already there.
 */
export function choose(pieces: Piece[], { pixel }: Sheet, hands: Hand[]): Piece[][] {
  const placed = new Neighbours(Math.max(...hands.map((h) => h.gap)) * pixel);
  const heavy = (p: Piece) => (p.weight === 'outline' ? 1 : 0);
  const exact = pieces.filter((p) => p.rank >= EXACT);
  for (const { points } of exact) placed.add(points);
  const order = pieces
    .filter((p) => p.rank < EXACT)
    .map((piece) => ({ piece, long: length(piece.points) }))
    .sort((a, b) => heavy(b.piece) - heavy(a.piece) || b.piece.rank - a.piece.rank || b.long - a.long);

  return hands.map(({ gap, shortest, smallest = 0 }, i) => {
    const out = i ? [] : exact;
    for (const { piece, long } of order) {
      const complete = piece.rank >= COMPLETE;
      // A line that is shorter than the gap only leads to another one that had no room.
      const least = (complete ? gap : shortest) * pixel;
      if (long < least || (!complete && piece.size < smallest * pixel)) continue;
      for (const points of whole(piece, placed.free(piece.points, gap * pixel))) {
        // The end of a line that otherwise runs beside another one looks like a slip of the pen.
        const rest = length(points);
        if (rest < least || (rest < long * 0.3 && rest < 3 * shortest * pixel)) continue;
        // Half a bow, or a wire in pieces, is worse than none.
        if (piece.round && !complete && rest < long * 0.5) continue;
        placed.add(points);
        out.push({ ...piece, points });
      }
    }
    return out;
  });
}

/** Most of a ring that is free makes a whole ring, and the rest makes none. Other lines may be drawn in parts. */
function whole({ points, round }: Piece, free: Point[][]): Point[][] {
  const [first, last] = [points[0], points[points.length - 1]];
  if (!round || Math.hypot(first[0] - last[0], first[1] - last[1]) > 1) return free;
  const share = free.reduce((sum, part) => sum + length(part), 0) / length(points);
  return share > 0.6 ? [points] : [];
}

/** Knows which lines are already on the sheet around a place. */
class Neighbours {
  private readonly cells = new Map<number, number[]>();
  /** The side of a cell: nobody may ask for a wider gap. */
  private readonly side: number;

  constructor(side: number) {
    this.side = Math.max(side, 1);
  }

  private key = (x: number, y: number) => Math.floor(x / this.side) * 100_003 + Math.floor(y / this.side);

  private *steps(points: Point[]) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const count = Math.max(1, Math.ceil(long / 1.5));
      const [dx, dy] = [(b[0] - a[0]) / (long || 1), (b[1] - a[1]) / (long || 1)];
      for (let k = i === 1 ? 0 : 1; k <= count; k++)
        yield {
          x: a[0] + (b[0] - a[0]) * (k / count),
          y: a[1] + (b[1] - a[1]) * (k / count),
          dx,
          dy,
          end: k === count,
        };
    }
  }

  add(points: Point[]) {
    for (const { x, y, dx, dy } of this.steps(points)) {
      const key = this.key(x, y);
      const cell = this.cells.get(key);
      if (cell) cell.push(x, y, dx, dy);
      else this.cells.set(key, [x, y, dx, dy]);
    }
  }

  private crowded(x: number, y: number, dx: number, dy: number, gap: number) {
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1]) {
        const cell = this.cells.get(this.key(x + i * this.side, y + j * this.side));
        if (!cell) continue;
        for (let k = 0; k < cell.length; k += 4) {
          if (Math.abs(cell[k + 2] * dx + cell[k + 3] * dy) < 0.94) continue;
          const [ox, oy] = [cell[k] - x, cell[k + 1] - y];
          // Only what lies beside counts: a line may go on where another one ends.
          if (Math.abs(ox * dx + oy * dy) < 1 && Math.abs(ox * dy - oy * dx) < gap) return true;
        }
      }
    return false;
  }

  /** The parts of a line that keep their distance from the lines already there. */
  free(points: Point[], gap: number): Point[][] {
    const out: Point[][] = [];
    let part: Point[] = [];
    const close = () => {
      if (part.length > 1) out.push(part);
      part = [];
    };
    let last: Point | null = null;
    for (const { x, y, dx, dy, end } of this.steps(points)) {
      if (this.crowded(x, y, dx, dy, gap)) {
        if (last && part.length) part.push(last);
        close();
        last = null;
        continue;
      }
      if (!part.length || end) part.push([x, y]);
      last = [x, y];
    }
    if (last && part.length && part[part.length - 1] !== last) part.push(last);
    close();
    return out;
  }
}
