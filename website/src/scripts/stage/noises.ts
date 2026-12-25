// How things sound: those that move in the day, and those that answer a finger.
import type { Noise } from './moments.ts';
import type { Part, Waves } from './waves.ts';

/** A note, as half tones from A4. All notes belong to one another (B minor). */
const hz = (steps: number) => 440 * 2 ** (steps / 12);
const [LOW_B, LOW_FIS, FIS, B, D] = [hz(-22), hz(-15), hz(-3), hz(2), hz(5)];
/** The four panels, and the letters in the windows. */
const PANELS = [hz(9), hz(14), hz(17), hz(21)];
const LETTERS = [2, 5, 9, 14, 17, 14, 17, 21].map(hz);

const WOOD: Part[] = [
  [1, 1, 1.1],
  [4, 0.16, 0.25],
];
const GLASS: Part[] = [
  [1, 1, 0.7],
  [2.76, 0.35, 0.35],
  [5.4, 0.12, 0.15],
];
const STRING: Part[] = [
  [1, 1, 1.4],
  [2, 0.5, 0.9],
  [3, 0.3, 0.6],
  [4, 0.15, 0.4],
];
const BELL: Part[] = [
  [1, 1, 2],
  [2, 0.12, 0.9],
];
const CLAY: Part[] = [
  [1, 1, 0.1],
  [2.7, 0.35, 0.05],
];

/** When the feet of a chair slip over the tiles, out and back again: see tricks/things.ts. */
const SLIPS = [0.07, 0.16, 0.26, 0.38, 1.38, 1.52, 1.67, 1.84];
/** When a pot knocks on the floor, quicker and quicker. */
const KNOCKS = [0.15, 0.52, 0.84, 1.12, 1.37, 1.6, 1.82];
/** When the motor of a dish runs, and for how long. */
const TURNS = [
  [0, 0.95],
  [1.4, 1.2],
  [3.1, 0.6],
];
/** When the tube of a letter tries to light up. */
const TRIES = [0, 0.13, 0.34, 0.66, 1.12];

/** `step` says which one of its kind it is, and `loud` how much of it there is, up to 1. */
export const NOISES: Record<Noise, (waves: Waves, step: number, loud: number) => void> = {
  dot: (w) => w.tone(FIS, 0.09, WOOD),
  /** Far away a heavy switch falls, and everything in the house that was humming runs down. */
  cut: (w, step) => {
    w.tone(LOW_B, 0.12, [[1, 1, 0.25]]);
    w.hit(700, 0.12, 0.05);
    if (step)
      w.tone(
        [196, 50],
        0.05,
        [
          [1, 1, 0.9],
          [2, 0.5, 0.6],
          [3, 0.25, 0.4],
        ],
        { type: 'triangle', rise: 0.02 },
      );
  },
  battery: (w) => {
    w.hit(2400, 0.22, 0.03);
    w.hit(900, 0.12, 0.04, { late: 0.02 });
    w.tone(
      [98, 147],
      0.03,
      [
        [1, 1, 0.8],
        [2, 0.6, 0.6],
        [4, 0.2, 0.4],
      ],
      { late: 0.05, rise: 0.35 },
    );
  },
  glass: (w, step) => w.tone(PANELS[step % PANELS.length], 0.05, GLASS, { side: step * 0.3 - 0.45 }),
  /** Cables rub against each other and against the wall while they are pulled straight, tighter and tighter. */
  pull: (w, step) => {
    const side = step % 2 ? 0.45 : -0.45;
    w.hit(850 + step * 95, 0.2, 0.13, { side, rise: 0.06 });
    w.hit(2600 + step * 120, 0.08, 0.05, { side, late: 0.05 });
    w.tone(
      [128 + step * 13, 146 + step * 16],
      0.1,
      [
        [1, 1, 0.13],
        [2.02, 0.6, 0.1],
      ],
      {
        side,
        late: 0.03,
        rise: 0.05,
        type: 'sawtooth',
        through: [640 + step * 45, 3],
      },
    );
  },
  cable: (w) => {
    w.tone(LOW_FIS, 0.06, STRING);
    w.hit(1500, 0.1, 0.04);
  },
  /** The lever goes over, and the contacts close. */
  lever: (w, step, loud) => {
    w.hit(1500, 0.16 * loud, 0.03);
    w.hit(step ? 3200 : 2100, 0.14 * loud, 0.02, { late: 0.022 });
    w.tone(LOW_B * (step ? 1.5 : 1.2), 0.08 * loud, [[1, 1, 0.12]], { late: 0.022 });
  },
  lamp: (w) => w.tone(B, 0.04, WOOD),
  ring: (w, step, loud) => w.tone(step ? D : B * 2, 0.045 * loud, BELL, { rise: 0.04 }),
  key: (w, step) => {
    w.hit(2600, 0.14, 0.02);
    w.tone(LETTERS[step % LETTERS.length], 0.032, WOOD, { side: (step % LETTERS.length) * 0.14 - 0.5 });
  },
  chair: (w, _, loud) => {
    // A small way takes less time.
    const pace = Math.sqrt(loud);
    SLIPS.forEach((at, i) => {
      const late = at * pace;
      w.hit(1250 - (i % 4) * 90, 0.13 * loud, 0.08, { late, rise: 0.02 });
      w.tone(
        [236 - i * 5, 205 - i * 5],
        0.075 * loud,
        [
          [1, 1, 0.09],
          [2.4, 0.5, 0.06],
        ],
        {
          late,
          rise: 0.015,
          type: 'sawtooth',
          through: [980, 2],
        },
      );
    });
    w.tone(174, 0.08 * loud, CLAY, { late: 2.02 * pace });
    w.hit(520, 0.1 * loud, 0.04, { late: 2.02 * pace });
  },
  pot: (w, _, loud) => {
    KNOCKS.forEach((at, i) => {
      const late = at * Math.sqrt(loud);
      const gain = loud * Math.exp(-0.9 * at);
      w.tone(322 + i * 7, 0.065 * gain, CLAY, { late, side: i % 2 ? 0.2 : -0.2 });
      w.hit(1900, 0.035 * gain, 0.025, { late });
    });
  },
  dish: (w, _, loud) => {
    TURNS.forEach(([at, long], i) => {
      const [late, rise] = [at, long].map((v) => v * Math.sqrt(loud));
      w.tone(
        i % 2 ? [96, 118] : [118, 98],
        0.06 * loud,
        [
          [1, 1, 0.12],
          [2, 0.6, 0.12],
          [3, 0.4, 0.1],
        ],
        {
          late,
          rise,
          type: 'sawtooth',
          through: [520, 1.4],
        },
      );
      w.hit(1700, 0.05 * loud, 0.02, { late: late + rise });
    });
  },
  /** Rubber: on the floor, and brighter against a wall. */
  ball: (w, step, loud) => {
    w.tone(step ? [260, 170] : [205, 118], 0.26 * loud, [[1, 1, 0.13]]);
    w.hit(step ? 1100 : 760, 0.13 * loud, 0.025);
  },
  /** Two chirps, and the locks jump up. Once more, and one chirp locks it. */
  car: (w, step, loud) => {
    for (const late of step ? [0.15] : [0.15, 0.65]) {
      w.tone(
        1174.66,
        0.05 * loud,
        [
          [1, 1, 0.13],
          [2, 0.3, 0.09],
        ],
        { late, rise: 0.008 },
      );
      w.hit(300, 0.2 * loud, 0.05, { late: late + 0.03 });
    }
  },
  tube: (w, _, loud) => {
    for (const late of loud < 1 ? TRIES.slice(-1).map(() => 0) : TRIES) {
      w.hit(4200, 0.08 * loud, 0.015, { late });
      w.tone(200, 0.08 * loud, [[1, 1, 0.12]], { late, type: 'sawtooth', through: [2400, 1.5] });
    }
  },
  /** A finger on clean glass, and the light that runs over the row. */
  panel: (w, step, loud) => {
    w.hit(3400, 0.05 * loud, 0.12, { rise: 0.04 });
    w.tone(PANELS[step % PANELS.length], 0.045 * loud, GLASS, { late: 0.03 });
    if (loud === 1) w.tone(PANELS[(step + 2) % PANELS.length], 0.022, GLASS, { late: 0.16 });
  },
  window: (w, step, loud) => {
    w.hit(2300, 0.15 * loud, 0.02);
    w.tone(LETTERS[step % LETTERS.length], 0.042 * loud, WOOD, { late: 0.01 });
  },
};
