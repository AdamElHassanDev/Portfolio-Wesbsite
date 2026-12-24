// Reads public/_headers and public/_redirects the way Cloudflare Pages does. Cloudflare skips a wrong line without a
// word, here it is an error.

const MAX_RULES = 100;
const MAX_LINE = 2000;

export interface HeaderRule {
  path: string;
  set: [name: string, value: string][];
  remove: string[];
}

export interface RedirectRule {
  path: string;
  target: string;
  status: number;
}

type Names = Record<string, string>;

const lines = (text: string) =>
  text
    .split('\n')
    .map((line, i) => ({ line: line.trim(), number: i + 1 }))
    .filter(({ line }) => line && !line.startsWith('#'));

function checkPath(path: string, number: number) {
  if (!/^(https:\/\/[^/:]*(:[A-Za-z]\w*[^/:]*)*)?\//.test(path))
    throw new Error(`line ${number}: ${path} is not a path`);
  if (path.split('*').length > 2) throw new Error(`line ${number}: only one * is allowed`);
}

/** Every block starts with a path. "Name: value" adds a header, "! Name" takes one away. */
export function parseHeaders(text: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  for (const { line, number } of lines(text)) {
    if (line.length > MAX_LINE) throw new Error(`line ${number}: longer than ${MAX_LINE} characters`);
    if (/^(https:\/)?\//.test(line)) {
      checkPath(line, number);
      if (rules.some(({ path }) => path === line)) throw new Error(`line ${number}: ${line} already has a block`);
      rules.push({ path: line, set: [], remove: [] });
      continue;
    }
    const rule = rules.at(-1);
    const [, remove, name, value] = /^(?:! ([\w-]+)|([\w-]+):\s*(.+))$/.exec(line) ?? [];
    if (!rule || !(remove || name)) throw new Error(`line ${number}: expected a path, "Name: value" or "! Name"`);
    if (remove) rule.remove.push(remove.toLowerCase());
    else rule.set.push([name.toLowerCase(), value]);
  }
  if (rules.length > MAX_RULES) throw new Error(`${rules.length} blocks, but only ${MAX_RULES} are allowed`);
  return rules;
}

/** One redirect on every line: from, to, and the status, which is 302 if it is missing. */
export function parseRedirects(text: string): RedirectRule[] {
  return lines(text).map(({ line, number }) => {
    const [path, target, status = '302', ...rest] = line.split(/\s+/);
    checkPath(path, number);
    if (!target || rest.length || !/^30[12378]$/.test(status))
      throw new Error(`line ${number}: expected "from to status", with a status from 301 to 308`);
    return { path, target, status: Number(status) };
  });
}

/** "*" and ":name" stand for a piece of the address. A name in the host ends at a dot, a name in the path at a slash. */
function match(path: string, { hostname, pathname }: URL): Names | undefined {
  const [, host = '', rest] = /^(https:\/\/[^/]+)?(.*)$/.exec(path)!;
  const pattern = (text: string, end: string) =>
    text
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace('*', '(?<splat>.*)')
      .replace(/:([A-Za-z]\w*)/g, `(?<$1>[^${end}]+)`);
  const found = new RegExp(`^${pattern(host, '/.')}${pattern(rest, '/')}$`).exec(
    host ? `https://${hostname}${pathname}` : pathname,
  );
  return found ? { ...found.groups } : undefined;
}

const fill = (text: string, names: Names) =>
  Object.entries(names).reduce((filled, [name, value]) => filled.replaceAll(`:${name}`, value), text);

/** Changes the headers of an answer. A name that several blocks set keeps all their values, joined with a comma. */
export function applyHeaders(headers: Headers, rules: HeaderRule[], url: URL) {
  const given = new Set<string>();
  for (const { path, set, remove } of rules) {
    const names = match(path, url);
    if (!names) continue;
    for (const name of remove) headers.delete(name);
    for (const [name, value] of set) {
      if (given.has(name)) headers.append(name, fill(value, names));
      else headers.set(name, fill(value, names));
      given.add(name);
    }
  }
}

/** Where an address leads to, if a line sends it elsewhere. The first line that matches counts. */
export function findRedirect(rules: RedirectRule[], url: URL) {
  for (const { path, target, status } of rules) {
    const names = match(path, url);
    if (!names) continue;
    const to = new URL(fill(target, names).replace(/^\/+/, '/'), url);
    to.search ||= url.search;
    return { status, location: to.origin === url.origin ? to.pathname + to.search + to.hash : to.href };
  }
  return undefined;
}
