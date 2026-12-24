// Two rules for every style: colours come from tokens.css, and sides are logical, so Arabic is mirrored by itself.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const SRC = join(import.meta.dirname, '../../src');

/** Every line of CSS outside of tokens.css, with the file it stands in. */
const LINES = globSync('**/*.{astro,css}', { cwd: SRC })
  .filter((file) => !file.endsWith('tokens.css'))
  .flatMap((file) => {
    const text = readFileSync(join(SRC, file), 'utf8');
    const css = file.endsWith('.css')
      ? [text]
      : [...text.matchAll(/<style[^>]*>(.*?)<\/style>/gs)].map(([, one]) => one);
    const lines = css
      .join('\n')
      .replace(/\/\*.*?\*\//gs, '')
      .split('\n');
    return lines.map((line) => ({ file, line: line.trim() }));
  });

const found = (pattern: RegExp) => LINES.filter(({ line }) => pattern.test(line));

test('colours come from tokens.css', () => {
  assert.deepEqual(found(/:.*(#[\da-f]{3,8}\b|\b(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(\s*[\d.])/i), []);
  assert.deepEqual(found(/:.*(?<![\w-])(white|black|red|gr[ae]y)(?![\w-])/), []);
});

test('sides are logical', () => {
  assert.deepEqual(found(/^(margin|padding|border)-(left|right|top|bottom)\b/), []);
  assert.deepEqual(found(/^((min-|max-)?(width|height)|left|right|top|bottom):/), []);
  assert.deepEqual(found(/^(text-align|float|clear): (left|right)\b/), []);
});
