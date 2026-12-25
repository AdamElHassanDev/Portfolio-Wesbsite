// What a phone has to load, in the order in which it does.
import { phoneFile } from './phone.ts';
import type { Page, Site } from './site.ts';

/** Every script holds the names of others: those it cannot start without, its workers, and those it may load later. */
const NEEDED = /(?:^|[;}\n])\s*(?:import|export)\b[^'"`()]*["'`]([^"'`]+\.js)["'`]/g;
const WORKER = /\bURL\(\s*["'`]([^"'`]+\.js)["'`]/g;
const LATER = /\bimport\(\s*["'`]([^"'`]+\.js)["'`]/g;
const ALL = [NEEDED, WORKER, LATER];

/** The pictures of src/assets/surfaces, for large screens and for phones. */
const SURFACE = /\/surface-[a-z]+(-small)?[.-][\w-]+\.webp/;

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

export function openWeights(site: Site) {
  const weigh = (paths: Iterable<string>) => sum([...new Set(paths)].map((path) => site.get(path).weight));

  /** Scripts together with every other one they name, and the ones those name. */
  function follow(scripts: string[], patterns: RegExp[], found = new Set<string>()) {
    for (const script of scripts) {
      if (found.has(script)) continue;
      found.add(script);
      const { text } = site.get(script);
      const names = patterns.flatMap((pattern) => [...text.matchAll(pattern)].map(([, name]) => name));
      const paths = names.map((name) => new URL(name, `https://site${script}`).pathname);
      follow(paths, patterns, found);
    }
    return found;
  }

  function firstScripts({ tags }: Page) {
    const named = tags.flatMap(({ name, attributes: { src, rel, href } }) =>
      name === 'script' && src ? [src] : name === 'link' && rel === 'modulepreload' ? [href] : [],
    );
    return follow(named, [NEEDED]);
  }

  /** Everything a phone needs to show and use the top of a page. */
  function firstView(page: Page) {
    const { tags } = page;
    const links = (wanted: RegExp) =>
      tags
        .filter(({ name, attributes: { rel = '', as = '' } }) => name === 'link' && wanted.test(`${rel} ${as}`))
        .map(({ attributes }) => attributes.href);
    const styles = links(/^stylesheet/);
    // The files do not say which of the fonts a page uses, so all of them count. The browser tests know better.
    const fonts = styles.flatMap((style) =>
      [...site.get(style).text.matchAll(/url\(["']?([^)"']+\.woff2)["']?\)/g)].map(
        ([, name]) => new URL(name, `https://site${style}`).pathname,
      ),
    );
    // A picture belongs to the first view unless it is lazy and nobody is in a hurry for it. The opening has two urgent
    // ones and loads one of them, so this is a little more than the truth.
    const pictures = tags.flatMap((tag, i) => {
      const { loading, fetchpriority } = tag.attributes;
      if (tag.name !== 'img' || (loading === 'lazy' && fetchpriority !== 'high')) return [];
      const start = tags.findLastIndex(({ name }, j) => j < i && name !== 'source') + 1;
      return [phoneFile(tag, tags.slice(start, i))];
    });
    return {
      page: [page.path],
      styles,
      fonts: [...links(/^preload font/), ...fonts],
      scripts: [...firstScripts(page)],
      pictures,
    };
  }

  const isSecond = (script: string) => SURFACE.test(site.get(script).text);

  /** The scripts with the shaders, the ones that lead to them, their workers, and the pictures with the light. */
  function scene(page: Page) {
    const first = firstScripts(page);
    const every = [...follow([...first], ALL)];
    const drawing = every.filter((script) => site.get(script).text.includes('#version 300 es'));
    const leading = every.filter(
      (script) => !isSecond(script) && drawing.some((goal) => follow([script], ALL).has(goal)),
    );
    const light = [...site.files.keys()].filter((name) => /\/light(-exact)?[.-][\w-]+\.webp$/.test(name));
    // The show of our work has the same line to pull. What it loads by itself does not belong to the scene.
    const others = follow([...first], ALL, new Set(leading));
    // What it may load later, such as the player of the films, is not needed for the drawing.
    const scripts = [...leading, ...follow(drawing, [NEEDED, WORKER])].filter(
      (script) => leading.includes(script) || !others.has(script),
    );
    return [...scripts.filter((script) => !first.has(script)), ...(drawing.length ? light : [])];
  }

  /** What makes the scene clearer after it has appeared: a script, and the pictures it names for this size of screen. */
  function second(page: Page, size: 'large' | 'small') {
    const scripts = [...follow([...firstScripts(page)], ALL)].filter(isSecond);
    const pictures = [...site.files.keys()].filter((name) => {
      const found = SURFACE.exec(name);
      return found && !!found[1] === (size === 'small');
    });
    return [...scripts, ...(scripts.length ? pictures : [])];
  }

  return { weigh, firstView, scene, second };
}
