// The dots of the letters on the west wall are lamps of red glass.
import type { Route } from '../world/lettering/cableRoute.ts';
import { add, lerp, mix, mul, norm, placed, smooth, sub, type Vec } from '../world/math.ts';
import type { Dot, Flare, Wired } from '../world/render/frame.ts';
import { WEST } from '../world/scene/plan.ts';

const SHINING: Vec = [1.25, 0.15, 0.04];

/** Without current a lamp has the red of the logo, as dark as everything around it. `height` is that of the sun. */
export const unlit = (height: number): Vec => mul([0.557, 0.231, 0.133], mix(0.25, 1, smooth(-4, 3, height)));

/** The day in which the lamps wait for their current. */
const DAY = unlit(90);

/** The lamps themselves. `out` is how far they have come out of the wall, `lit` how far each one is switched on. */
export const lamps = ({ dots, size }: Route, out: number, lit: number[], strength: number): Dot[] =>
  dots.map(([, y, z], i) => ({
    matrix: placed([WEST + mix(0.12, -0.045, out) * size, y, z], -Math.PI / 2, 0.15 * size),
    colour: lerp(DAY, mul(SHINING, strength), lit[i]),
    paint: 0,
    horizon: -2,
    wired: 'word',
  }));

/** Light around something that shines. It hangs so far in front, towards the eye, that the wall never cuts it off. */
export const shine = (eye: Vec, at: Vec, reach: number, colour: Vec, strength: number, wired?: Wired): Flare[] =>
  strength > 0
    ? [{ at: add(at, mul(norm(sub(eye, at)), reach)), reach, colour: mul(colour, strength), horizon: -2, wired }]
    : [];

/** The light of the lamps: a wide red glow and a small bright one in its middle. */
export const lampLight = ({ dots, size }: Route, eye: Vec, lit: number[]): Flare[] =>
  dots.flatMap((dot, i) => [
    ...shine(eye, dot, size, [0.42, 0.08, 0.025], lit[i], 'word'),
    ...shine(eye, dot, size * 0.17, [0.3, 0.3, 0.14], lit[i], 'word'),
  ]);
