import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bondPicture, clad, layStones, type Piece } from '../../src/world/scene/masonry.ts';
import { OPENINGS } from '../../src/world/scene/openings.ts';
import { COURSES, SHORT, SIDES } from '../../src/world/scene/plan.ts';

const sides = layStones();
const side = (name: string) => sides.find((s) => s.name === name)!;
const width = ({ from, to }: Piece) => to - from;
const isRough = ({ face }: Piece) => face === 'rough';

/** Every course with its name, for messages. */
const courses = sides.flatMap(({ name, first, courses }) =>
  courses.map((pieces, i) => ({ name: `${name}, course ${first + i}`, pieces, under: courses[i - 1] ?? [] })),
);

test('the stones of a course stand side by side without a gap', () => {
  for (const { name, pieces } of courses)
    for (const [i, { from }] of pieces.entries()) if (i) assert.equal(from, pieces[i - 1].to, name);
});

test('no stone is much thinner than the others', () => {
  for (const { name, pieces } of courses)
    for (const piece of pieces.filter(isRough)) {
      assert.ok(width(piece) >= 24, `a stone of ${width(piece)} cm: ${name}`);
      assert.ok(width(piece) <= 61, `a stone of ${width(piece)} cm: ${name}`);
    }
  // Frames may be a little narrower, but never slivers.
  for (const { name, pieces } of courses) for (const piece of pieces) assert.ok(width(piece) >= 20, name);
});

test('no joint stands above a joint', () => {
  // Along a frame the joint goes straight up, as its stones are taller than a course.
  const inside = (pieces: Piece[]) =>
    pieces.filter((p, i) => i && isRough(p) && isRough(pieces[i - 1])).map((p) => p.from);
  for (const { name, pieces, under } of courses)
    for (const joint of inside(pieces))
      for (const other of inside(under)) assert.ok(Math.abs(joint - other) >= 5, `two joints at ${joint} cm: ${name}`);
});

test('the stones at a corner show their long and their short side in turn, on both walls', () => {
  const isLong = (piece?: Piece) => width(piece!) > 50;
  for (const [a, b] of [
    ['south', 'west'],
    ['south', 'east'],
    ['north', 'east'],
    ['north', 'west'],
  ]) {
    // Every wall runs from west to east or from north to south, so it meets the other one at its beginning or its end.
    const [atEnd, otherAtEnd] = [b === 'east', a === 'south'];
    for (let c = 0; c < 14; c++) {
      const [here, there] = [side(a).courses[c], side(b).courses[c]];
      const long = isLong(here.at(atEnd ? -1 : 0));
      assert.notEqual(long, isLong(there.at(otherAtEnd ? -1 : 0)), `${a} and ${b}, course ${c}`);
      // They are two courses high.
      if (c > 1) assert.notEqual(long, isLong(side(a).courses[c - 2].at(atEnd ? -1 : 0)), `${a}, course ${c}`);
    }
  }
});

test('every window and door has its frame', () => {
  for (const [name, openings] of Object.entries(OPENINGS)) {
    const { courses } = side(name === 'aboveEast' ? 'east' : name);
    for (const { from, to } of openings) {
      const [left, right] = [from, to].map((x) => Math.round((x + 8) * 100));
      const beside = courses.filter((pieces) => pieces.some((p) => p.from === left && p.to === right));
      assert.ok(beside.length >= 4, `${name} from ${from}`);
      for (const pieces of beside) {
        const at = pieces.findIndex((p) => p.from === left);
        assert.ok(!isRough(pieces[at - 1]) && !isRough(pieces[at + 1]), `rough stones at an opening: ${name}`);
      }
    }
  }
});

test('the plan tells for every place of a wall which stone lies there', () => {
  // Read just as the shader reads it.
  const { data, width: columns, height } = bondPicture();
  const rows = SIDES * COURSES;
  assert.equal(sides.length, SIDES);
  assert.equal(height, rows * 4);
  assert.equal(data.length, columns * height * 4);
  const pixel = (column: number, row: number) => [...data.subarray((row * columns + column) * 4).subarray(0, 4)];
  for (const [number, { name, first, courses }] of sides.entries())
    courses.forEach((pieces, i) => {
      const row = number * COURSES + first + i;
      const [start, end] = [pieces[0].from, pieces[pieces.length - 1].to];
      for (let x = Math.max(0, start) + 0.5; x < end; x += 3) {
        const column = Math.floor(x / 16);
        const at = x - column * 16;
        const [left, right, last, joined] = pixel(column, row);
        const isNext = at >= right;
        const [from, to] = isNext
          ? [column * 16 + right, column * 16 + last]
          : [column * 16 - left, column * 16 + right];
        const found = pieces.find((p) => x >= p.from && x < p.to)!;
        const where = `${name}, course ${first + i}, ${x} cm`;
        assert.equal((joined >> (isNext ? 2 : 0)) & 3, (found.below ? 1 : 0) + (found.above ? 2 : 0), where);
        const paint = pixel(column, row + rows * (isNext ? 2 : 1));
        assert.deepEqual(paint, found.paint, where);
        // A number of the plan ends at 255.
        if (column * 16 - found.from < 255) assert.equal(from, found.from, where);
        if (found.to - column * 16 < 255) assert.equal(to, found.to, where);
      }
    });
});

test('the short plan for weak graphics cards tells the same', () => {
  const { data, width: columns } = bondPicture();
  const rows = SIDES * COURSES;
  const linear = (colour: string) => [1, 3, 5].map((i) => (parseInt(colour.slice(i, i + 2), 16) / 255) ** 2.2);
  for (const [number, { name, first, courses }] of sides.entries()) {
    const wall = linear(clad(name).colour as string);
    courses.forEach((pieces, i) => {
      const row = 3 * rows + number * COURSES + first + i;
      for (let x = Math.max(0, pieces[0].from) + 0.5; x < pieces[pieces.length - 1].to; x += 3) {
        const column = Math.floor(x / 16);
        const at = x - column * 16;
        const pixel = data.subarray((row * columns + column) * 4).subarray(0, 4);
        const right = pixel[1] & 63;
        const [side, colour] = at < right ? [pixel[0], pixel[2]] : [pixel[1], pixel[3]];
        const found = pieces.find((p) => x >= p.from && x < p.to)!;
        const where = `${name}, course ${first + i}, ${x} cm`;
        assert.equal(side >> 6, (found.below ? 1 : 0) + (found.above ? 2 : 0), where);
        const near = Math.min(x - found.from, found.to - x);
        if (near < 4) assert.equal(Math.min(at + (pixel[0] & 63), Math.abs(right - at)), near, where);
        const light = SHORT.dark + SHORT.light * (colour & 15);
        const blue = SHORT.warm + SHORT.blue * (colour >> 4);
        [1 + SHORT.red * blue, 1, 1 + blue].forEach((part, k) =>
          assert.ok(Math.abs(light * part - found.paint![k] / 255 / wall[k]) < 0.045, where),
        );
      }
    });
  }
});

test('a stone has one colour in all its courses, and at a corner on both walls', () => {
  for (const { name, pieces, under } of courses)
    for (const piece of pieces)
      if (piece.below) assert.deepEqual(piece.paint, under.find((p) => p.from === piece.from)?.paint, name);
  for (let c = 0; c < 14; c++)
    assert.deepEqual(side('south').courses[c][0].paint, side('west').courses[c].at(-1)?.paint, `course ${c}`);
});
