// The top of the hill under the sign, with its shrubs and pines. It falls away to the side where the sun goes down.
import { TAU, add, clamp, cross, mix, mul, noise2, norm, random, sub, type Vec } from '../math.ts';
import type { Plate } from './sign.ts';
import { PART, type Letters } from './solid.ts';

/** Height of the crest below the lowest letter, along the hill: from the side of the sunset to the high side, in shares of the sign. */
const CREST: [number, number][] = [
  [-1.6, -40],
  [-0.8, -31],
  [-0.25, -21.5],
  [0.05, -14.6],
  [0.25, -10.4],
  [0.42, -7.4],
  [0.65, -4.2],
  [0.95, -2],
  [1.3, -1.6],
  [2, -6],
  [3.2, -16],
];

/** The neighbours on the slope below the sign: place in shares of the sign and metres, angle, width, floors, and whether the roof is red. */
const HOMES: [along: number, z: number, angle: number, wide: number, floors: number, roof: boolean][] = [
  [0.06, 8, 0.25, 6.6, 2, false],
  [0.2, 8.5, -0.1, 6.4, 2, true],
  [-0.12, 10, 0.35, 6.2, 2, true],
  [0.37, 15, 0.2, 6.2, 2, false],
  [0.56, 19, -0.15, 6.6, 2, true],
  [0.74, 13, 0.1, 6, 1, true],
  [0.94, 17, 0.3, 6.4, 2, true],
  [1.24, 21, 0.2, 6.6, 2, true],
];

/** Place in shares of the sign and metres, and size in metres. */
const OLIVES: [along: number, z: number, size: number][] = [
  [0.47, 4.5, 1.5],
  [0.6, 6.5, 1.9],
  [0.71, 3.4, 1.3],
  [0.86, 5.6, 1.8],
  [1.02, 4, 1.5],
];
const PINES: [along: number, z: number, tall: number][] = [
  [-0.34, 4, 6.4],
  [-0.52, 9, 7.6],
  [1.17, 3, 6.4],
  [1.34, 8, 7.2],
  [1.62, 4, 6],
];

/** A smooth line through the points. */
function through(points: [number, number][], x: number) {
  const n = points.length - 1;
  let i = 0;
  while (i < n - 1 && points[i + 1][0] < x) i++;
  const slope = (k: number) => {
    const [a, b] = [points[Math.max(0, k - 1)], points[Math.min(n, k + 1)]];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
  const h = x1 - x0;
  const t = (x - x0) / h;
  if (t < 0 || t > 1) return t < 0 ? y0 : y1;
  const [t2, t3] = [t * t, t * t * t];
  return (
    y0 * (2 * t3 - 3 * t2 + 1) +
    slope(i) * h * (t3 - 2 * t2 + t) +
    y1 * (3 * t2 - 2 * t3) +
    slope(i + 1) * h * (t3 - t2)
  );
}

/** Adds the hill and returns its height at any place. `rise` is 1 when it rises to the right, -1 when it rises to the left. */
export function hill(m: Letters, { width, low }: Plate, rise: 1 | -1) {
  const span = Math.max(width, 40);
  const share = (x: number) => (rise > 0 ? x / span + (1 - width / span) : 1 - x / span);
  const ground = (x: number, z: number) => {
    const crest = low + through(CREST, share(x));
    const slope = z > 0 ? -0.46 * z + 0.0035 * z * z : 0.3 * (z + 1.5);
    return (
      crest +
      Math.min(slope, 0) +
      (noise2(x * 0.13 + 40, z * 0.16 + 9) - 0.5) * 1.5 +
      (noise2(x * 0.5, z * 0.5) - 0.5) * 0.5
    );
  };
  const normal = (x: number, z: number): Vec =>
    norm([ground(x - 0.4, z) - ground(x + 0.4, z), 0.8, ground(x, z - 0.4) - ground(x, z + 0.4)]);

  const [columns, rows] = [72, 18];
  const [from, to] = [-span * 1.1, width + span * 1.1];
  const at: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const z = mix(-12, 46, (j / rows) ** 1.25);
    at.push([]);
    for (let i = 0; i <= columns; i++) {
      const s = (i / columns) * 2 - 1;
      const x = (from + to) / 2 + (Math.sign(s) * Math.abs(s) ** 1.35 * (to - from)) / 2;
      at[j].push(m.vertex([x, ground(x, z), z], normal(x, z), PART.ground));
    }
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) m.quad(at[j + 1][i], at[j + 1][i + 1], at[j][i + 1], at[j][i]);

  const r = random(43);
  const beside = (s: number) => (rise > 0 ? s * span + width - span : width - (s * span + width - span));
  for (const [s, z, angle, wide, floors, roof] of HOMES)
    home(m, [beside(s), ground(beside(s), z) - 0.6, z], angle * rise, wide, floors, roof, r);
  const on = (s: number, z: number, up = 0): Vec => [beside(s), ground(beside(s), z) + up, z];
  for (let i = 0; i < 130; i++) {
    const [x, z] = [mix(from * 0.55, to * 0.8, r()), mix(-3, 24, r() ** 1.3)];
    const under = z < 4 && x > -1 && x < width + 1;
    const size = mix(0.25, 0.8, r() ** 1.7) * (under ? 0.7 : 1);
    crown(m, [x, ground(x, z) + size * 0.3, z], [size, size * 0.8], 5, PART.leaves, r);
  }
  // Olive trees below the walkway, where the light of the letters falls on them.
  for (const [s, z, size] of OLIVES) {
    branch(
      m,
      [on(s, z, -0.3), add(on(s, z, size * 0.35), [0.1, 0, 0]), on(s, z, size * 0.9)],
      size * 0.24,
      size * 0.12,
    );
    for (const [x, y, wide] of [
      [-0.45, 0.95, 0.62],
      [0.42, 1.02, 0.66],
      [0, 1.32, 0.6],
    ])
      crown(
        m,
        add(on(s, z, size * y), [size * x, 0, (r() - 0.5) * size * 0.5]),
        [size * wide, size * wide * 0.75],
        30,
        PART.leaves,
        r,
      );
  }
  for (const [s, z, tall] of PINES) pine(m, on(s, z), tall, r);
  return ground;
}

/** A loose crown of leaves, darker inside and below. `size` is half its width and half its height, in metres. */
function crown(m: Letters, centre: Vec, [wide, tall]: [number, number], count: number, part: number, r: () => number) {
  const leaf = (wide * 1.35) / Math.sqrt(count);
  for (let i = 0; i < count; i++) {
    const [a, k] = [i * 2.39996 + r(), Math.sqrt((i + 0.5) / count)];
    const [dx, dy, dz] = [Math.cos(a) * k, Math.sqrt(1 - k * k) * (r() * 1.2 - 0.35), Math.sin(a) * k];
    const turn = r() * TAU;
    const side: Vec = [Math.cos(turn), (r() - 0.5) * 0.7, Math.sin(turn)];
    const up = norm(cross(side, [r() - 0.5, 0.25, r() - 0.5]));
    const size = leaf * mix(0.8, 1.2, r());
    const light = clamp(0.42 + dy * 0.55 + (k - 0.5) * 0.25 + (r() - 0.5) * 0.2);
    m.card(add(centre, [dx * wide, dy * tall, dz * wide]), mul(norm(side), size), mul(up, size), light, part);
  }
}

/** A round piece of wood through the points, thinner towards its end. */
function branch(m: Letters, points: Vec[], from: number, to: number) {
  const [last, sides] = [points.length - 1, 6];
  const rings = points.map((p, i) => {
    const ahead = norm(sub(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)]));
    const side = norm(cross(ahead, [0, 0, 1]));
    const front = cross(side, ahead);
    return Array.from({ length: sides }, (_, k) => {
      const out = add(mul(side, Math.cos((k / sides) * TAU)), mul(front, Math.sin((k / sides) * TAU)));
      return m.vertex(add(p, mul(out, mix(from, to, i / last) / 2)), out, PART.wood);
    });
  });
  for (let i = 0; i < last; i++)
    for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides;
      m.quad(rings[i][next], rings[i][k], rings[i + 1][k], rings[i + 1][next]);
    }
}

/** An umbrella pine like those around the house: a bare leaning trunk, ribs, and a flat crown in clumps. */
function pine(m: Letters, foot: Vec, tall: number, r: () => number) {
  const lean: Vec = [(r() - 0.5) * 1.8, 0, (r() - 0.5) * 1.2];
  const trunk = [-0.08, 0.1, 0.25, 0.4, 0.55, 0.7, 0.84].map((t) =>
    add(foot, [lean[0] * t * t, tall * t, lean[2] * t * t]),
  );
  branch(m, trunk, 0.4, 0.24);
  const [spread, clumps] = [tall * 0.44, 26];
  const top = add(foot, [lean[0], tall, lean[2]]);
  for (let i = 0; i < clumps; i++) {
    const [a, k] = [i * 2.39996 + r() * 0.5, Math.sqrt((i + 0.5) / clumps)];
    const c = add(top, [Math.cos(a) * spread * k, -spread * 0.3 * k * k + (r() - 0.5) * 0.3, Math.sin(a) * spread * k]);
    if (i % 4 === 1) branch(m, [trunk[6], c], 0.15, 0.07);
    crown(m, c, [spread * 0.27, spread * 0.15], 7, PART.needles, r);
  }
}

/** The hill is larger on the screen than in its drawing, so its houses are drawn small. */
const FLOOR = 2.05;

/** A simple house: two or three floors, windows on the sides one can see, a red roof or a flat one. */
function home(m: Letters, at: Vec, angle: number, wide: number, floors: number, red: boolean, r: () => number) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [W, D, tall] = [wide / 2, wide * 0.4, floors * FLOOR + 0.6];
  const place = ([x, y, z]: Vec): Vec => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
  const turned = ([x, y, z]: Vec): Vec => [x * c + z * s, y, z * c - x * s];
  const face = (points: Vec[], part: number) => {
    const [a, b, d] = points;
    const n = turned(norm(cross(sub(b, a), sub(d, a))));
    const v = points.map((p) => m.vertex(place(p), n, part));
    for (let i = 1; i < v.length - 1; i++) m.triangle(v[0], v[i], v[i + 1]);
  };
  const sides: [from: Vec, along: Vec, length: number][] = [
    [[-W, 0, D], [1, 0, 0], 2 * W],
    [[W, 0, D], [0, 0, -1], 2 * D],
    [[-W, 0, -D], [0, 0, 1], 2 * D],
  ];
  for (const [from, along, length] of sides) {
    const on = (x: number, y: number, out = 0): Vec =>
      add(add(from, mul(along, x)), [along[2] * -out, y, along[0] * out]);
    face([on(0, 0), on(length, 0), on(length, tall), on(0, tall)], PART.wall);
    for (let f = 0; f < floors; f++)
      for (let x = 0.7; x < length - 1.1; x += 1.45 + r() * 0.6) {
        const [y, w] = [f * FLOOR + 1.15, 0.7 + r() * 0.25];
        const part = PART.window + Math.floor(r() * 57);
        face([on(x, y, 0.04), on(x + w, y, 0.04), on(x + w, y + 0.9, 0.04), on(x, y + 0.9, 0.04)], part);
      }
  }
  const e = red ? 0.5 : 0;
  const eaves: Vec[] = [
    [-W - e, tall, D + e],
    [W + e, tall, D + e],
    [W + e, tall, -D - e],
    [-W - e, tall, -D - e],
  ];
  if (!red) return face(eaves, PART.wall);
  const [west, east]: Vec[] = [
    [D - W, tall + D * 0.6, 0],
    [W - D, tall + D * 0.6, 0],
  ];
  face([eaves[0], eaves[1], east, west], PART.roof);
  face([eaves[1], eaves[2], east], PART.roof);
  face([eaves[3], eaves[0], west], PART.roof);
}
