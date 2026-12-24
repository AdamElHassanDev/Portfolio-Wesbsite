import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as sheets from '../../src/world/lettering/dots.ts';
import { join } from '../../src/world/lettering/joining.ts';
import { setText, switchWindows, typeWindows, type WindowText } from '../../src/world/lettering/windows.ts';

const GRIDS = [
  [48, 24],
  [72, 20],
] as const;

const NAMES = [
  'Software',
  'Logiciels',
  'برمجيات',
  'Cedar Bakery',
  'مطعم الأرز',
  'Garage 24',
  'a',
  'BMW & Co',
  'Électricité Générale',
  'International Construction',
  'مؤسسة الحسن للكهرباء',
  'صيدلية النور 24',
  'Café مطعم',
  '+961 3 601 360',
];

/** The windows of one letter, as columns and rows. */
function windowsOf({ cells, columns }: WindowText, letter: number) {
  return [...cells.keys()]
    .filter((i) => cells[i] === letter)
    .map((i) => ({ column: i % columns, row: Math.floor(i / columns) }));
}
const lit = (text: WindowText) => text.cells.filter(Boolean).length;
const lineCount = (text: WindowText) => new Set(text.ends.slice(1).map((e) => e.y)).size;

test('every dot of a letter stands inside its picture', () => {
  for (const alphabet of [sheets.BOLD, sheets.LARGE, sheets.SMALL, sheets.SMALLEST, sheets.ARABIC_LARGE])
    for (const [name, { width, dots }] of alphabet)
      for (const [x, y] of dots) assert.ok(x < width && y > -5 && y < 10, `${name} at ${x}, ${y}`);
});

test('every letter of a name has light, on both buildings', () => {
  for (const [columns, rows] of GRIDS)
    for (const name of NAMES) {
      const text = setText(name, columns, rows);
      const letters = [...name].filter((c) => c !== ' ');
      const drawn = new Set(text.cells.filter(Boolean));
      // Lam and alef share one drawing.
      const pairs = name.match(/ل[اأإآ]/g)?.length ?? 0;
      assert.equal(drawn.size, letters.length - pairs, name);
      assert.equal(text.ends.length, text.letters + 1, name);
    }
});

test('a name stands in the middle and as large as possible', () => {
  const heights = ['Ali', 'Cedar', 'Restaurant Khoury', 'Restaurant Khoury et Fils Batroun'].map((name) => {
    const text = setText(name, 48, 24);
    const rows = windowsOf(text, 1).map((w) => w.row);
    return Math.max(...rows) - Math.min(...rows) + 1;
  });
  assert.deepEqual(heights, [20, 10, 5, 5]);

  const columns = [...setText('Cedar', 48, 24).cells.entries()].filter(([, letter]) => letter).map(([i]) => i % 48);
  assert.ok(Math.abs(Math.min(...columns) - (47 - Math.max(...columns))) <= 1);
});

test('the cursor never stands beside the building', () => {
  for (const [columns, rows] of GRIDS)
    for (const name of [...NAMES, 'Sami', 'Rana', 'Shop', 'Jbeil', 'Haddad', 'Market', 'Flowers', 'حداد', 'خشب حداد']) {
      const [left, , right] = setText(name, columns, rows).box;
      assert.ok(left > -1.7 && right < columns + 1.7, `${name}: ${left} to ${right}`);
    }
});

test('names of up to 30 letters keep their words whole', () => {
  for (const [columns, rows] of GRIDS)
    for (const name of ['Supermarché Khoury et Fils', 'International Trading Company', 'شركة النور للتجارة العامة']) {
      const text = setText(name, columns, rows);
      assert.equal(text.letters, [...name].length - (lineCount(text) - 1), name);
    }
});

test('a word wider than the building is cut into even parts where a syllable begins', () => {
  const linesOf = (name: string) => {
    const lines: string[] = [];
    const { ends } = setText(name, 48, 24);
    [...name].forEach((c, i) => {
      if (i && ends[i + 1].y === ends[i].y) lines[lines.length - 1] += c;
      else lines.push(c);
    });
    return lines;
  };
  assert.deepEqual(linesOf('Électroménager'), ['Électro', 'ménager']);
  assert.deepEqual(linesOf('Supermarchés'), ['Super', 'marchés']);
  assert.deepEqual(linesOf('Quincaillerie'), ['Quincaillerie']);
});

test('small capitals keep their accents while there is room above them', () => {
  const height = (name: string) => {
    const rows = windowsOf(setText(name, 48, 24), 1).map((w) => w.row);
    return Math.max(...rows) - Math.min(...rows) + 1;
  };
  assert.equal(height('Établissement Khoury'), 8);
  assert.equal(height('Etablissement Khoury'), 5);
  assert.equal(height('Établissements Khoury Frères'), 5);
});

test('a text that is far too long is cut, but its end stays', () => {
  const text = setText('Electromechanical '.repeat(6), 48, 24);
  assert.ok(lit(text) > 100);
  assert.ok(windowsOf(text, text.letters).length > 0);
});

test('Arabic runs from the right, numbers in it from the left', () => {
  const text = setText('فرن 24', 72, 20);
  const middle = (letter: number) => {
    const list = windowsOf(text, letter).map((w) => w.column);
    return list.reduce((sum, x) => sum + x, 0) / list.length;
  };
  assert.ok(middle(1) > middle(3) && middle(3) > middle(5));
  assert.ok(middle(5) < middle(6));
  assert.ok(text.ends[text.letters].x < middle(5));
});

test('a line without letters keeps the direction of the text', () => {
  const text = setText('صيدلية الأرز 24', 48, 24);
  const [last, digit] = [text.ends[text.letters], windowsOf(text, text.letters)];
  assert.ok(last.x < Math.min(...digit.map((w) => w.column)));
  assert.equal(lineCount(setText('صيدلية ( 24 )', 48, 24)), 2);
});

test('letters of two lines never touch, whatever hangs down', () => {
  for (const [columns, rows] of GRIDS)
    for (const name of [...NAMES, 'Garage 24', 'Gym Beirut', 'Oggi Pizzeria', 'Hajj Group Shop', 'مطعم الأرز والجبل']) {
      const text = setText(name, columns, rows);
      const line = (i: number) => (text.cells[i] ? text.ends[text.cells[i]].y : 0);
      for (const i of text.cells.keys())
        for (const near of [i + 1, i + columns - 1, i + columns, i + columns + 1])
          if (line(i) && line(near)) assert.equal(line(i), line(near), name);
    }
});

test('Arabic letters take the shape that their neighbours ask for', () => {
  const shapes = (word: string) =>
    join([...word], 0, sheets.ARABIC_LARGE).map(({ glyph }) =>
      [...sheets.ARABIC_LARGE].find(([, g]) => g === glyph)?.[0].slice(0, -2),
    );
  assert.deepEqual(shapes('برمجيات').reverse(), ['beh', 'reh', 'meem', 'hah', 'beh', 'alef', 'beh']);
  assert.deepEqual(shapes('الأرز').reverse(), ['alef', 'shortla', 'reh', 'reh']);
  const [last, middle, first] = join([...'سعد'], 0, sheets.ARABIC_LARGE);
  assert.equal(first.glyph, sheets.ARABIC_LARGE.get('seen-i'));
  assert.equal(middle.glyph, sheets.ARABIC_LARGE.get('ain-m'));
  assert.equal(last.glyph, sheets.ARABIC_LARGE.get('dal-z'));
});

test('letters come on one after the other', () => {
  const text = setText('Software', 48, 24);
  const out = new Float32Array(48 * 24);
  const count = () => out.filter((v) => v > 0.5).length;
  typeWindows(text, 0, out);
  assert.equal(count(), 0);
  let before = 0;
  for (let typed = 1; typed <= 8; typed++) {
    typeWindows(text, typed, out);
    assert.ok(count() > before, `letter ${typed}`);
    for (const { column, row } of windowsOf(text, typed + 1)) assert.equal(out[row * 48 + column], 0);
    before = count();
  }
  typeWindows(text, 9, out);
  assert.ok(text.cells.every((letter, i) => (letter ? out[i] > 0.9 : out[i] === 0)));
});

test('after half a second only the new text has light', () => {
  const [before, now] = [setText('Ceda', 48, 24), setText('Cedar', 48, 24)];
  const out = new Float32Array(48 * 24);
  switchWindows(before, now, 0, out);
  assert.ok(before.cells.every((letter, i) => !letter || out[i] > 0.9));
  switchWindows(before, now, 0.5, out);
  assert.ok(now.cells.every((letter, i) => (letter ? out[i] > 0.9 : out[i] === 0)));
});

test('nobody else is awake close to a letter', () => {
  const { awake, cells } = setText('Cedar Bakery', 48, 24);
  const others = [...awake.keys()].filter((i) => awake[i]);
  assert.ok(others.length > 5);
  for (const i of others) for (const near of [i - 1, i, i + 1, i - 48, i + 48]) assert.ok(!cells[near]);
});
