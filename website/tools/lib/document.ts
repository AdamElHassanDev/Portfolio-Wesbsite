// Reads a built page into a tree, and the tree into plain text. Enough for the clean HTML that Astro writes.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Element {
  name: string;
  attributes: Record<string, string>;
  children: (Element | string)[];
}

const TOKEN = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-z][\w:-]*)\s*>|<([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;
const ATTRIBUTE = /([^\s=>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
/** They never have an end tag. */
const SINGLE = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/;
/** Nothing inside them is HTML. */
const RAW = /^(script|style)$/;

const SIGNS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0' };
const decode = (text: string) =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex?: string, number?: string, name?: string) =>
    name ? (SIGNS[name] ?? all) : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(number)),
  );

function readAttributes(text: string) {
  const attributes: Element['attributes'] = {};
  for (const [, name, double, single, bare] of text.matchAll(ATTRIBUTE))
    attributes[name.toLowerCase()] ??= decode(double ?? single ?? bare ?? '');
  return attributes;
}

export function parse(html: string): Element {
  const root: Element = { name: '', attributes: {}, children: [] };
  const open = [root];
  let at = 0;
  const until = (end: number) => {
    if (end > at) open.at(-1)!.children.push(decode(html.slice(at, end)));
  };
  TOKEN.lastIndex = 0;
  for (let found; (found = TOKEN.exec(html));) {
    until(found.index);
    at = TOKEN.lastIndex;
    const [, end, start, rest] = found;
    if (end) {
      const depth = open.findLastIndex(({ name }) => name === end.toLowerCase());
      if (depth > 0) open.length = depth;
    }
    if (!start) continue;
    const element: Element = { name: start.toLowerCase(), attributes: readAttributes(rest), children: [] };
    open.at(-1)!.children.push(element);
    if (RAW.test(element.name)) {
      const close = html.indexOf(`</${start}`, at);
      // Without an end, the rest of the page is code.
      TOKEN.lastIndex = close < 0 ? html.length : close;
      element.children.push(html.slice(at, TOKEN.lastIndex));
      at = TOKEN.lastIndex;
    } else if (!SINGLE.test(element.name) && !rest.endsWith('/')) open.push(element);
  }
  until(html.length);
  return root;
}

/** Everything inside an element, in reading order. */
export const elements = (element: Element): Element[] =>
  element.children.flatMap((child) => (typeof child === 'string' ? [] : [child, ...elements(child)]));

/** All elements with this name inside another one, in reading order. */
export const find = (element: Element, name: string) => elements(element).filter((inner) => inner.name === name);

const BLOCK =
  /^(address|article|aside|blockquote|body|d[dlt]|details|div|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|summary|table|tr|ul)$/;
/** They hold no text for a reader. */
const SILENT = /^(canvas|head|script|style|svg|template)$/;

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** All words inside an element on one line. Like a crawler, it knows no styles: only the kind of element parts two words. */
export function words(element: Element): string {
  const collect = ({ name, children }: Element): string => {
    if (SILENT.test(name)) return '';
    const text = children.map((child) => (typeof child === 'string' ? child : collect(child))).join('');
    return BLOCK.test(name) || name === 'br' ? ` ${text} ` : text;
  };
  return tidy(collect(element));
}

/**
 * The text of a page in reading order, in the plain notation (Markdown) into which assistants turn a page. <main> is
 * marked, because many programs keep only that part.
 */
export function read(page: Element): string[] {
  const lines: string[] = [];
  let line = '';
  let sign = '';
  const end = () => {
    const text = tidy(line);
    line = '';
    if (!text) return;
    lines.push(sign + text);
    sign = '';
  };
  const go = (element: Element) => {
    const { name, attributes } = element;
    if (SILENT.test(name)) return;
    if (name === 'img' && attributes.alt) line += ` ![${attributes.alt}] `;
    const block = BLOCK.test(name);
    if (block) end();
    if (name === 'main') lines.push('<main>');
    if (name === 'li') sign = '- ';
    if (/^h[1-6]$/.test(name)) sign += `${'#'.repeat(Number(name[1]))} `;
    if (name === 'a') line += '[';
    for (const child of element.children) {
      if (typeof child === 'string') line += child;
      else go(child);
    }
    if (name === 'a') line += `](${attributes.href})`;
    if (name === 'br') line += ' ';
    if (block) end();
    if (name === 'main') lines.push('</main>');
    if (name === 'li') sign = '';
  };
  go(page);
  end();
  return lines;
}

/** The pages of a built site by their address: /ar/solar/ and, for wrong addresses, /ar/404.html. */
export function readPages(folder: string): Map<string, Element> {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
  return new Map(
    files
      .sort()
      .map((file) => [`/${file}`.replace(/index\.html$/, ''), parse(readFileSync(join(folder, file), 'utf8'))]),
  );
}
