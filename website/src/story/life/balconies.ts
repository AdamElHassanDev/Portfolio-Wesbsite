// At night people are at home in the block across the valley. Wherever the windows behind a balcony have light, one can
// see them: somebody walks up and down with a phone, two dance, a child hops, and somebody leans on the rail with a cup.
import { STRIDE, change, pose, walking, wearing, type Posture } from '../../world/life/person.ts';
import { TAU, add, mix, placed, random, smooth, type Vec } from '../../world/math.ts';
import type { Body, Model } from '../../world/render/bodies.ts';
import { BALCONY, CELL, FLATS } from '../../world/render/storey.ts';
import { AT, windows, type Grid } from '../apartments.ts';
import { since, type Life, type Now } from './now.ts';

/** They stand against the light, so nobody sees more of their clothes than whether they are bright or dark. */
const DARK = wearing({
  skin: '#8a644a',
  hair: '#1d1815',
  shirt: '#39404a',
  trousers: '#23272c',
  shoes: '#1a1a1a',
  far: true,
});
const LONG = wearing({
  skin: '#8a644a',
  hair: '#1d1815',
  shirt: '#6e3a30',
  trousers: '#2a2c33',
  shoes: '#1a1a1a',
  long: true,
  far: true,
});
export const RESIDENTS = [DARK, LONG];

/** A balcony has three windows. Two of them lie at the ends of every two flats, mirrored. */
const WIDE = 3;
/** Share of the balconies where somebody comes out when there is light. */
const SHARE = 0.15;

interface Home {
  /** Middle of the balcony, seen from the foot of the block. */
  at: Vec;
  /** The numbers of its windows in the picture of the lights. */
  rooms: number[];
  act: (typeof ACTS)[number];
  /** Seconds by which this one is ahead of the others. */
  own: number;
}

/** How somebody stands on the balcony, `x` metres beside its middle, and which way they look: 0 is along the front. */
interface Figure {
  model: Model;
  x: number;
  z?: number;
  y?: number;
  angle: number;
  size?: number;
  posture: Posture;
}

const STANDING = walking(0, 0);
const CALLING: Posture['arms'][number] = [0.75, 0.35, 2.35];

/** Up and down with the phone at the ear. The other hand explains something. */
function calls(now: number, lively: number): Figure[] {
  const [walk, turn, reach] = [3.1, 0.7, 1.5];
  const half = walk + turn;
  const part = since(now, 0, half);
  const back = since(now, 0, half * 2) >= half;
  const gone = smooth(0, walk, part);
  const steps = smooth(0, 0.4, part) * smooth(walk, walk - 0.5, part) * lively;
  const posture = walking((gone * reach * 2) / STRIDE, steps * 0.8);
  const hand = Math.max(0, Math.sin(now * 1.7)) * Math.max(0, Math.sin(now * 0.43));
  posture.arms = [[mix(posture.arms[0][0], 0.7, hand), 0.2 + 0.2 * hand, 0.3 + 1.1 * hand], CALLING];
  const turned = smooth(walk, half, part) * Math.PI;
  return [
    { model: DARK, x: (back ? -1 : 1) * mix(-reach, reach, gone), angle: (back ? Math.PI : 0) + turned, posture },
  ];
}

/** Two who hold each other and turn slowly. */
function dance(now: number, lively: number): Figure[] {
  const turn = now * 0.55;
  const sway = Math.sin(now * 2.6);
  return [0, Math.PI].map((side, i) => {
    const angle = turn + side;
    const posture = walking(now * 0.42 + i / 2, 0.25 * lively);
    posture.arms = [
      [1.25, 0.3, 0.55],
      [1.05, i ? 0.35 : 0.15, 0.8],
    ];
    posture.leans = 0.06;
    return {
      model: RESIDENTS[i],
      x: -Math.cos(angle) * 0.24 + sway * 0.14,
      z: Math.sin(angle) * 0.24,
      angle,
      size: i ? 0.95 : 1.02,
      posture,
    };
  });
}

/** A child that should be in bed: a few hops, a look over the rail, and again. */
function hops(now: number, lively: number): Figure[] {
  const part = since(now, 0, 7.4);
  const hopping = smooth(0, 0.2, part) * smooth(4.4, 4.2, part);
  const up = Math.abs(Math.sin(part * 5)) * hopping * lively;
  const bent = (1 - up) * hopping * 0.5 * lively;
  const posture: Posture = {
    ...STANDING,
    down: bent * 0.12,
    arms: [
      [0.5 + 1.9 * up, 0.5, 0.4],
      [0.5 + 1.9 * up, 0.5, 0.4],
    ],
    legs: [
      [bent * 0.7, bent * 1.3],
      [bent * 0.7, bent * 1.3],
    ],
  };
  const x = 0.7 * Math.sin(part * 0.9) * hopping;
  return [{ model: LONG, x, y: up * 0.32, angle: -Math.PI / 2 + Math.sin(now * 0.8) * 0.5, size: 0.66, posture }];
}

/** Both arms on the rail, and now and then a sip. */
function leans(now: number): Figure[] {
  const rest: Posture = {
    ...STANDING,
    leans: 0.42,
    down: 0.02,
    looks: 0.7 * Math.sin(now * 0.31),
    arms: [
      [1.1, 0.12, 0.75],
      [1.1, 0.12, 0.75],
    ],
    legs: [
      [-0.12, 0.05],
      [0.1, 0.3],
    ],
  };
  const sip: Posture = { ...rest, leans: 0.12, nods: -0.15, arms: [rest.arms[0], [1.0, 0.2, 2.1]] };
  const part = since(now, 0, 9);
  const posture = change(rest, sip, smooth(3, 3.9, part) * smooth(6, 5.2, part));
  return [{ model: DARK, x: 0.4, z: 0.28, angle: -Math.PI / 2, posture }];
}

const ACTS = [calls, dance, hops, leans];

/** Who lives where depends on nothing but the size of the block. */
function settled([columns, rows]: Grid): Home[] {
  const r = random(47);
  const homes: Home[] = [];
  for (let row = 1; row < rows; row++)
    for (let flat = 0; flat < (columns / FLATS) * 2; flat++) {
      const first = Math.floor(flat / 2) * FLATS + (flat % 2) * (FLATS - WIDE);
      const [isHome, own] = [r() < SHARE, r() * 40];
      if (!isHome) continue;
      const x = (first + WIDE / 2 - columns / 2) * CELL[0];
      const rooms = Array.from({ length: WIDE }, (_, i) => row * columns + first + i);
      homes.push({ at: [x, row * CELL[1], BALCONY * 0.5], rooms, act: ACTS[homes.length % ACTS.length], own });
    }
  return homes;
}

let known: { key: string; homes: Home[] } | undefined;

export function balconies({ frame: { block }, place, time, lively }: Now): Life {
  if (!block) return { bodies: [] };
  const grid = windows(place);
  if (known?.key !== grid.join()) known = { key: grid.join(), homes: settled(grid) };
  const bodies: Body[] = [];
  for (const { at, rooms, act, own } of known.homes) {
    const bright = rooms.map((i) => block.light[i] / 255);
    const seen = (block.seen ?? 1) * smooth(1.2, 2, bright[0] + bright[1] + bright[2]);
    if (seen <= 0) continue;
    // The lamps of the rooms behind them.
    const lamps = rooms.flatMap((_, i) => [...add(add(AT, at), [(i - 1) * CELL[0], 2.1, -1.4]), 6 * bright[i] ** 2]);
    for (const { model, x, y = 0, z = 0, angle, size = 1, posture } of act(time + own, lively)) {
      const foot = add(add(AT, at), [x, y, z]);
      bodies.push({ model, joints: pose(placed(foot, angle % TAU, size), posture), lamps, seen });
    }
  }
  return { bodies };
}
