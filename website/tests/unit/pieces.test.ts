import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lookAt, multiply, perspective, type Vec } from '../../src/world/math.ts';
import { createBase } from '../../src/world/parts.ts';
import { sidesOf } from '../../src/world/render/choice.ts';
import { cut, Selection } from '../../src/world/render/pieces.ts';

const { solid } = createBase();
const pieces = cut(solid);
/** Nothing is drawn here, only chosen. */
const gl = new Proxy({}, { get: () => () => ({}) }) as unknown as WebGL2RenderingContext;

class Eye extends Selection {
  see(eye: Vec, target: Vec) {
    this.choose(sidesOf(multiply(perspective(0.7, 0.65, 0.4, 5200), lookAt(eye, target))), eye, 0, 0);
  }
}

test('what a weak card draws holds every triangle that a camera sees, group after group, and near ones first', () => {
  const room = new Uint32Array(pieces.index.length);
  const eye = new Eye(gl, pieces, {} as WebGLVertexArrayObject, room);
  const key = (index: Uint32Array, i: number) => `${index[i]} ${index[i + 1]} ${index[i + 2]}`;
  for (const [from, to] of [
    [
      [-24, 6, 2],
      [-9, 2, 1],
    ],
    [
      [12, 14, 16],
      [0, 2, 0],
    ],
    [
      [3, 1.7, 9],
      [0, 1.5, 0],
    ],
  ] as [Vec, Vec][]) {
    eye.see(from, to);
    const { count } = eye.mesh;
    assert.ok(count > 0 && count < pieces.index.length / 2, 'much is left out');
    const chosen = new Set<string>();
    for (let i = 0; i < count; i += 3) chosen.add(key(room, i));
    const view = multiply(perspective(0.7, 0.65, 0.4, 5200), lookAt(from, to));
    const far: number[] = [];
    let missing = 0;
    for (let p = 0; p < pieces.turns.length; p++)
      for (let i = pieces.from[p]; i < pieces.from[p + 1]; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((x) => solid.position[pieces.index[i + k] * 3 + x]));
        const [u, v] = [b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])];
        const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const isTurnedHere = out.reduce((sum, x, k) => sum + x * (from[k] - a[k]), 0) > 1e-3;
        const w = view[3] * a[0] + view[7] * a[1] + view[11] * a[2] + view[15];
        const [x, y] = [0, 1].map((r) => (view[r] * a[0] + view[4 + r] * a[1] + view[8 + r] * a[2] + view[12 + r]) / w);
        const isSeen = w > 0.4 && Math.abs(x) < 1 && Math.abs(y) < 1;
        if (isTurnedHere && isSeen && !chosen.has(key(pieces.index, i))) missing++;
      }
    assert.equal(missing, 0);
    // The first corners of the first group are nearer than its last ones.
    for (let i = eye.starts[0]; i < eye.starts[1]; i += 3)
      far.push(Math.hypot(...[0, 1, 2].map((k) => solid.position[room[i] * 3 + k] - from[k])));
    const share = Math.max(1, Math.floor(far.length / 10));
    const mean = (list: number[]) => list.reduce((sum, x) => sum + x, 0) / list.length;
    assert.ok(mean(far.slice(0, share)) < mean(far.slice(-share)));
    assert.equal(eye.starts.length, 4);
    assert.equal(eye.starts[3], count);
  }
});
