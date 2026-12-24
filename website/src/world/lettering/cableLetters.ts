// The letters the cables write, laid as an electrician would lay them: three lines side by side, straight runs, round
// bends, the same gap everywhere. Where two strokes meet, one stops a gap before the other or passes over it.

export type Flat = [x: number, y: number];
/** x, y and the radius of the bend. One unit is the height of a small letter. */
export type Corner = [x: number, y: number, bend?: number];

export interface Stroke {
  corners: Corner[];
  /** Places where it passes over a stroke that already lies on the wall. */
  over?: Flat[];
}

export interface Lettering {
  strokes: Stroke[];
  /** Middles of the dots: the places of lamps. */
  dots: Flat[];
  /** Edges of what can be seen, from the writing line. */
  width: number;
  top: number;
  bottom: number;
}

interface Glyph {
  /** Edges of what can be seen of the letter. */
  from: number;
  to: number;
  strokes: Stroke[];
  dots?: Flat[];
}

/** From the middle of one cable to the next, and from the middle of a cable to its edge. */
export const LANE = 0.118;
export const HALF = 0.045;
/** From the middle line of a stroke to its edge, and to the end of a stroke that meets it. */
const EDGE = LANE + HALF;
const MEET = 2 * LANE;
/** Space between two letters. */
const GAP = 0.17;

const E: Stroke = {
  corners: [
    [0.95, 1.3],
    [0, 1.3, 0.32],
    [0, 0, 0.32],
    [0.95, 0],
  ],
  over: [[0, 0.65]],
};
const SMALL_E: Corner[] = [
  [MEET, 0.5],
  [1.08, 0.5, 0.25],
  [1.08, 1, 0.25],
  [0, 1, 0.5],
  [0, 0, 0.5],
  [1.02, 0],
];

/** The middle bar of the E is the line that comes from the roof. */
export const BAR: Flat = [0.8, 0.65];

const LETTERS: Record<string, Glyph> = {
  E: { from: -EDGE, to: 0.95 + HALF, strokes: [E] },
  É: {
    from: -EDGE,
    to: 0.95 + HALF,
    strokes: [
      {
        corners: [
          [0.3, 1.71],
          [0.76, 1.97],
        ],
      },
      E,
    ],
  },
  // Taller than the E and with a short foot, or it would read as a capital at the end of the word.
  l: {
    from: -EDGE,
    to: 0.4 + HALF,
    strokes: [
      {
        corners: [
          [0, 1.4 + LANE],
          [0, 0, 0.3],
          [0.4, 0],
        ],
      },
    ],
  },
  e: { from: -EDGE, to: 1.08 + EDGE, strokes: [{ corners: SMALL_E }] },
  é: {
    from: -EDGE,
    to: 1.08 + EDGE,
    strokes: [
      {
        corners: [
          [0.34, 1.41],
          [0.8, 1.67],
        ],
      },
      { corners: SMALL_E },
    ],
  },
  c: {
    from: -EDGE,
    to: 0.92 + HALF,
    strokes: [
      {
        corners: [
          [0.92, 1],
          [0, 1, 0.5],
          [0, 0, 0.5],
          [0.92, 0],
        ],
      },
    ],
  },
  t: {
    from: -0.04 - HALF,
    to: 0.78 + HALF,
    strokes: [
      {
        corners: [
          [0.28, 1.3 + LANE],
          [0.28, 0, 0.3],
          [0.78, 0],
        ],
      },
      {
        corners: [
          [-0.04, 1],
          [0.74, 1],
        ],
        over: [[0.28, 1]],
      },
    ],
  },
  r: {
    from: -EDGE,
    to: 0.62 + HALF,
    strokes: [
      {
        corners: [
          [0, -LANE],
          [0, 1, 0.38],
          [0.62, 1],
        ],
      },
    ],
  },
  i: {
    from: -EDGE,
    to: EDGE,
    strokes: [
      {
        corners: [
          [0, 1 + LANE],
          [0, -LANE],
        ],
      },
    ],
    dots: [[0, 1.43]],
  },
  a: {
    from: -EDGE,
    to: 1 + EDGE,
    strokes: [
      {
        corners: [
          [0.06, 1],
          [1, 1, 0.4],
          [1, -LANE],
        ],
      },
      {
        corners: [
          [1 - MEET, 0.55],
          [0, 0.55, 0.275],
          [0, 0, 0.275],
          [1 - MEET, 0],
        ],
      },
    ],
  },
};

/**
 * كهرباء, written from the right: kaf from its arm round to the writing line and on to reh, the two eyes of heh woven
 * through that line, beh with its alef, and hamza. Nothing touches the kaf from the right, or it would look joined.
 */
const KAHRABA: Glyph = {
  from: -HALF,
  to: 7.1 + EDGE,
  strokes: [
    {
      corners: [
        [6.8, 1.64],
        [5.5, 0.82, 0.26],
        [7.1, 0.82, 0.41],
        [7.1, 0, 0.41],
        [3.46, 0, 0.5],
        [3.02, -0.5],
      ],
      over: [[4.98, 0]],
    },
    {
      corners: [
        [4.98, -0.02],
        [4.98, 1, 0.5],
        [3.98, 1, 0.5],
        [3.98, -0.5, 0.46],
        [4.98, -0.5, 0.46],
        [4.98, 0.02],
      ],
      over: [[3.98, 0]],
    },
    {
      corners: [
        [2.74, 0.95],
        [2.74, 0, 0.36],
        [1.64, 0, 0.36],
        [1.64, 1.72],
      ],
    },
    {
      corners: [
        [0.88, 1.07],
        [0.14, 1.07, 0.295],
        [0.14, 0.48, 0.295],
        [0.88, 0.48],
      ],
    },
    {
      corners: [
        [0.94, 0],
        [0, 0],
      ],
    },
  ],
  dots: [[2.19, -0.44]],
};

const shifted = ({ corners, over }: Stroke, by: number): Stroke => ({
  corners: corners.map(([x, y, bend]) => [x + by, y, bend]),
  over: over?.map(([x, y]) => [x + by, y]),
});

/** A word, standing on its writing line and starting at x = 0. */
export function letter(text: string): Lettering {
  const glyphs = text === 'كهرباء' ? [KAHRABA] : [...text].map((c) => LETTERS[c]);
  const strokes: Stroke[] = [];
  const dots: Flat[] = [];
  let x = 0;
  for (const glyph of glyphs) {
    const by = x - glyph.from;
    strokes.push(...glyph.strokes.map((s) => shifted(s, by)));
    dots.push(...(glyph.dots ?? []).map(([a, b]): Flat => [a + by, b]));
    x += glyph.to - glyph.from + GAP;
  }
  const ys = strokes.flatMap((s) => s.corners.map((c) => c[1]));
  return { strokes, dots, width: x - GAP, top: Math.max(...ys) + EDGE, bottom: Math.min(...ys) - EDGE };
}
