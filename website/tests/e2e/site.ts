// The built site under test. SITE=/another/folder pnpm e2e tests that one.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DEFAULT, LANGUAGES, path, type Language } from '../../src/i18n/index.ts';
import { openSite } from '../../tools/budget/site.ts';
import { openWeights } from '../../tools/budget/weight.ts';

export const FOLDER = resolve(process.env.SITE ?? join(import.meta.dirname, '../../dist'));
if (!existsSync(join(FOLDER, 'index.html')))
  throw new Error(`There is no built site in ${FOLDER}. Run pnpm build first.`);

export const site = openSite(FOLDER);

export interface Address {
  path: string;
  language: Language;
  /** Without its language: '' is the home page, '404' what a wrong address shows. */
  page: string;
}

/** Every page in every language. */
export const PAGES: Address[] = site.pages.map((page) => {
  const language = LANGUAGES.find((name) => name !== DEFAULT && page.path.startsWith(`/${name}/`)) ?? DEFAULT;
  const name = page.path.slice(path(language).length).replace(/\/$/, '');
  return { path: name === '404' ? path(language, 'nothing/here') : page.path, language, page: name };
});

export const HOMES = PAGES.filter(({ page }) => page === '');

/** The files that only the living scene needs. A build without 3D has none. */
const { scene } = openWeights(site);
export const SCENE = scene(site.pages.find(({ path: one }) => one === '/')!);

export const isScene = (address: string) => SCENE.includes(new URL(address).pathname);
export const isLight = (address: string) => isScene(address) && address.endsWith('.webp');
export const isFilm = (address: string) => new URL(address).pathname.startsWith('/media/');
/** The films are not in git, so a fresh copy of the project has none. */
export const hasFilms = [...site.files.keys()].some((name) => name.startsWith('/media/'));
