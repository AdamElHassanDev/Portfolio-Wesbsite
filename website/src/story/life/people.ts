// In the evening two sit at the table on the terrace, each with a coffee, and talk.
import { SITTING, change, pose, wearing, type Posture } from '../../world/life/person.ts';
import { placed, smooth, type Vec } from '../../world/math.ts';
import { TERRACE } from '../../world/scene/plan.ts';
import { since, type Life, type Now } from './now.ts';

const WOMAN = wearing({
  skin: '#c69473',
  hair: '#2c211c',
  shirt: '#b8583a',
  trousers: '#3c4754',
  shoes: '#d8d2c6',
  long: true,
  sleeves: 0.9,
});
const MAN = wearing({
  skin: '#b98764',
  hair: '#29211d',
  shirt: '#dfe3e4',
  trousers: '#5a5a52',
  shoes: '#3a2f28',
  sleeves: 0,
});
export const PEOPLE = [WOMAN, MAN];

/** The table on the terrace, and two of the chairs around it: angle and distance, as in scene/terrace.ts. */
const TABLE: Vec = [4.85, TERRACE, 4.3];
const chair = (angle: number, distance: number) => ({
  place: [TABLE[0] + Math.sin(angle) * distance, TERRACE, TABLE[2] + Math.cos(angle) * distance],
  angle: Math.atan2(Math.cos(angle), -Math.sin(angle)),
});
const SEATS = [chair(1.9, 1.06), chair(5, 1.04)];

/** Into the cup, up from it, and at the other one. */
const MUSING: Posture = { ...SITTING, nods: 0.4 };
const LISTENING: Posture = { ...SITTING, leans: 0.1, nods: 0.05 };
const TALKING: Posture = { ...SITTING, nods: 0.02, arms: [[0.88, 0, 0.74], SITTING.arms[1]] };

export function people({ frame, time, lively }: Now): Life {
  const { height, azimuth } = frame.sun;
  // They come when the sun is low in the west. The night passes in a few seconds, and in it they go to bed: a flight into
  // the next morning finds nobody there.
  const evening = smooth(180, 200, azimuth) * smooth(360, 340, azimuth);
  const seen = evening * smooth(14, 11, height) * smooth(-13.4, -11.6, height);
  if (seen <= 0) return { bodies: [] };
  const [a, b] = [since(time, 0, 13), since(time, 4, 17)];
  const breath = 0.012 * Math.sin(time * 1.6) * lively;
  const first = change(MUSING, TALKING, smooth(6, 7, a) * smooth(11, 10, a));
  const second = change(LISTENING, MUSING, smooth(3, 4.1, b) * smooth(7.2, 6, b));
  const bodies = [first, second].map((posture, i) => {
    const { place, angle } = SEATS[i];
    const alive = { ...posture, leans: posture.leans + breath };
    return { model: PEOPLE[i], joints: pose(placed(place, angle, 1), alive), sky: 0.8, seen };
  });
  return { bodies };
}
