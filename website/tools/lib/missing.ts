// For a wrong address Cloudflare Pages shows the nearest 404.html on the way up: /ar/404.html for everything below /ar/.
// Astro writes every page as a folder with an index.html in it, so these get their name after the build.
import { rename, rmdir } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';
import { LANGUAGES, path } from '../../src/i18n/languages.ts';

export const missingPages = (): AstroIntegration => ({
  name: 'missing-pages',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      for (const home of LANGUAGES.map((language) => new URL(`.${path(language)}`, dir))) {
        await rename(new URL('404/index.html', home), new URL('404.html', home));
        await rmdir(new URL('404/', home));
      }
    },
  },
});
