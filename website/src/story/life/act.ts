// What somebody does, one thing after the other: they stand somewhere for a while, and go on to the next place.
import { clamp, len, lerp, mix, smooth, sub, type Vec } from '../../world/math.ts';

/** From this second on somebody is here. If the next step is at another place, they set off at once and arrive on time. */
export interface Step {
  at: number;
  place: Vec;
}

export interface Going<S extends Step> {
  place: Vec;
  /** The way they look, as an angle around the upright axis: along their way, or as they came. */
  angle: number;
  /** Metres that they have gone since the first step, and how much of a walk it is right now: 0 while they stand. */
  metres: number;
  walks: number;
  /** The step they are in, the next one, how far between the two they are, from 0 to 1, and the seconds since it began. */
  step: S;
  next: S;
  share: number;
  since: number;
}

/** Seconds in which somebody turns around, and in which they get going or come to a stop. */
const [TURN, SWING] = [0.45, 0.35];

const directionOf = ([x0, , z0]: Vec, [x1, , z1]: Vec) => Math.atan2(z0 - z1, x1 - x0);

/** The steps go round and round: after the last one comes the first. All of them take `round` seconds. */
export function act<S extends Step>(steps: S[], round: number) {
  const ways = steps.map(({ at, place }, i) => {
    const next = steps[(i + 1) % steps.length];
    const far = len(sub(next.place, place));
    return { long: (i + 1 < steps.length ? next.at : round) - at, far, angle: directionOf(place, next.place) };
  });
  // Whoever stands looks where they came from. The first one may have to ask those before it, once around.
  for (let k = 0; k < steps.length * 2; k++) {
    const i = k % steps.length;
    if (ways[i].far < 0.01) ways[i].angle = ways[(i + steps.length - 1) % steps.length].angle;
  }
  const metres = [0];
  for (const { far } of ways) metres.push(metres.at(-1)! + far);

  /** `time` counts from the first step of a round. */
  return (time: number): Going<S> => {
    let i = steps.findLastIndex(({ at }) => at <= time);
    if (i < 0) i = 0;
    const { long, far, angle } = ways[i];
    const [step, next] = [steps[i], steps[(i + 1) % steps.length]];
    const since = time - step.at;
    const share = clamp(since / long);
    const before = ways[(i + steps.length - 1) % steps.length].angle;
    const turned = Math.atan2(Math.sin(angle - before), Math.cos(angle - before));
    const isWay = far >= 0.01;
    // They set off softly and stop softly. In between they go evenly.
    const soft = Math.min(SWING, long / 3);
    const gone = isWay ? evenly(since, long, soft) : 0;
    return {
      place: lerp(step.place, next.place, gone),
      angle: before + turned * smooth(0, TURN, since),
      metres: metres[i] + far * gone,
      walks: isWay ? smooth(0, soft, since) * smooth(long, long - soft, since) : 0,
      step,
      next,
      share,
      since,
    };
  };
}

/** From 0 to 1 in `long` seconds, with a soft start and a soft end of `soft` seconds each. */
function evenly(now: number, long: number, soft: number) {
  const t = clamp(now, 0, long);
  const speed = 1 / (long - soft);
  if (t < soft) return (speed * t * t) / (2 * soft);
  if (t > long - soft) return 1 - (speed * (long - t) ** 2) / (2 * soft);
  return speed * (t - soft / 2);
}

/** A number that has one value at each of these seconds and goes softly from one to the next. */
export function curve(points: [second: number, value: number][], now: number) {
  let i = points.findLastIndex(([second]) => second <= now);
  if (i < 0) return points[0][1];
  if (i === points.length - 1) return points[i][1];
  i = Math.max(0, i);
  const [[a, from], [b, to]] = [points[i], points[i + 1]];
  return mix(from, to, smooth(a, b, now));
}
