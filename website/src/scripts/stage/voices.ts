// Who sings, barks and clucks around the house. `near` is 1 beside the ear and almost 0 far away.
import type { Voice } from '../../world/render/bodies.ts';
import type { Waves } from './waves.ts';

type Call = (waves: Waves, near: number, side: number) => void;

const some = (from: number, to: number) => from + Math.random() * (to - from);

/** Sparrows quarrel in the trees. */
export const sparrow: Call = (w, near, side) => {
  const [count, pitch] = [Math.floor(some(2, 6)), some(3000, 3900)];
  for (let i = 0; i < count; i++)
    w.tone([pitch * some(1, 1.25), pitch * some(0.75, 0.95)], 0.045 * near, [[1, 1, 0.06]], {
      side,
      late: i * some(0.1, 0.15),
      rise: 0.012,
    });
};

/** The bulbul of every garden in the north whistles a few round notes. */
export const bulbul: Call = (w, near, side) => {
  let late = 0;
  for (const [from, to, long] of [
    [1750, 2050, 0.1],
    [2300, 1900, 0.12],
    [1900, 2450, 0.1],
    [2250, 1650, 0.2],
  ]) {
    w.tone(
      [from, to],
      0.05 * near,
      [
        [1, 1, long],
        [2, 0.12, long],
      ],
      { side, late, rise: 0.02, isFar: true },
    );
    late += long + some(0.05, 0.09);
  }
};

/** A dove on a roof: three soft notes, and the middle one is the longest. */
export const dove: Call = (w, near, side) => {
  for (const [late, pitch, long] of [
    [0, 480, 0.16],
    [0.24, 545, 0.42],
    [0.82, 470, 0.22],
  ])
    w.tone(
      [pitch, pitch * 0.94],
      0.06 * near,
      [
        [1, 1, long],
        [2, 0.15, long],
      ],
      { side, late, rise: 0.06, isFar: true },
    );
};

/** It rubs its wings three times and rests. */
export const cricket: Call = (w, near, side) => {
  const pitch = side < 0 ? 4300 : 4720;
  for (let i = 0; i < 3; i++) w.tone(pitch, 0.018 * near, [[1, 1, 0.035]], { side, late: i * 0.045 });
};

/** The small owl of the Mediterranean says one note, all night long. */
export const owl: Call = (w, near, side) =>
  w.tone(
    [1290, 1210],
    0.03 * near,
    [
      [1, 1, 0.24],
      [2, 0.08, 0.15],
    ],
    { side, rise: 0.05, isFar: true },
  );

/** What the bodies of the scene say, so many seconds after one another and up to as many more. */
export const VOICES: Partial<Record<Voice, { pause: number; more: number; call: Call }>> = {
  hen: {
    pause: 0.9,
    more: 2.6,
    call: (w, near, side) => {
      const count = Math.floor(some(2, 6));
      let late = 0;
      for (let i = 0; i < count; i++) {
        // The last one of a row is sometimes long and rises.
        const isLast = i === count - 1 && count > 3;
        const pitch = some(430, 520) * (isLast ? 1.25 : 1);
        w.tone([pitch, pitch * (isLast ? 1.35 : 0.72)], 0.18 * near, [[1, 1, isLast ? 0.2 : 0.055]], {
          side,
          late,
          rise: 0.01,
          type: 'sawtooth',
          through: [isLast ? 1500 : 1150, 2.2],
        });
        late += some(0.14, 0.26);
      }
    },
  },
  dog: {
    pause: 4,
    more: 8,
    call: (w, near, side) => {
      let late = 0;
      for (let i = 0; i < some(1, 3); i++) {
        w.tone(
          [some(470, 540), 260],
          0.13 * near,
          [
            [1, 1, 0.12],
            [1.5, 0.4, 0.1],
          ],
          {
            side,
            late,
            rise: 0.018,
            type: 'sawtooth',
            through: [760, 1.3],
            isFar: true,
          },
        );
        w.hit(1300, 0.055 * near, 0.08, { side, late, rise: 0.012, isFar: true });
        late += some(0.26, 0.42);
      }
    },
  },
  /** The flock passes with many wings. */
  pigeon: {
    pause: 0.75,
    more: 0.7,
    call: (w, near, side) => {
      for (let i = 0; i < 9; i++)
        w.hit(some(700, 1500), 0.22 * near * Math.sin(((i + 1) / 10) * Math.PI), 0.045, {
          side: side + some(-0.2, 0.2),
          late: i * some(0.08, 0.1),
          rise: 0.015,
        });
    },
  },
};
