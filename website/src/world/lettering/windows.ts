// Text made of lit windows: sets it as large as the building allows, and switches the windows on and off.
import { ARABIC_LARGE, ARABIC_SMALL, BOLD, LARGE, PICTURES, SMALL, SMALLEST, condensed } from './dots.ts';
import { SPACE, doubled, isBack, pictured, runsBack, writeLine, type Face, type Line } from './line.ts';

export interface WindowText {
  /** For every window 0, or the number of its letter counted from 1. Row by row, from the ground up. */
  cells: Uint8Array;
  columns: number;
  rows: number;
  letters: number;
  /** Middle of the cursor before the first letter and after each one, in windows from the lower left corner. */
  ends: { x: number; y: number }[];
  /** Width of the cursor, in windows. */
  cursor: number;
  /** Edges of the text with its cursor, in windows: left, bottom, right, top. */
  box: [number, number, number, number];
  /** 1 where somebody else is still awake. They live far enough from the letters. */
  awake: Uint8Array;
}

interface Size {
  face: Face;
  /** Every place of a letter is two windows wide and two high. */
  double: boolean;
  cursor: number;
}

const bold: Face = { latin: BOLD, capital: 10, capitalsOnly: false };
const large: Face = { latin: LARGE, arabic: ARABIC_LARGE, capital: 7, capitalsOnly: false };
const narrow: Face = { ...large, latin: condensed(LARGE), arabic: condensed(ARABIC_LARGE) };
const small: Face = { latin: SMALL, arabic: ARABIC_SMALL, capital: 5, capitalsOnly: true };
const smallest: Face = { ...small, latin: SMALLEST, arabic: condensed(ARABIC_SMALL) };

const HEADLINE: Size = { face: bold, double: false, cursor: 2.2 };
/** From large to small. The first one in which the text fits is taken. */
const SIZES: Size[] = [
  { face: bold, double: true, cursor: 3.6 },
  { face: large, double: true, cursor: 3 },
  { face: { ...large, arabic: ARABIC_SMALL }, double: true, cursor: 3 },
  { face: { ...narrow, arabic: undefined }, double: true, cursor: 3 },
  HEADLINE,
  { face: large, double: false, cursor: 1.7 },
  { face: narrow, double: false, cursor: 1.6 },
  // Capitals do without their accents, as on many signs, where the lines have to stand close.
  ...[small, { ...small, plain: true }, smallest, { ...smallest, plain: true }].map((face): Size => ({
    face,
    double: false,
    cursor: 1.4,
  })),
];
const LAST = SIZES[SIZES.length - 1];
/** Columns that stay dark at both ends of the building. */
const MARGIN = 1;
/** The cursor may stand past the last window, in front of the stair tower, which is this many windows wide. */
const TOWER = 1.6;
/** Dark columns between a text and its cursor. */
const gapOf = ({ double }: Size) => (double ? 2 : 1);

/** How wide a line may be, so that the cursor still finds its place on the building. */
const roomFor = (size: Size, columns: number) =>
  Math.min(columns - 2 * MARGIN, Math.floor(columns + TOWER - gapOf(size) - size.cursor));

const write = (text: string, { face, double }: Size, back: boolean) => {
  const line = writeLine(text, face, back);
  return double ? doubled(line) : line;
};

/** Fills lines one after the other and says which words stand in each. Null if a word is wider than a line. */
function fill(widths: number[], space: number, room: number): number[][] | null {
  const lines: number[][] = [];
  let used = Infinity;
  for (const [i, width] of widths.entries()) {
    if (width > room) return null;
    if (used + space + width <= room) {
      lines[lines.length - 1].push(i);
      used += space + width;
    } else {
      lines.push([i]);
      used = width;
    }
  }
  return lines;
}

/** As few lines as possible, and these as even as they can be, so that no short word is left alone. */
function even(widths: number[], space: number, room: number) {
  let best = fill(widths, space, room);
  for (let r = room - 1; best; r--) {
    const next = fill(widths, space, r);
    if (!next || next.length > best.length) break;
    best = next;
  }
  return best;
}

const isVowel = (c = '') => /^[aeiouy]/i.test(c.normalize('NFD'));

/** Cuts a word that is too wide in every size into even parts, close by where a syllable begins. */
function divide(word: string, back: boolean, room: number): string[] {
  const letters = [...word];
  const count = Math.ceil(write(word, LAST, back).width / room);
  const cuts = Array.from({ length: count - 1 }, (_, i) => {
    const middle = Math.round(((i + 1) * letters.length) / count);
    const near = [0, 1, -1, 2, -2].map((step) => middle + step);
    return near.find((at) => !isVowel(letters[at]) && isVowel(letters[at + 1])) ?? middle;
  });
  return [0, ...cuts].map((from, i) => letters.slice(from, cuts[i]).join(''));
}

/** Cuts a text that is wider than the building, wherever it has to be cut. */
function cut(text: string, size: Size, back: boolean, room: number): string[] {
  const letters = [...text.trim()];
  for (let n = letters.length; n > 0; n--) {
    const part = letters.slice(0, n).join('');
    if (n > 1 && write(part, size, back).width > room) continue;
    return [part, ...cut(letters.slice(n).join(''), size, back, room)];
  }
  return [];
}

/** Where a line stands: its height above the last one, and how far it has moved away from the middle. */
interface Spot {
  y: number;
  shift: number;
}

/** To both sides, the shortest way first. */
const SHIFTS = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6];

/** Lines as close as their letters allow, and even if there is room. Where a tail hangs down, the next line goes out of its way. */
function stack(lines: Line[], { face, double }: Size, rows: number, room: number): Spot[] {
  const least = face.capital * (double ? 2 : 1) + 1;
  const shifts = [0];
  const steps = lines.slice(1).map((lower, i) => {
    const start = shifts[i] - Math.round(lines[i].width / 2);
    const tails = [...lines[i]].filter(([, y]) => y < 2).map(([x, y]) => [x + start, y]);
    const needed = (shift: number) => {
      if (shift && Math.abs(shift) > (room - lower.width) / 2) return Infinity;
      const first = shift - Math.round(lower.width / 2);
      const top = new Map<number, number>();
      for (const [x, y] of lower) top.set(x + first, Math.max(top.get(x + first) ?? -99, y));
      return tails.reduce((step, [x, y]) => {
        for (const near of [-3, -2, -1, 0, 1, 2, 3]) step = Math.max(step, (top.get(x + near) ?? -99) - y + 2);
        return step;
      }, least);
    };
    let [step, best] = [needed(0), 0];
    for (const shift of step > least ? SHIFTS : []) {
      const next = needed(shift);
      if (next < step - 1) [step, best] = [next, shift];
    }
    shifts.push(best);
    return step;
  });
  const spots = (list: number[]) =>
    list.reduceRight((sum, step) => [sum[0] + step, ...sum], [0]).map((y, i): Spot => ({ y, shift: shifts[i] }));
  const same = spots(steps.map(() => Math.max(...steps)));
  return tall(lines, same) <= rows ? same : spots(steps);
}

const tall = (lines: Line[], spots: Spot[]) => spots[0].y + lines[0].high - lines[lines.length - 1].low + 1;
const MIDDLE: Spot = { y: 0, shift: 0 };

function arrange(text: string, columns: number, rows: number): WindowText {
  const words = text.normalize('NFC').split(/\s+/u).filter(Boolean);
  if (!words.length) return lay([], [], columns, rows, HEADLINE);

  const back = runsBack(text);
  const known = PICTURES[words.join(' ')];
  const picture = known && pictured(known.picture, known.below, back);
  if (picture && picture.width <= roomFor(HEADLINE, columns) && tall([picture], [MIDDLE]) <= rows)
    return lay([picture], [MIDDLE], columns, rows, { ...HEADLINE, face: { ...bold, capital: picture.high + 1 } });

  const widest = roomFor(LAST, columns);
  const parts = words.flatMap((word) => divide(word, back, widest));
  for (const size of SIZES) {
    if (!size.face.arabic && isBack(text)) continue;
    const room = roomFor(size, columns);
    const widths = parts.map((word) => write(word, size, back).width);
    const lines = even(widths, SPACE * (size.double ? 2 : 1), room)?.map((line) =>
      write(line.map((i) => parts[i]).join(' '), size, back),
    );
    if (!lines) continue;
    const spots = stack(lines, size, rows, room);
    if (tall(lines, spots) <= rows) return lay(lines, spots, columns, rows, size);
  }
  // Longer than any name: the lines are filled to the end, and only the last ones stay.
  const lines = cut(words.join(' '), LAST, back, widest).map((part) => write(part, LAST, back));
  while (lines.length > 1 && tall(lines, stack(lines, LAST, rows, widest)) > rows) lines.shift();
  return lay(lines, stack(lines, LAST, rows, widest), columns, rows, LAST);
}

/** Puts the lines in the middle of the building. */
function lay(lines: Line[], spots: Spot[], columns: number, rows: number, size: Size): WindowText {
  const { face, double, cursor } = size;
  const cells = new Uint8Array(columns * rows);
  const ends: WindowText['ends'] = [];
  let letters = 0;
  lines.forEach((line, i) => {
    // The capitals stand in the middle; what hangs below them only counts where the room is short.
    const middle = Math.round((rows - spots[0].y - face.capital * (double ? 2 : 1)) / 2);
    const ground = Math.min(Math.max(middle, -lines[lines.length - 1].low), rows - 1 - spots[0].y - lines[0].high);
    const { back } = line.ends[0];
    // In the middle, but the cursor needs its place too: some air, then itself.
    const spare = columns - line.width;
    const lean = Math.max(0, Math.min(Math.floor(spare / 2), Math.ceil(gapOf(size) + cursor - 0.8 - spare / 2)));
    const left = Math.round(spare / 2) + (spots[i].shift || (back ? lean : -lean));
    const y = ground + spots[i].y;
    for (const [dx, dy, letter] of line) {
      const [column, row] = [left + dx, y + dy];
      if (column >= 0 && column < columns && row >= 0 && row < rows)
        cells[row * columns + column] = letters + letter + 1;
    }
    const place = (x: number, back: boolean) => ({
      x: left + x + (back ? -1 : 1) * (gapOf(size) + cursor / 2),
      y: y + cursor * CURSOR_HEIGHT,
    });
    if (!i) ends.push(place(back ? line.width - cursor : cursor - 2, back));
    for (const end of line.ends) ends.push(place(end.x, end.back));
    letters += line.ends.length;
  });
  if (!ends.length) ends.push({ x: columns / 2, y: rows / 2 });
  const last = ends[ends.length - 1];
  const lit = [...cells.keys()].filter((i) => cells[i]);
  const across = [last.x - cursor / 2, last.x + cursor / 2, ...lit.flatMap((i) => [i % columns, (i % columns) + 1])];
  const up = [last.y, ...lit.flatMap((i) => [Math.floor(i / columns), Math.floor(i / columns) + 1])];
  const awake = cells.map((_, i) => (chance(i * 3 + 7) < 0.05 && alone(cells, i, columns, rows) ? 1 : 0));
  const box: WindowText['box'] = [Math.min(...across), Math.min(...up), Math.max(...across), Math.max(...up)];
  return { cells, columns, rows, letters, ends, cursor, box, awake };
}

/** No letter within two windows. */
function alone(cells: Uint8Array, i: number, columns: number, rows: number) {
  const [x, y] = [i % columns, Math.floor(i / columns)];
  for (let v = Math.max(0, y - 2); v <= Math.min(rows - 1, y + 2); v++)
    for (let u = Math.max(0, x - 2); u <= Math.min(columns - 1, x + 2); u++) if (cells[v * columns + u]) return false;
  return true;
}

/** The dot of the logo is flatter than wide: half its height, in rows, for each column of its width. */
const CURSOR_HEIGHT = (0.5 * 1.4 * 2.4) / (2.24 * 3);

const known = new Map<string, WindowText>();

/** Sets text on a grid of windows, in as many lines as it needs. */
export function setText(text: string, columns: number, rows: number): WindowText {
  const key = `${columns} ${rows} ${text}`;
  const set = known.get(key) ?? arrange(text, columns, rows);
  known.delete(key);
  known.set(key, set);
  if (known.size > 6) known.delete(known.keys().next().value!);
  return set;
}

const chance = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Not all lamps are equally strong, but almost. */
const strength = (i: number) => 0.95 + 0.05 * chance(i + 500);

/** A lamp comes on: a first flash, a moment of darkness, then light. */
const starting = (seconds: number) =>
  seconds <= 0 ? 0 : seconds < 0.03 ? 0.7 : seconds < 0.065 ? 0.25 : Math.min(1, 0.7 + (seconds - 0.065) * 4);

/** Brightness of every window, 0 to 1, when `typed` letters have been written. The last one is just coming on. */
export function typeWindows({ cells }: WindowText, typed: number, out: Float32Array) {
  for (let i = 0; i < cells.length; i++) {
    const written = typed - cells[i] + 1;
    out[i] = cells[i] ? starting(written * 0.3 - chance(i) * 0.15) * strength(i) : 0;
  }
}

/** Brightness of every window while one text takes the place of another. After half a second everything stands still. */
export function switchWindows(before: WindowText | null, now: WindowText, since: number, out: Float32Array) {
  for (let i = 0; i < now.cells.length; i++) {
    const [was, is] = [before?.cells[i], now.cells[i]];
    const wait = chance(i) * 0.17;
    if (was && is) out[i] = strength(i);
    else if (is) out[i] = starting(since - wait) * strength(i);
    else out[i] = was ? Math.min(1, Math.max(0, 1 - (since - wait) * 14)) * strength(i) : 0;
  }
}
