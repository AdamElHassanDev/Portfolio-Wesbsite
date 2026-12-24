// At sunset somebody lets the pigeons out. They circle over the roofs in one flock, and when it gets dark they come home.
import { joint } from '../../world/life/figure.ts';
import { PIGEONS, fly } from '../../world/life/pigeon.ts';
import { RAD, TAU, add, cross, mix, mul, norm, placed, random, smooth, sub, type Vec } from '../../world/math.ts';
import { glide } from '../glide.ts';
import { hillside } from '../hillside.ts';
import type { Place } from '../place.ts';
import type { Life, Now } from './now.ts';

/** Seconds for one round, and when the flock turns before the sign for the first time. */
const [ROUND, TURN] = [10.5, 4];
const r = random(83);
const BIRDS = Array.from({ length: 26 }, (_, i) => ({
  model: PIGEONS[i % 7 === 3 ? 1 : i % 9 === 5 ? 2 : 0],
  /** Seconds behind the first one, metres to the outside and up. */
  late: r.between(0, 1.15),
  out: r.between(-2.4, 2.4),
  up: r.between(-1.5, 1.5),
  pace: r.between(5.1, 6),
  own: r() * TAU,
}));

/** The round of the flock: its middle, and half of its way across the picture and into it. */
interface Air {
  middle: Vec;
  across: Vec;
  ahead: Vec;
  spread: number;
}

/**
 * Where the sky is free beside the sign, or below it on upright screens. They come in over the edge of the picture where
 * the sun goes down, turn before the first letter, and leave again.
 */
function airOf(place: Place): Air {
  const setting = hillside(place, true);
  const { eye, target, fov } = glide(setting, 3.5);
  const [x, , z] = sub(target, eye);
  const ahead = norm([x, 0, z]);
  const side = place.language === 'ar' ? 1 : -1;
  const right = cross(ahead, [0, 1, 0]);
  const aspect = place.width / place.height;
  const wide = Math.tan((fov * RAD) / 2) * aspect;
  const upright = aspect <= 1.2;
  const [far, middle, reach, high] = upright ? [52, 1.02, 0.78, 12.5] : [60, 0.86, 0.46, 19];
  const at = add(eye, mul(add(ahead, mul(right, side * middle * wide)), far));
  return {
    middle: [at[0], high, at[2]],
    across: mul(right, reach * wide * far * -side),
    ahead: mul(ahead, upright ? 9 : 15),
    spread: upright ? 0.55 : 1,
  };
}

/** Where a bird is after so many seconds. */
function on({ middle, across, ahead, spread }: Air, time: number, { out, up, own }: (typeof BIRDS)[number]): Vec {
  const a = ((time - TURN) / ROUND) * TAU;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const [x, y, z] = add(middle, add(mul(across, c), mul(ahead, s)));
  const outwards = norm(add(mul(across, c), mul(ahead, s)));
  const wave = Math.sin(time * 0.8 + own);
  return [
    x + outwards[0] * out * spread,
    y + (up + wave * 0.35 + Math.sin(a * 2 + 0.6)) * spread,
    z + outwards[2] * out * spread,
  ];
}

export function flock({ chapter, frame, place, time, lively }: Now): Life {
  const home = smooth(-6.4, -7.6, frame.sun.height);
  if (chapter !== 'open' || home >= 1) return { bodies: [] };
  const air = airOf(place);
  const bodies = BIRDS.map((bird) => {
    const now = time - bird.late;
    const at = on(air, now, bird);
    const [dx, dy, dz] = norm(sub(on(air, now + 0.05, bird), on(air, now - 0.05, bird)));
    // In every round there is a stretch where they glide with raised wings, and so they do when everything comes to rest.
    const glides = mix(1, smooth(0.35, 0.8, Math.sin((now / ROUND) * TAU * 2 + bird.own * 0.15)), lively);
    const beat = now * bird.pace * TAU + bird.own;
    const heading = placed(at, Math.atan2(-dz, dx), 1.15 * (1 - home));
    // They lean into the bend.
    const lean = air.across[0] * air.ahead[2] - air.across[2] * air.ahead[0] > 0 ? 0.62 : -0.62;
    const body = joint(heading, [0, 0, 0], Math.asin(dy) * 0.7 + 0.08, 0, lean);
    const up = mix(Math.sin(beat) * 0.85 + 0.12, 0.32 + Math.sin(beat) * 0.03, glides);
    const tips = mix(-Math.cos(beat) * 0.45, 0.1, glides);
    return { model: bird.model, joints: fly(body, up, tips) };
  });
  return { bodies };
}
