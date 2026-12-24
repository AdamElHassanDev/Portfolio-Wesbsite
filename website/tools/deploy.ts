// Checks and builds the site, uploads it to Cloudflare Pages and looks at the result: pnpm deploy [options]
// --check          uploads nothing, only compares the site on the internet with dist/
// --without-films  uploads although the films are not on this computer
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, styleText } from 'node:util';
import { BUSINESS } from '../src/content/business.ts';
import { openSite } from './budget/site.ts';
import { checkDomain, compare, hasArrived } from './lib/live.ts';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const DOMAIN = new URL(BUSINESS.site).hostname;
const PROJECT = /"name":\s*"([^"]+)"/.exec(readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8'))![1];
/** What is uploaded for this branch is shown to everybody. Any other branch gets an address for trying things out. */
const BRANCH = 'main';
/** The upload tool of Cloudflare, always in the same version. pnpm fetches it when it is needed. */
const WRANGLER = ['dlx', 'wrangler@4.175.0'];
/** Seconds until Cloudflare has certainly brought a new version to all its places. */
const PATIENCE = 180;

const { values: options } = parseArgs({
  options: { check: { type: 'boolean' }, 'without-films': { type: 'boolean' } },
});

const title = (text: string) => console.log(styleText('bold', `\n${text}`));
const good = (text: string) => console.log(styleText('green', `✔ ${text}`));

function stop(...reasons: string[]): never {
  for (const reason of reasons) console.error(styleText('red', `✖ ${reason}`));
  process.exit(1);
}

/** Runs pnpm in this window. With `quiet`, what it says is returned instead of shown. */
function pnpm(args: string[], quiet = false) {
  const { status, stdout } = spawnSync('pnpm', args, {
    cwd: ROOT,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
    stdio: ['inherit', quiet ? 'pipe' : 'inherit', 'inherit'],
    encoding: 'utf8',
  });
  return { ok: status === 0, text: stdout ?? '' };
}

/** The addresses of the project at Cloudflare, or nothing if there is no project. */
function addresses() {
  const { ok, text } = pnpm([...WRANGLER, 'pages', 'project', 'list', '--json'], true);
  if (!ok) stop('Cloudflare does not tell which projects there are.');
  const projects = JSON.parse(text.slice(text.indexOf('['))) as Record<string, string>[];
  return projects.find((one) => one['Project Name'] === PROJECT)?.['Project Domains'].split(/,\s*/);
}

function upload() {
  title('1 of 3: Check and build');
  if (!pnpm(['check']).ok) stop('Nothing was uploaded.');
  const lacksFilms = openSite(DIST).pages.some(({ tags }) => {
    const films = tags.filter(({ attributes }) => 'data-film' in attributes);
    return films.length > tags.filter(({ name }) => name === 'video').length;
  });
  if (lacksFilms && !options['without-films'])
    stop('The films are not on this computer: node tools/films.ts makes them. Or upload with --without-films.');

  title('2 of 3: Upload');
  if (!pnpm([...WRANGLER, 'whoami', '--json'], true).ok) {
    console.log('A page of Cloudflare opens in the browser. Log in there and allow the access.');
    if (!pnpm([...WRANGLER, 'login']).ok) stop('Without this permission nothing can be uploaded.');
  }
  if (!addresses()) {
    // --force: a project of Pages, whoever runs this. For some programs Wrangler would choose another product.
    const wanted = [PROJECT, '--production-branch', BRANCH, '--force'];
    if (!pnpm([...WRANGLER, 'pages', 'project', 'create', ...wanted]).ok) stop('The project could not be made.');
  }
  if (!pnpm([...WRANGLER, 'pages', 'deploy', '--branch', BRANCH, '--commit-dirty=true']).ok)
    stop('The upload did not work. The site on the internet is still the one before.');
}

/** Our own domain if it is connected already, otherwise the address that Cloudflare gave to the project. */
function findOrigin() {
  const all = addresses() ?? [];
  return `https://${all.includes(DOMAIN) ? DOMAIN : all.find((address) => address.endsWith('.pages.dev'))}`;
}

async function check(origin: string) {
  title(`${options.check ? '' : '3 of 3: '}Compare ${origin} with this computer`);
  const end = Date.now() + (options.check ? 0 : PATIENCE * 1000);
  while (!(await hasArrived(DIST, origin)) && Date.now() < end) await new Promise((go) => setTimeout(go, 3000));
  const { asked, faults } = await compare(DIST, origin);
  if (origin === BUSINESS.site) faults.push(...(await checkDomain(origin)));
  if (faults.length) stop(...faults.slice(0, 20), `${faults.length} differences in ${asked} addresses`);
  good(`${asked} addresses answer exactly as on this computer`);
}

if (!options.check) upload();
const origin = options.check ? BUSINESS.site : findOrigin();
await check(origin);
good(`The site is online: ${origin}`);
if (origin !== BUSINESS.site) console.log(`README.md, "Put it online", tells how to connect ${DOMAIN}.`);
