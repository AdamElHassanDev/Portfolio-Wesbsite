// The districts: their addresses, and the way from one to the next.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NEAR, placeOn, placePage, PLACES } from '../../src/content/places.ts';

test('an address is made of plain words, and a page knows its district', () => {
  for (const place of PLACES) {
    assert.match(place, /^[a-z]+(-[a-z]+)*$/);
    assert.equal(placeOn(placePage(place)), place);
  }
  for (const page of ['area', 'solar', '']) assert.equal(placeOn(page), undefined);
});

test('whoever is near another district has it near too, and nobody is near themselves', () => {
  for (const place of PLACES) {
    assert.ok(NEAR[place].length > 0 && !NEAR[place].includes(place), place);
    assert.equal(new Set(NEAR[place]).size, NEAR[place].length, place);
    for (const other of NEAR[place]) assert.ok(NEAR[other].includes(place), `${other} does not lead to ${place}`);
  }
});
