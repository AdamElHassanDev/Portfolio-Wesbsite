import { clamp, type Matrix } from '../math.ts';
import { paint, type Model } from '../render/bodies.ts';
import { Shapes } from '../render/shapes.ts';
import { joint, limb, type Ring } from './figure.ts';

/** Heights in metres of somebody 1.72 m tall, and where arms and legs are fixed beside the middle. */
const BODY = { knee: 0.48, hip: 0.92, waist: 1.02, shoulder: 1.42, neck: 1.48, elbow: 1.13, wrist: 0.87 };
const [LEG, ARM] = [0.095, 0.172];

interface Clothes {
  skin: string;
  hair: string;
  shirt: string;
  trousers: string;
  shoes: string;
  /** Long hair falls to the shoulders. */
  long?: boolean;
  /** How far the sleeves reach down the lower arm, from 0 to 1. */
  sleeves?: number;
  /** Only seen from far away, so half of the sides are enough for every limb. */
  far?: boolean;
}

function person({ skin, hair, shirt, trousers, shoes, long = false, sleeves = 0, far = false }: Clothes) {
  const s = new Shapes();
  const sides = (near: number) => (far ? Math.ceil(near / 2) : near);
  const { knee, hip, waist, shoulder, neck, elbow, wrist } = BODY;
  const end = (x: number, y: number): Ring => [x, y, 0.001, 0.001];
  // Upright limbs: their `high` is the depth from front to back.
  limb(
    s,
    [
      end(0, hip - 0.1),
      [0, hip - 0.06, 0.095, 0.15],
      [-0.01, hip + 0.02, 0.115, 0.17],
      [0, waist + 0.03, 0.095, 0.14],
      end(0, waist + 0.06),
    ],
    0,
    paint(trousers, 'matt', 0),
    sides(10),
  );
  limb(
    s,
    [
      end(0, waist - 0.06),
      [0, waist - 0.05, 0.105, 0.155],
      [0, waist + 0.06, 0.1, 0.145],
      [0.012, waist + 0.24, 0.12, 0.168],
      [0, shoulder - 0.05, 0.11, 0.19],
      [-0.012, shoulder + 0.02, 0.08, 0.16],
      [-0.01, neck, 0.05, 0.06],
      end(-0.008, neck + 0.01),
    ],
    0,
    paint(shirt, 'matt', 1),
    sides(10),
  );
  limb(
    s,
    [
      end(-0.01, neck - 0.04),
      [-0.008, neck - 0.02, 0.05, 0.05],
      [0.005, neck + 0.06, 0.046, 0.046],
      end(0.01, neck + 0.1),
    ],
    0,
    paint(skin, 'matt', 2),
    sides(8),
  );
  const face: Ring[] = [
    end(0.03, neck + 0.045),
    [0.03, neck + 0.06, 0.045, 0.038],
    [0.022, neck + 0.11, 0.078, 0.062],
    [0.014, neck + 0.17, 0.09, 0.073],
    [0.004, neck + 0.225, 0.075, 0.062],
    end(0, neck + 0.258),
  ];
  limb(s, face, 0, paint(skin, 'matt', 2), sides(10));
  const fall = long ? -0.03 : 0.1;
  const cap: Ring[] = [
    end(-0.035, neck + fall),
    [-0.034, neck + fall + 0.015, 0.05, 0.066],
    [-0.024, neck + 0.14, 0.072, 0.08],
    [-0.012, neck + 0.2, 0.088, 0.08],
    [-0.002, neck + 0.25, 0.07, 0.06],
    end(0, neck + 0.275),
  ];
  limb(s, cap, 0, paint(hair, 'matt', 2), sides(10));
  [-1, 1].forEach((side, i) => {
    const arm = side * ARM;
    limb(
      s,
      [
        end(0, shoulder + 0.05),
        [0, shoulder + 0.01, 0.064, 0.06],
        [0, elbow + 0.1, 0.047, 0.045],
        [0, elbow, 0.04, 0.038],
        end(0, elbow - 0.03),
      ],
      arm,
      paint(shirt, 'matt', 3 + i),
      sides(7),
    );
    limb(
      s,
      [
        end(0, elbow + 0.03),
        [0, elbow, 0.038, 0.036],
        [0, elbow - (elbow - wrist) * 0.55, 0.033, 0.031],
        [0, wrist, 0.026, 0.026],
        [0.005, wrist - 0.06, 0.036, 0.02],
        [0.01, wrist - 0.12, 0.03, 0.017],
        end(0.012, wrist - 0.17),
      ],
      arm,
      (ring) => paint(ring < sleeves * 3 ? shirt : skin, 'matt', 5 + i),
      sides(7),
    );
    const leg = side * LEG;
    limb(
      s,
      [
        end(0, hip + 0.03),
        [0, hip - 0.02, 0.085, 0.08],
        [0, (hip + knee) / 2, 0.075, 0.07],
        [0, knee, 0.056, 0.055],
        end(0, knee - 0.04),
      ],
      leg,
      paint(trousers, 'matt', 7 + i),
      sides(8),
    );
    limb(
      s,
      [
        end(0, knee + 0.04),
        [0, knee, 0.056, 0.054],
        [-0.012, knee - 0.14, 0.056, 0.052],
        [0, 0.1, 0.044, 0.042],
        [0, 0.07, 0.05, 0.043],
        end(0, 0.05),
      ],
      leg,
      paint(trousers, 'matt', 9 + i),
      sides(8),
    );
    // A shoe lies along the ground.
    limb(
      s,
      [
        end(-0.075, 0.045),
        [-0.065, 0.045, 0.045, 0.036],
        [0.04, 0.045, 0.042, 0.044],
        [0.13, 0.032, 0.028, 0.042],
        end(0.185, 0.026),
      ],
      leg,
      paint(shoes, 'matt', 9 + i),
      sides(7),
    );
  });
  return s.finish();
}

export const wearing = (clothes: Clothes): Model => ({
  make: () => person(clothes),
  reach: 1.1,
  rank: clothes.far ? 3 : 1,
});

export interface Posture {
  /** How far the hip is below its height in standing, in metres. */
  down: number;
  /** How far the trunk leans forward, and where the head looks: down, and to the left. */
  leans: number;
  nods: number;
  looks: number;
  /** For both arms, left and right: how far the upper arm is raised to the front, away from the body, and the elbow bent. */
  arms: [front: number, side: number, bend: number][];
  /** For both legs: how far the thigh is raised to the front, and the knee bent. */
  legs: [front: number, bend: number][];
}

/** All joints of somebody whose feet stand at the origin of `place`. */
export function pose(place: Matrix, { down, leans, nods, looks, arms, legs }: Posture): Matrix[] {
  const { knee, hip, waist, shoulder, neck, elbow } = BODY;
  const pelvis = [...place];
  for (let r = 0; r < 3; r++) pelvis[12 + r] -= place[4 + r] * down;
  const trunk = joint(pelvis, [0, waist, 0], -leans);
  const head = joint(trunk, [0, neck, 0], leans * 0.6 - nods, looks);
  const upper = arms.map(([front, side], i) =>
    joint(trunk, [0, shoulder, (i ? 1 : -1) * ARM], front, 0, (i ? -1 : 1) * side),
  );
  const lower = arms.map(([, , bend], i) => joint(upper[i], [0, elbow, (i ? 1 : -1) * ARM], bend));
  const thighs = legs.map(([front], i) => joint(pelvis, [0, hip, (i ? 1 : -1) * LEG], front));
  const shins = legs.map(([, bend], i) => joint(thighs[i], [0, knee, (i ? 1 : -1) * LEG], -bend));
  return [pelvis, trunk, head, ...upper, ...lower, ...thighs, ...shins];
}

/** Metres that somebody walks in one round of both legs. */
export const STRIDE = 1.42;

/** Walking: `phase` counts rounds, `far` is 1 for a whole step and 0 for standing. */
export function walking(phase: number, far: number): Posture {
  const turn = phase * Math.PI * 2;
  const leg = (after: number): [number, number] => {
    const a = turn + after;
    // The leg swings like a pendulum; its knee bends while it comes forward.
    const forward = Math.sin(a) * 0.44 + 0.04;
    const bend = 0.1 + 0.85 * Math.max(0, Math.cos(a + 0.35)) ** 1.6;
    return [(forward + bend * 0.18) * far, bend * far];
  };
  const arm = (after: number): [number, number, number] => [
    Math.sin(turn + after) * 0.4 * far,
    0.09,
    0.12 + 0.24 * far + 0.12 * Math.sin(turn + after) * far,
  ];
  return {
    down: (0.022 + 0.018 * Math.cos(turn * 2)) * far,
    leans: 0.05 * far,
    nods: 0.04,
    looks: 0,
    arms: [arm(Math.PI), arm(0)],
    legs: [leg(0), leg(Math.PI)],
  };
}

/** Turns one posture into another, or stays between them. */
export function change(a: Posture, b: Posture, t: number): Posture {
  const k = clamp(t);
  const go = <T>(from: T, to: T): T =>
    (Array.isArray(from)
      ? from.map((x, i) => go(x, (to as typeof from)[i]))
      : (from as number) + ((to as number) - (from as number)) * k) as T;
  return {
    down: go(a.down, b.down),
    leans: go(a.leans, b.leans),
    nods: go(a.nods, b.nods),
    looks: go(a.looks, b.looks),
    arms: go(a.arms, b.arms),
    legs: go(a.legs, b.legs),
  };
}

/** Somebody on a chair 0.46 m high at a table, with both arms on it. */
export const SITTING: Posture = {
  down: 0.4,
  leans: 0.15,
  nods: 0.12,
  looks: 0,
  arms: [
    [0.9, -0.2, 0.75],
    [0.88, -0.22, 0.78],
  ],
  legs: [
    [1.42, 1.38],
    [1.36, 1.2],
  ],
};
