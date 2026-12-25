// Older browsers skip what they do not know: a whole rule for a question they cannot read, a size for a unit they have
// not learned. The build writes the styles so that they never have to, see tools/lib/older.ts.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const FOLDER = join(process.env.DIST ?? join(import.meta.dirname, '../../dist'), '_astro');
const FILES = readdirSync(FOLDER).filter((name) => name.endsWith('.css'));

interface Declaration {
  text: string;
  /** Everything around it, for example "@media (min-width:40rem)" and the selector. */
  around: string[];
}

function declarations(styles: string) {
  const found: Declaration[] = [];
  const around: string[] = [];
  for (const [, text, end] of styles.matchAll(/([^{};]*)([{};])/g)) {
    if (end === '{') around.push(text);
    else if (text) found.push({ text, around: [...around] });
    if (end === '}') around.pop();
  }
  return found;
}

const all = FILES.flatMap((name) => declarations(readFileSync(join(FOLDER, name), 'utf8')));
const outside = (part: RegExp) => (declaration: Declaration) => !declaration.around.some((outer) => part.test(outer));
const show = ({ text, around }: Declaration) => `${around.join(' { ')} { ${text}`;

test('there are styles', () => assert.ok(all.length > 500));

test('screens are asked for in the old way: (max-width: 40rem), not (width <= 40rem)', () =>
  assert.deepEqual(all.filter(({ around }) => around.some((outer) => /^@media.*[<>]/.test(outer))).map(show), []));

for (const [what, newer, part] of [
  ['the height of a window with its bars', /\d[sld]v(h|w|min|max|b|i)\b/, /^@supports \(height:1svh\)/],
  ['a part of a container', /\dcq(w|h|i|b|min|max)\b/, /^(@container|@supports \(inline-size:1cqi\))/],
  ['the height of a line of the page', /\dr?lh\b/, /^@supports \(width:1rlh\)/],
  ['a mix of two colours', /color-mix\(/, /^@supports \(color:color-mix\(/],
] as const)
  test(`only browsers that know ${what} are given it`, () => {
    const using = all.filter(({ text }) => newer.test(text));
    assert.ok(using.length > 0);
    assert.deepEqual(using.filter(outside(part)).map(show), []);
  });

test('nothing that is moved or turned stays where it is', () =>
  // The short forms came later than "transform". What moves with scrolling is only for browsers that know them, and so is
  // the dot on the line of the control: it stands at `--at`.
  assert.deepEqual(
    all
      .filter(({ text }) => /^(translate|rotate|scale):/.test(text) && !text.includes('--at'))
      .filter(outside(/^@(keyframes|supports)/))
      .map(show),
    [],
  ));
