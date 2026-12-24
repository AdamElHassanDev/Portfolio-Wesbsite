import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

test('browsers load pages before somebody opens them, but not the large photos behind the links', () => {
  type Where = { and: Where[] } | { not: Where } | { href_matches: string };
  const file = readFileSync(join(import.meta.dirname, '../../public/prefetch.json'), 'utf8');
  const { prefetch } = JSON.parse(file) as { prefetch: { where: Where }[] };
  const covers = (where: Where, path: string): boolean => {
    if ('and' in where) return where.and.every((part) => covers(part, path));
    return 'not' in where ? !covers(where.not, path) : path.startsWith(where.href_matches.replace(/\*$/, ''));
  };
  const isLoaded = (path: string) => prefetch.some(({ where }) => covers(where, path));
  assert.deepEqual(['/', '/ar/solar/', '/_astro/roof.abc.webp'].map(isLoaded), [true, true, false]);
});
