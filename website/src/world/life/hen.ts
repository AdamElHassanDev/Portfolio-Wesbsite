import type { Matrix } from '../math.ts';
import { paint, type Model } from '../render/bodies.ts';
import { Shapes } from '../render/shapes.ts';
import { joint, limb, type Ring } from './figure.ts';

/** Heights of the hip and of the neck, and lengths of the two parts of a leg. */
const [HIP, NECK, THIGH, SHANK] = [0.2, 0.27, 0.09, 0.11];
const LEGS = [-0.04, 0.04];

function hen(coat: string, dark: string, crest: number) {
  const s = new Shapes();
  // An egg that lies on its side, with the tail as a fan that stands up.
  const body: Ring[] = [
    [-0.215, 0.37, 0.012, 0.004],
    [-0.19, 0.335, 0.05, 0.016],
    [-0.13, 0.28, 0.066, 0.05],
    [-0.06, 0.25, 0.085, 0.082],
    [0.02, 0.235, 0.092, 0.088],
    [0.09, 0.245, 0.078, 0.07],
    [0.135, 0.265, 0.04, 0.036],
    [0.145, 0.27, 0.001, 0.001],
  ];
  limb(s, body, 0, (ring) => paint(ring < 2 ? dark : coat));
  const neck: Ring[] = [
    [0.07, 0.25, 0.055, 0.045],
    [0.115, 0.31, 0.036, 0.032],
    [0.13, 0.355, 0.026, 0.025],
    [0.14, 0.38, 0.001, 0.001],
  ];
  limb(s, neck, 0, paint(coat, 'matt', 1), 7);
  const head: Ring[] = [
    [0.112, 0.375, 0.012, 0.012],
    [0.13, 0.385, 0.026, 0.024],
    [0.155, 0.386, 0.022, 0.019],
    [0.17, 0.382, 0.01, 0.009],
    [0.196, 0.374, 0.001, 0.001],
  ];
  limb(s, head, 0, (ring) => paint(ring > 2 ? '#c99a45' : coat, 'matt', 2), 7);
  const red = paint('#b3261c', 'matt', 2, 0.3);
  // A comb of a few points above, and a wattle below the beak.
  const comb = [
    [0.105, 0.4],
    [0.165, 0.4],
    [0.168, 0.4 + crest * 0.7],
    [0.14, 0.4 + crest],
    [0.112, 0.4 + crest * 0.85],
  ];
  s.polygon(
    comb.map(([x, y]) => [x, y, 0]),
    red,
  );
  s.polygon(
    [
      [0.158, 0.37, 0],
      [0.15, 0.335, 0],
      [0.168, 0.34, 0],
      [0.175, 0.368, 0],
    ],
    red,
  );
  // Wings lie on the sides and open a little when it runs.
  LEGS.forEach((side, i) => {
    const out = Math.sign(side);
    const wing: Ring[] = [
      [-0.12, 0.27, 0.008, 0.004],
      [-0.08, 0.262, 0.03, 0.01],
      [0, 0.255, 0.05, 0.016],
      [0.06, 0.255, 0.035, 0.012],
      [0.08, 0.255, 0.001, 0.001],
    ];
    limb(s, wing, out * 0.082, paint(dark, 'matt', 3 + i), 6);
    const leg = paint('#c08c3c', 'matt', 5 + i);
    s.tube([0, HIP + 0.02, side], [0, HIP - THIGH, side], 0.012, 5, leg);
    const foot = paint('#c08c3c', 'matt', 7 + i);
    s.tube([0, HIP - THIGH, side], [0, 0.008, side], 0.008, 5, foot);
    for (const turn of [-0.6, 0, 0.6])
      s.tube([0, 0.008, side], [0.05 * Math.cos(turn), 0.006, side + 0.05 * Math.sin(turn)], 0.006, 4, foot);
    s.tube([0, 0.008, side], [-0.025, 0.006, side], 0.006, 4, foot);
  });
  return s.finish();
}

const model = (...from: Parameters<typeof hen>): Model => ({
  make: () => hen(...from),
  reach: 0.5,
  rank: 2,
  voice: 'hen',
});

/** Two hens and a cock. */
export const HENS = [
  model('#8a4a2a', '#5f321e', 0.022),
  model('#ded6c6', '#b9ad98', 0.025),
  model('#6e3318', '#1f2b26', 0.045),
];

export interface Hen {
  /** Rounds of its two legs, and how far they step: 0 when it stands. */
  phase: number;
  step: number;
  /** From 0, upright, to 1, when the beak is on the ground. */
  pecks: number;
  /** To the left, in radians. */
  looks: number;
  /** How far the wings are open, from 0 to 1. */
  wings: number;
}

/** All joints of a hen that stands at the origin of `place`. Its head stays behind at every step and then darts ahead. */
export function strut(place: Matrix, { phase, step, pecks, looks, wings }: Hen): Matrix[] {
  const turn = phase * Math.PI * 2;
  const dart = Math.sin(turn * 2) * 0.35 * step * (1 - pecks);
  const body = joint(place, [0, HIP, 0], -0.55 * pecks - 0.12 * wings, 0, Math.sin(turn) * 0.05 * step);
  const neck = joint(body, [0.07, NECK, 0], -1.35 * pecks - dart, looks * 0.4);
  const head = joint(neck, [0.128, 0.365, 0], 0.35 * pecks + dart * 1.1, looks * 0.6);
  const wing = (side: number) =>
    joint(body, [0.05, 0.3, side * 0.07], 0.15 * wings, side * -0.5 * wings, side * -1.1 * wings);
  const legs = LEGS.map((side, i) => {
    const swing = Math.sin(turn + i * Math.PI);
    const lift = Math.max(0, Math.cos(turn + i * Math.PI)) * step;
    const thigh = joint(place, [0, HIP, side], swing * 0.5 * step + lift * 0.5);
    return [thigh, joint(thigh, [0, HIP - THIGH, side], -lift * 1.1)];
  });
  return [body, neck, head, wing(-1), wing(1), legs[0][0], legs[1][0], legs[0][1], legs[1][1]];
}

/** Metres that a hen walks in one round of its legs. */
export const HEN_STRIDE = 4 * Math.sin(0.5) * (THIGH + SHANK);
