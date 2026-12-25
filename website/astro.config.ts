import { defineConfig } from 'astro/config';
import { BUSINESS } from './src/content/business.ts';
import { importsAhead } from './tools/lib/ahead.ts';
import { missingPages } from './tools/lib/missing.ts';
import { olderBrowsers } from './tools/lib/older.ts';
import { smallShaders } from './tools/lib/shaders.ts';
import { media } from './tools/media.ts';

export default defineConfig({
  site: BUSINESS.site,
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // The security policy allows no code inside the page, so every script and style stays a file of its own.
  build: { inlineStylesheets: 'never' },
  // The player of the films is the work of others. The build writes its licence into a file, as they ask for.
  vite: { build: { assetsInlineLimit: 0, license: { fileName: 'licences.txt' } } },
  integrations: [media(), missingPages(), olderBrowsers(), smallShaders(), importsAhead()],
});
