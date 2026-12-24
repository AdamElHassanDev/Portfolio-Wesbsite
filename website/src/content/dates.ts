// When the texts of a page last changed, from git. Search engines believe these dates only as long as they are true,
// so there is none when git cannot tell.
import { execFileSync } from 'node:child_process';
import type { Language } from '../i18n/languages.ts';
import type { PageName } from './site.ts';

/** The file with the texts of a page, seen from the folder of the website. */
export function source(language: Language, page: PageName) {
  if (page === '') return `src/i18n/${language}.ts`;
  if (page === 'privacy') return `src/content/pages/${language}/privacy.md`;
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
 * The time of the last commit that changed a file, for example 2026-12-24T17:03:43+02:00: when it was written, not when
 * the commit was moved to another branch. A shallow copy knows only its newest commit and would call every file new.
 */
export function lastChange(file: string, folder = '.') {
  if (git(folder, 'rev-parse', '--is-shallow-repository') !== 'false') return undefined;
  return git(folder, 'log', '-1', '--format=%aI', '--', file) || undefined;
}

/** The build asks twice for each page: for its own data and for the sitemap. */
const dates = new Map<string, string | undefined>();

export function modified(language: Language, page: PageName) {
  const file = source(language, page);
  if (!dates.has(file)) dates.set(file, lastChange(file));
  return dates.get(file);
}
