// A line of washing. Every piece hangs from the line and bends once in the middle, so the wind can lift its lower half.
import type { Matrix, Vec } from '../math.ts';
import { mix, smooth } from '../math.ts';
import { paint, type Model } from '../render/bodies.ts';
import { Shapes } from '../render/shapes.ts';
import { joint } from './figure.ts';

/** From the hook in the wall to the top of the pole, along the x axis, and how far it sags in the middle. */
const [LONG, SAG] = [5.1, 0.16];
const HIGH = 2.25;

interface Piece {
  /** Its middle on the line, its width and its height in metres. */
  at: number;
  wide: number;
  tall: number;
  colour: string;
  /** Half of its width at a height, from 0 at the line to 1 at the hem, as a share of `wide`: a sheet is straight. */
  cut?: 'shirt' | 'trousers';
}

const PIECES: Piece[] = [
  { at: 1.05, wide: 1.2, tall: 1.1, colour: '#dcd8cd' },
  { at: 1.95, wide: 0.5, tall: 0.62, colour: '#8fa3ad', cut: 'shirt' },
  { at: 2.55, wide: 0.42, tall: 0.92, colour: '#4a5661', cut: 'trousers' },
  { at: 3.12, wide: 0.46, tall: 0.66, colour: '#b4573f', cut: 'shirt' },
  { at: 3.72, wide: 0.5, tall: 0.85, colour: '#d9cdb4' },
  { at: 4.42, wide: 0.66, tall: 1.05, colour: '#dfdbd0' },
];

const droop = (x: number) => HIGH - SAG * 4 * (x / LONG) * (1 - x / LONG);

function washing() {
  const s = new Shapes();
  const [steel, cord] = [paint('#8a8d8c', 'gloss', 0, 0.4), paint('#4b4a46')];
  s.tube([LONG, -0.4, 0], [LONG, HIGH + 0.05, 0], 0.035, 6, steel);
  s.tube([LONG, HIGH, -0.3], [LONG, HIGH, 0.3], 0.02, 5, steel);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / 8) * LONG);
    s.tube([a, droop(a), 0], [b, droop(b), 0], 0.008, 4, cord);
  }
  PIECES.forEach(({ at, wide, tall, colour, cut }, i) => {
    /** One of the two halves of it, in strips from line to hem. */
    const cloth = (half: 0 | 1, from: number, to: number, left: number, right: number) => {
      const corner = (x: number, v: number): Vec => [at + x * wide, droop(at) - v * tall, 0];
      s.polygon(
        [corner(left, to), corner(right, to), corner(right, from), corner(left, from)],
        paint(colour, 'matt', 1 + i * 2 + half, 0.55),
      );
    };
    if (cut === 'trousers') {
      cloth(0, 0, 0.3, -0.5, 0.5);
      for (const side of [-1, 1]) {
        const [a, b] = side < 0 ? [-0.5, -0.04] : [0.04, 0.5];
        cloth(0, 0.3, 0.5, a, b);
        cloth(1, 0.5, 1, a, b);
      }
      return;
    }
    if (cut === 'shirt')
      for (const side of [-1, 1]) cloth(0, 0.02, 0.32, side < 0 ? -0.85 : 0.5, side < 0 ? -0.5 : 0.85);
    cloth(0, 0, 0.5, -0.5, 0.5);
    cloth(1, 0.5, 1, -0.5, 0.5);
  });
  return s.finish();
}

export const WASHING: Model = { make: washing, reach: 6, rank: 2, voice: 'cloth' };

/** All joints of a line that begins at `place`. `lifts` says how far the wind lifts a piece at a second, in radians. */
export function hanging(place: Matrix, lifts: (at: number, second: number) => number, time: number): Matrix[] {
  return [
    place,
    ...PIECES.flatMap(({ at, tall }, i) => {
      // Light pieces answer at once and flutter, heavy ones swing.
      const quick = mix(3.6, 2.1, smooth(0.6, 1.2, tall));
      const lift = lifts(at, time);
      const upper = lift + (0.03 + 0.16 * lift) * Math.sin(time * quick + i * 1.9);
      const lower = 0.45 * lift + (0.04 + 0.3 * lift) * Math.sin(time * quick * 1.3 + i * 2.7 - 0.9);
      const high = droop(at);
      const top = joint(place, [at, high, 0], 0, 0, upper);
      return [top, joint(top, [at, high - tall / 2, 0], 0, 0, lower)];
    }),
  ];
}
