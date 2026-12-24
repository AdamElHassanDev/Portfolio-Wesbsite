// Compares the site on the internet with dist/, address by address: pnpm live [--wait]
// --wait  waits until Cloudflare has built what was pushed last, usually a few minutes
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { styleText } from 'node:util';
import { BUSINESS } from '../src/content/business.ts';
import { newestBuild } from './lib/github.ts';
import { checkDomain, compare, hasArrived } from './lib/live.ts';
import { ROOT } from './lib/server.ts';

const DIST = join(ROOT, 'dist');
const { site } = BUSINESS;
/** Minutes for the build, and then for the new version to reach the places of Cloudflare around the world. */
const [BUILD, TRAVEL] = [20, 2];

/** Asks again and again until the answer is yes. False when the time is over. */
async function until(minutes: number, seconds: number, ask: () => Promise<boolean>) {
  const end = Date.now() + minutes * 60_000;
  while (!(await ask())) {
    if (Date.now() > end) return false;
    await pause(seconds * 1000);
  }
  return true;
}

async function wait() {
  console.log('Cloudflare is building the site ...');
  const isBuilt = await until(BUILD, 30, async () => {
    const build = await newestBuild();
    if (build?.conclusion && build.conclusion !== 'success')
      throw new Error(`The build failed, so the version before stays online. The reason: ${build.details_url}`);
    return Boolean(build?.conclusion);
  });
  if (!isBuilt) throw new Error(`Cloudflare has built nothing in ${BUILD} minutes. Was it pushed?`);
  await until(TRAVEL, 5, () => hasArrived(DIST, site));
}

try {
  if (process.argv.includes('--wait')) await wait();
  const { asked, faults } = await compare(DIST, site);
  faults.push(...(await checkDomain(site)));
  const shown = faults.slice(0, 20).map((fault) => `✖ ${fault}`);
  if (faults.length) throw new Error([...shown, `${faults.length} differences in ${asked} addresses`].join('\n'));
  console.log(styleText('green', `✔ ${site}: all ${asked} addresses answer exactly as on this computer`));
} catch (error) {
  console.error(styleText('red', error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}
