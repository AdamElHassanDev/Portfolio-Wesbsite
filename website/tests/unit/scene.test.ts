import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import type { SolidArrays } from '../../src/world/builder.ts';
import { CHAPTERS } from '../../src/story/index.ts';
import { RAD, add, cross, dot, len, mul, norm, random, sub, type Vec } from '../../src/world/math.ts';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { TERRACE, WEST } from '../../src/world/scene/plan.ts';
import { mark } from '../../tools/bake/mark.ts';
import { rays, type Hit } from './rays.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const build = () => {
  const scene = createScene();
  const solid = scene.solid.pack(LIGHT_WIDTH);
  return { scene, solid, arrays: solid.arrays() };
};
const { scene, solid, arrays } = build();

const three = (list: ArrayLike<number>, i: number, size: number): Vec => [0, 1, 2].map((k) => list[i * size + k]);

/** The corners of every triangle, by their numbers. */
function* triangles({ index }: SolidArrays) {
  for (let i = 0; i < index.length; i += 3) yield [index[i], index[i + 1], index[i + 2]];
}

/** The box around every triangle and every leaf, from its lowest to its highest corner. */
const boxes = [
  ...[...triangles(arrays)].map((corners) => corners.map((i) => three(arrays.position, i, 3))),
  ...scene.cards.map(({ at, right, up }) =>
    [1, -1].flatMap((x) => [1, -1].map((y) => add(at, add(mul(right, x), mul(up, y))))),
  ),
].map((corners) => [Math.min, Math.max].map((end) => [0, 1, 2].map((k) => end(...corners.map((p) => p[k])))));

test('the set is the same every time it is built', () => {
  const again = build();
  for (const key of Object.keys(arrays) as (keyof SolidArrays)[])
    assert.ok(Buffer.from(arrays[key].buffer).equals(Buffer.from(again.arrays[key].buffer)), `${key} is different`);
  for (const key of ['panels', 'glass', 'lamps', 'glows', 'cards'] as const)
    assert.ok(JSON.stringify(scene[key]) === JSON.stringify(again.scene[key]), `${key} are different`);
});

test('there are no bad numbers', () => {
  const { position, normal, light, index } = arrays;
  const corners = position.length / 3;
  assert.ok(position.every(Number.isFinite) && light.every(Number.isFinite));
  assert.ok(index.every((corner) => corner < corners));
  const materials: number[] = Object.values(MATERIAL);
  for (let i = 0; i < corners; i++) {
    const length = len(three(normal, i, 4)) / 127;
    assert.ok(Math.abs(length - 1) < 0.02, `a normal of length ${length} at ${three(position, i, 3)}`);
    assert.ok(materials.includes(normal[i * 4 + 3]), `an unknown material at ${three(position, i, 3)}`);
  }
  for (const { at, right, up, normal: n, colour, sway } of scene.cards)
    assert.ok([...at, ...right, ...up, ...n, ...colour, sway].every(Number.isFinite), `a bad leaf at ${at}`);
});

test('every surface looks to the side that its light says', () => {
  const { position, normal } = arrays;
  for (const corners of triangles(arrays)) {
    const [a, b, c] = corners.map((i) => three(position, i, 3));
    const face = cross(sub(b, a), sub(c, a));
    const normals = corners.map((i) => three(normal, i, 4)).reduce(add);
    assert.ok(len(face) < 1e-7 || dot(face, normals) > 0, `the surface at ${a} is inside out`);
  }
});

test('no surface lies in the same plane as another one', () => {
  // The graphics card could not tell which of the two is in front, and they would flicker.
  const planes = new Map<string, { at: Vec[]; out: Vec; middle: Vec; box: Vec[] }[]>();
  [...triangles(arrays)].forEach((corners, i) => {
    const at = corners.map((corner) => three(arrays.position, corner, 3));
    const across = cross(sub(at[1], at[0]), sub(at[2], at[0]));
    if (len(across) / 2 < 0.04) return;
    const out = norm(across);
    const key = [...out, dot(out, at[0])].map((x) => Math.round(x * 500)).join();
    if (!planes.has(key)) planes.set(key, []);
    planes.get(key)?.push({ at, out, middle: mul(at.reduce(add), 1 / 3), box: boxes[i] });
  });
  const covered = [...planes.values()].flatMap((plane) =>
    plane.filter(({ middle }) =>
      plane.some(
        ({ at, out, box: [from, to], middle: own }) =>
          own !== middle &&
          middle.every((x, k) => x > from[k] - 0.001 && x < to[k] + 0.001) &&
          at.every((a, k) => dot(cross(sub(at[(k + 1) % 3], a), sub(middle, a)), out) > 0),
      ),
    ),
  );
  assert.deepEqual(
    covered.map(({ middle }) => middle),
    [],
  );
});

const follow = rays(arrays);

/** Cypresses have a core of the same matt material as the fields, but it stands upright. */
const isLand = ({ triangle }: Hit, kinds: number[] = [MATERIAL.ground, MATERIAL.road]) => {
  const [, up, , material] = arrays.normal.subarray(arrays.index[triangle * 3] * 4);
  return up > 0.5 * 127 && kinds.includes(material);
};

test('no camera of the story looks under the land', () => {
  const r = random(1);
  /** The middle part of the land, which has no edge: from west to east and from north to south. */
  const middle = [
    { axis: 0, from: -200, to: 100 },
    { axis: 2, from: -240, to: 34 },
  ];
  const slips = (eye: Vec, along: Vec) => {
    const hit = follow(eye, along);
    if (hit && (!hit.back || isLand(hit))) return hit.back;
    // The ray saw nothing or the inside of something. If the land lies over it then, it came through a hole.
    const leaves = middle.map(({ axis, from, to }) => ((along[axis] > 0 ? to : from) - eye[axis]) / along[axis]);
    const end = hit ? hit.distance - 0.01 : Math.min(...leaves);
    if (end < 0) return false;
    const above = follow(add(eye, mul(along, end)), [1e-5, 1, 1e-5]);
    return above !== null && above.back && isLand(above);
  };
  const holes = [];
  for (const place of PLACES.filter(({ language }) => language !== 'fr'))
    for (const [name, chapter] of Object.entries(CHAPTERS))
      for (let t = 0; t <= 1; t += 0.1) {
        const { eye, target, fov } = chapter(t, place, CLOCK);
        const ahead = norm(sub(target, eye));
        const right = norm(cross(ahead, [0, 1, 0]));
        const high = Math.tan((fov * RAD) / 2);
        const up = mul(cross(right, ahead), high);
        const side = mul(right, (high * place.width) / place.height);
        for (let k = 0; k < 300; k++) {
          const along = norm(add(ahead, add(mul(side, r.between(-1, 1)), mul(up, r.between(-1, 1)))));
          if (slips(eye, along))
            holes.push(`${name} at ${t.toFixed(1)} on ${nameOf(place)}, from ${eye} along ${along}`);
        }
      }
  assert.deepEqual(holes, []);
});

test('the light of the land is measured above it', () => {
  // Under the ground it is dark, and that would show as a spot in the fields.
  const land = solid.charts.reduce((most, chart) =>
    chart.width * chart.height > most.width * most.height ? chart : most,
  );
  const wrong = [];
  for (let v = 0; v < land.height; v++)
    for (let u = 0; u < land.width; u++) {
      const [at] = land.at(u / (land.width - 1), v / (land.height - 1));
      const over = follow(at, [1e-5, 1, 1e-5]);
      // The ramp of the drive lies on the land as well, but what is under it is never seen.
      if (over?.back && isLand(over, [MATERIAL.ground])) wrong.push(at);
    }
  assert.deepEqual(wrong, []);
});

test('nothing stands on the wall where the cables write', () => {
  assert.deepEqual(inside([WEST - 0.9, 0.3, -7.3], [WEST - 0.02, 3, 9]), []);
});

test('nothing stands on the terrace where the sun writes', () => {
  assert.deepEqual(inside([-6.6, TERRACE + 0.02, 5.8], [5.7, TERRACE + 1.5, 10.5]), []);
});

test('the camera swings to the board without touching anything', () => {
  const room = 0.4;
  for (const place of PLACES)
    for (let t = 0.6; t < 0.75; t += 0.01) {
      const { eye } = CHAPTERS.electrical(t, place, CLOCK);
      const near = inside(
        eye.map((x) => x - room),
        eye.map((x) => x + room),
      );
      assert.deepEqual(near, [], `too close to the camera at ${t} on ${nameOf(place)}`);
    }
});

/** Everything that reaches into a box between two corners. */
function inside(low: Vec, high: Vec) {
  return boxes
    .filter(([from, to]) => [0, 1, 2].every((k) => to[k] > low[k] && from[k] < high[k]))
    .map(([from]) => from);
}

test('the set is small enough for a phone', () => {
  assert.ok(arrays.index.length / 3 <= 130_000, `${arrays.index.length / 3} triangles`);
  assert.ok(scene.cards.length <= 26_000, `${scene.cards.length} leaves`);
  assert.ok(solid.height <= 440, `${solid.height} rows of light`);
  const [soft, exact] = ['light.webp', 'light-exact.webp'].map((name) => statSync(stored(name)).size);
  assert.ok(soft + exact <= 130_000, `${soft + exact} bytes of light`);
});

test('the stored light was calculated for these shapes', () => {
  const { shapes } = JSON.parse(readFileSync(stored('light.json'), 'utf8')) as { shapes: string };
  assert.equal(shapes, mark(scene), 'The shapes have changed since. Run: node tools/bake.ts');
});

function stored(name: string) {
  return new URL(`../../src/assets/world/${name}`, import.meta.url);
}
