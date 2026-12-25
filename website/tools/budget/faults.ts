// Mistakes that a browser would hide from us: a dead link, a blocked style, a page that exists in only two languages.
import { BUSINESS } from '../../src/content/business.ts';
import { DEFAULT, LANGUAGES } from '../../src/i18n/languages.ts';
import type { Element } from '../lib/document.ts';
import type { Page, Site } from './site.ts';

/** Scripts of these types hold facts for search engines. The browser never runs them. */
const DATA = /^application\/(ld\+)?json$/;
const LOADED = /stylesheet|preload|prefetch|preconnect|icon|manifest/;

/** The addresses a tag makes the browser load. */
function loads({ name, attributes: { src, srcset, imagesrcset, poster, href, rel = '', data } }: Element) {
  const sets = [srcset, imagesrcset].flatMap((set) => set?.split(/,\s+/).map((entry) => entry.trim().split(/\s/)[0]));
  const link = (name === 'link' && LOADED.test(rel)) || name === 'use' || name === 'image' ? href : undefined;
  return [src, poster, link, name === 'object' ? data : undefined, ...sets].filter((address) => address !== undefined);
}

/** What the security policy would block, because it stands inside the page. */
function inside({ name, attributes, children }: Element) {
  const faults = Object.keys(attributes)
    .filter((attribute) => attribute === 'style' || attribute.startsWith('on'))
    .map((attribute) => `<${name}> has a ${attribute} attribute`);
  if (name === 'style') faults.push('a <style> inside the page');
  if (name === 'script' && children.join('').trim() && !DATA.test(attributes.type))
    faults.push('a script inside the page');
  if (/^javascript:/i.test(attributes.href ?? '')) faults.push('a link that runs code');
  return faults;
}

export function findFaults(site: Site) {
  const { origin } = new URL(BUSINESS.site);
  const hasFilms = [...site.files.keys()].some((name) => name.startsWith('/media/'));

  /** Checks an address of this site as a visitor would meet it. */
  function reach(address: URL) {
    if (address.pathname.startsWith('/media/') && !hasFilms) return undefined;
    const { status } = site.get(address.href);
    if (status !== 200) return status === 404 ? 'does not exist' : 'is not the final address';
    const id = decodeURIComponent(address.hash.slice(1));
    const target = site.pages.find(({ path }) => path === address.pathname);
    if (id && target && !target.tags.some(({ attributes }) => attributes.id === id)) return 'has no such place';
    return undefined;
  }

  function check({ path, tags }: Page) {
    const here = new URL(path, origin);
    const faults = tags.flatMap(inside);
    const ids = tags.flatMap(({ attributes: { id } }) => id ?? []);
    for (const id of new Set(ids.filter((name, i) => ids.indexOf(name) !== i)))
      faults.push(`two elements with id="${id}"`);

    for (const tag of tags) {
      const { name, attributes } = tag;
      if (name === 'img' && attributes.alt === undefined) faults.push(`<img> without alt: ${attributes.src}`);
      for (const address of loads(tag)) {
        const url = new URL(address, here);
        const problem = url.origin === origin ? reach(url) : 'is loaded from elsewhere';
        if (problem) faults.push(`${address} ${problem}`);
      }
      const goes = name === 'a' || /canonical|alternate/.test(attributes.rel) ? attributes.href : undefined;
      const shared = /^(og|twitter):image$/.test(attributes.property ?? attributes.name)
        ? attributes.content
        : undefined;
      for (const address of [goes, shared]) {
        const url = address === undefined ? undefined : new URL(address, here);
        const problem = url?.origin === origin && reach(url);
        if (problem) faults.push(`${address} ${problem}`);
      }
    }
    return faults.map((fault) => `${path}: ${fault}`);
  }

  function missingLanguages() {
    const split = site.pages.map(({ path }) => {
      const language = LANGUAGES.find((name) => name !== DEFAULT && path.startsWith(`/${name}/`));
      return { language: language ?? DEFAULT, page: language ? path.slice(language.length + 1) : path };
    });
    const has = (language: string, page: string) => split.some((p) => p.language === language && p.page === page);
    return [...new Set(['/', '/404', ...split.map(({ page }) => page)])].flatMap((page) =>
      LANGUAGES.filter((language) => !has(language, page)).map((language) => `${page}: missing in ${language}`),
    );
  }

  function styles() {
    return [...site.files.keys()]
      .filter((name) => name.endsWith('.css'))
      .flatMap((name) =>
        [...site.get(name).text.matchAll(/url\(\s*["']?([^)"'\s]+)|@import\s+["']([^"']+)/g)].flatMap(
          ([, url, sheet]) => {
            const address = new URL(url ?? sheet, new URL(name, origin));
            const problem = address.origin === origin ? reach(address) : 'is loaded from elsewhere';
            return problem ? [`${name}: ${url ?? sheet} ${problem}`] : [];
          },
        ),
      );
  }

  return [...missingLanguages(), ...site.pages.flatMap(check), ...styles()];
}
