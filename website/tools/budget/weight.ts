// What a phone has to load, in the order in which it does.
import { phoneFile } from './phone.ts';
import type { Page, Site } from './site.ts';

/** Every script holds the names of the others: the ones it cannot start without, and the ones it may load later. */
const NEEDED = /(?:^|[;}\n])\s*(?:import|export)\b[^'"`()]*["'`]([^"'`]+\.js)["'`]/g;
const LATER = /\b(?:import|URL)\(\s*["'`]([^"'`]+\.js)["'`]/g;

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
    // Without a preload nothing says which fonts a page uses, so all of them count.
    const preloaded = links(/^preload font/);
    const fonts = styles.flatMap((style) =>
      [...site.get(style).text.matchAll(/url\(["']?([^)"']+\.woff2)["']?\)/g)].map(
        ([, name]) => new URL(name, `https://site${style}`).pathname,
      ),
    );
    // A picture that is not lazy belongs to the first view.
    const pictures = tags.flatMap((tag, i) => {
      if (tag.name !== 'img' || tag.attributes.loading === 'lazy') return [];
      const start = tags.findLastIndex(({ name }, j) => j < i && name !== 'source') + 1;
      return [phoneFile(tag, tags.slice(start, i))];
    });
    return {
      page: site.get(page.path).weight,
      styles: weigh(styles),
      fonts: weigh(preloaded.length ? preloaded : fonts),
      scripts: weigh(firstScripts(page)),
      pictures: weigh(pictures),
    };
  }

  /** The scripts with the shaders, the ones that lead to them, their workers, and the pictures with the light. */
  function scene(page: Page) {
    const first = firstScripts(page);
    const every = [...follow([...first], [NEEDED, LATER])];
    const drawing = every.filter((script) => site.get(script).text.includes('#version 300 es'));
    const leading = every.filter((script) => drawing.some((goal) => follow([script], [NEEDED, LATER]).has(goal)));
    const light = [...site.files.keys()].filter((name) => /\/light(-exact)?\.[\w-]+\.webp$/.test(name));
    const scripts = [...leading, ...follow(drawing, [NEEDED, LATER])].filter((script) => !first.has(script));
    return weigh([...scripts, ...(drawing.length ? light : [])]);
  }

  return { firstView, scene };
}
