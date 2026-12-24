// Text made of lit windows. Latin letters use the classic five by seven dot letters of small displays;
// everything else, Arabic for example, is drawn very small and read back dot by dot.

/** Five columns of seven dots for each character from the space to the small z. */
const DOTS =
  '0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0005030000 001c224100 0041221c00 2a1c7f1c2a 08083e0808 0050300000 0808080808 0000606000 2010080402 3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906 3e415d594e 7e1111117e 7f49494936 3e41414122 7f4141413e 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040 0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 0c5252523e 7f08040478 00447d4000 2040443d00 7f10284400 00417f4000 7c04180478 7c08040478 3844444438 7c14141408 081414187c 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844 0c5050503c 4464544c44'.split(
    ' ',
  );

/** One line of text: columns of dots as bits, each with the letter it belongs to. */
interface Line {
  columns: [bits: number, letter: number][];
  height: number;
}

export interface WindowText {
  /** For every window 0, or the number of its letter counted from 1. Row by row, from the ground up. */
  cells: Uint8Array;
  columns: number;
  rows: number;
  letters: number;
  /** Where the typing dot stands after each letter, in windows. */
  ends: { x: number; y: number }[];
}

function latin(c: string): number[] | null {
  if (c === ' ') return [0, 0, 0];
  const dots = DOTS[c.charCodeAt(0) - 32];
  if (!dots) return null;
  const columns = [0, 2, 4, 6, 8].map((i) => parseInt(dots.slice(i, i + 2), 16));
  while (columns.length > 1 && columns[0] === 0) columns.shift();
  while (columns.length > 1 && columns[columns.length - 1] === 0) columns.pop();
  return columns;
}

function drawLatin(text: string): Line {
  const columns: Line['columns'] = [];
  [...text].forEach((c, i) => {
    if (i) columns.push([0, i]);
    for (const bits of latin(c) ?? []) columns.push([bits, i]);
  });
  return { columns, height: 7 };
}

function drawAny(text: string, size: number, font: string): Line {
  const canvas = new OffscreenCanvas(400, size * 2);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (!g) return { columns: [], height: 1 };
  const rightToLeft = /[\u0590-\u08ff]/.test(text);
  g.font = `600 ${size}px ${font}`;
  g.textAlign = 'left';
  g.direction = rightToLeft ? 'rtl' : 'ltr';
  g.fillText(text, 4, size * 1.25);
  const { data, width, height } = g.getImageData(0, 0, canvas.width, canvas.height);
  const lit = (x: number, y: number) => data[(y * width + x) * 4 + 3] > 118;
  let [x0, x1, y0, y1] = [width, -1, height, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (lit(x, y)) [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
  if (x1 < 0) return { columns: [], height: 1 };
  const columns: Line['columns'] = [];
  const letters = [...text].length;
  const tall = Math.min(30, y1 - y0 + 1);
  for (let x = x0; x <= x1; x++) {
    let bits = 0;
    for (let y = 0; y < tall; y++) if (lit(x, y0 + y)) bits |= 1 << y;
    const t = (x - x0) / (x1 - x0 + 1);
    columns.push([bits, Math.floor((rightToLeft ? 1 - t : t) * letters * 0.999)]);
  }
  return { columns, height: tall };
}

/** Sets text on a grid of windows, in as many lines as it needs. */
export function setText(text: string, columns: number, rows: number, font = 'sans-serif'): WindowText {
  const draw = (t: string) => ([...t].every((c) => latin(c)) ? drawLatin(t) : drawAny(t, 13, font));
  const fits = (t: string) => draw(t).columns.length <= columns - 2;
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const longer = `${lines[lines.length - 1] ?? ''} ${word}`.trim();
    if (lines.length && fits(longer)) lines[lines.length - 1] = longer;
    else lines.push(...broken(word, fits));
  }

  const space = 2;
  const drawn = lines.map(draw);
  const height = () => drawn.reduce((sum, d) => sum + d.height + space, -space);
  while (drawn.length > 1 && height() > rows - 1) drawn.pop();

  const cells = new Uint8Array(columns * rows);
  const ends: WindowText['ends'] = [];
  let top = Math.max(0, Math.round((rows - height()) / 2));
  let letters = 0;
  for (const line of drawn) {
    const left = Math.max(0, Math.round((columns - line.columns.length) / 2));
    let most = -1;
    line.columns.forEach(([bits, letter], i) => {
      const x = left + i;
      most = Math.max(most, letter);
      for (let k = 0; k < line.height; k++)
        if (bits & (1 << k) && x < columns && top + k < rows)
          cells[(rows - 1 - top - k) * columns + x] = letters + letter + 1;
      ends[letters + letter] = { x: x + 1.4, y: rows - top - line.height + 0.5 };
    });
    letters += most + 1;
    top += line.height + space;
  }
  return { cells, columns, rows, letters, ends };
}

/** Cuts a word that is wider than the building into pieces that fit. */
function broken(word: string, fits: (t: string) => boolean) {
  const out: string[] = [];
  let rest = [...word];
  while (rest.length && !fits(rest.join(''))) {
    let n = rest.length;
    while (n > 1 && !fits(rest.slice(0, n).join(''))) n--;
    n = Math.min(n, Math.ceil(rest.length / 2));
    out.push(rest.slice(0, n).join(''));
    rest = rest.slice(n);
  }
  if (rest.length) out.push(rest.join(''));
  return out;
}

const chance = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Brightness of every window, 0 to 255, when `typed` letters have been written. A few neighbours are always awake. */
export function lightWindows(text: WindowText, typed: number, time: number, out: Uint8Array<ArrayBuffer>) {
  for (let i = 0; i < out.length; i++) {
    const letter = text.cells[i];
    const r = chance(i);
    let v = r > 0.965 ? 0.1 + (r > 0.985 ? 0.05 * Math.sin(time * 3 + i) : 0) : 0;
    if (letter) {
      const since = (typed - letter + 1) * 1.6 - r * 0.5;
      const flicker =
        since < 0.12 ? 0.6 : since < 0.2 ? 0.15 : Math.min(1, 0.55 + since) * (0.8 + 0.2 * chance(i + 500));
      if (since > 0) v = Math.max(v, flicker);
    }
    out[i] = v * 255;
  }
  return out;
}
