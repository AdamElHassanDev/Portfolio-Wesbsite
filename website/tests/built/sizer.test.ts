// The calculator for panels and batteries stands in one guide. Nobody else loads it, and there it is no burden.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { openSite } from '../../tools/budget/site.ts';
import { openWeights } from '../../tools/budget/weight.ts';

const site = openSite(process.env.DIST ?? join(import.meta.dirname, '../../dist'));
const { weigh, firstView } = openWeights(site);
/** Bytes, compressed. */
const LIMIT = 8000;

const isIts = (path: string) => path.endsWith('/guides/how-many-solar-panels/');
const [its, others] = [true, false].map((wanted) => site.pages.filter(({ path }) => isIts(path) === wanted));

test('the calculator is loaded only where it stands, and takes less than 8 kB', () => {
  assert.equal(its.length, 3);
  const elsewhere = new Set(others.flatMap((page) => firstView(page).scripts));
  for (const page of its) {
    const own = firstView(page).scripts.filter((script) => !elsewhere.has(script));
    assert.ok(own.length > 0, `${page.path} has no script of its own`);
    assert.ok(weigh(own) < LIMIT, `${page.path}: ${weigh(own)} bytes`);
  }
});
