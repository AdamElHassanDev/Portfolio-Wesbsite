// Works out which file of a picture a phone loads, from the same attributes the browser reads.
import type { Element } from '../lib/document.ts';

/** A common phone with a sharp screen. */
const PHONE = { width: 390, height: 844, scale: 3 };

const UNITS: Record<string, number> = { px: 1, rem: 16, em: 16, vw: PHONE.width / 100, vh: PHONE.height / 100 };

/** Cuts a text at a sign, but not inside brackets. */
function cut(text: string, sign: RegExp) {
  const parts = [''];
  let depth = 0;
  for (const letter of text) {
    if (letter === '(') depth++;
    if (letter === ')') depth--;
    if (depth === 0 && sign.test(letter)) parts.push('');
    else parts[parts.length - 1] += letter;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** A length of CSS in pixels, for example max(100vw, calc(178vh - 9rem)). */
export function pixels(length: string): number {
  const sum = length
    .replace(
      /([\d.]+)[sld]?(px|rem|em|vw|vh)\b/g,
      (_, number: string, unit: string) => `${Number(number) * UNITS[unit]}`,
    )
    .replaceAll('calc(', '(');
  if (!/^(?:max\(|min\(|[\d\s.,+*/()-])+$/.test(sum)) throw new Error(`Cannot work out the length ${length}`);
  return Function('max', 'min', `return ${sum}`)(Math.max, Math.min) as number;
}

/** Whether a media query is true on the phone, in the light theme and with scripts. */
export function applies(query: string): boolean {
  return cut(query, /,/).some((choice) =>
    choice.split(/\s+and\s+/).every((condition) => {
      const [, limit, name, value] = /^\((?:(min|max)-)?([\w-]+):\s*(.+)\)$/.exec(condition.trim()) ?? [];
      if (name === 'orientation') return value === 'portrait';
      if (name === 'prefers-color-scheme') return value === 'light';
      if (name === 'scripting') return value === 'enabled';
      if (name !== 'width' && name !== 'height') throw new Error(`Cannot work out the media query ${query}`);
      return limit === 'min' ? PHONE[name] >= pixels(value) : PHONE[name] <= pixels(value);
    }),
  );
}

/** The width of the picture on the phone. In "sizes", the first entry whose query is true counts. */
function shown(sizes: string) {
  for (const entry of cut(sizes, /,/)) {
    const parts = cut(entry, /\s/);
    const length = parts.pop()!;
    if (!parts.length || applies(parts.join(' '))) return pixels(length);
  }
  return PHONE.width;
}

/** The smallest file that is sharp enough, or else the largest. `sources` stand before the image in its <picture>. */
export function phoneFile(image: Element, sources: Element[]) {
  const source = sources.find(({ attributes: { media } }) => !media || applies(media)) ?? image;
  const { srcset, sizes = '100vw' } = source.attributes;
  if (!srcset) return image.attributes.src;
  const files = cut(srcset.replaceAll(/,\s/g, '\n'), /\n/)
    .map((entry) => entry.split(/\s+/))
    .map(([file, size = '1x']) => ({ file, size: parseFloat(size), wide: size.endsWith('w') }))
    .sort((a, b) => a.size - b.size);
  const needed = files[0].wide ? shown(sizes) * PHONE.scale : PHONE.scale;
  return (files.find(({ size }) => size >= needed) ?? files.at(-1)!).file;
}
