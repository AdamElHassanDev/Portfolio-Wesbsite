// Draws one twig of every plant, flat and small. The scene sets each of them hundreds of times into the trees.
import { TAU, mix, random, type Random } from '../math.ts';
import { SPRITE } from '../scene/scene.ts';

/** Columns, rows, and the edge of one square drawing in pixels. */
export const SHEET = { columns: 4, rows: 2, cell: 256 };

type Pen = OffscreenCanvasRenderingContext2D;
type Point = [x: number, y: number];

/** Every twig grows up from [0, 0], the middle of the lower edge, into a field from -128 to 128 and 0 to 256. */
type Drawing = (g: Pen, r: Random) => void;

/** The card gives the colour, the drawing only light and shade: 100 leaves the colour as it is. */
const grey = (v: number) => `rgb(${v} ${v} ${v})`;
const towards = ([x, y]: Point, angle: number, far: number): Point => [
  x + Math.cos(angle) * far,
  y + Math.sin(angle) * far,
];

function line(g: Pen, from: Point, to: Point, width: number, colour: string) {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(...from);
  g.lineTo(...to);
  g.stroke();
}

/** A leaf with a pointed tip; the half away from the light is a little darker. */
function leaf(g: Pen, base: Point, angle: number, long: number, wide: number, shade: number) {
  const tip = towards(base, angle, long);
  for (const [side, k] of [
    [1, 1],
    [-1, 0.84],
  ]) {
    const belly = towards(towards(base, angle, long * 0.45), angle + (Math.PI / 2) * side, wide);
    g.fillStyle = grey(shade * k);
    g.beginPath();
    g.moveTo(...base);
    g.quadraticCurveTo(...belly, ...tip);
    g.fill();
  }
}

interface Leaves {
  /** Distance between two pairs of leaves. */
  every: number;
  long: number;
  wide: number;
  /** Angle between leaf and stem. */
  lean: number;
  shade: () => number;
}

/** A stem with leaves on both sides, bent a little to one side. */
function shoot(g: Pen, r: Random, base: Point, angle: number, length: number, bend: number, l: Leaves) {
  const steps = Math.max(2, Math.round(length / l.every));
  let at = base;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const next = towards(at, angle, l.every);
    line(g, at, next, mix(3.4, 1.4, t), grey(58));
    at = next;
    angle += bend / steps;
    const size = 1 - 0.4 * t * t;
    for (const side of [1, -1])
      leaf(
        g,
        at,
        angle + side * (l.lean + r.between(-0.22, 0.22)),
        l.long * size * r.between(0.8, 1.12),
        l.wide * size,
        l.shade(),
      );
  }
  leaf(g, at, angle, l.long * 0.8, l.wide * 0.8, l.shade());
}

/** A tuft of needles: dark where they meet, light at the tips. */
function tuft(g: Pen, r: Random, at: Point, reach: number, angle: number, spread: number, needles: number, light = 1) {
  const fan = Array.from({ length: needles }, () => ({
    a: angle + (r() + r() - 1) * spread,
    far: reach * r.between(0.68, 1.04),
    k: r.between(0.82, 1.16) * light,
  }));
  for (const { a, far, k } of fan) line(g, at, towards(at, a, far), 3.2, grey(40 * k));
  for (const { a, far, k } of fan)
    line(g, towards(at, a, far * 0.3), towards(at, a, far * 0.8), 2.4, grey(84 * k + 14 * Math.sin(a)));
  for (const { a, far, k } of fan)
    line(g, towards(at, a, far * 0.66), towards(at, a, far), 2.2, grey(144 * k + 34 * Math.sin(a)));
}

const DRAWINGS: Record<keyof typeof SPRITE, Drawing> = {
  /** Pine, seen from the side: tufts at the ends of a forked twig. */
  needles(g, r) {
    const ends: [number, number, number, number][] = [
      [-74, 96, 50, 0.8],
      [78, 104, 48, 0.82],
      [-30, 82, 46, 0.86],
      [36, 74, 46, 0.86],
      [-56, 158, 54, 1],
      [58, 164, 54, 1],
      [2, 138, 52, 0.96],
      [0, 196, 54, 1.12],
    ];
    for (const [x, y] of ends) line(g, [0, 6], [x, y], 3.2, grey(52));
    for (const [x, y, reach, light] of ends) tuft(g, r, [x, y], reach, Math.PI / 2 - x * 0.006, 1.75, 46, light);
  },

  /** The same pine from above: stars of needles. */
  star(g, r) {
    const stars = Array.from({ length: 8 }, (_, i): [number, number, number] => {
      const a = i * 2.4 + 0.5;
      const far = i === 0 ? 0 : 78 + r.between(-10, 8);
      return [Math.cos(a) * far, 128 + Math.sin(a) * far, r.between(42, 50)];
    }).reverse();
    for (const [x, y, reach] of stars) tuft(g, r, [x, y], reach, 0, Math.PI, 58, r.between(0.86, 1.12));
  },

  /** Olive: thin sprigs with narrow leaves, dark above and silver below, and air between them. */
  olive(g, r) {
    [-0.95, 0.9, -0.5, 0.46, 0.02].forEach((lean, i) => {
      const light = [0.62, 0.74, 1.05, 0.9, 1.25][i];
      const l: Leaves = {
        every: 17,
        long: 33,
        wide: 7,
        lean: 0.62,
        shade: () => (r() < 0.3 ? r.between(160, 200) : r.between(72, 112)) * light,
      };
      shoot(g, r, [lean * 14, 4], Math.PI / 2 - lean, 186 + r.between(-22, 26), lean * 0.35, l);
    });
  },

  /** Cypress: a flame of short scaly sprays, dark between them. */
  scales(g, r) {
    for (let i = 0; i < 330; i++) {
      const y = r() ** 0.85 * 216;
      const wide = 56 * Math.min(1, (y + 24) / 70) * (1 - y / 240) ** 0.7;
      const x = (r() + r() - 1) * wide * 1.35;
      const base: Point = [x, y];
      const angle = Math.PI / 2 - x * 0.01 + r.between(-0.25, 0.25);
      const far = r.between(20, 36);
      const shade = mix(34, 138, (i / 330) ** 1.3) * r.between(0.75, 1.25);
      line(g, base, towards(base, angle, far), 4.2, grey(shade));
      for (const side of [-1, 1])
        line(
          g,
          towards(base, angle, far * 0.4),
          towards(towards(base, angle, far * 0.4), angle + side * 0.6, far * 0.44),
          3.2,
          grey(shade * 1.15),
        );
    }
  },

  /** Citrus, laurel and what grows in pots: three short twigs of broad shining leaves. */
  broad(g, r) {
    [-0.72, 0.7, 0].forEach((lean, i) => {
      const light = [0.7, 0.82, 1.1][i];
      const l: Leaves = { every: 21, long: 42, wide: 18, lean: 0.85, shade: () => r.between(52, 156) * light };
      shoot(g, r, [lean * 20, 4], Math.PI / 2 - lean, 156 + i * 12, lean * 0.3, l);
    });
  },

  /** Bougainvillea: three papery leaves around every small flower. */
  blossom(g, r) {
    for (let i = 0; i < 46; i++) {
      const a = r() * TAU;
      const far = 100 * Math.sqrt(r());
      const at: Point = [Math.cos(a) * far, 126 + Math.sin(a) * far * 1.06];
      const turn = r() * TAU;
      const shade = mix(82, 158, i / 46) * r.between(0.86, 1.12);
      for (let k = 0; k < 3; k++) leaf(g, at, turn + (k * TAU) / 3, 26, 17, shade * (1 - k * 0.09));
    }
  },

  /** Dry grass: thin blades in loose bunches, some with ears. */
  grass(g, r) {
    for (let i = 0; i < 72; i++) {
      const bunch = [-70, -26, 22, 74][i % 4];
      const x = bunch + (r() + r() - 1) * 30;
      const tall = [130, 205, 165, 110][i % 4] * r.between(0.4, 1);
      const lean = (x - bunch) * 1.5 + bunch * 0.3 + r.between(-24, 24);
      const wide = r.between(1.3, 2.3);
      const shade = mix(52, 118, i / 72) * r.between(0.8, 1.2);
      g.fillStyle = grey(shade);
      g.beginPath();
      g.moveTo(x - wide, 0);
      g.quadraticCurveTo(x + lean * 0.2 - wide * 0.7, tall * 0.62, x + lean, tall);
      g.quadraticCurveTo(x + lean * 0.2 + wide * 0.7, tall * 0.56, x + wide, 0);
      g.fill();
      if (i % 5 === 0) leaf(g, [x + lean * 0.94, tall * 0.95], Math.PI / 2 - lean * 0.008, 26, 5, shade * 1.35);
    }
  },

  /** A head of lettuce or cabbage from above. */
  rosette(g, r) {
    for (let ring = 0; ring < 3; ring++)
      for (let i = 0; i < 9 - ring * 2; i++) {
        const a = (i / (9 - ring * 2)) * TAU + ring * 0.7 + r.between(-0.12, 0.12);
        const middle: Point = [0, 128];
        leaf(g, middle, a, 118 - ring * 32, 62 - ring * 14, 78 + ring * 26 + r.between(-8, 8));
        line(g, middle, towards(middle, a, 92 - ring * 26), 3, grey(130 + ring * 14));
      }
  },
};

/** Draws the whole sheet, the first row at the bottom. */
export function drawLeaves(g: Pen) {
  const { columns, rows, cell } = SHEET;
  g.lineCap = 'round';
  for (const [name, place] of Object.entries(SPRITE)) {
    const [column, row] = [place % columns, Math.floor(place / columns)];
    g.save();
    g.beginPath();
    g.rect(column * cell + 2, (rows - 1 - row) * cell + 2, cell - 4, cell - 4);
    g.clip();
    g.setTransform(1, 0, 0, -1, (column + 0.5) * cell, (rows - row) * cell - 2);
    DRAWINGS[name as keyof typeof SPRITE](g, random(40 + place));
    g.restore();
  }
}
