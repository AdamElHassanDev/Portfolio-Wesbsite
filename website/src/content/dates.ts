// When the texts of a page last changed, from git. Search engines believe these dates only as long as they are true,
// so there is none when git cannot tell.
import { execFileSync } from 'node:child_process';
import type { Language } from '../i18n/languages.ts';
import { guideOn } from './guides.ts';
import { placeOn } from './places.ts';
import type { PageName } from './site.ts';

/** The file with the texts of a page, seen from the folder of the website. The list of the guides has their folder. */
export function source(language: Language, page: PageName) {
  if (page === '') return `src/i18n/${language}.ts`;
  if (page === 'guides') return `src/content/guides/${language}`;
  if (guideOn(page)) return `src/content/${page.replace('/', `/${language}/`)}.md`;
  const place = placeOn(page);
  if (place) return `src/content/places/${language}/${place}.md`;
  if (page === 'area' || page === 'privacy') return `src/content/pages/${language}/${page}.md`;
  return `src/content/services/${language}/${page}.yaml`;
}

function git(folder: string, ...command: string[]) {
  try {
    return execFileSync('git', command, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

/**
 * The times of all commits that changed a file, the newest first, for example 2026-12-24T17:03:43+02:00: when it was
 * written, not when the commit was moved to another branch. A shallow copy knows only its newest commit and would call
 * every file new.
 */
export function changes(file: string, folder = '.') {
  if (git(folder, 'rev-parse', '--is-shallow-repository') !== 'false') return [];
  return git(folder, 'log', '--format=%aI', '--', file).split('\n').filter(Boolean);
}

/** The build asks several times for each page: for its own data, for its text and for the sitemap. */
const known = new Map<string, string[]>();

function changesOf(language: Language, page: PageName) {
  const file = source(language, page);
  const dates = known.get(file) ?? changes(file);
  known.set(file, dates);
  return dates;
}

export const modified = (language: Language, page: PageName) => changesOf(language, page).at(0);
export const published = (language: Language, page: PageName) => changesOf(language, page).at(-1);
