// The sun sinks behind the sea, comes back, flies over the hills and lands as the red dot of the sign.
import { add, compass, len, mix, mul, norm, smooth, sub, type Matrix, type Vec } from '../world/math.ts';
import type { Dot, Flare } from '../world/render/frame.ts';
import { during, ease } from './blend.ts';
import type { Setting } from './composition.ts';

/** Seconds of the film. */
export const FLIGHT = { sinks: 0.4, sunk: 2.35, lifts: 2.65, lands: 4.2 };

/** Height of the sun over the eye in degrees when only a sliver of it is left. */
const LOW = -1.36;
/** The sea ends this far below the eye. The shader of the sky uses the same number. */
const SEA = -0.012;
/** Nothing cuts the dot off when it has left the sea. */
const FREE = -2;
const FAR = 1100;

/** The sun on the screen: high over the sea, and as an ember. */
const [BRIGHT, EMBER]: Vec[] = [
  [0.97, 0.45, 0.2],
  [0.89, 0.31, 0.15],
];
const [DAZZLE, GLEAM]: Vec[] = [
  [0.5, 0.26, 0.1],
  [0.42, 0.13, 0.045],
];

export interface Sun {
  dot: Dot;
  glow: Flare;
  /** 1 while it stands over the sea, 0 when it has left. */
  shine: number;
}

/** `wide` is the width of the sun as an angle, in radians. */
export function flight(second: number, { camera, sign, sunset }: Setting, wide: number): Sun {
  const { eye } = camera;
  const height = mix(sunset.high, LOW, during(FLIGHT.sinks, FLIGHT.sunk, second) ** 1.3);
  const out = compass(sunset.azimuth, height);
  /** Size of the sun one metre from the eye. */
  const start = wide / 2.24;

  if (second < FLIGHT.lifts) {
    const shine = smooth(LOW, sunset.high * 0.7, height);
    const at = add(eye, mul(out, FAR));
    return {
      dot: pebble(at, start * FAR, facing(out), { colour: mixed(EMBER, BRIGHT, shine), paint: 0, horizon: SEA }),
      glow: { at, reach: start * FAR * mix(8, 11, shine), colour: mixed(GLEAM, DAZZLE, shine), horizon: SEA },
      shine,
    };
  }

  const home = sign.dots[0];
  const to = sub(home, eye);
  const distance = len(to);
  if (second < FLIGHT.lands) {
    const u = during(FLIGHT.lifts, FLIGHT.lands, second);
    // Sideways it slows down before the sign. It is pulled up, stands still for a moment, and falls.
    const across = ease(u / 0.94);
    const top = 0.6;
    const [low, high] = [Math.asin(out[1]), Math.asin(to[1] / distance)];
    const fall = Math.max(0, (u - top) / (1 - top)) ** 2;
    const pitch = u < top ? mix(low, high + PEAK, ease(u / top)) : high + PEAK * (1 - fall);
    const flat = norm([mix(out[0], to[0] / distance, across), 0, mix(out[2], to[2] / distance, across)]);
    // It is in front of the letters long before it passes them.
    const near = distance - 9 * sign.size * (1 - fall);
    const away = near + (FAR - near) * (1 - smooth(0, 0.3, u)) ** 3;
    const at = add(eye, mul([flat[0] * Math.cos(pitch), Math.sin(pitch), flat[2] * Math.cos(pitch)], away));
    const size =
      away * start ** (1 - across) * (sign.size / distance) ** across * (1 + 0.55 * Math.sin(Math.PI * u ** 0.8) ** 2);
    const horizon = u < 0.25 ? SEA : FREE;
    return {
      dot: pebble(at, size, mix(facing(out), sign.angle, across), { colour: EMBER, paint: 0, horizon }),
      glow: { at, reach: size * mix(8, 6, across), colour: GLEAM, horizon },
      shine: 0,
    };
  }

  const since = second - FLIGHT.lands;
  const { hop, press } = landing(since);
  const cool = smooth(0.1, 1.3, since);
  const at = add(home, [0, hop * sign.size, 0]);
  return {
    dot: pebble(at, sign.size, sign.angle, { colour: EMBER, paint: cool, horizon: FREE }, press),
    glow: { at, reach: sign.size * 6, colour: mul(GLEAM, 1 - cool), horizon: FREE },
    shine: 0,
  };
}

/** How far above its place in the sign the dot turns round, in radians. */
const PEAK = 0.07;

/** Two hops, the second much lower: how long they last and how high they go. */
const HOPS: [seconds: number, height: number][] = [
  [0.36, 0.62],
  [0.19, 0.16],
];

/** Height over its place, and how much the dot is pressed flat, after it has touched the letter. */
function landing(since: number) {
  let from = 0;
  let hop = 0;
  let press = 0;
  let force = 0.26;
  for (const [length, height] of HOPS) {
    const k = (since - from) / length;
    if (k >= 0) press += force * Math.exp(-(since - from) / 0.045);
    if (k > 0 && k < 1) hop = 4 * k * (1 - k) * height;
    from += length;
    force *= 0.5;
  }
  if (since > from) press += force * Math.exp(-(since - from) / 0.06);
  return { hop, press };
}

const facing = (direction: Vec) => Math.atan2(-direction[0], -direction[2]);
const mixed = (a: Vec, b: Vec, k: number): Vec => a.map((x, i) => mix(x, b[i], k));

/** The dot at its place. `press` makes it lower and wider while its foot stays where it is. */
export function pebble(at: Vec, size: number, turn: number, look: Omit<Dot, 'matrix'>, press = 0): Dot {
  const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size];
  const [wide, tall] = [1 + press * 0.6, 1 - press];
  const foot = at[1] - 0.7 * size * press;
  const matrix: Matrix = [c * wide, 0, -s * wide, 0, 0, size * tall, 0, 0, s, 0, c, 0, at[0], foot, at[2], 1];
  return { matrix, ...look };
}
