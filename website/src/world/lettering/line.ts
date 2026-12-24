// One line of text as lit and dark places on a grid, in any script and with both writing directions mixed.
import type { Alphabet, Glyph } from './dots.ts';
import { isArabic, join, type Mark, type Piece } from './joining.ts';

/** Lit places with the number of their character. Rows count upwards from the writing line. */
export class Line {
  readonly dots = new Map<number, number>();
  width = 0;
  /** Lowest and highest row with a lit place. */
  low = 0;
  high = 0;
  /** Where each character ends, in the direction of its writing. */
  readonly ends: { x: number; back: boolean }[] = [];

  at(x: number, y: number) {
    return this.dots.get(place(x, y)) ?? -1;
  }

  put(x: number, y: number, letter: number) {
    this.dots.set(place(x, y), letter);
    this.low = Math.min(this.low, y);
    this.high = Math.max(this.high, y);
  }

  *[Symbol.iterator](): Generator<[x: number, y: number, letter: number]> {
    for (const [key, letter] of this.dots) yield [(key >> 6) - 64, (key & 63) - 24, letter];
  }
}

const place = (x: number, y: number) => ((x + 64) << 6) | (y + 24);

export interface Face {
  latin: Alphabet;
  /** Missing where a face has only Latin letters. */
  arabic?: Alphabet;
  /** Rows of a capital letter. */
  capital: number;
  /** Small letters are written as capitals. */
  capitalsOnly: boolean;
  /** Accents fall away. */
  plain?: boolean;
}

/** Part of a line whose letters run in one direction. Spaces and signs have none of their own. */
interface Run {
  pieces: Piece[];
  back?: boolean;
}

/** Dark columns between two words. */
export const SPACE = 3;
const EXPANDED: Record<string, string> = {
  æ: 'ae',
  Æ: 'AE',
  œ: 'oe',
  Œ: 'OE',
  ß: 'ss',
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  '’': "'",
  '‘': "'",
  '“': '"',
  '”': '"',
  '«': '"',
  '»': '"',
  '–': '-',
  '—': '-',
  '•': '.',
  '،': ',',
  '؛': ';',
  '؟': '?',
  '…': '...',
};
const SIGN = /^[^\p{L}\p{N}]$/u;
const MIRRORED: Record<string, string> = { '(': ')', ')': '(' };

/** Is this written from right to left? */
export const isBack = (c: string) => /\p{Script=Arabic}|\p{Script=Hebrew}/u.test(c);
/** Arabic digits stand for the same numbers; the building writes them all in one way. */
const western = (c: string) => c.replace(/[٠-٩]/, (d) => String(d.charCodeAt(0) - 0x660));

/** Dots and accents, as shifts from the place where a letter keeps them. */
const MARKS: Record<Mark, [x: number, y: number][][]> = {
  one: [[[0, 0]]],
  two: [
    [
      [-1, 0],
      [1, 0],
    ],
    [
      [0, 0],
      [1, 0],
    ],
    [
      [-1, 0],
      [0, 0],
    ],
  ],
  three: [
    [
      [-1, 0],
      [1, 0],
      [0, 1],
    ],
  ],
  hamza: [
    [
      [0, 0],
      [1, 0],
    ],
    [
      [-1, 0],
      [0, 0],
    ],
  ],
  madda: [
    [
      [-1, 0],
      [0, 0],
      [1, 0],
    ],
  ],
};
const ACCENTS: Record<string, [x: number, y: number][]> = {
  '\u0300': [
    [0, 0],
    [-1, 1],
  ],
  '\u0301': [
    [0, 0],
    [1, 1],
  ],
  '\u0302': [
    [-1, 0],
    [0, 1],
    [1, 0],
  ],
  '\u0303': [
    [-1, 0],
    [0, 1],
    [1, 0],
    [2, 1],
  ],
  '\u0304': [
    [-1, 0],
    [0, 0],
    [1, 0],
  ],
  '\u0306': [
    [-1, 1],
    [0, 0],
    [1, 1],
  ],
  '\u0307': [[0, 0]],
  '\u0308': [
    [-1, 0],
    [1, 0],
  ],
  '\u030a': [
    [-1, 0],
    [0, 1],
    [1, 0],
  ],
  '\u030c': [
    [-1, 1],
    [0, 0],
    [1, 1],
  ],
};
const CEDILLA: [x: number, y: number][] = [
  [0, -1],
  [0, -2],
  [-1, -2],
];

/** A letter with its accents, or null when the alphabet does not know it. */
function accented(c: string, { latin, plain }: Face): Glyph | null {
  const known = latin.get(c);
  if (known) return known;
  const [base, ...marks] = c.normalize('NFD');
  const body = latin.get(marks.length && base === 'i' ? 'ı' : base);
  if (!body || !marks.length) return null;
  if (plain) return body;
  const top = Math.max(...body.dots.map(([, y]) => y));
  const middle = Math.floor((body.width - 1) / 2);
  const dots = marks.flatMap((m) =>
    m === '\u0327' || m === '\u0328'
      ? CEDILLA.map(([x, y]) => [middle + x, y])
      : (ACCENTS[m] ?? []).map(([x, y]) => [middle + x, top + 2 + y]),
  ) as Glyph['dots'];
  return { width: body.width, dots: [...body.dots, ...dots] };
}

/** Splits text into runs of one direction and one way of drawing. */
function split(characters: string[], face: Face): Run[] {
  const runs: Run[] = [];
  const single = (glyph: Glyph, letter: number, back?: boolean) =>
    runs.push({ pieces: [{ glyph, letter, joined: false }], back });
  const collect = (from: number, belongs: (c: string) => boolean) => {
    let to = from + 1;
    while (to < characters.length && belongs(characters[to])) to++;
    return characters.slice(from, to);
  };
  const latin = (c: string) => accented(face.capitalsOnly ? c.toUpperCase() : c, face);
  const unknown = (c: string) => c !== ' ' && !isArabic(c) && !latin(western(c)) && !EXPANDED[c];

  for (let i = 0; i < characters.length; i++) {
    const c = western(characters[i]);
    if (c === ' ') runs.push({ pieces: [{ glyph: { width: SPACE - 2, dots: [] }, letter: i, joined: false }] });
    else if (isArabic(c)) {
      const word = collect(i, isArabic);
      runs.push({ pieces: join(word, i, face.arabic!), back: true });
      i += word.length - 1;
    } else if (unknown(c)) {
      const rest = collect(i, unknown);
      single(drawn(rest.join(''), face.capital + 3), i + rest.length - 1, isBack(c));
      i += rest.length - 1;
    } else {
      const sign = SIGN.test(c);
      for (const part of EXPANDED[c] ?? c) single(latin(part)!, i, sign ? undefined : false);
    }
  }
  return runs;
}

/** Puts runs in the order in which they stand on the wall. A sign between two runs of one direction goes along with them. */
function arrange(runs: Run[], back: boolean, { latin }: Face): Piece[] {
  const strong = (from: number, step: number) => {
    let i = from;
    while (runs[i] && runs[i].back === undefined) i += step;
    return runs[i]?.back ?? back;
  };
  const groups: { back: boolean; runs: Run[] }[] = [];
  runs.forEach((run, i) => {
    const [before, after] = [strong(i, -1), strong(i, 1)];
    const way = run.back ?? (before === after ? before : back);
    if (groups.at(-1)?.back !== way) groups.push({ back: way, runs: [] });
    groups.at(-1)!.runs.push(run);
  });
  const mirrored = (run: Run): Run => ({
    ...run,
    pieces: run.pieces.map((p) => {
      const sign = Object.keys(MIRRORED).find((c) => latin.get(c) === p.glyph);
      return sign ? { ...p, glyph: latin.get(MIRRORED[sign])! } : p;
    }),
  });
  const ordered = groups.map((g) => (g.back ? g.runs.map(mirrored).reverse() : g.runs));
  return (back ? ordered.reverse() : ordered).flat().flatMap((run) => run.pieces);
}

/** The direction of a text is that of its first letter. */
export const runsBack = (text: string) => isBack(/\p{L}/u.exec(text)?.[0] ?? '');

/** A whole word drawn as one picture. The numbers in it say which letter a window belongs to. */
export function pictured(picture: string, below: number, back: boolean): Line {
  const line = new Line();
  const rows = picture.trim().split('\n');
  line.width = rows[0].length;
  rows.forEach((row, j) =>
    [...row].forEach((c, x) => {
      if (c !== '.') line.put(x, rows.length - 1 - j - below, Number(c) - 1);
    }),
  );
  let x = back ? line.width : 0;
  for (let i = 0; i <= Math.max(...line.dots.values()); i++) {
    for (const [at, , letter] of line) if (letter === i) x = back ? Math.min(x, at) : Math.max(x, at + 1);
    line.ends.push({ x, back });
  }
  return line;
}

/** `back`: the whole text, of which this may be a part, runs from right to left. */
export function writeLine(text: string, face: Face, back = runsBack(text)): Line {
  const characters = [...text];
  const pieces = arrange(split(characters, face), back, face);
  const line = new Line();
  const starts = pieces.map((piece, i) => {
    const x = line.width + (i && !pieces[i - 1].joined ? 1 : 0);
    line.width = x + piece.glyph.width;
    for (const [dx, dy] of piece.glyph.dots) line.put(x + dx, dy, piece.letter);
    return x;
  });
  pieces.forEach(({ glyph, letter, above, below }, i) => {
    if (above && glyph.above) mark(line, starts[i], glyph.above, MARKS[above], letter);
    if (below && glyph.below) mark(line, starts[i], glyph.below, MARKS[below], letter);
  });
  pieces.forEach(({ glyph, letter }, i) => {
    const way = isBack(characters[letter]) || (back && SIGN.test(characters[letter]));
    line.ends[letter] = { x: way ? starts[i] : starts[i] + glyph.width, back: way };
  });
  for (let i = 0; i < characters.length; i++) line.ends[i] ??= line.ends[i - 1] ?? { x: 0, back };
  line.ends[characters.length - 1] = { x: back ? 0 : line.width, back };
  return line;
}

/** Dots stand free: the first drawing that touches nothing is taken, moved a little if it has to be. */
function mark(line: Line, start: number, [x, y]: [number, number], drawings: [number, number][][], letter: number) {
  const free = (px: number, py: number) => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (line.at(px + i, py + j) >= 0) return false;
    return true;
  };
  const tries = [0, -1, 1].flatMap((shift) => drawings.map((dots) => dots.map(([dx, dy]) => [x + dx + shift, y + dy])));
  const best = tries.find((dots) => dots.every(([dx, dy]) => free(start + dx, dy))) ?? tries[0];
  for (const [dx, dy] of best) line.put(start + dx, dy, letter);
}

/** Twice as large, with rounded corners: a dark place between two lit strokes takes their light. */
export function doubled(line: Line): Line {
  const out = new Line();
  for (let x = -1; x <= line.width; x++)
    for (let y = line.low - 1; y <= line.high + 1; y++) {
      const here = line.at(x, y);
      const [up, right, down, left] = [line.at(x, y + 1), line.at(x + 1, y), line.at(x, y - 1), line.at(x - 1, y)];
      const lit = (v: number) => v >= 0;
      const corner = (a: number, b: number, c: number, d: number) =>
        lit(a) === lit(b) && lit(a) !== lit(c) && lit(b) !== lit(d) ? a : here;
      const parts = [
        [0, 1, corner(left, up, down, right)],
        [1, 1, corner(up, right, left, down)],
        [0, 0, corner(left, down, up, right)],
        [1, 0, corner(right, down, up, left)],
      ];
      for (const [dx, dy, letter] of parts) if (letter >= 0) out.put(x * 2 + dx, y * 2 + dy, letter);
    }
  out.width = line.width * 2;
  out.ends.push(...line.ends.map((e) => ({ ...e, x: e.x * 2 })));
  return out;
}

/** Signs outside the alphabets, such as emoji or other scripts, are drawn by the browser and read back. */
function drawn(text: string, rows: number): Glyph {
  const board = 64;
  // Old phones have no canvas outside the page. There these signs stay dark.
  const g =
    'OffscreenCanvas' in globalThis &&
    new OffscreenCanvas(board * 6, board).getContext('2d', { willReadFrequently: true });
  if (!g) return { width: 1, dots: [] };
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.direction = isBack(text) ? 'rtl' : 'ltr';
  g.textAlign = 'left';

  let best: { clear: number; width: number; dots: Glyph['dots'] } = { clear: -1, width: 1, dots: [] };
  for (const size of [rows * 0.95, rows * 1.05, rows * 1.15])
    for (const shift of [0, 0.33, 0.66]) {
      g.clearRect(0, 0, board * 6, board);
      g.font = `600 ${size}px sans-serif`;
      g.fillText(text, 4 + shift, board / 2 + shift);
      const { data, width } = g.getImageData(0, 0, board * 6, board);
      const light = Float32Array.from({ length: data.length / 4 }, (_, i) => {
        const [r, green, b, a] = data.subarray(i * 4, i * 4 + 4);
        return ((r * 0.3 + green * 0.6 + b * 0.1) * a) / 65025;
      });
      const most = Math.max(...light);
      if (!most) continue;
      const cells = [...light].map((v, i) => ({ x: i % width, y: Math.floor(i / width), v: v / most }));
      const seen = cells.filter(({ v }) => v > 0.08);
      const lit = seen.filter(({ v }) => v > 0.55);
      const clear = seen.reduce((sum, { v }) => sum + Math.abs(v - 0.55), 0) / seen.length;
      if (clear <= best.clear || !lit.length) continue;
      const [left, right] = [Math.min(...lit.map((c) => c.x)), Math.max(...lit.map((c) => c.x))];
      const bottom = Math.max(...lit.map((c) => c.y));
      best = { clear, width: right - left + 1, dots: lit.map(({ x, y }) => [x - left, bottom - y - 1]) };
    }
  return best;
}
