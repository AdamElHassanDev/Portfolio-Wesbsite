// Some scripts begin with the import of another one, and the browser learns of that only when it has the first. On a
// poor line every button would wait for one more way to the server and back, behind a picture. So each page names these
// files itself.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';
import { readTags } from './html.ts';

const IMPORT = /(?:^|[;}\n])\s*import\b[^'"`()]*["'`]([^"'`]+\.js)["'`]/g;

/** The page with a line for every script that its own scripts cannot start without. `read` answers with a file. */
export async function nameAhead(html: string, read: (path: string) => Promise<string>) {
  const scripts = readTags(html).flatMap(({ name, attributes: { type, src } }) =>
    name === 'script' && type === 'module' && src ? [src] : [],
  );
  // A set also visits what is added while it is being read.
  const all = new Set(scripts);
  for (const script of all)
    for (const [, name] of (await read(script)).matchAll(IMPORT))
      all.add(new URL(name, `https://site${script}`).pathname);
  const found = [...all].filter((path) => !scripts.includes(path));
  const lines = found.map((path) => `<link rel="modulepreload" href="${path}">`);
  return html.replace('</head>', (end) => lines.join('') + end);
}

export const importsAhead = (): AstroIntegration => ({
  name: 'imports-ahead',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const read = (path: string) => readFile(new URL(`.${path}`, dir), 'utf8');
      const files = await readdir(dir, { recursive: true });
      for (const page of files.filter((name) => name.endsWith('.html')))
        await writeFile(new URL(page, dir), await nameAhead(await read(`/${page}`), read));
    },
  },
});
