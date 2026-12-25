// What happens while the camera flies from one picture of the day to another one: the evening falls, the day runs back,
// or the night ends in a new morning. The red dot flies ahead, lights go out behind and come on in front.
import { lerp, mix, mul, smooth, type Vec } from '../world/math.ts';
import type { Flare, Frame } from '../world/render/frame.ts';
import { between } from './blend.ts';
import { carry, type Light } from './carry.ts';

type Sun = Frame['sun'];

/** From one azimuth to another one the shorter way round, in degrees. */
const turnTo = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** From after sunset to a sun in the east or south: that is the next morning. */
const isMorning = (from: Sun, to: Sun) =>
  from.height < 0 && turnTo(110, to.azimuth) > -90 && turnTo(110, to.azimuth) < 90;

/** So high, in degrees, the sun stands before a new morning. The valley lies in its first light. */
const DAWN = -3;

/**
 * The sun takes the shorter way through the sky to where it will stand at the landing. To a new morning it goes through
 * the north. There it hurries, so that nobody flies through the dark, and then it rises as at the goal.
 */
function sunBetween(from: Sun, to: Sun, landing: Sun, k: number): Sun {
  const turn = turnTo(from.azimuth, landing.azimuth) + turnTo(landing.azimuth, to.azimuth);
  if (!isMorning(from, landing)) return { height: mix(from.height, to.height, k), azimuth: from.azimuth + turn * k };
  const gone = 1 - (1 - k) ** 2;
  const dawn = mix(from.height, DAWN, gone);
  return {
    height: dawn + Math.max(0, to.height - dawn) * smooth(0.3, 1, k),
    azimuth: from.azimuth + (turn < 0 ? turn + 360 : turn) * gone,
  };
}

/** The red dot of the logo with its glow: in the sign, on the router, or as the cursor. Lamps on the wall are none of it. */
function redOf({ dots: [dot], flares: [flare] }: Frame): Light | null {
  return dot && flare && dot.paint > 0.5 ? { dot, flare } : null;
}

/** The same dot, so much smaller, and its glow so much weaker. */
const grown = ({ dot, flare }: Light, k: number): Light => ({
  dot: { ...dot, matrix: dot.matrix.map((x, i) => (i < 12 ? x * k : x)) },
  flare: { ...flare, reach: flare.reach * k, colour: mul(flare.colour, k) },
});

/** When the lights of the start are out, and when those of the goal begin to come. */
const [OUT, COMING] = [0.35, 0.55];

/**
 * The red dot flies from its old place to its new one. Where only one of the pictures has it, it stays there: as a light
 * it goes out or comes on, and on the sign it is a pebble of painted steel.
 */
function redBetween(from: Frame, to: Frame, landing: Frame, k: number, eye: Vec): Light | null {
  const [a, b] = [redOf(from), redOf(to) ?? redOf(landing)];
  if (a && b) return carry(a, from.eye, b, eye, k);
  const [red, strength] = a ? [a, 1 - smooth(0, OUT, k)] : [b, smooth(COMING, 1, k)];
  if (!red || (a ? from : to).sign) return red;
  return strength > 0 ? grown(red, strength) : null;
}

/** Lamps that hang in both pictures change their light. All others stay as they are, and are out of sight at the other end. */
function dotsBetween(from: Frame['dots'], to: Frame['dots'], k: number) {
  if (from.length !== to.length) return [...from, ...to];
  return to.map((dot, i) => ({
    ...dot,
    matrix: lerp(from[i].matrix, dot.matrix, k),
    colour: lerp(from[i].colour, dot.colour, k),
  }));
}

const faded = (flares: Flare[], k: number) =>
  k > 0 ? flares.map((flare) => ({ ...flare, colour: mul(flare.colour, k) })) : [];

/** The rings of the signal calm down, or begin. */
const waveOf = ({ wave }: Frame, k: number): Frame['wave'] =>
  wave && k > 0 ? { ...wave, now: [wave.now[0] * k, ...wave.now.slice(1)] } : undefined;

/** The word of cables falls back into the tangle, or the other way round, before anybody can see the wall. */
function cableBetween({ cable: a }: Frame, { cable: b }: Frame, k: number): Frame['cable'] {
  if (!a || !b) return a ?? b;
  const early = smooth(0, OUT, k);
  return { pull: mix(a.pull, b.pull, early), current: lerp(a.current, b.current, early) };
}

/** How much one sees of something that stands only at the goal, or only at the start. */
const seenAt = (k: number, isGoal: boolean) => (isGoal ? smooth(0.05, 0.4, k) : 1 - smooth(0.5, 0.88, k));

/**
 * The windows of the block go from one text to the other. Where only one of the pictures knows it, it comes or goes
 * softly. It comes in the dark, and its windows get light from left to right just before the landing.
 */
function blockBetween({ block: a }: Frame, { block: b }: Frame, k: number): Frame['block'] {
  if (a && b && a.light.length === b.light.length)
    return { ...b, light: b.light.map((light, i) => mix(a.light[i], light, k)) };
  const [block, seen] = [b ?? a, seenAt(k, !!b)];
  if (!block || !seen) return undefined;
  const { light, columns } = block;
  const lit = (i: number) => (b ? smooth(0, 0.1, k - 0.55 - (0.35 * (i % columns)) / columns) : 1);
  return { ...block, seen, light: light.map((lamp, i) => lamp * lit(i)) };
}

/** On the sign one letter after the other goes out behind the camera, or gets light in front of it. */
function signBetween({ sign: a }: Frame, { sign: b }: Frame, k: number): Frame['sign'] {
  if (a && b) return { ...b, lit: lerp(a.lit, b.lit, k) };
  const [sign, seen] = [b ?? a, seenAt(k, !!b)];
  if (!sign || !seen) return undefined;
  const lit = (i: number) => (b ? smooth(0, 0.12, k - 0.4 - 0.02 * i) : 1 - smooth(0, 0.12, k - 0.24 - 0.02 * i));
  return { ...sign, seen, lit: sign.lit.map((lamp, i) => lamp * lit(i)) };
}

/** The third value belongs to the evening of the village alone. */
const village = ([share, strength, lonely = 0]: number[]) => [share, strength, lonely];

/** Everything but the camera, which is at `eye` by now. `k` goes from 0 to 1, and there the sun stands as at the `landing`. */
export function meanwhile(from: Frame, to: Frame, landing: Frame, k: number, eye: Vec): Frame {
  const red = redBetween(from, to, landing, k, eye);
  const sun = sunBetween(from.sun, to.sun, landing.sun, k);
  const light = between({ ...from, village: village(from.village) }, { ...to, village: village(to.village) }, k);
  const [left, coming] = [from, to].map((frame) => {
    const own = redOf(frame) ? 1 : 0;
    return { dots: frame.dots.slice(own), flares: frame.flares.slice(own) };
  });
  return {
    ...from,
    // What nobody mentions here lives on as at the goal.
    ...to,
    ...light,
    sun,
    // Nobody sees stars in a sky that is getting light.
    stars: Math.min(light.stars, smooth(-0.5, -5, sun.height)),
    // The thin letters are only a shadow. Without the sun nobody sees them, and at a goal without them neither.
    word: to.word ?? from.word,
    sign: signBetween(from, to, k),
    wave: waveOf(to, smooth(COMING, 1, k)) ?? waveOf(from, 1 - smooth(0, OUT, k)),
    cable: cableBetween(from, to, k),
    block: blockBetween(from, to, k),
    dots: [...(red ? [red.dot] : []), ...dotsBetween(left.dots, coming.dots, k)],
    flares: [
      ...(red ? [red.flare] : []),
      ...faded(left.flares, 1 - smooth(0, OUT, k)),
      ...faded(coming.flares, smooth(COMING, 1, k)),
    ],
  };
}
