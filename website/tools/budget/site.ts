import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BUSINESS } from '../../src/content/business.ts';
import { elements, parse, type Element } from '../lib/document.ts';
import { openPages } from '../lib/pages.ts';

export interface Page {
  /** As in the address bar, for example /ar/solar/. */
  path: string;
  tags: Element[];
}

export interface Reply {
  status: number;
  text: string;
  /** Bytes on the line, compressed as Cloudflare does it. */
  weight: number;
}

const BROWSER = new Headers({ 'accept-encoding': 'br' });

/** A built site, seen from outside: everything is asked for by its address, as a browser would. */
export function openSite(folder: string) {
  const files = new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [`/${relative(folder, file)}`, statSync(file).size]),
  );
  const answer = openPages(folder);
  const replies = new Map<string, Reply>();

  /** `path` may be a full address of the site. */
  function get(path: string): Reply {
    const url = new URL(path, BUSINESS.site);
    let reply = replies.get(url.pathname);
    if (!reply) {
      const { status, body } = answer(url);
      reply = { status, text: body.toString(), weight: answer(url, BROWSER).body.length };
      replies.set(url.pathname, reply);
    }
    return reply;
  }

  const pages: Page[] = [...files.keys()]
    .filter((name) => name.endsWith('.html'))
    .sort()
    // The pages for wrong addresses are never asked for by their own name.
    .map((name) => (name.endsWith('/404.html') ? name.replace('.html', '') : name.replace(/index\.html$/, '')))
    .map((path) => ({ path, tags: elements(parse(get(path).text)) }));

  return { files, pages, get };
}

export type Site = ReturnType<typeof openSite>;
