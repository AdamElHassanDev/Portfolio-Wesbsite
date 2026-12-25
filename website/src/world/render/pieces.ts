// Cuts a large mesh into small pieces that lie together and look the same way, and picks those a camera can see.
// A weak graphics card spends much of its time on corners that never reach the picture.
import type { SolidArrays } from '../builder.ts';
import type { Vec } from '../math.ts';
import { Choice, isOutside } from './choice.ts';
import type { Mesh } from './gl.ts';

export interface Pieces {
  /** The corners of all triangles, piece after piece. */
  index: Uint32Array<ArrayBuffer>;
  /** Where each piece begins in it. One more number tells where the last one ends. */
  from: Uint32Array<ArrayBuffer>;
  /** Nine numbers for each piece: the middle of the box around it, half its size, and the direction it looks to. */
  boxes: Float32Array<ArrayBuffer>;
  /** Which of the `GROUPS` each piece belongs to. */
  groups: Uint8Array<ArrayBuffer>;
  /** How far the triangles of each piece turn away from that direction, as a sine. 2 where they look to all sides. */
  turns: Float32Array<ArrayBuffer>;
}

/** Metres along one side of a cube, and how far from the house such cubes reach. */
const CUBES = [
  { reach: 20, side: 4 },
  { reach: 48, side: 10 },
  { reach: Infinity, side: 40 },
];

/** The six ways along the axes and the eight between them. */
const WAYS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
  ...[-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z].map((k) => k / Math.sqrt(3))))),
];

/**
 * Every group has a small program of its own, because a weak card has to carry everything that stands in a program, also
 * what a pixel does not need: things laid in rows with joints between them, rough surfaces, and small parts of one
 * colour. All corners of a triangle belong to the same group.
 */
export const GROUPS = ['laid', 'rough', 'bare'] as const;
const LAID = [3, 4, 5, 16];
const ROUGH = [1, 2, 7, 8, 13];
/** The group of a material from scene/materials.ts, as a place in the list above. */
const groupOf = (material: number) => (LAID.includes(material) ? 0 : ROUGH.includes(material) ? 1 : 2);

export function cut({ position, normal, index }: Pick<SolidArrays, 'position' | 'normal' | 'index'>): Pieces {
  const count = index.length / 3;
  const looks = new Float32Array(count * 3);
  const keys = new Uint32Array(count);
  const found = new Map<number, number>();
  const sizes: number[] = [];
  const kinds: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = index[i * 3] * 3;
    const b = index[i * 3 + 1] * 3;
    const c = index[i * 3 + 2] * 3;
    const ux = position[b] - position[a];
    const uy = position[b + 1] - position[a + 1];
    const uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a];
    const vy = position[c + 1] - position[a + 1];
    const vz = position[c + 2] - position[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    looks[i * 3] = nx / length;
    looks[i * 3 + 1] = ny / length;
    looks[i * 3 + 2] = nz / length;
    let way = 0;
    let best = -Infinity;
    for (let k = 0; k < WAYS.length; k++) {
      const d = nx * WAYS[k][0] + ny * WAYS[k][1] + nz * WAYS[k][2];
      if (d > best) {
        way = k;
        best = d;
      }
    }
    const x = (position[a] + position[b] + position[c]) / 3;
    const y = (position[a + 1] + position[b + 1] + position[c + 1]) / 3;
    const z = (position[a + 2] + position[b + 2] + position[c + 2]) / 3;
    const far = Math.max(Math.abs(x), Math.abs(z));
    const size = CUBES.findIndex(({ reach }) => far < reach);
    const { side } = CUBES[size];
    const cube = ((Math.floor(x / side) + 128) * 256 + Math.floor(z / side) + 128) * 64 + Math.floor(y / side) + 32;
    const group = groupOf(normal[index[i * 3] * 4 + 3]);
    const key = ((cube * 3 + size) * WAYS.length + way) * 4 + group;
    let piece = found.get(key);
    if (piece === undefined) {
      piece = sizes.length;
      found.set(key, piece);
      sizes.push(0);
      kinds.push(group);
    }
    sizes[piece]++;
    keys[i] = piece;
  }
  const from = new Uint32Array(sizes.length + 1);
  sizes.forEach((size, i) => (from[i + 1] = from[i] + size * 3));
  const at = from.slice();
  const sorted = new Uint32Array(index.length);
  const boxes = new Float32Array(sizes.length * 9);
  for (let i = 0; i < count; i++) {
    const piece = keys[i];
    for (let k = 0; k < 3; k++) {
      sorted[at[piece]++] = index[i * 3 + k];
      boxes[piece * 9 + 6 + k] += looks[i * 3 + k];
    }
  }
  const [low, high] = [new Float32Array(3), new Float32Array(3)];
  for (let p = 0; p < sizes.length; p++) {
    low.fill(Infinity);
    high.fill(-Infinity);
    for (let i = from[p]; i < from[p + 1]; i++)
      for (let k = 0; k < 3; k++) {
        const v = position[sorted[i] * 3 + k];
        if (v < low[k]) low[k] = v;
        if (v > high[k]) high[k] = v;
      }
    const o = p * 9;
    const length = Math.hypot(boxes[o + 6], boxes[o + 7], boxes[o + 8]) || 1;
    for (let k = 0; k < 3; k++) {
      boxes[o + k] = (low[k] + high[k]) / 2;
      boxes[o + 3 + k] = (high[k] - low[k]) / 2;
      boxes[o + 6 + k] /= length;
    }
  }
  const turns = new Float32Array(sizes.length).fill(1);
  for (let i = 0; i < count; i++) {
    const o = keys[i] * 9 + 6;
    const d = looks[i * 3] * boxes[o] + looks[i * 3 + 1] * boxes[o + 1] + looks[i * 3 + 2] * boxes[o + 2];
    if (d < turns[keys[i]]) turns[keys[i]] = d;
  }
  for (let p = 0; p < turns.length; p++) turns[p] = turns[p] > 0.05 ? Math.sqrt(1 - Math.min(1, turns[p]) ** 2) : 2;
  return { index: sorted, from, boxes, turns, groups: Uint8Array.from(kinds) };
}

/**
 * A chosen piece is one number: its group, how far away it is in steps of three centimetres, and which one it is. Numbers
 * are sorted without a function, and that takes a phone much less time.
 */
const FAR = 2 ** 24;
const NUMBER = 2 ** 16;
const STEPS = 32;

/** The triangles that one camera or one light can see, in an index of their own. */
export class Selection extends Choice {
  private readonly gl: WebGL2RenderingContext;
  private readonly pieces: Pieces;
  private readonly room: Uint32Array<ArrayBuffer>;
  readonly mesh: Mesh;
  /** Where each group begins in the index, and at the end where the last one ends. */
  readonly starts: number[] = [];
  private readonly order: Float64Array;

  /** `vao` already knows the corners. */
  constructor(gl: WebGL2RenderingContext, pieces: Pieces, vao: WebGLVertexArrayObject, room: Uint32Array<ArrayBuffer>) {
    super();
    this.gl = gl;
    this.pieces = pieces;
    this.room = room;
    this.order = new Float64Array(pieces.turns.length);
    const buffer = gl.createBuffer();
    this.mesh = { vao, count: 0, buffers: [buffer] };
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, room.byteLength, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(null);
  }

  protected choose(sides: Vec[], [ex, ey, ez]: Vec, slack: number, turn: number) {
    const { gl, room, mesh, order } = this;
    const { index, from, boxes, turns, groups } = this.pieces;
    let count = 0;
    for (let p = 0, o = 0; p < turns.length; p++, o += 9) {
      if (isOutside(boxes, o, sides, slack)) continue;
      const dx = ex - boxes[o];
      const dy = ey - boxes[o + 1];
      const dz = ez - boxes[o + 2];
      const hx = boxes[o + 3] + slack;
      const hy = boxes[o + 4] + slack;
      const hz = boxes[o + 5] + slack;
      const middle = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const size = Math.sqrt(hx * hx + hy * hy + hz * hz);
      if (turns[p] <= 1) {
        const nx = boxes[o + 6];
        const ny = boxes[o + 7];
        const nz = boxes[o + 8];
        const towards = dx * nx + dy * ny + dz * nz + Math.abs(nx) * hx + Math.abs(ny) * hy + Math.abs(nz) * hz;
        if (towards + (turns[p] + turn) * (middle + size) <= 0) continue;
      }
      order[count++] = (groups[p] * FAR + Math.floor(Math.max(0, middle - size) * STEPS)) * NUMBER + p;
    }
    // In every group what is near comes first and hides the rest, so that only its place is looked at.
    order.subarray(0, count).sort();
    let used = 0;
    this.starts.length = 0;
    for (let k = 0; k < count; k++) {
      const p = order[k] % NUMBER;
      while (this.starts.length <= groups[p]) this.starts.push(used);
      for (let i = from[p]; i < from[p + 1]; i++) room[used++] = index[i];
    }
    mesh.count = used;
    while (this.starts.length < 4) this.starts.push(used);
    gl.bindVertexArray(mesh.vao);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, room, 0, used);
  }
}
