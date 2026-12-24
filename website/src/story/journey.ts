// Flies from any picture of the day straight to any other one: the camera leaves its place, rises over what stands in
// between, turns on the way and lands in the frame of the goal. The light changes with it, see meanwhile.ts.
import { RAD, add, clamp, cross, dot, lerp, mul, smooth, sub, type Vec } from '../world/math.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import { EAST, NORTH, SOUTH, WEST } from '../world/scene/plan.ts';
import { ahead, aimOf } from './aim.ts';
import { AT } from './apartments.ts';
import { ease } from './blend.ts';
import { lens } from './handover.ts';
import { meanwhile } from './meanwhile.ts';
import type { Place } from './place.ts';
import { track } from './track.ts';

/**
 * A camera in measures that can be mixed without ever tilting it: x, y and z of the eye, its heading and how far up it
 * looks, the logarithm of how wide it sees, and how far its picture is shifted.
 */
type Stand = number[];

const standOf = (camera: Camera): Stand => [
  ...camera.eye,
  ...aimOf(camera),
  Math.log(Math.tan((camera.fov * RAD) / 2)),
  ...(camera.shift ?? [0, 0]),
];

function cameraOf([x, y, z, turn, rise, wide, ...shift]: Stand): Camera {
  const eye = [x, y, z];
  return { eye, target: ahead(eye, turn, rise), fov: (2 * Math.atan(Math.exp(wide))) / RAD, shift };
}

/** How quickly a camera is moving between two pictures that follow each other: its stand, for every second. */
export const swingOf = (before: Camera, now: Camera, seconds: number): Stand => {
  const [a, b] = [standOf(before), standOf(now)];
  return b.map((x, i) => (x - a[i]) / seconds);
};

/** In so many seconds a camera that is called away gives up most of the way it was on. */
const LET_GO = 0.22;

/** What a look meets, roughly: the land, the house, the block or nothing. Enough to know how fast the picture moves. */
const BOXES: [low: Vec, high: Vec][] = [
  [
    [WEST, 0, NORTH],
    [EAST, 9, SOUTH],
  ],
  [
    [AT[0] - 58, 4, AT[2] - 14],
    [AT[0] + 58, 76, AT[2]],
  ],
];
const FAR = 160;

function depth(eye: Vec, along: Vec) {
  let nearest = along[1] < 0 ? Math.min(FAR, Math.max(2, eye[1]) / -along[1]) : FAR;
  for (const [low, high] of BOXES) {
    let [enter, leave] = [0, nearest];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [(low[k] - eye[k]) / along[k], (high[k] - eye[k]) / along[k]];
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter > 0 && enter < leave) nearest = enter;
  }
  return nearest;
}

/** The middle of the picture and four places around it. */
const SPOTS = [
  [0, 0],
  [-0.6, 0],
  [0.6, 0],
  [0, -0.6],
  [0, 0.6],
];

/** To the right, up and forwards. */
function axesOf([, , , turn, rise]: Stand): [Vec, Vec, Vec] {
  const right = [Math.cos(turn), 0, Math.sin(turn)];
  const front = ahead([0, 0, 0], turn, rise);
  return [right, cross(right, front), front];
}

/** How far the picture moves from one stand to the next one, in heights of the picture. */
function moved(a: Stand, b: Stand, aspect: number) {
  const [[right, up, front], axes] = [axesOf(a), axesOf(b)];
  const [wide, wider] = [Math.exp(a[5]), Math.exp(b[5])];
  const ways = SPOTS.map(([x, y]) => {
    const along = add(front, add(mul(right, (x + a[6]) * wide * aspect), mul(up, (y + a[7]) * wide)));
    const place = sub(add(a.slice(0, 3), mul(along, depth(a, along))), b);
    const [i, j, k] = axes.map((axis) => dot(place, axis));
    // Nothing counts more than a whole picture. Behind the camera there is no picture.
    return k > 0 ? Math.min(1, Math.hypot(i / k / wider - (x + b[6]) * aspect, j / k / wider - y - b[7]) / 2) : 1;
  });
  return ways.reduce((sum, way) => sum + way) / ways.length;
}

/**
 * The way over the hill between two stands: how high it is, how much the lens opens, and how steeply it begins and ends.
 * 0 is a slope, 1 is straight up or down.
 */
interface Hill {
  high: number;
  open: number;
  steep: [number, number];
}

/** From nothing at both ends to everything in the middle. */
const over = (w: number) => 4 * w * (1 - w);

function through(a: Stand, b: Stand, { high, open, steep: [p, q] }: Hill, w: number): Stand {
  const forwards = w * w * (3 - 2 * w) + w * (1 - w) * ((1 - w) * (1 - p) - w * (1 - q));
  const stand = lerp(a, b, forwards);
  stand[1] += high * over(w);
  stand[5] += open * over(w);
  return stand;
}

/** Above the house the camera is at least so high, with some air around the walls. */
const CLEAR = 13.5;
const AIR = 2.5;
const isAbove = ([x, , z]: Stand) => x > WEST - AIR && x < EAST + AIR && z > NORTH - AIR && z < SOUTH + AIR;

/** Parts of the way that are looked at one by one. */
const STEPS = 24;
const PARTS = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);

/**
 * Close things run through a picture faster than far ones, and most of all when one looks down on them. So the way rises
 * the higher, the longer it is and the more the camera looks down at its ends. Next to a wall it goes straight up first,
 * and between two low places in the garden it still passes over the olive tree.
 */
function hillBetween(a: Stand, b: Stand): Hill {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const down = (Math.max(0, -Math.sin(a[4])) + Math.max(0, -Math.sin(b[4]))) / 2;
  const garden = 3 * smooth(12, 6, Math.max(a[1], b[1])) * smooth(2, 10, long);
  const steep: Hill['steep'] = [smooth(12, 2, a[1]), smooth(12, 2, b[1])];
  const flat = { high: 0, open: 0, steep };
  const needed = PARTS.slice(1, -1).map((w) => {
    const stand = through(a, b, flat, w);
    return isAbove(stand) ? (CLEAR - stand[1]) / over(w) : 0;
  });
  return { high: Math.max(garden, (long - 25) * (0.1 + down), ...needed), open: 0, steep };
}

/** The part of the screen without text never shows more than so many degrees from top to bottom, and the lens never opens more than this. */
const [WIDEST, OPENS] = [58, 0.55];

/** Seconds of the shortest and the longest flight, and how many more for every height that the picture moves. */
const [SHORTEST, LONGEST] = [1.2, 1.8];
const EACH = 0.3;

/** Gets going softly and lands even more softly. */
const soft = (t: number) => t * t * (4.5 - 5 * t + 1.5 * t * t);

/** Seconds of most flights. So far before the landing the day already plays while the camera comes. */
export const USUAL = 1.5;

export interface Journey {
  readonly seconds: number;
  /** The picture so many seconds after the start. The goal lives on while the camera comes. */
  at(second: number, to: Frame): Frame;
}

/**
 * Plans a flight to what the goal will look like at the `landing`. `swing` is how the camera moves when it is called away:
 * it comes to rest while the flight begins.
 */
export function journey(from: Frame, landing: Frame, place: Place, swing?: Stand): Journey {
  const [start, goal] = [standOf(from), standOf(landing)];
  const aspect = place.width / place.height;
  const hill = hillBetween(start, goal);
  const lengths = () => {
    const stands = PARTS.map((w) => through(start, goal, hill, w));
    return stands.slice(1).map((stand, i) => moved(stands[i], stand, aspect));
  };
  const all = (list: number[]) => list.reduce((sum, length) => sum + length);

  // A wider lens makes a long way calmer. On a short one it would only be restless.
  const widest = Math.log(Math.tan((lens(place, WIDEST) * RAD) / 2));
  const room = Math.max(0, widest - (start[5] + goal[5]) / 2);
  hill.open = Math.min(room, OPENS * smooth(0.6, 2.4, all(lengths())));
  const steps = lengths();
  const length = all(steps);

  // The picture moves evenly, so the camera is slow where something is close and quick where everything is far.
  let sum = 0;
  const way = track(
    PARTS.map((w, i) => [i ? (sum += steps[i - 1] + (0.15 * length) / STEPS + 1e-4) : 0, w]),
    { start: true, end: true },
  );
  const seconds = clamp(1.05 + EACH * length, SHORTEST, LONGEST);

  return {
    seconds,
    at(second, to) {
      const t = clamp(second / seconds);
      if (t === 1) return to;
      const drift = LET_GO * (1 - Math.exp(-second / LET_GO));
      const stand = swing ? start.map((x, i) => x + swing[i] * drift) : start;
      const camera = cameraOf(through(stand, standOf(to), hill, way(soft(t) * sum)));
      return { ...meanwhile(from, to, landing, ease(t), camera.eye), ...camera };
    },
  };
}
