import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UNIT } from '../../src/world/render/units.ts';

test('every picture of the scene has a texture unit of its own, and every graphics card has room for them', () => {
  const units = Object.values(UNIT);
  assert.equal(new Set(units).size, units.length);
  assert.ok(Math.max(...units) < 16);
});
