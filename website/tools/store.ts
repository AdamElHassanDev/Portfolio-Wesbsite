// Films are too large for git, so they are kept beside it, in a release on GitHub: node tools/store.ts [--send]
// without --send  fetches what a fresh copy of the project lacks: the films, and the history of git, which knows when
//                 a page last changed. "pnpm build" begins with this. It does nothing when everything is here.
// --send          keeps the films of this computer that are not in the release yet. Needs tar, and gh with a login.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { foldersOfFilms } from '../src/content/films.ts';
import { PROJECT } from './lib/github.ts';
import { ROOT } from './lib/server.ts';

const MEDIA = join(ROOT, 'media');
const RELEASE = 'films';
const NOTES =
  'The films of elhassanservices.com, cut into pieces by website/tools/films.ts. Every build of the site fetches them from here.';

/** Answers with what the program has written. When it fails, the error holds its complaint. */
const run = (program: string, args: string[], input?: Buffer) =>
  execFileSync(program, args, { cwd: ROOT, input, encoding: 'utf8', stdio: 'pipe' }).trim();

/** Cloudflare and GitHub copy only the newest commit. */
function fetchHistory() {
  try {
    if (run('git', ['rev-parse', '--is-shallow-repository']) === 'true')
      run('git', ['fetch', '--unshallow', '--quiet']);
  } catch (error) {
    console.log(`Without the history of git the pages say nothing about their age. ${String(error)}`);
  }
}

/** Says whether the film is kept there. */
async function fetchFilm(folder: string) {
  const answer = await fetch(`https://github.com/${PROJECT}/releases/download/${RELEASE}/${folder}.tar`);
  if (answer.status === 404) return false;
  if (!answer.ok) throw new Error(`${answer.status} ${answer.url}`);
  mkdirSync(MEDIA, { recursive: true });
  run('tar', ['-xf', '-', '-C', MEDIA], Buffer.from(await answer.arrayBuffer()));
  return true;
}

async function fetchFilms() {
  const missing = foldersOfFilms().filter((folder) => !existsSync(join(MEDIA, folder)));
  if (!missing.length) return;
  const results = await Promise.allSettled(missing.map(fetchFilm));
  const fetched = results.filter((result) => result.status === 'fulfilled' && result.value).length;
  const reasons = results.flatMap((result) => (result.status === 'rejected' ? [String(result.reason)] : []));
  console.log([`Fetched ${fetched} of ${missing.length} films.`, ...reasons].join('\n'));
  // Where a film is missing, the pages show a picture of it. That is fine on this computer, and as long as no film is
  // kept at all. Otherwise something went wrong, and online the version before stays: it has all its films.
  if (process.env.CI && fetched < missing.length && (fetched || reasons.length)) process.exitCode = 1;
}

function send() {
  const gh = (...args: string[]) => run('gh', ['release', ...args, '--repo', PROJECT]);
  const find = () => (JSON.parse(gh('view', RELEASE, '--json', 'assets')) as { assets: { name: string }[] }).assets;
  let kept: { name: string }[] = [];
  try {
    kept = find();
  } catch (error) {
    if (!String(error).includes('release not found')) throw error;
    gh('create', RELEASE, '--title', 'Films', '--notes', NOTES);
  }
  const isNew = (folder: string) => !kept.some(({ name }) => name === `${folder}.tar`);
  const place = mkdtempSync(join(tmpdir(), 'films-'));
  for (const folder of foldersOfFilms().filter(isNew)) {
    const file = join(place, `${folder}.tar`);
    // The pieces of a film say nothing about the computer they come from.
    run('tar', ['--owner=0', '--group=0', '--numeric-owner', '-cf', file, '-C', MEDIA, folder]);
    gh('upload', RELEASE, file);
    console.log(`Kept ${folder}`);
  }
  rmSync(place, { recursive: true });
}

if (process.argv.includes('--send')) send();
else {
  fetchHistory();
  await fetchFilms();
}
