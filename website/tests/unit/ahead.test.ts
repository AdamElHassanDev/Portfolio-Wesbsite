import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { nameAhead } from '../../tools/lib/ahead.ts';

test('a page names the scripts that its own scripts cannot start without', async () => {
  const files: Record<string, string> = {
    '/_astro/a.js': 'import{t as e}from"./b.js";e(()=>import(`./later.js`))',
    '/_astro/b.js': 'var x=1;import"./c.js";',
    '/_astro/c.js': 'import{t as e}from"./b.js";',
  };
  const page = (head: string) =>
    `<head>${head}</head><script src="/boot.js"></script><script type="module" src="/_astro/a.js"></script>`;
  const named = await nameAhead(page('<title>x</title>'), (path) => Promise.resolve(files[path]));
  const line = (name: string) => `<link rel="modulepreload" href="/_astro/${name}">`;
  assert.equal(named, page(`<title>x</title>${line('b.js')}${line('c.js')}`));
});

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
