// Vectors are plain [x, y, z] lists and matrices are column-major lists of 16, as WebGL expects.
export type Vec = number[];
export type Matrix = number[];

export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

export const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Two numbers whose difference is less than this share of them count as nearly the same. */
const NEARLY = 0.25;
/**
 * The larger one of two numbers above 0. Where they are nearly the same it goes softly from one to the other, a little above
 * both of them. So whatever follows it never changes its speed at once.
 */
export function larger(a: number, b: number) {
  const width = (NEARLY * (a + b)) / 2;
  return Math.max(a, b) + (width / 4) * clamp(1 - Math.abs(a - b) / width) ** 2;
}

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: Vec) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: Vec) => mul(a, 1 / (len(a) || 1));
export const lerp = (a: Vec, b: Vec, t: number): Vec => a.map((x, i) => mix(x, b[i], t));

export interface Random {
  (): number;
  between(low: number, high: number): number;
  pick<T>(list: readonly T[]): T;
}

/** The same seed always gives the same numbers, so the house is identical in every browser and in the light bake. */
export function random(seed: number): Random {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    between: (low: number, high: number) => low + (high - low) * next(),
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)],
  });
}

/** Smooth random hills between 0 and 1. */
export function noise2(x: number, y: number) {
  const hash = (i: number, j: number) => {
    let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = smooth(0, 1, x - i);
  const b = smooth(0, 1, y - j);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

export function multiply(a: Matrix, b: Matrix): Matrix {
  const out = new Array<number>(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return out;
}

export function perspective(fovY: number, aspect: number, near: number, far: number): Matrix {
  const f = 1 / Math.tan(fovY / 2);
  return [
    f / aspect,
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    (far + near) / (near - far),
    -1,
    0,
    0,
    (2 * far * near) / (near - far),
    0,
  ];
}

/** A view without perspective, as the sun sees it: a square of 2 × reach. */
export function orthographic(reach: number, near: number, far: number): Matrix {
  return [1 / reach, 0, 0, 0, 0, 1 / reach, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1];
}

export function lookAt(eye: Vec, target: Vec, up: Vec = [0, 1, 0]): Matrix {
  const back = norm(sub(eye, target));
  const right = norm(cross(up, back));
  const over = cross(back, right);
  return [
    right[0],
    over[0],
    back[0],
    0,
    right[1],
    over[1],
    back[1],
    0,
    right[2],
    over[2],
    back[2],
    0,
    -dot(right, eye),
    -dot(over, eye),
    -dot(back, eye),
    1,
  ];
}

/** Where a point lands on the screen: x and y from -1 to 1, depth, and the distance along the view. */
export function transform(m: Matrix, p: Vec): Vec {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  const row = (i: number) => (m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]) / w;
  return [row(0), row(1), row(2), w];
}

/** Moves a shape: turned around the upright axis, scaled, and placed at `origin`. */
export function placed(origin: Vec, angle: number, size: number): Matrix {
  const c = Math.cos(angle) * size;
  const s = Math.sin(angle) * size;
  return [c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, origin[0], origin[1], origin[2], 1];
}

export const UNCHANGED: Matrix = placed([0, 0, 0], 0, 1);

/** The direction of the sun or moon, in degrees: 0 is north, 90 is east. */
export function compass(azimuth: number, height: number): Vec {
  const a = azimuth * RAD;
  const h = height * RAD;
  return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)];
}
