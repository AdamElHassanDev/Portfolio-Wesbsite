// Takes the text of a guide apart. Markdown makes one long piece of HTML of it. The page wants sections with their
// headings, tables that can also be read on a phone, and a place for every figure that the text names.
import { DEFAULT, LANGUAGES, path, type Language } from '../i18n/languages.ts';
import { pieces } from './words.ts';

export interface Table {
  columns: string[];
  /** The first cell of a row says what the row is about. */
  rows: string[][];
  /** The columns with numbers, one under the other. */
  numbers: boolean[];
  caption?: string;
  /**
   * The smallest screen that has room for it. On a smaller one every row becomes a small block of its own. Only a table
   * for a laptop stays one on a tablet, with smaller letters.
   */
  fits: 'small' | 'phone' | 'tablet' | 'laptop';
  /** What the rows are about is short enough to stay in one line. */
  brief: boolean;
}

export type Block = { html: string } | { table: Table } | { figure: string };

export interface Section {
  /** Empty for what stands before the first heading. */
  id: string;
  title: string;
  blocks: Block[];
}

/** What the page cuts out of the text: headings, tables with the line below them that begins with a colon, and figures. */
const PIECE =
  /<h2 id="(?<id>[^"]*)">(?<title>.*?)<\/h2>|(?<table><table>.*?<\/table>)(?:\s*<p>: (?<caption>.*?)<\/p>)?|<p>\{\{(?<figure>[\w-]+)\}\}<\/p>/gs;

/** What a guide cannot have, and what to do instead. */
const UNKNOWN: [RegExp, string][] = [
  [/\{\{.*?\}\}/s, 'needs a line of its own, with an empty line before and after it'],
  [/<h1/, 'is the question in "heading". A section begins with ##'],
  [/<h[4-6]/, 'is too deep. A guide has ## and rarely ###'],
  [/<img[^>]*>/, 'is a picture. Describe it under "figures"'],
  [/data-footnote/, 'is a footnote. Add a source and write [1]'],
  [/<table/, 'stands inside a list. Give it a place of its own'],
  [/<(pre|hr|script|style|iframe|svg|div)\b/, 'has no place in a guide'],
  [/ style="[^"]*"/, 'is a style of its own'],
];

/** The text of a piece of HTML, without its elements. */
const plain = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&\w+;/g, '.');

const UNITS =
  'kWh|Wh|kWp|kWc|kW|MW|kVA|W|mAh|Ah|A|V|Hz|mm²|m²|m³|mm|cm|km|m|kg|dBm|dB|GHz|MHz|Mbps|Gbps|Mbit/s|Gbit/s|BTU|°C|°|%';
const UNIT = `(?:${UNITS})(?![\\p{L}\\d])`;
/**
 * A number does not count these, so a line may begin with them: "5 or 10", but "10 amperes" stays together. The number of
 * a standard counts nothing.
 */
const LOOSE =
  'and|or|to|on|of|at|in|the|is|are|was|were|has|et|ou|à|de|du|la|le|les|sur|par|ont|أو|إلى|حتى|عن|على|من|في|وأكثر|و(?=\\d)';
const COUNTED = new RegExp(`(?<!IEC \\d*)(\\d) (?=${UNIT}|(?!(?:${LOOSE})(?!\\p{L}))\\p{L})`, 'gu');
/** In Arabic text these would be read from the wrong end: 220 V, 2.4 GHz, .com.lb. */
const FOREIGN = new RegExp(`\\d[\\d.,]*\\u00A0${UNIT}|(?<![\\p{L}\\d])(?:\\.[a-z]{2,})+`, 'gu');

/**
 * A number never stands on another line than its unit or the word that it counts, and a line of a calculation begins
 * with its sign.
 */
export const unbroken = (text: string) => text.replace(COUNTED, '$1\u00A0').replace(/([×÷+=−]) (?=[\d(])/g, '$1\u00A0');

/** The same for our own words. Only French has a space before the sign for percent, and in Arabic a kWh has two words. */
export const measured = (text: string, language: Language) =>
  unbroken(text.replace(/(\d)[ \u00A0\u202F]?%/g, language === 'fr' ? '$1 %' : '$1%')).replace(
    /(واط|أمبير) ساعة(?!\p{L})/gu,
    '$1\u00A0ساعة',
  );

/** [1] leads to the first source. In brackets, because a small 2 after a measure would make square metres of it. */
const mark = (number: string, name: string) =>
  `<a class="cite" href="#source-${number}" aria-label="${name}"><sup>[${number}]</sup></a>`;
const NARROW = '\u202F';

/**
 * Everything that a reader should not notice: names, ranges and sums that stay in one line, numbers with their unit, and
 * the way to the sources. Only the words are changed, never what stands inside an element's brackets.
 */
export function finish(html: string, language: Language, source: (number: string) => string) {
  return html
    .split(/(<[^>]*>)/)
    .map((part, i) => {
      if (i % 2) return part;
      const kept = pieces(measured(part, language))
        .map(({ text, kind }) => (kind ? `<span class="${kind}">${text}</span>` : text))
        .join('');
      const ordered = language === 'ar' ? kept.replace(FOREIGN, '<bdi dir="ltr">$&</bdi>') : kept;
      return ordered.replace(/(?: ?\[\d+\])+/g, (marks) => {
        const links = (marks.match(/\d+/g) ?? []).map((number) => mark(number, source(number)));
        // Two marks beside each other are far enough apart to be hit with a finger.
        return NARROW + links.join(NARROW.repeat(3));
      });
    })
    .join('');
}

/** Arabic writes "and", "in" or "for" as the first letter of the next word. A link begins with the whole word. */
const FIRST_LETTER = /(?<=^|[\s(«>])([وفبكل])(<a [^>]*>)/g;

/**
 * Links to our own pages stay in their language and lead somewhere. Only a guide may be named before it is there: until
 * then its name stands in the text without a link.
 */
export function followLinks(html: string, language: Language, pages: readonly string[]) {
  const others = LANGUAGES.filter((other) => other !== language && other !== DEFAULT).map((other) => path(other));
  const whole = html.replace(FIRST_LETTER, '$2$1');
  return whole.replace(/<a href="(\/[^"#]*)[^"]*">(.*?)<\/a>/gs, (link: string, to: string, words: string) => {
    const home = path(language);
    if (!to.startsWith(home) || !to.endsWith('/') || others.some((other) => to.startsWith(other)))
      throw new Error(`The link to ${to} has to begin with ${home} and to end with a slash`);
    const page = to.slice(home.length, -1);
    if (pages.includes(page)) return link;
    if (page.startsWith('guides/')) return words;
    throw new Error(`The link to ${to} leads nowhere`);
  });
}

/** The numbers of the sources that a text names. */
export const cited = (html: string) => [...plain(html).matchAll(/\[(\d+)\]/g)].map(([, number]) => Number(number));

/** These signs take about half as much room as the others. Those above and below Arabic letters take none. */
const SLIM = /[\sfijlrtI.,:;’()[\]/|اأإآرزل،؛«»-]/u;

/** The room that a text takes on one line, in rem like the sizes in Table.astro. */
const width = (text: string) =>
  [...text.replace(/\p{M}/gu, '')].reduce((sum, sign) => sum + (SLIM.test(sign) ? 0.32 : 0.59), 0);
const widest = (texts: string[]) => Math.max(0, ...texts.map(width));
/** The same when a line ends wherever it may. That is only at an ordinary space. */
const widestWord = (texts: string[]) => widest(texts.flatMap((text) => text.split(' ')));

/** The text of a cell, with unbreakable spaces in everything that stays on one line. */
const joined = (html: string) =>
  plain(html.replace(/<span class="[a-z]+">(.*?)<\/span>/g, (_, text: string) => text.replaceAll(' ', '\u00A0')));

/** The room for a table on the smallest phone, on a common one and on a tablet. An estimate needs a reserve. */
const SMALL = 16.6;
const PHONE = 19.4;
const TABLET = 36;

/** Two columns always stay side by side. On a phone more do if they are as narrow as columns of numbers. */
function smallest(columns: string[], rows: string[][], brief: boolean): Table['fits'] {
  if (columns.length < 3) return 'small';
  /** All columns side by side with a gap of 1 rem, when the words of the smaller headings stand below each other. */
  const across = (needed: (cells: string[], column: number) => number) =>
    columns.reduce((sum, name, i) => {
      const cells = rows.map((row) => joined(row[i]));
      return sum + 1 + Math.max(0.92 * widestWord([joined(name)]), needed(cells, i));
    }, -1);
  // What the rows are about may break, but no value.
  const whole = across((cells, i) => (i ? widest : widestWord)(cells));
  if (whole <= SMALL) return 'small';
  // There one value or the other may break too, but nothing that belongs together.
  if (whole <= PHONE + 2 && across(widestWord) <= PHONE) return 'phone';
  // There every value may break. A short first column stays whole.
  return across((cells, i) => (brief && !i ? widest : widestWord)(cells)) <= TABLET ? 'tablet' : 'laptop';
}

function readTable(html: string, caption?: string): Table {
  const rows = [...html.matchAll(/<tr>(.*?)<\/tr>/gs)].map(([, row]) =>
    [...row.matchAll(/<t[hd](?: style="text-align: (\w+)")?>(.*?)<\/t[hd]>/gs)].map(([, align, cell]) => ({
      align,
      cell: cell.trim(),
    })),
  );
  const [head, ...body] = rows;
  const columns = head.map(({ cell }) => cell);
  const cells = body.map((row) => row.map(({ cell }) => cell));
  const name = plain(columns.join(' | '));
  if (columns.some((cell) => !cell)) throw new Error(`Every column of the table "${name}" needs a name`);
  if (!body.length) throw new Error(`The table "${name}" has no rows`);
  const brief = cells.every(([first]) => plain(first).length <= 24);
  return {
    columns,
    rows: cells,
    numbers: head.map(({ align }) => align === 'right'),
    caption,
    fits: smallest(columns, cells, brief),
    brief,
  };
}

/** The sections of a text. The first one has no heading: it is what stands before the first ##. */
export function takeApart(html: string): Section[] {
  const sections: Section[] = [{ id: '', title: '', blocks: [] }];
  const add = (block: Block) => sections.at(-1)!.blocks.push(block);
  const text = (piece: string) => {
    for (const [pattern, advice] of UNKNOWN) {
      const found = pattern.exec(piece);
      if (found) throw new Error(`${found[0]} ${advice}`);
    }
    if (piece.trim()) add({ html: piece.trim() });
  };
  let at = 0;
  for (const piece of html.matchAll(PIECE)) {
    const { id, title, table, caption, figure } = piece.groups!;
    text(html.slice(at, piece.index));
    if (table) add({ table: readTable(table, caption) });
    else if (figure) add({ figure });
    else sections.push({ id, title, blocks: [] });
    at = piece.index + piece[0].length;
  }
  text(html.slice(at));

  const empty = sections.slice(1).find(({ blocks }) => !blocks.length);
  if (empty) throw new Error(`Nothing stands below the heading "${plain(empty.title)}"`);
  return sections.filter(({ id, blocks }) => id || blocks.length);
}

/** The figures that a text places, in their order. */
export const placed = (sections: Section[]) =>
  sections.flatMap(({ blocks }) => blocks.flatMap((block) => ('figure' in block ? [block.figure] : [])));
