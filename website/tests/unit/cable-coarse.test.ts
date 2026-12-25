import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coarse, createCable } from '../../src/world/lettering/cable.ts';

test('a phone gets a cable with fewer sides, but bends and ends as everywhere', () => {
  const cable = createCable('Electrical');
  const [phone, other] = [coarse(cable, 6), coarse(cable)];
  assert.equal(phone.round.length, (other.round.length / 9) * 6);
  assert.deepEqual(phone.flat, other.flat, 'the bands on the wall are the same');
  const ringsOf = (index: Uint32Array) => new Set([...index].map((corner) => cable.vertices[corner * 3]));
  assert.deepEqual(ringsOf(phone.round), ringsOf(other.round), 'no ring is missing');
  for (const { round } of [phone, other]) {
    const angles = new Set([...round].map((corner) => cable.vertices[corner * 3 + 1].toFixed(3)));
    const sorted = [...angles].map(Number).sort((a, b) => a - b);
    assert.ok(Math.abs(sorted.at(-1)! - sorted[0] - 2 * Math.PI) < 1e-3, 'it is closed all around');
  }
});
