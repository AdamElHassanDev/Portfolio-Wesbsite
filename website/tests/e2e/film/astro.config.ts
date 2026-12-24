// A small site with nothing but films, built from the real component:
// pnpm astro build --config tests/e2e/film/astro.config.ts
import site from '../../../astro.config.ts';
import { media } from '../../../tools/media.ts';

const HOME = './node_modules/.cache/film-site';

export default {
  ...site,
  // It has no page for wrong addresses, so it does without the part of the real site that looks for one.
  integrations: [media()],
  // A home of its own, otherwise the real site would lose the types that Astro generates for it.
  root: HOME,
  srcDir: './tests/e2e/film',
  // With the real security policy.
  publicDir: './public',
  outDir: `${HOME}/dist`,
};
