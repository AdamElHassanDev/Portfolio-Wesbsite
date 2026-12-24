// Two rules for every style: colours come from tokens.css, and sides are logical, so Arabic is mirrored by itself.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const SRC = join(import.meta.dirname, '../../src');

/** Every declaration on one line, however many it has in the file. */
const split = (css: string) =>
  css
    .replace(/\/\*.*?\*\//gs, '')
    .split(/[;{}]/)
    .map((part) => part.replace(/\s+/g, ' ').trim());

/** All CSS outside of tokens.css, with the file it stands in. */
const RULES = globSync('**/*.{astro,css}', { cwd: SRC })
  .filter((file) => !file.endsWith('tokens.css'))
  .flatMap((file) => {
    const text = readFileSync(join(SRC, file), 'utf8');
    const css = file.endsWith('.css')
      ? [text]
      : [...text.matchAll(/<style[^>]*>(.*?)<\/style>/gs)].map(([, one]) => one);
    return split(css.join('\n')).map((rule) => ({ file, rule }));
  });

const found = (pattern: RegExp) => RULES.filter(({ rule }) => pattern.test(rule));

const NUMBERS = /:.*(#[\da-f]{3,8}\b|\b(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(\s*[\d.])/i;
const NAMES = /:.*(?<![\w-])(white|black|red|gr[ae]y)(?![\w-])/;

test('colours come from tokens.css', () => {
  assert.deepEqual(found(NUMBERS), []);
  assert.deepEqual(found(NAMES), []);
  const sky = split(
    'a { color: var(--ink); background: linear-gradient(\n    to top,\n    #1b2a3c,\n    white\n  ); }',
  );
  assert.ok(sky.some((rule) => NUMBERS.test(rule)) && sky.some((rule) => NAMES.test(rule)), 'also in a long value');
});

test('sides are logical', () => {
  assert.deepEqual(found(/^((scroll-)?(margin|padding)|border)-(left|right|top|bottom)\b/), []);
  assert.deepEqual(found(/^((min-|max-)?(width|height)|left|right|top|bottom):/), []);
  assert.deepEqual(found(/^(text-align|float|clear): (left|right)\b/), []);
});
