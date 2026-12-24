// The west wall in the afternoon. A tangle of cables pulls itself straight into a word, current runs through the red
// one, and at sunset only the lamps of the work are left.
import { route, type Route } from '../world/lettering/cableRoute.ts';
import { RAD, add, lerp, mix, mul, norm, placed, sub, type Vec } from '../world/math.ts';
import { WORDS } from '../world/parts.ts';
import type { Dot, Flare, Frame } from '../world/render/frame.ts';
import { BOARD, WEST } from '../world/scene/plan.ts';
import { METER } from '../world/scene/switchboard.ts';
import { blend, during, ease } from './blend.ts';
import { calm } from './calm.ts';
import { fit } from './framing.ts';
import { afternoon, dusk } from './handover.ts';
import type { Clock, Place } from './place.ts';

type Span = [from: number, to: number];

/** When things happen, from 0 to 1. The current starts on the roof, or in Arabic at the board. */
const ARRIVE: Span = [0, 0.14];
const PULL: Span = [0.12, 0.45];
const FROM_ROOF = { current: [0.465, 0.55] as Span, board: [0.548, 0.555] as Span, lamps: 0.565 };
const FROM_BOARD = { current: [0.465, 0.55] as Span, board: [0.452, 0.46] as Span, lamps: 0.556 };
const APPROACH: Span = [0.6, 0.735];
/** The sun touches the horizon and the picture gets dark. */
const NIGHTFALL: Span = [0.69, 0.735];
/** Behind the film the house changes to the picture that the next chapter begins with. */
const LEAVE = 0.95;

/** Sun over the tangle, over the finished word, and at the board, in degrees. Low from the south-west it draws every cable. */
const SUN = [
  { height: 29, azimuth: 214 },
  { height: 22, azimuth: 226 },
  { height: -2, azimuth: 262 },
];
const between = (a: Frame['sun'], b: Frame['sun'], k: number) => ({
  height: mix(a.height, b.height, k),
  azimuth: mix(a.azimuth, b.azimuth, k),
});

const way = (place: Place) => route(WORDS[place.language].cable);

/** Corners of a rectangle on the west wall. */
const onWall = (z0: number, y0: number, z1: number, y1: number, x = WEST): Vec[] =>
  [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z]));

/** The lens for which the part of the screen without text covers so many degrees. So every screen stands equally far away. */
function lens(place: Place, degrees: number) {
  const share = (place.free[3] - place.free[1]) / 2;
  return (2 * Math.atan(Math.tan((degrees * RAD) / 2) / share)) / RAD;
}

/**
 * The wall with everything that hangs on it, seen along the wall from the side of the board. `k` goes from the tangle to
 * the word. A small screen shows the word alone while it is written, and the board again when the current comes to it.
 */
function wall(place: Place, clock: Clock, k: number, arrived: number): Frame {
  const { corners, ends } = way(place);
  const [left, right] = [corners[0][2], corners[1][2]];
  const small = ((place.free[2] - place.free[0]) / 2) * place.width < 600 && ends[1] === 'board';
  const seen = small ? Math.max(1 - k, arrived) : 1;
  const [z0, z1] = [mix(left - 2.3, left, k), mix(right, BOARD.z + BOARD.width / 2, seen)];
  return {
    ...calm(clock),
    ...fit(
      {
        points: [...corners, ...onWall(z0, 0.2, z1, mix(5.9, 5.6, k))],
        from: [-1, 0.24 - 0.04 * k, 0.6 - 0.18 * k],
        fov: lens(place, 44),
        margin: 0.04,
      },
      place,
    ),
    sun: between(SUN[0], SUN[1], k),
    clouds: [0.6, 1], // a clear sky
    shadow: { middle: [-9, 2.5, 1.5], reach: 13, blur: 0.03 },
  };
}

/** Close to the board, after sunset. */
function board(place: Place, clock: Clock): Frame {
  const { z, y, width, height, depth } = BOARD;
  const points = onWall(z - width / 2, y, z + width / 2, y + height, WEST - depth);
  return {
    ...calm(clock),
    ...fit({ points, from: [-1, 0.02, 0.01], fov: lens(place, 27), margin: 0.3, nearest: 1 }, place),
    exposure: 0.7,
    sun: SUN[2],
    shadow: { middle: [-9, 1.5, 8], reach: 5, blur: 0.03 },
    lamps: [0.3, 0.3, 0.2, 0.5],
  };
}

/**
 * The dots of the letters are lamps of dark red glass. They come out of the wall as the last piece of the work, and are
 * switched on when the current has arrived.
 */
function lamps({ dots, size }: Route, pull: number, lit: number[], strength: number): Dot[] {
  const out = ease(during(0.93, 1, pull));
  if (!out) return [];
  return dots.map(([, y, z], i) => ({
    matrix: placed([WEST + mix(0.12, -0.045, out) * size, y, z], -Math.PI / 2, 0.15 * size),
    colour: [mix(0.16, 1.25, lit[i]), mix(0.02, 0.15, lit[i]), mix(0.008, 0.04, lit[i])].map((c) => c * strength),
    paint: 0,
    horizon: -2,
  }));
}

/** Light around something that shines. It hangs so far in front, towards the eye, that the wall never cuts it off. */
const shine = (eye: Vec, at: Vec, reach: number, colour: Vec, strength: number): Flare[] =>
  strength > 0
    ? [
        {
          at: add(at, mul(norm(sub(eye, at)), reach)),
          reach,
          colour: colour.map((c) => c * strength),
          horizon: -2,
        },
      ]
    : [];

/** Between the wall and the board the camera swings to this point, past the olive and along the end of the word. */
const VIA: Vec = [-14.5, 2.4, 5];

export function electrical(t: number, place: Place, clock: Clock): Frame {
  if (t >= LEAVE) return dusk(place, clock);
  const cables = way(place);
  const beats = cables.ends[0] === 'board' ? FROM_BOARD : FROM_ROOF;
  const approach = during(...APPROACH, t);
  const near = ease(approach);
  const now = wall(place, clock, ease(during(ARRIVE[1], PULL[1], t)), ease(during(...beats.current, t)));
  const close = board(place, clock);
  const frame = blend(blend(afternoon(place, clock), now, ease(during(...ARRIVE, t))), close, near);
  // By day the current has to stand against the sun, in the evening it needs much less. With the digits it is the other way round.
  const dark = ease(during(...NIGHTFALL, t));
  const strength = mix(1, 0.42, dark);
  const pull = during(...PULL, t);
  const run = during(...beats.current, t);
  const on = during(...beats.board, t);
  const lit = cables.dots.map((_, i) => during(0, 0.006, t - beats.lamps - i * 0.01));
  const eye = near > 0 ? lerp(lerp(now.eye, VIA, near), lerp(VIA, close.eye, near), near) : frame.eye;
  return {
    ...frame,
    eye,
    // The camera starts and stops softly, but the sun sinks evenly, so the golden light lasts.
    ...(near > 0 && { sun: between(SUN[1], SUN[2], approach) }),
    dots: lamps(cables, pull, lit, strength),
    flares: [
      ...cables.dots.flatMap((dot, i) => [
        ...shine(eye, dot, cables.size, [0.42, 0.08, 0.025], lit[i]),
        ...shine(eye, dot, cables.size * 0.17, [0.3, 0.3, 0.14], lit[i]),
      ]),
      ...shine(eye, METER, 0.42, [0.5, 0.07, 0.03], on * mix(0.3, 1, dark)),
    ],
    cable: { pull, current: [run * 1.1, run > 0 ? strength : 0, 0.42, 0.22] },
    board: on * strength,
  };
}
