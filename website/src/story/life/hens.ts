// A cock and two hens look for something to eat between the beds of the kitchen garden, below the wall with the cables.
import { HENS, HEN_STRIDE, strut } from '../../world/life/hen.ts';
import { placed, random, smooth, type Vec } from '../../world/math.ts';
import { act, type Step } from './act.ts';
import { since, type Life, type Now } from './now.ts';

/** Seconds of a round, after which each of them begins again where it was. */
export const ROUND = 44;

const steps = (...list: [at: number, x: number, z: number][]): Step[] =>
  list.map(([at, x, z]) => ({ at, place: [x, 0, z] }));

/** They stand where two steps have the same place, and there they peck. */
export const PATHS = [
  steps(
    [0, -10.1, 6.2],
    [5, -10.1, 6.2],
    [7.5, -9.9, 4.8],
    [14, -9.9, 4.8],
    [17, -9.8, 3],
    [24, -9.8, 3],
    [28, -10.3, 5.6],
    [34, -10.3, 5.6],
    [36, -10.9, 6.6],
    [41, -10.9, 6.6],
  ),
  steps(
    [0, -11.7, 6.9],
    [6.5, -11.7, 6.9],
    [8.5, -12.6, 6.5],
    [16, -12.6, 6.5],
    [19.5, -11.3, 5.9],
    [27, -11.3, 5.9],
    [29, -11.9, 7.1],
    [40, -11.9, 7.1],
  ),
  steps(
    [0, -10.8, 7.4],
    [3, -10.8, 7.4],
    [6, -9.7, 6.4],
    [11, -9.7, 6.4],
    [12.4, -10.7, 5.8],
    [20, -10.7, 5.8],
    [24, -9.6, 7.3],
    [31, -9.6, 7.3],
    [35, -10.8, 7.4],
  ),
];
const goings = PATHS.map((path) => act(path, ROUND));

/** When each of them pecks, looks around or beats its wings, in a fixed order that seems to have none. */
const r = random(19);
const HABITS = PATHS.map(() => Array.from({ length: 24 }, () => [r(), r.between(-1, 1)]));

export function hens({ frame, time, lively }: Now): Life {
  const bodies = goings.map((going, i) => {
    const now = since(time, 0, ROUND);
    const { place, angle, metres, walks, since: stood } = going(now);
    const beat = now / 1.15 + i * 0.37;
    const [kind, looks] = HABITS[i][Math.floor(beat) % HABITS[i].length];
    const part = beat % 1;
    // Down slowly, a few quick pecks, and up again.
    const down = kind < 0.62 ? smooth(0, 0.18, part) * smooth(1, 0.8, part) : 0;
    const pecks = down * (0.82 + 0.18 * Math.sin(part * 34)) * (1 - walks) * smooth(0, 0.5, stood);
    const shakes = kind > 0.93 ? smooth(0, 0.2, part) * smooth(1, 0.6, part) : 0;
    const joints = strut(placed(place as Vec, angle, 1.12), {
      phase: metres / HEN_STRIDE,
      step: walks * lively,
      pecks: pecks * lively,
      looks: looks * (1 - pecks) * smooth(0, 0.12, part),
      wings: shakes * lively * (0.6 + 0.4 * Math.sin(part * 60)),
    });
    return { model: HENS[i], joints, casts: frame.sun.height > 0 };
  });
  return { bodies };
}
