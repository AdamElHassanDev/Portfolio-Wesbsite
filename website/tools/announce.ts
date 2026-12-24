// Announces new and changed pages to search engines, once they are online: node tools/announce.ts [--send] [--all]
//   without --send   checks the live pages and shows what would be announced (the same as --dry-run)
//   --all            every page, for a change that touches all of them
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { announce, type Announced } from './lib/indexnow.ts';

const { values } = parseArgs({
  options: { send: { type: 'boolean' }, all: { type: 'boolean' }, 'dry-run': { type: 'boolean' } },
});

/** Not in git. When it is missing, every page counts as new, which does no harm. */
const RECORD = join(import.meta.dirname, 'output/announced.json');
const announced: Announced = existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')) : {};

try {
  const now = await announce({
    all: Boolean(values.all),
    send: Boolean(values.send) && !values['dry-run'],
    announced,
    fetch: (address, options) =>
      fetch(address, { signal: AbortSignal.timeout(20_000), ...options }).catch((error: unknown) => {
        throw new Error(`${address} does not answer. Is it online?`, { cause: error });
      }),
    log: console.log,
  });
  if (now !== announced) {
    mkdirSync(dirname(RECORD), { recursive: true });
    writeFileSync(RECORD, JSON.stringify(now, null, 2));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
