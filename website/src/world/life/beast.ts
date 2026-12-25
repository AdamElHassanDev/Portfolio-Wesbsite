// Cats and dogs: a body in two halves, a head, four legs and a tail. A stance is a list of numbers, so that one can turn
// into another; what they do with it stands in the story.
import { TAU, clamp, lerp, type Matrix, type Vec } from '../math.ts';
import { paint, type Model, type Voice } from '../render/bodies.ts';
import { Shapes } from '../render/shapes.ts';
import { joint, limb, type Ring } from './figure.ts';

/**
 * Heights of hip and shoulder, then for each foot how far it stands in front of its joint and how high it is lifted
 * (left and right in front, left and right behind), all in lengths of a leg. Then angles: how far the head is raised and
 * turned to the left, how far the tail is raised, curled and swung to the left.
 */
export type Stance = number[];

export const STAND: Stance = [0.93, 0.95, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
export const LIE: Stance = [0.36, 0.42, 0.88, 0, 0.78, 0, 0.12, 0, 0.12, 0, 0, 0, -0.1, 0, 0.9];
export const SLEEP: Stance = [0.34, 0.34, 0.9, 0, 0.78, 0, 0.12, 0, 0.12, 0, -0.75, 0.5, -0.1, 0, 1];
export const STRETCH: Stance = [1.06, 0.42, 0.95, 0, 0.85, 0, -0.15, 0, -0.2, 0, 0.5, 0, 1.2, 0.35, 0];
export const CROUCH: Stance = [0.6, 0.55, 0.3, 0, 0.25, 0, 0.3, 0, 0.3, 0, -0.1, 0, -0.2, 0, 0];
export const LEAP: Stance = [0.95, 0.95, 0.75, 0.25, 0.65, 0.3, -0.75, 0.15, -0.7, 0.2, -0.15, 0, 0.7, -0.2, 0];

interface Breed {
  /** From hip to shoulder, length of a leg, and distance between left and right feet, in metres. */
  long: number;
  leg: number;
  wide: number;
  /** Rings from the tail to the chest, seen from the hip; from the neck to the nose, seen from the shoulder. */
  body: Ring[];
  head: Ring[];
  /** Length and thickness of the tail. */
  tail: [number, number];
  /** Where the ears stand, seen from the shoulder, and how long they are. */
  ears: [x: number, y: number, z: number, long: number];
  voice?: Voice;
  /** Colours of the coat, of its stripes or spots, and of paws and belly. */
  coat: string;
  marks: string;
  light: string;
}

const LEGS = [
  [1, -1],
  [1, 1],
  [0, -1],
  [0, 1],
];
/** The upper part of a leg, as a share of it. */
const THIGH = 0.5;

function shape({ long, leg, wide, body, head, tail, ears, coat, marks, light }: Breed) {
  const s = new Shapes();
  const half = body.findIndex(([x]) => x > long / 2);
  /** Both halves show the same stripes where they overlap; `first` is the ring with which a half begins. */
  const fur = (joint: number, first: number) => (ring: number, up: number) =>
    paint(up < -0.6 ? light : (first + ring) % 2 && up > -0.2 ? marks : coat, 'matt', joint);
  const at = (rings: Ring[], x: number, y: number) => rings.map(([a, b, ...r]): Ring => [a + x, b + y, ...r]);
  limb(s, at(body.slice(0, half + 2), 0, leg), 0, fur(0, 0));
  limb(s, at(body.slice(half - 1), 0, leg), 0, fur(1, half - 1));
  limb(s, at(head, long, leg), 0, (ring, up) => paint(ring > head.length - 4 && up < 0.3 ? light : coat, 'matt', 2));
  for (const side of [-1, 1]) {
    const [x, y, z, tall] = [ears[0] + long, ears[1] + leg, ears[2] * side, ears[3]];
    const foot = [0, 1, 2].map((k): Vec => {
      const a = (k / 3) * TAU;
      return [x + tall * 0.34 * Math.cos(a), y, z + tall * 0.42 * Math.sin(a)];
    });
    const tip: Vec = [x - tall * 0.1, y + tall, z + side * tall * 0.15];
    foot.forEach((corner, k) => s.polygon([foot[(k + 1) % 3], corner, tip], paint(k ? coat : marks, 'matt', 2, 0.3)));
  }
  LEGS.forEach(([front, side], i) => {
    const [x, thick] = [front * long, leg * (front ? 0.09 : 0.11)];
    const knee = leg * (1 - THIGH);
    const thigh: Ring[] = [
      [x, leg * 1.12, 0.001, 0.001],
      [x, leg * 1.02, thick * 1.9, thick * 1.1],
      [x, leg * 0.78, thick * 1.5, thick],
      [x, knee, thick, thick * 0.85],
      [x, knee - thick, 0.001, 0.001],
    ];
    const shin: Ring[] = [
      [x, knee + thick * 0.8, 0.001, 0.001],
      [x, knee, thick, thick * 0.8],
      [x, leg * 0.12, thick * 0.72, thick * 0.7],
      [x + thick * 0.5, leg * 0.04, thick * 1.3, thick * 0.95],
      [x + thick * 0.5, 0, 0.001, 0.001],
    ];
    limb(s, thigh, (side * wide) / 2, paint(coat, 'matt', 3 + i), 6);
    limb(s, shin, (side * wide) / 2, (ring) => paint(ring > 1 ? light : coat, 'matt', 7 + i), 6);
  });
  const [length, thick] = tail;
  for (let k = 0; k < 3; k++) {
    const x = (u: number) => body[0][0] - (length * (k + u)) / 3;
    const y = leg + body[0][1];
    const rings: Ring[] = [
      [x(0) + thick, y, 0.001, 0.001],
      [x(0), y, thick, thick],
      [x(1), y, thick * 0.95, thick * 0.95],
      [x(1) - thick * 0.9, y, 0.001, 0.001],
    ];
    limb(s, rings, 0, paint(k % 2 ? marks : coat, 'matt', 11 + k), 6);
  }
  return s.finish();
}

/** Angles of a leg whose foot stands at (x, y), seen from its joint. Its knee looks backwards. */
function reach(x: number, y: number, long: number) {
  const [a, b] = [long * THIGH, long * (1 - THIGH)];
  const far = clamp(Math.hypot(x, y), Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const upper = Math.acos((a * a + far * far - b * b) / (2 * a * far));
  const lower = Math.acos((b * b + far * far - a * a) / (2 * b * far));
  const down = Math.atan2(x, -y);
  return [down - upper, upper + lower];
}

/** When each foot sets off in a round (left and right in front, left and right behind), how long it stands, and how far it goes in lengths of a leg. */
interface Gait {
  after: number[];
  stands: number;
  long: number;
}

/** One foot after the other, first both on one side. */
const WALK: Gait = { after: [0.25, 0.75, 0, 0.5], stands: 0.62, long: 2.1 };
/** Two feet at a time, those that stand across from each other. */
export const TROT: Gait = { after: [0, 0.5, 0.5, 0], stands: 0.48, long: 2.6 };

class Beast {
  readonly model: Model;
  private readonly breed: Breed;

  constructor(breed: Breed) {
    const { long, leg, tail, voice } = breed;
    this.breed = breed;
    this.model = { make: () => shape(breed), reach: long + leg + tail[0], rank: 2, voice };
  }

  /** The same stance after so many metres. `far` is the length of a step: 1 on the way, 0 when it stands. */
  walk(stance: Stance, metres: number, far: number, { after, stands, long }: Gait = WALK): Stance {
    const out = [...stance];
    const phase = metres / (this.breed.leg * long);
    after.forEach((from, i) => {
      const u = (((phase - from) % 1) + 1) % 1;
      const swings = (u - stands) / (1 - stands);
      const x = u < stands ? 0.5 - u / stands : (1 - Math.cos(swings * Math.PI)) / 2 - 0.5;
      out[2 + i * 2] += x * far * long * stands;
      out[3 + i * 2] += u < stands ? 0 : Math.sin(swings * Math.PI) * 0.2 * far;
    });
    out[0] += Math.sin(phase * TAU * 2) * 0.018 * far;
    out[1] += Math.sin(phase * TAU * 2 + 1.6) * 0.018 * far;
    out[10] += Math.sin(phase * TAU * 2 + 0.6) * 0.05 * far;
    return out;
  }

  /** Every joint, for an animal whose middle stands at the origin of `place` and that looks along its x axis. */
  pose(place: Matrix, stance: Stance): Matrix[] {
    const { long, leg } = this.breed;
    const [hip, shoulder, ...rest] = stance;
    const [head, turn, lift, curl, swing] = rest.slice(8);
    const pitch = Math.asin(clamp(((shoulder - hip) * leg) / long, -0.95, 0.95));
    const back = [...place];
    // The hip hangs over the ground, half of the body behind the middle.
    const [px, py] = [(-long * Math.cos(pitch)) / 2, (hip - 1) * leg];
    for (let r = 0; r < 3; r++) back[12 + r] += place[r] * px + place[4 + r] * py;
    const rump = joint(back, [0, leg, 0], pitch);
    const chest = joint(rump, [long / 2, leg, 0], 0, turn * 0.2);
    const feet = LEGS.map(([front], i) => {
      const [x, y] = [rest[i * 2] * leg, rest[i * 2 + 1] * leg];
      const [upper, lower] = reach(x, y - (front ? shoulder : hip) * leg, leg);
      return { front, upper: upper - pitch, lower };
    });
    const thighs = feet.map(({ front, upper }) => joint(front ? chest : rump, [front * long, leg, 0], upper));
    const shins = feet.map(({ front, lower }, i) => joint(thighs[i], [front * long, leg * (1 - THIGH), 0], lower));
    const [end, height]: Vec = this.breed.body[0];
    const root = joint(rump, [end, leg + height, 0], -lift - pitch, swing);
    const part = this.breed.tail[0] / 3;
    const middle = joint(root, [end - part, leg + height, 0], -curl, swing);
    const tip = joint(middle, [end - part * 2, leg + height, 0], -curl * 1.3, swing);
    const neck = joint(chest, [long, leg, 0], head - pitch * 0.8, turn);
    return [rump, chest, neck, ...thighs, ...shins, root, middle, tip];
  }
}

export const between = (a: Stance, b: Stance, t: number): Stance => lerp(a, b, clamp(t));

/** A tabby cat with white paws. */
export const CAT = new Beast({
  long: 0.24,
  leg: 0.2,
  wide: 0.09,
  body: [
    [-0.075, 0.03, 0.012, 0.012],
    [-0.06, 0.02, 0.05, 0.04],
    [0, 0.005, 0.075, 0.06],
    [0.07, 0, 0.07, 0.062],
    [0.13, 0, 0.068, 0.06],
    [0.19, 0.005, 0.07, 0.058],
    [0.25, 0.012, 0.066, 0.052],
    [0.3, 0.02, 0.04, 0.035],
    [0.315, 0.022, 0.001, 0.001],
  ],
  head: [
    [-0.01, 0, 0.034, 0.034],
    [0.02, 0.035, 0.04, 0.036],
    [0.045, 0.068, 0.045, 0.046],
    [0.078, 0.08, 0.05, 0.053],
    [0.106, 0.076, 0.042, 0.045],
    [0.124, 0.068, 0.025, 0.028],
    [0.132, 0.066, 0.001, 0.001],
  ],
  tail: [0.3, 0.013],
  ears: [0.066, 0.118, 0.032, 0.046],
  coat: '#ab835c',
  marks: '#80593b',
  light: '#e9e2d8',
});

/** A village dog with short sandy hair. */
export const DOG = new Beast({
  voice: 'dog',
  long: 0.44,
  leg: 0.36,
  wide: 0.15,
  body: [
    [-0.13, 0.05, 0.02, 0.02],
    [-0.1, 0.035, 0.085, 0.07],
    [0, 0.01, 0.12, 0.095],
    [0.12, 0.01, 0.1, 0.085],
    [0.25, 0, 0.115, 0.095],
    [0.36, -0.01, 0.14, 0.105],
    [0.47, 0, 0.13, 0.095],
    [0.55, 0.03, 0.08, 0.06],
    [0.575, 0.04, 0.001, 0.001],
  ],
  head: [
    [0, 0, 0.075, 0.065],
    [0.07, 0.08, 0.064, 0.056],
    [0.12, 0.14, 0.068, 0.062],
    [0.18, 0.16, 0.066, 0.064],
    [0.23, 0.145, 0.05, 0.046],
    [0.285, 0.125, 0.037, 0.034],
    [0.325, 0.12, 0.027, 0.026],
    [0.335, 0.118, 0.001, 0.001],
  ],
  tail: [0.3, 0.02],
  ears: [0.14, 0.21, 0.05, 0.075],
  coat: '#b08a5c',
  marks: '#a57d50',
  light: '#e6d8c0',
});
