// The colours of tokens.css: every text and every sign stands out from its ground, in both themes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const css = readFileSync(join(import.meta.dirname, '../../src/styles/tokens.css'), 'utf8');

/** The colours in the block that starts with this selector. */
function colours(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `tokens.css has no ${selector}`);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[\da-f]+)/gi)].map(([, name, colour]) => [name, colour]),
  );
}

const light = colours(':root');
const dark = colours(":root[data-theme='dark']");

function luminance(colour: string) {
  const digits = colour.length === 4 ? colour.replace(/[\da-f]/gi, '$&$&') : colour;
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(digits.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string) {
  const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

/** The least contrast by WCAG AA: 4.5 for words, 3 for signs, lines and the ring around what has the focus. */
const PAIRS: [name: string, ground: string, least: number][] = [
  ['ink', 'paper', 4.5],
  ['soft', 'paper', 4.5],
  ['band-ink', 'band', 4.5],
  ['band-soft', 'band', 4.5],
  ['on-red', 'red', 4.5],
  ['on-picture', 'night', 4.5],
  ['idle', 'paper', 3],
  ['line', 'paper', 3],
  ['dot', 'paper', 3],
  ['band-idle', 'band', 3],
  ['band-dot', 'band', 3],
  ['focus', 'paper', 3],
  ['focus', 'focus-gap', 3],
];

for (const [theme, set] of Object.entries({ light, dark: { ...light, ...dark } }))
  test(`words and signs stand out in the ${theme} theme`, () => {
    for (const [name, ground, least] of PAIRS) {
      const reached = contrast(set[name], set[ground]);
      assert.ok(reached >= least, `--${name} on --${ground}: ${reached.toFixed(2)} instead of ${least}`);
    }
  });

test('the dark theme looks the same when the device asks for it and when a visitor chooses it', () => {
  assert.deepEqual(colours(":root:not([data-theme='light'])"), dark);
});
