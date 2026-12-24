import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { colour } from '../../src/styles/tokens.ts';

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');

test('the browser bar gets the colour of our own bar, in both themes', () => {
  assert.equal(colour(css, 'band', 'light'), '#fff');
  assert.equal(colour(css, 'band', 'dark'), '#8e3b22');
});

test('a colour that is not in tokens.css stops the build', () => {
  assert.throws(() => colour(css, 'purple', 'light'), /--purple/);
  assert.throws(() => colour(':root { --band: #fff; }', 'band', 'dark'), /dark/);
});
