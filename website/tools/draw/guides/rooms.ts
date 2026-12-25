// The plan of a flat as there are many here: the living room with its balcony, the kitchen near the entrance, and behind
// them the bathroom and two bedrooms. Metres on the plan: x to the right, y down.
import type { Vec } from '../../../src/world/math.ts';
import { Model, rounded, type Point } from '../model.ts';
import { rectangle } from '../services/gear.ts';
import type { Section } from '../services/section.ts';

/** From the rail of the balcony to the last bedroom, and from the street to the stairs. */
const [LEFT, RIGHT] = [-0.25, 12.3];
export const DEEP = 8.2;

const STRONG = { weight: 'outline', rank: 3 } as const;
const FINE = { weight: 'detail', rank: 3 } as const;

type Box = [x0: number, y0: number, x1: number, y1: number];

/** The outer walls, then those between the rooms. They end at doors and windows. */
const WALLS: Box[] = [
  [1.2, 0, 2.5, 0.2],
  [4.1, 0, 6.3, 0.2],
  [7.7, 0, 12.3, 0.2],
  [12.1, 0, 12.3, 0.9],
  [12.1, 2.3, 12.3, 5.9],
  [12.1, 7.3, 12.3, 8.2],
  [1.2, 8, 5.85, 8.2],
  [6.85, 8, 12.3, 8.2],
  [1.2, 0, 1.4, 2.3],
  [1.2, 5.9, 1.4, 8.2],

  [5.44, 0.2, 5.56, 3.62],
  [5.44, 5.2, 5.56, 8],
  [5.44, 3.5, 7.5, 3.62],
  [8.35, 3.5, 9, 3.62],
  [9.85, 3.5, 12.1, 3.62],
  [8.6, 0.2, 8.72, 3.5],
  [7.2, 4.7, 8.3, 4.82],
  [9.05, 4.7, 9.9, 4.82],
  [10.7, 4.7, 12.1, 4.82],
  [7.2, 4.7, 7.32, 8],
  [9.4, 4.7, 9.52, 8],
];
const WINDOWS: Box[] = [
  [2.5, 0, 4.1, 0.2],
  [6.3, 0, 7.7, 0.2],
  [12.1, 0.9, 12.3, 2.3],
  [12.1, 5.9, 12.3, 7.3],
];
/** The hinge, where the open door ends, and where the closed one does. */
const DOORS: [hinge: Point, open: Point, closed: Point][] = [
  [
    [6.85, 8],
    [6.85, 7],
    [5.85, 8],
  ],
  [
    [8.35, 3.5],
    [8.35, 2.65],
    [7.5, 3.5],
  ],
  [
    [9.85, 3.5],
    [9.85, 2.65],
    [9, 3.5],
  ],
  [
    [8.3, 4.7],
    [8.3, 3.95],
    [9.05, 4.7],
  ],
  [
    [10.7, 4.82],
    [10.7, 5.62],
    [9.9, 4.82],
  ],
];

/** The paper has its zero at the bottom. */
const up = ([x, y]: Point): Point => [x, DEEP - y];
const line = (m: Model, points: Point[], look: typeof STRONG | typeof FINE = FINE, round = false) =>
  m.line(
    points.map((p): Vec => [...up(p), 0]),
    { ...look, round },
  );
const box = (m: Model, [x0, y0, x1, y1]: Box, radius = 0) => {
  const shape = radius ? rounded(x0, y0, x1 - x0, y1 - y0, radius) : rectangle(x0, y0, x1, y1);
  line(m, [...shape, shape[0]], FINE, radius > 0);
};
const circle = (m: Model, x: number, y: number, r: number) => box(m, [x - r, y - r, x + r, y + r], r);

function openings(m: Model) {
  for (const window of WINDOWS) {
    const [x0, y0, x1, y1] = window;
    box(m, window);
    if (x1 - x0 > y1 - y0)
      line(m, [
        [x0, (y0 + y1) / 2],
        [x1, (y0 + y1) / 2],
      ]);
    else
      line(m, [
        [(x0 + x1) / 2, y0],
        [(x0 + x1) / 2, y1],
      ]);
  }
  // Two sheets of glass that slide, between the living room and the balcony.
  box(m, [1.22, 2.3, 1.3, 4.2]);
  box(m, [1.3, 4, 1.38, 5.9]);
  for (const [[hx, hy], [ox, oy], [cx, cy]] of DOORS) {
    const [open, closed] = [
      [ox - hx, oy - hy],
      [cx - hx, cy - hy],
    ];
    const swing = Array.from({ length: 13 }, (_, i): Point => {
      const a = ((i / 12) * Math.PI) / 2;
      return [0, 1].map((k) => [hx, hy][k] + open[k] * Math.cos(a) + closed[k] * Math.sin(a)) as Point;
    });
    line(m, [
      [hx, hy],
      [ox, oy],
    ]);
    line(m, swing, FINE, true);
  }
}

function furniture(m: Model) {
  // The balcony with its rail, a table and two chairs.
  for (const rail of [0.02, 0.12])
    line(m, [
      [1.2, 1.2 + rail],
      [LEFT + rail, 1.2 + rail],
      [LEFT + rail, 7 - rail],
      [1.2, 7 - rail],
    ]);
  circle(m, 0.5, 2.35, 0.3);
  box(m, [0.3, 1.52, 0.7, 1.92], 0.08);
  box(m, [0.3, 2.78, 0.7, 3.18], 0.08);

  // Sofas around a low table in front of the television, and a table to eat at.
  box(m, [1.42, 0.75, 1.5, 1.85]);
  box(m, [1.9, 0.25, 4, 1.05], 0.12);
  line(m, [
    [1.9, 0.48],
    [4, 0.48],
  ]);
  box(m, [4.55, 1.1, 5.38, 3.1], 0.12);
  line(m, [
    [5.15, 1.1],
    [5.15, 3.1],
  ]);
  box(m, [2.45, 1.55, 3.65, 2.25], 0.05);
  box(m, [2.9, 6.05, 3.9, 7.65], 0.05);
  for (const x of [2.45, 3.97]) for (const y of [6.2, 7.06]) box(m, [x, y, x + 0.38, y + 0.42], 0.08);

  // The kitchen: a worktop around the corner with sink and stove, and the refrigerator.
  line(m, [
    [7.9, 0.8],
    [6.16, 0.8],
    [6.16, 3.5],
  ]);
  box(m, [6.6, 0.32, 7.2, 0.68], 0.06);
  for (const x of [5.74, 5.98]) for (const y of [1.6, 1.86]) circle(m, x, y, 0.09);
  box(m, [7.9, 0.24, 8.56, 0.88]);

  // Two bedrooms.
  box(m, [10.15, 1.45, 11.72, 3.46], 0.06);
  box(m, [10.29, 2.95, 10.87, 3.34], 0.1);
  box(m, [11, 2.95, 11.58, 3.34], 0.1);
  line(m, [
    [10.15, 2.7],
    [11.72, 2.7],
  ]);
  box(m, [10, 0.24, 12.06, 0.8]);
  line(m, [
    [11.03, 0.24],
    [11.03, 0.8],
  ]);
  box(m, [11.12, 5.9, 12.06, 7.94], 0.06);
  box(m, [11.3, 7.46, 11.9, 7.84], 0.1);
  line(m, [
    [11.12, 7.25],
    [12.06, 7.25],
  ]);
  box(m, [11.05, 4.86, 12.06, 5.38]);

  // The bathroom: basin, toilet and bath tub.
  box(m, [7.36, 5, 7.82, 5.64], 0.05);
  box(m, [7.36, 6.05, 7.56, 6.55], 0.03);
  box(m, [7.56, 6.1, 7.96, 6.5], 0.2);
  box(m, [7.36, 7.3, 9.36, 7.96]);
  box(m, [7.46, 7.38, 9.26, 7.88], 0.22);
}

/** On the wall beside the door, where all cables begin. */
function board(m: Model) {
  const [x0, y0, x1, y1] = [6.98, 5.95, 7.2, 6.85];
  const edge = rectangle(x0, y0, x1, y1);
  line(m, [...edge, edge[0]], STRONG);
  for (let y = y0 + 0.15; y < y1 - 0.1; y += 0.15)
    line(m, [
      [x0, y],
      [x1, y],
    ]);
}

export function rooms(): Section {
  const m = new Model({ weight: 'detail' });
  openings(m);
  furniture(m);
  board(m);
  return {
    model: m,
    frame: { left: LEFT, right: RIGHT, bottom: 0 },
    cuts: WALLS.map((wall) => rectangle(...wall).map(up)),
    ways: [],
  };
}
