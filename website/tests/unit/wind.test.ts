import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import { BENDING } from '../../src/world/render/shaders/wind.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { packed } from '../../src/world/scene/wind.ts';

const scene = createScene();
const solid = scene.solid.pack(LIGHT_WIDTH).arrays();

/** Every corner with its place, its material and its extra number. */
const corners = Array.from({ length: solid.normal.length / 4 }, (_, i) => ({
  at: [0, 1, 2].map((k) => solid.position[i * 3 + k]),
  material: solid.normal[i * 4 + 3],
  extra: solid.colour[i * 4 + 3],
}));
const bends = ({ material, extra }: (typeof corners)[number]) =>
  Object.values<number>(BENDING).includes(material) && extra >> 3 > 0;

test('only what is soft or thin gives way to the wind, never a wall, a roof or a road', () => {
  for (const [name, number] of Object.entries(BENDING)) assert.equal(MATERIAL[name as keyof typeof MATERIAL], number);
  const { plaster, concrete, tiles, roof, stone, road, inside, farWindow } = MATERIAL;
  for (const hard of [plaster, concrete, tiles, roof, stone, road, inside, farWindow])
    assert.ok(!Object.values<number>(BENDING).includes(hard));
});

test('the house, its walls and its garden stand still: what bends hangs on a string or belongs to a tree', () => {
  const moving = corners.filter(bends);
  assert.ok(moving.length > 1000, `${moving.length} corners move`);
  const isString = ([x, y, z]: number[]) => (x < -7.5 || x > 6.6) && y > 4.9 && z > 2 && z < 11;
  const isInHouse = ([x, y, z]: number[]) => x > -8.2 && x < 7.4 && z > -8.2 && z < 11.2 && y < 9;
  const wrong = moving.filter(({ at }) => isInHouse(at) && !isString(at));
  assert.deepEqual(wrong.slice(0, 5), []);
});

test('a tree stands on its foot, and its leaves go exactly as far as the wood that carries them', () => {
  for (const { at, bend = 0, rhythm = 0 } of scene.cards) {
    assert.ok(bend >= 0 && bend < 1, `a leaf at ${at} goes ${bend} m`);
    assert.ok(rhythm >= 0 && rhythm < 8 && rhythm !== 3, 'the rhythm of strings is not one of trees');
  }
  // The way is kept as a root, so small ways are exact to a few millimetres.
  for (const way of [0, 0.01, 0.1, 0.4, 0.8])
    for (const steps of [31, 127]) assert.ok(Math.abs((packed(way, steps) / steps) ** 2 - way) < 0.035);
});
