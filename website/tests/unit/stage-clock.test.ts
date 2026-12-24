import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drift, lettersOf } from '../../src/scripts/stage/clock.ts';

test('a name becomes one short line', () => {
  assert.equal(lettersOf('  Hotel   Sannine \n'), 'Hotel Sannine');
  assert.equal(lettersOf(''), '');
  assert.equal(lettersOf(' \t '), '');
  assert.equal(lettersOf('A very long name that no building could ever carry'), 'A very long name that no');
});

test('a letter of several parts is never cut in the middle', () => {
  assert.equal([...lettersOf('🏠'.repeat(30))].length, 24);
  assert.equal(lettersOf('🏠'.repeat(30)).isWellFormed(), true);
  assert.equal(lettersOf('Cafe\u0301'), 'Café');
});

test('the picture follows the mouse equally fast at every frame rate, and arrives', () => {
  const run = (rate: number, seconds: number) => {
    let at = 0;
    for (let i = 0; i < Math.round(rate * seconds); i++) at = drift(at, 1, 1 / rate);
    return at;
  };
  assert.ok(Math.abs(run(30, 0.4) - run(120, 0.4)) < 1e-6);
  assert.equal(run(60, 2.5), 1);
});
