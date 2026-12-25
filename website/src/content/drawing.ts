// Takes a drawing of a guide apart: its shapes, which are the same for every language, and the places of its words.

export interface Label {
  /** The name of the word in the front matter of the guide. */
  word: string;
  /** Its place in shares of the width and the height of the drawing. */
  x: number;
  y: number;
  /** Which part of the word stands there, and whether it is bold. */
  kinds: string[];
}

export interface Drawing {
  width: number;
  height: number;
  /** The inside of the file without its words. */
  shapes: string;
  labels: Label[];
}

/** The page decides about all of these. */
const OURS = /\s(style|id|fill|stroke|stroke-width|stroke-dasharray|font-size|font-family|opacity|transform-origin)="/;
const FOREIGN =
  /<(style|script|image|use|foreignObject|animate\w*|a|filter|mask|clipPath|linearGradient|radialGradient)\b/;
const CLASSES = new Set([
  'line',
  'fine',
  'way',
  'dash',
  'full',
  'spot',
  'paper',
  'keep',
  'start',
  'middle',
  'end',
  'strong',
]);

const attribute = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** An error says what is wrong with the file and is complete once the name of the file stands before it. */
export function readDrawing(svg: string): Drawing {
  const [, root, inside] = /<svg\b([^>]*)>(.*)<\/svg>/s.exec(svg.replace(/<!--.*?-->|<\?.*?\?>/gs, '')) ?? [];
  if (!inside) throw new Error('is not a drawing');
  const [left, top, width, height] = (attribute(root, 'viewBox') ?? '').split(/[\s,]+/).map(Number);
  if (left !== 0 || top !== 0 || !width || !height) throw new Error('needs a viewBox that begins with "0 0"');

  const own = (OURS.exec(inside) ?? FOREIGN.exec(inside))?.[0].trim().replace(/[<="]/g, '');
  if (own) throw new Error(`has "${own}". Colours, lines and letters come from the page: use its classes`);
  for (const [, names] of inside.matchAll(/\sclass="([^"]*)"/g)) {
    const other = names.split(/\s+/).find((name) => !CLASSES.has(name));
    if (other !== undefined) throw new Error(`has the class "${other}", which the page does not know`);
  }

  const labels: Label[] = [];
  const shapes = inside.replace(/<text\b([^>]*)>(.*?)<\/text>/gs, (_, tag: string, content: string) => {
    const word = /^\s*\{([\w-]+)\}\s*$/.exec(content)?.[1];
    if (!word) throw new Error(`has the text "${content.trim()}". Write {name}, and the word itself into the guide`);
    const [x, y] = ['x', 'y'].map((name) => Number(attribute(tag, name) ?? NaN));
    if (Number.isNaN(x + y)) throw new Error(`does not say where {${word}} stands: it needs x and y`);
    const kinds = attribute(tag, 'class')?.split(/\s+/) ?? [];
    labels.push({ word, x: x / width, y: y / height, kinds });
    return '';
  });
  return { width, height, shapes: shapes.replace(/>\s+</g, '><').trim(), labels };
}
