// Reads the tags of a built page. Enough for the clean HTML that Astro writes, not for any page of the web.

export interface Tag {
  name: string;
  /** Names in small letters. An attribute without a value is an empty text. */
  attributes: Record<string, string>;
  /** The code inside a script or a style. */
  code: string;
}

const TAG = /<!--[\s\S]*?-->|<([a-z][\w:-]*)((?:\s+[^\s=>"'/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*\/?>/gi;
const ATTRIBUTE = /([^\s=>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
const SIGNS: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  '#38': '&',
  '#39': "'",
  '#34': '"',
};

const decode = (text: string) => text.replace(/&(#?\w+);/g, (all, name: string) => SIGNS[name] ?? all);

export function readTags(html: string): Tag[] {
  const tags: Tag[] = [];
  for (let found; (found = TAG.exec(html));) {
    if (!found[1]) continue;
    const name = found[1].toLowerCase();
    const attributes: Tag['attributes'] = {};
    for (const [, key, double, single, bare] of found[2].matchAll(ATTRIBUTE))
      attributes[key.toLowerCase()] ??= decode(double ?? single ?? bare ?? '');
    let code = '';
    if (name === 'script' || name === 'style') {
      const start = TAG.lastIndex;
      const end = html.indexOf(`</${found[1]}`, start);
      code = html.slice(start, end < 0 ? undefined : end);
      TAG.lastIndex = start + code.length;
    }
    tags.push({ name, attributes, code });
  }
  return tags;
}
