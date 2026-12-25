// The leaves of a weak graphics card, sorted by the place where they grow. A picture draws only those in view, and where
// they are far away fewer of them, which the program makes larger.
import type { CardArrays } from '../parts.ts';
import type { Vec } from '../math.ts';
import { Choice, isOutside } from './choice.ts';
import type { Mesh } from './gl.ts';

/** Metres along one side of a place, and how far from the house such places reach. */
const PLACES = [
  { reach: 24, side: 8 },
  { reach: Infinity, side: 32 },
];
/** Up to so many metres all leaves are drawn, and never less than this share of them. */
export const [FULL, LEAST] = [24, 0.4];
/** Bytes of one leaf, as `ATTRIBUTES` lists them. */
const LEAF = 56;
const ATTRIBUTES = (gl: WebGL2RenderingContext) => [
  { size: 4, type: gl.FLOAT, at: 0 }, // its middle, and how far it sways
  { size: 3, type: gl.FLOAT, at: 16 }, // half its width
  { size: 3, type: gl.FLOAT, at: 28 }, // half its height
  { size: 4, type: gl.BYTE, at: 40 }, // where its light comes from
  { size: 4, type: gl.UNSIGNED_BYTE, at: 44, normalized: true }, // its colour and its drawing
  { size: 2, type: gl.FLOAT, at: 48 }, // its place in the baked light
];

export interface Thicket {
  /** Place after place. Within one they are mixed, so the first of them are as good as any others. */
  leaves: Uint8Array<ArrayBuffer>;
  /** Where each place begins, in leaves. One more number tells where the last one ends. */
  from: number[];
  /** The box around each place: its middle, and half its size. */
  boxes: Float32Array;
  /** The first so many places throw a shadow. The others are grass. */
  casting: number;
}

/** A step that comes to every one of `count` things once, and to neighbours long after each other. */
function strideOf(count: number) {
  const isShared = (a: number, b: number): boolean => (b ? isShared(b, a % b) : a > 1);
  let step = Math.max(1, Math.round(count * 0.618));
  while (isShared(count, step)) step++;
  return step;
}

export function thicket({ centre, right, up, normal, colour, light, count, casting }: CardArrays): Thicket {
  const places = new Map<string, number[]>();
  const step = strideOf(count);
  for (let n = 0, i = 0; n < count; n++, i = (i + step) % count) {
    const [x, z] = [centre[i * 4], centre[i * 4 + 2]];
    const { side } = PLACES.find(({ reach }) => Math.max(Math.abs(x), Math.abs(z)) < reach)!;
    const key = `${i < casting ? 0 : 1} ${side} ${Math.floor(x / side)} ${Math.floor(z / side)}`;
    const place = places.get(key);
    if (place) place.push(i);
    else places.set(key, [i]);
  }
  const list = [...places].sort(([a], [b]) => a.charCodeAt(0) - b.charCodeAt(0));
  const leaves = new Uint8Array(count * LEAF);
  const [floats, bytes] = [new Float32Array(leaves.buffer), new Int8Array(leaves.buffer)];
  const boxes = new Float32Array(list.length * 6);
  const from = [0];
  let at = 0;
  list.forEach(([, place], p) => {
    const [low, high] = [Array<number>(3).fill(Infinity), Array<number>(3).fill(-Infinity)];
    for (const i of place) {
      const f = (at * LEAF) / 4;
      for (let k = 0; k < 4; k++) floats[f + k] = centre[i * 4 + k];
      for (let k = 0; k < 3; k++) {
        floats[f + 4 + k] = right[i * 3 + k];
        floats[f + 7 + k] = up[i * 3 + k];
        const reach = Math.abs(right[i * 3 + k]) + Math.abs(up[i * 3 + k]);
        low[k] = Math.min(low[k], centre[i * 4 + k] - reach);
        high[k] = Math.max(high[k], centre[i * 4 + k] + reach);
      }
      for (let k = 0; k < 4; k++) {
        bytes[at * LEAF + 40 + k] = normal[i * 4 + k];
        leaves[at * LEAF + 44 + k] = colour[i * 4 + k];
      }
      for (let k = 0; k < 2; k++) floats[f + 12 + k] = light[i * 2 + k];
      at++;
    }
    from.push(at);
    for (let k = 0; k < 3; k++) {
      boxes[p * 6 + k] = (low[k] + high[k]) / 2;
      boxes[p * 6 + 3 + k] = (high[k] - low[k]) / 2;
    }
  });
  return { leaves, from, boxes, casting: list.filter(([key]) => key.startsWith('0')).length };
}

/** The leaves that one camera or one light can see. */
export class Leafage extends Choice {
  private readonly gl: WebGL2RenderingContext;
  private readonly thicket: Thicket;
  private readonly isLight: boolean;
  private readonly room: Uint8Array<ArrayBuffer>;
  readonly mesh: Mesh;

  /** `corner` holds the four corners of a card. */
  constructor(gl: WebGL2RenderingContext, thicket: Thicket, corner: WebGLBuffer, isLight: boolean) {
    super();
    this.gl = gl;
    this.thicket = thicket;
    this.isLight = isLight;
    this.room = new Uint8Array(thicket.leaves.length);
    const [vao, buffer] = [gl.createVertexArray(), gl.createBuffer()];
    this.mesh = { vao, count: 0, buffers: [buffer] };
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, corner);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.room.length, gl.DYNAMIC_DRAW);
    ATTRIBUTES(gl).forEach(({ size, type, at, normalized = false }, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, size, type, normalized, LEAF, at);
      gl.vertexAttribDivisor(i + 1, 1);
    });
    gl.bindVertexArray(null);
  }

  protected choose(sides: Vec[], [x, y, z]: Vec, slack: number) {
    const { gl, room, mesh, isLight } = this;
    const { leaves, from, boxes, casting } = this.thicket;
    const last = isLight ? casting : from.length - 1;
    let used = 0;
    for (let p = 0; p < last; p++) {
      const o = p * 6;
      if (isOutside(boxes, o, sides, slack)) continue;
      const far = Math.sqrt((boxes[o] - x) ** 2 + (boxes[o + 1] - y) ** 2 + (boxes[o + 2] - z) ** 2);
      const share = isLight ? 1 : Math.min(1, Math.max(LEAST, FULL / far));
      const count = Math.ceil((from[p + 1] - from[p]) * share);
      room.set(leaves.subarray(from[p] * LEAF, (from[p] + count) * LEAF), used * LEAF);
      used += count;
    }
    mesh.count = used;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffers[0]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, room, 0, used * LEAF);
  }
}
