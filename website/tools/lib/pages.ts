// Answers like Cloudflare Pages, after its open source code (cloudflare/workers-sdk, packages/pages-shared).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { readTags } from './html.ts';
import { applyHeaders, findRedirect, parseHeaders, parseRedirects } from './rules.ts';

const TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/vnd.microsoft.icon',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
};

/** The types Cloudflare compresses, as far as this site has them. */
const COMPRESSED =
  /^(text\/(html|css|plain)|application\/(javascript|json|xml|manifest\+json)|image\/(svg\+xml|vnd\.microsoft\.icon))/;

/** They steer Cloudflare and are never sent themselves. */
const HIDDEN = new Set(['/_headers', '/_redirects']);

const NOTHING = Buffer.alloc(0);

/** An address with a broken "%" stays as it was typed. */
function readable(path: string) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

export interface Answer {
  status: number;
  headers: Headers;
  body: Buffer;
}

/** Cloudflare compresses while it sends, with less effort than a build could spend. */
export const brotli = (body: Buffer) => brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });

/** Cloudflare also sends the preloads of a page as a header, but only those with no other attributes. */
const preloads = (html: string) =>
  readTags(html)
    .filter(({ name, attributes }) => {
      const plain = Object.keys(attributes).every((key) => ['rel', 'href', 'as'].includes(key));
      return name === 'link' && plain && attributes.href && /preload|preconnect/.test(attributes.rel);
    })
    .map(({ attributes: { rel, href, as } }) => `<${href}>; rel="${rel}"${as ? `; as=${as}` : ''}`)
    .join(', ');

function compress(answer: Answer, asked: Headers) {
  const { headers, body } = answer;
  if (body.length < 50 || !COMPRESSED.test(headers.get('content-type') ?? '')) return;
  headers.set('vary', 'accept-encoding');
  const kinds = asked.get('accept-encoding')?.split(/\W+/) ?? [];
  const kind = kinds.includes('br') ? 'br' : kinds.includes('gzip') ? 'gzip' : undefined;
  if (!kind) return;
  answer.body = kind === 'br' ? brotli(body) : gzipSync(body);
  headers.set('content-encoding', kind);
  if (headers.has('etag')) headers.set('etag', `W/${headers.get('etag')}`);
}

/** Opens a folder with a built site. The result answers a request for any address in it. */
export function openPages(folder: string) {
  const rules = <T>(name: string, parse: (text: string) => T[]) => {
    const file = join(folder, name);
    return existsSync(file) ? parse(readFileSync(file, 'utf8')) : [];
  };
  const headerRules = rules('_headers', parseHeaders);
  const redirectRules = rules('_redirects', parseRedirects);

  const file = (path: string) => join(folder, normalize(path));
  const has = (path: string) => !HIDDEN.has(path) && !!statSync(file(path), { throwIfNoEntry: false })?.isFile();

  /** The file behind an address, or the address it should have been. */
  function find(path: string): { name?: string; location?: string } {
    if (path.endsWith('/')) {
      if (has(`${path}index.html`)) return { name: `${path}index.html` };
      if (path.endsWith('/index/')) return { location: path.slice(0, -'index/'.length) };
      return has(`${path.slice(0, -1)}.html`) ? { location: path.slice(0, -1) } : {};
    }
    if (has(path)) {
      const bare = path.replace(/\.html$/, '');
      if (bare.endsWith('/index')) return { location: bare.slice(0, -'index'.length) };
      return bare === path || bare === '/' || has(bare) ? { name: path } : { location: bare };
    }
    if (path.endsWith('/index')) return { location: path.slice(0, -'index'.length) };
    if (has(`${path}.html`)) return { name: `${path}.html` };
    return has(`${path}/index.html`) ? { location: `${path}/` } : {};
  }

  /** The closest 404.html on the way up. A site that has none is taken for a single app and gets its home page. */
  function missing(path: string) {
    for (let above = path; above;) {
      above = above.slice(0, above.lastIndexOf('/'));
      if (has(`${above}/404.html`)) return { status: 404, name: `${above}/404.html` };
    }
    return has('/index.html') ? { status: 200, name: '/index.html' } : { status: 404 };
  }

  function look(url: URL, asked: Headers, method: string): Answer {
    const empty = (status: number, headers = {}) => ({ status, headers: new Headers(headers), body: NOTHING });
    const redirect = findRedirect(redirectRules, url);
    if (redirect) return empty(redirect.status, { location: redirect.location });
    if (method !== 'GET' && method !== 'HEAD') return empty(405);
    const path = readable(url.pathname);
    const found = find(path);
    if (found.location !== undefined)
      return empty(308, { location: encodeURI(found.location).replace(/^\/+/, '/') + url.search });
    const { status, name } = found.name ? { status: 200, name: found.name } : missing(path);
    if (!name) return empty(status);
    const body = readFileSync(file(name));
    const headers = new Headers({ 'content-type': TYPES[extname(name)] ?? 'application/octet-stream' });
    if (status === 404) return { status, headers, body };
    const tag = `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`;
    if (asked.get('if-none-match')?.replace(/^W\//, '') === tag) return empty(304);
    headers.set('etag', tag);
    const links = name.endsWith('.html') && preloads(body.toString());
    if (links) headers.set('link', links);
    // Asking for a part of a file brings the whole file, which is why films are cut into small ones.
    if (!asked.has('range')) headers.set('cache-control', 'public, max-age=0, must-revalidate');
    return { status, headers, body };
  }

  return (url: URL, asked = new Headers(), method = 'GET'): Answer => {
    const answer = look(url, asked, method);
    const { headers } = answer;
    headers.set('access-control-allow-origin', '*');
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
    if (headers.has('content-type')) headers.set('x-content-type-options', 'nosniff');
    applyHeaders(headers, headerRules, url);
    if (answer.status === 404) headers.set('cache-control', 'no-store');
    compress(answer, asked);
    headers.set('content-length', String(answer.body.length));
    if (method === 'HEAD') answer.body = NOTHING;
    return answer;
  };
}
