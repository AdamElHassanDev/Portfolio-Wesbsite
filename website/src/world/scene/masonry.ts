// Which stone covers which piece of the house, laid out as a mason does it: in every course the corners first, then the
// frames of the openings, then the stones between them, and never a joint above a joint. The surface shader reads the
// plan from a small picture, see render/shaders/stone.ts. All lengths here are whole centimetres.
import type { Style } from '../builder.ts';
import { random, type Random } from '../math.ts';
import { ASHLAR, BLEACHED, CORNER_STONE, DRESSED } from './materials.ts';
import { OPENINGS } from './openings.ts';
import { COURSES, EAST, INNER, LIVING_SOUTH, NOTCH, SHORT, SIDES, SOUTH, TERRACE, UPPER_SOUTH, WEST } from './plan.ts';
import type { Opening } from './walls.ts';

/** How a stone is dressed: with a pick, more finely for a corner, or sawn and rubbed smooth. */
export type Face = 'rough' | 'corner' | 'smooth';

/** A piece of one course. It can belong to one stone with the piece below or above it. */
export interface Piece {
  from: number;
  to: number;
  face: Face;
  below?: boolean;
  above?: boolean;
  /** At the side of an opening. */
  jamb?: boolean;
  /** Its colour as the shader reckons with it, and how rough it is, each from 0 to 255. */
  paint?: number[];
}

/** An opening: from and to, and its first and last course. The stone that bridges it lies in the next one. */
type Hole = [from: number, to: number, first: number, last: number];

interface Side {
  /** Its first and last course. */
  courses: [number, number];
  /** Where it begins and ends. */
  ends: (course: number) => [number, number];
  /** For either end: 0 if the lowest stone at the corner shows its long side, 1 if its short one, and nothing where another wall meets it. */
  corners: [first?: number, last?: number];
  holes?: Hole[];
}

/**
 * Courses are 22.5 cm high. Those of the ground floor end at 3.025 m, where the edge of the terrace floor begins. That
 * edge is a course of its own, and the next one starts on the terrace. So the sills and heads of the windows lie on joints.
 */
const COURSE = 22.5;
const BAND = 14;
const UP = 15;
/** The first course above the parapet of the terrace, and the last one below the caps of the flat roof. */
const FREE = 19;
const TOP = 32;

const cm = (metres: number) => Math.round((metres + 8) * 100);
/** The courses beside an opening. A door begins a little above the floor. */
const hole = ({ from, to, low, high }: Opening): Hole => {
  const [ground, first] = low < TERRACE ? [-12.5, 0] : [TERRACE * 100, UP];
  const course = (y: number) => first + (y * 100 - ground) / COURSE;
  return [cm(from), cm(to), Math.floor(course(low) + 0.01), Math.round(course(high)) - 1];
};

export type Name = 'west' | 'east' | 'north' | 'south' | 'living' | 'upper' | 'notch' | 'roof';
const WALLS: Record<Name, Side> = {
  west: { courses: [0, 33], ends: (c) => [0, cm(c < FREE ? SOUTH : LIVING_SOUTH)], corners: [0, 1] },
  east: {
    courses: [0, TOP],
    ends: (c) => [0, cm(c < FREE ? SOUTH : UPPER_SOUTH)],
    corners: [1, 0],
    holes: [...OPENINGS.east, ...OPENINGS.aboveEast].map(hole),
  },
  north: { courses: [0, TOP], ends: () => [cm(WEST), cm(EAST)], corners: [1, 0] },
  south: {
    courses: [0, 18],
    ends: () => [cm(WEST), cm(EAST)],
    corners: [0, 1],
    holes: OPENINGS.south.map(hole),
  },
  living: {
    courses: [UP, 24],
    ends: () => [cm(WEST), cm(NOTCH)],
    corners: [0, 1],
    holes: OPENINGS.living.map(hole),
  },
  upper: {
    courses: [UP, TOP],
    ends: () => [cm(NOTCH), cm(EAST)],
    corners: [undefined, 1],
    holes: OPENINGS.upper.map(hole),
  },
  // The two faces of the wall between the living room and the rooms beside it: one looks at the terrace, one over the roof.
  notch: { courses: [UP, 27], ends: () => [cm(UPPER_SOUTH), cm(LIVING_SOUTH)], corners: [undefined, 0] },
  roof: { courses: [25, TOP], ends: () => [cm(INNER), cm(UPPER_SOUTH)], corners: [undefined, 1] },
};

/** Lengths between which stones are cut, shortest and longest. */
const ROUGH = [25, 52];
const LONG = [70, 125];
/** The two sides of a stone at a corner, which is two courses high. */
const CORNER = [62, 38];
/** The width of a frame, and of the stone in the middle of a lintel that wedges the others. */
const FRAME = 20;
const KEY = 34;
/** So far a joint stays away from the joints of the course below. */
const LAP = 9;

/** How far every centimetre of a wall is from the nearest of these joints. LAP is far enough. */
function distances(joints: number[]) {
  const far = new Uint8Array(cm(SOUTH) + LAP).fill(LAP);
  for (const joint of joints)
    for (let x = Math.max(0, joint - LAP); x < joint + LAP; x++) far[x] = Math.min(far[x], Math.abs(x - joint));
  return far;
}

/** Cuts the stones between two places, so that each joint stays clear of those below, or else as far from them as it can. */
function cut(from: number, to: number, [short, long]: number[], clear: Uint8Array, r: Random): number[] {
  // A narrow place has one stone and two stones in turn.
  if (to - from <= long + LAP) {
    const isTurn = to - from >= 2 * short && !clear.subarray(from + 1, to).includes(0);
    return isTurn ? [Math.round((from + to) / 2)] : [];
  }
  const row = () => {
    const joints: number[] = [];
    for (let at = from; to - at > long;) {
      // Shorter stones are more common than long ones. What is left must be enough for a stone.
      const most = Math.min(long, to - at - short);
      const next = () => at + Math.round(short + (most - short) * r() ** 1.3);
      let best = next();
      for (let i = 0; i < 20 && clear[best] < LAP; i++) {
        const other = next();
        if (clear[other] > clear[best]) best = other;
      }
      joints.push((at = best));
    }
    return joints;
  };
  const room = (joints: number[]) => Math.min(...joints.map((x) => clear[x]));
  let best = row();
  for (let i = 0; i < 20 && room(best) < LAP; i++) {
    const other = row();
    if (room(other) > room(best)) best = other;
  }
  return best;
}

/** The stones around an opening in one course: its sides, or the lintel above it. The opening itself counts as a stone. */
function frame([from, to, first, last]: Hole, course: number): Piece[] {
  const [left, right] = [from - FRAME, to + FRAME];
  if (course >= first && course <= last) {
    // The sides are cut from tall pieces, three courses each, counted from above.
    const down = last - course;
    const side = { face: 'smooth' as const, below: down % 3 < 2, above: down % 3 > 0, jamb: true };
    const opening = { from, to, face: 'smooth' as const, below: true, above: true };
    return [{ from: left, to: from, ...side }, opening, { from: to, to: right, ...side }];
  }
  if (course <= last || course > last + 2) return [];
  // The lintel is two courses high. A wide one has three stones, wedged against each other.
  const tall = { face: 'smooth' as const, below: course === last + 2, above: course === last + 1 };
  if (right - left < 170) return [{ from: left, to: right, ...tall }];
  const key = Math.round((left + right - KEY) / 2);
  return [
    { from: left, to: key, ...tall },
    { from: key, to: key + KEY, ...tall },
    { from: key + KEY, to: right, ...tall },
  ];
}

/** Corner stones take two courses each. The band around the house is no part of these pairs. */
function pairOf(course: number) {
  const count = course < BAND ? course : course - 1;
  return { pair: count >> 1, isUpper: count % 2 > 0 };
}

/** The stones that are dressed for their place: around the openings and at the corners. */
function dressed(side: Side, course: number): Piece[] {
  const pieces = (side.holes ?? []).flatMap((hole) => frame(hole, course)).sort((a, b) => a.from - b.from);
  for (let i = pieces.length - 1; i > 0; i--) {
    const [a, b] = [pieces[i - 1], pieces[i]];
    if (b.from === a.to || b.from - a.to >= ROUGH[0]) continue;
    // Two frames with no room for a stone between them are one pier, and their lintels meet above its middle.
    if (a.jamb) pieces.splice(i - 1, 2, { ...a, to: b.to });
    else a.to = b.from = Math.round((a.to + b.from) / 2);
  }

  const isBand = course === BAND;
  const { pair, isUpper } = pairOf(course);
  side.corners.forEach((long, last) => {
    if (long === undefined) return;
    const end = side.ends(course)[last];
    // The stone goes on around the corner, so its joint lies beyond the edge.
    const stone: Piece = isBand
      ? { from: end - 1, to: end + 1, face: 'smooth' }
      : { from: end - 1, to: end + 1, face: 'corner', below: isUpper, above: !isUpper };
    const [near, far, way] = last ? (['to', 'from', -1] as const) : (['from', 'to', 1] as const);
    stone[far] = end + way * (isBand ? 90 : CORNER[(pair + long) % 2] + ((pair * 7) % 5) - 2);
    const next = pieces.at(-last);
    if (next && (next[near] - stone[far]) * way < ROUGH[0]) {
      // No room for another stone: this one is the side of the opening too, or ends at the lintel.
      if (next.jamb) stone[far] = pieces.splice(-last, 1)[0][far];
      else if ((next[near] - end) * way >= ROUGH[0]) stone[far] = next[near];
      else {
        next[near] = stone[near];
        return;
      }
    }
    if (last) pieces.push(stone);
    else pieces.unshift(stone);
  });
  return pieces;
}

/** A stone taller than one course is as wide in all of them. */
function square(courses: Piece[][]) {
  const goesOn = (to: Piece[] | undefined, { from, to: end }: Piece) =>
    to?.some((p) => p.from === from && p.to === end);
  courses.forEach((pieces, i) => {
    for (const piece of pieces) {
      piece.below &&= goesOn(courses[i - 1], piece);
      piece.above &&= goesOn(courses[i + 1], piece);
    }
  });
  return courses;
}

/** All pieces of one course from left to right, given those dressed for it and the joints in the courses below and above. */
function lay(side: Side, course: number, ready: Piece[], joints: number[], r: Random): Piece[] {
  const [start, end] = side.ends(course);
  const isBand = course === BAND;
  const clear = distances(joints);
  const out: Piece[] = [];
  const upTo = (to: number) => {
    const from = out.at(-1)?.to ?? start;
    if (to <= from) return;
    const cuts = cut(from, to, isBand ? LONG : ROUGH, clear, r);
    const face = isBand ? 'smooth' : 'rough';
    [from, ...cuts].forEach((x, i, all) => out.push({ from: x, to: all[i + 1] ?? to, face }));
  };
  for (const piece of ready) {
    upTo(piece.from);
    out.push(piece);
  }
  upTo(end);
  return out;
}

const linear = (colour: string) => [1, 3, 5].map((i) => (parseInt(colour.slice(i, i + 2), 16) / 255) ** 2.2);
/** Many values near the middle and few far from it, from -0.5 to 0.5. */
const middle = (r: Random) => {
  const x = r() - 0.5;
  return x * (0.35 + 2.6 * x * x);
};

/** Most stones are cream, some honey and some a cool grey. The roughest have veins of rust, but none behind the cables. */
function paint(face: Face, isWord: boolean, r: Random): number[] {
  const { colour } = face === 'corner' ? CORNER_STONE : isWord ? BLEACHED : face === 'smooth' ? DRESSED : ASHLAR;
  const rough = { smooth: 0.35, corner: 0.6, rough: 0.8 }[face];
  const light = 0.3 * middle(r);
  const warm = middle(r);
  const tint = warm > 0 ? [0.08, 0, -0.22] : [0.056, -0.02, -0.12];
  const isRusty = face === 'rough' && !isWord && r() > 0.9;
  // Behind the cables they differ more, as the sun shines straight at that wall and evens out what one sees.
  const strength = isWord && face === 'rough' ? 1.9 : 1.25;
  const mixed = linear(colour).map((c, i) => c * (1 + strength * rough * (light + warm * tint[i])));
  return [...mixed, isRusty ? rough + 0.2 : rough].map((part) => Math.round(part * 255));
}

/** Water darkens the two courses below a sill and below the edge of a roof. */
function weather({ courses: [, top], holes = [] }: Side, course: number, { from, to }: Piece) {
  const sills = holes.filter(([left, right]) => from < right + FRAME && to > left - FRAME).map(([, , first]) => first);
  const down = [top + 1, ...sills].map((edge) => edge - course);
  return down.includes(1) ? 0.88 : down.includes(2) ? 0.95 : 1;
}

/** Gives every stone its paint: a tall one the same in all its courses, and a corner stone the same on both walls. */
function paintStones(name: Name, side: Side, courses: Piece[][], r: Random) {
  courses.forEach((pieces, i) => {
    const course = side.courses[0] + i;
    for (const piece of pieces) {
      const under = piece.below && courses[i - 1].find((p) => p.from === piece.from);
      const own = piece.face === 'corner' ? random(7 + 31 * pairOf(course).pair) : r;
      const [red, green, blue, rough] = under ? under.paint! : paint(piece.face, name === 'west', own);
      const share = piece.face === 'rough' && name !== 'west' ? weather(side, course, piece) : 1;
      piece.paint = [red * share, green * share, blue * share, rough].map(Math.round);
    }
  });
}

/** The courses of every side of the house, from the lowest. */
export function layStones() {
  const [lengths, tones] = [random(41), random(97)];
  return Object.entries(WALLS).map(([key, side]) => {
    const name = key as Name;
    const [first, last] = side.courses;
    const ready = square(Array.from({ length: last - first + 1 }, (_, i) => dressed(side, first + i)));
    const courses: Piece[][] = [];
    ready.forEach((pieces, i) => {
      const joints = [...(courses[i - 1] ?? []), ...(ready[i + 1] ?? [])].flatMap(({ from, to }) => [from, to]);
      courses.push(lay(side, first + i, pieces, joints, lengths));
    });
    paintStones(name, side, courses, tones);
    return { name, first, courses };
  });
}

/** A column of the plan stands for so many centimetres of wall. No stone is narrower, so no column holds two joints. */
const CELL = 16;
const COLUMNS = Math.ceil(cm(SOUTH) / CELL) + 1;

/** The outside of one side of the house. */
export const clad = (name: Name): Style => ({
  ...ASHLAR,
  // The evening sun has bleached the wall that the cables write on a little.
  colour: (name === 'west' ? BLEACHED : ASHLAR).colour,
  extra: Object.keys(WALLS).indexOf(name),
});

/** The colour of a stone in a single byte. */
function inShort({ paint = [] }: Piece, wall: number[]) {
  const [, light, blue] = paint.map((part, i) => part / 255 / wall[i]);
  const step = (x: number) => Math.min(15, Math.max(0, Math.round(x)));
  return step((light - SHORT.dark) / SHORT.light) + 16 * step((blue / light - 1 - SHORT.warm) / SHORT.blue);
}

/**
 * The plan as a picture, with a row for every course of every side and a column for every CELL. A pixel holds what lies
 * around the left end of its column: how far the stone there reaches to the left and to the right, how far the next one
 * reaches, and whether the two go on below and above. Under that stand the paints of the first stone, then of the next.
 * The last part is for weak graphics cards, which look only once: how far the first one reaches to the left and to the
 * right, up to 63 cm, each with the way one of the two stones goes on, and the colours of both.
 */
export function bondPicture() {
  const rows = SIDES * COURSES;
  const data = new Uint8Array(COLUMNS * rows * 4 * 4);
  const joined = ({ below, above }: Piece) => (below ? 1 : 0) + (above ? 2 : 0);
  const near = (x: number) => Math.min(255, Math.max(0, x));
  layStones().forEach(({ name, first, courses }, side) => {
    const wall = linear(clad(name).colour as string);
    courses.forEach((pieces, i) => {
      // A wall can begin inside a column.
      const all = [{ ...pieces[0], from: -Infinity, to: pieces[0].from }, ...pieces];
      let k = 0;
      for (let column = 0; column < COLUMNS; column++) {
        const x = column * CELL;
        while (all[k + 1]?.from <= x) k++;
        const here = all[k];
        const next = all[k + 1] ?? here;
        const at = (side * COURSES + first + i) * COLUMNS + column;
        data[at * 4] = near(x - here.from);
        data[at * 4 + 1] = near(here.to - x);
        data[at * 4 + 2] = near(next.to - x);
        data[at * 4 + 3] = joined(here) + 4 * joined(next);
        data.set(here.paint!, (at + rows * COLUMNS) * 4);
        data.set(next.paint!, (at + 2 * rows * COLUMNS) * 4);
        const last = (at + 3 * rows * COLUMNS) * 4;
        data[last] = Math.min(63, data[at * 4]) + 64 * joined(here);
        data[last + 1] = Math.min(63, data[at * 4 + 1]) + 64 * joined(next);
        data[last + 2] = inShort(here, wall);
        data[last + 3] = inShort(next, wall);
      }
    });
  });
  return { data, width: COLUMNS, height: rows * 4 };
}
