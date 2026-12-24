// The west wall in the afternoon. A tangle of cables pulls itself straight into a word, and current runs through the red
// one. The sun goes down while the camera is at the breaker box. Then it rises, and the word glows on the dark wall.
import { route } from '../world/lettering/cableRoute.ts';
import { lerp, mix, type Vec } from '../world/math.ts';
import { WORDS } from '../world/parts.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import { BOARD, WEST } from '../world/scene/plan.ts';
import { METER } from '../world/scene/switchboard.ts';
import { AFTER_DARK } from './afterglow.ts';
import { arc } from './arc.ts';
import { blend, during, ease } from './blend.ts';
import { calm } from './calm.ts';
import { fit } from './framing.ts';
import { afternoon, afterStart, beforeEnd, dusk, lens } from './handover.ts';
import { lampLight, lamps, shine } from './lamps.ts';
import type { Clock, Place } from './place.ts';
import { track } from './track.ts';

type Span = [from: number, to: number];

/** When things happen, from 0 to 1. The current starts on the roof, or in Arabic at the board. */
const ARRIVE: Span = [0, 0.18];
const PULL: Span = [0.1, 0.38];
const FROM_ROOF = { current: [0.39, 0.46] as Span, board: [0.458, 0.464] as Span, lamps: 0.472 };
const FROM_BOARD = { current: [0.39, 0.46] as Span, board: [0.38, 0.386] as Span, lamps: 0.465 };
const APPROACH: Span = [0.6, 0.75];
/** The sun goes down while the camera is at the board. Eyes and film get used to the dark in the same time. */
const NIGHTFALL: Span = [0.71, 0.79];
/**
 * The way up, from the board over the picture of the word at 0.5 to the dusk. Close to the wall every metre is a large
 * step in the picture, so the camera starts slowly and is quick only high above the garden.
 */
const RISE = track([
  [0.75, 0],
  [0.775, 0.01],
  [0.8, 0.05],
  [0.85, 0.255],
  [0.9, 0.52],
  [0.95, 0.845],
  [1, 1],
]);

/** The way of the sun in degrees. Low from the south-west it draws every cable, and its last light falls on the board. */
const HEIGHT = track([
  [ARRIVE[1], 29],
  [PULL[1], 22],
  [APPROACH[0], 20],
  [0.74, 1.2],
  [NIGHTFALL[1], -1.8],
  [0.87, -3.9],
  [1, -4.2],
]);
const AZIMUTH = track([
  [ARRIVE[1], 213],
  [PULL[1], 226],
  [APPROACH[0], 229],
  [NIGHTFALL[1], 264],
]);

/** By day the current has to stand against the sun. After that it glows on the dark wall and fades slowly to its quiet light. */
const STRENGTH = track([
  [NIGHTFALL[0], 1],
  [NIGHTFALL[1], 0.68],
  [0.9, 0.58],
  [1, AFTER_DARK],
]);

const way = (place: Place) => route(WORDS[place.language].cable);

/** Corners of a rectangle on the west wall. */
const onWall = (z0: number, y0: number, z1: number, y1: number, x = WEST): Vec[] =>
  [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z]));

/**
 * The wall with everything that hangs on it, seen along the wall from the side of the board. `k` goes from the tangle to
 * the word, and all the time the camera walks slowly along the garden. A small screen shows the word alone while it is
 * written, and the board again when the current comes to it.
 */
function wall(place: Place, clock: Clock, walked: number, k: number, arrived: number): Frame {
  const { corners, ends } = way(place);
  const [x, y] = clock.pointer;
  const [left, right] = [corners[0][2], corners[1][2]];
  const small = ((place.free[2] - place.free[0]) / 2) * place.width < 600 && ends[1] === 'board';
  const seen = small ? Math.max(1 - k, arrived) : 1;
  const [z0, z1] = [mix(left - 2.3, left, k), mix(right, BOARD.z + BOARD.width / 2, seen)];
  return {
    ...calm(clock),
    ...fit(
      {
        points: [...corners, ...onWall(z0, 0.2, z1, mix(5.9, 5.6, k))],
        from: [-1, 0.24 - 0.04 * k + 0.015 * y, 0.62 - 0.26 * walked + 0.03 * x],
        fov: lens(place, 44),
        margin: 0.04,
      },
      place,
    ),
    clouds: [0.6, 1], // a clear sky
    shadow: { middle: [-9, 2.5, 1.5], reach: 13, blur: 0.03 },
  };
}

/** Close to the board. */
function board(place: Place, clock: Clock, dark: number): Frame {
  const { z, y, width, height, depth } = BOARD;
  const points = onWall(z - width / 2, y, z + width / 2, y + height, WEST - depth);
  return {
    ...calm(clock),
    ...fit({ points, from: [-1, 0.02, 0.01], fov: lens(place, 27), margin: 0.3, nearest: 1 }, place),
    exposure: mix(0.7, 0.9, dark),
    shadow: { middle: [-9, 1.5, 8], reach: 5, blur: 0.03 },
    lamps: [0.3, 0.3, 0.2, 0.5],
  };
}

/** Half way up: only the word on the dark wall. */
const glow = (place: Place): Camera =>
  fit({ points: way(place).corners, from: [-1, 0.6, 0.18], fov: lens(place, 40), margin: 0.1, nearest: 17 }, place);

/** Between the wall and the board the camera swings to this point, past the olive and along the end of the word. */
const VIA: Vec = [-14.5, 2.4, 5];

export function electrical(t: number, place: Place, clock: Clock): Frame {
  if (t >= 1) return dusk(place, clock);
  const cables = way(place);
  const beats = cables.ends[0] === 'board' ? FROM_BOARD : FROM_ROOF;
  const sun = { height: HEIGHT(t), azimuth: AZIMUTH(t) };
  const first = afternoon(place, clock, afterStart('electrical', ARRIVE[1], t));
  const walked = during(0, APPROACH[1], t);
  const now = { ...wall(place, clock, walked, ease(during(...PULL, t)), ease(during(...beats.current, t))), sun };
  const dark = ease(during(...NIGHTFALL, t));
  const close = { ...board(place, clock, dark), sun };
  const last = dusk(place, clock, beforeEnd('electrical', 0.75, t));

  const near = ease(during(...APPROACH, t));
  const up = RISE(t);
  const frame = blend(blend(blend(first, now, ease(during(...ARRIVE, t))), close, near), last, up);
  const swing = near > 0 ? lerp(lerp(now.eye, VIA, near), lerp(VIA, close.eye, near), near) : frame.eye;
  const camera = up > 0 ? arc(close, glow(place), last, up) : { eye: swing };
  const { eye } = camera;

  const strength = STRENGTH(t);
  const pull = during(...PULL, t);
  const run = during(...beats.current, t);
  const on = during(...beats.board, t);
  // The lamps are the last piece of the work: they come out of the wall when the word stands, and wait for the current.
  const out = ease(during(0.93, 1, pull));
  const lit = cables.dots.map((_, i) => during(0, 0.006, t - beats.lamps - i * 0.01));
  const digits = shine(eye, METER, 0.42, [0.5, 0.07, 0.03], on * mix(0.3, 1, dark) * (1 - up), 'board');
  return {
    ...frame,
    ...camera,
    dots: out > 0 ? lamps(cables, out, lit, strength) : [],
    flares: [...lampLight(cables, eye, lit), ...digits],
    cable: { pull, current: [run * 1.1, run > 0 ? strength : 0, 0.42, 0.22] },
    board: mix(on * strength, 1, up),
  };
}
