// Fails if the built site is too heavy for a slow phone line or has a mistake in it: node tools/budget.ts [folder]
import { join } from 'node:path';
import { styleText } from 'node:util';
import { findFaults } from './budget/faults.ts';
import { openSite } from './budget/site.ts';
import { openWeights } from './budget/weight.ts';

/** Thousands of bytes, compressed. */
const FIRST_VIEW = 400;
const FIRST_SCRIPTS = 70;
const SCENE = 300;
/** What makes the finished scene clearer, on large screens and on phones. Slow lines and data savers never load it. */
const [CLEARER, CLEARER_ON_PHONES] = [800, 250];
/** Limits of Cloudflare Pages: for uploading by drag and drop, for uploading with Wrangler, and for one file. */
const FILES_BY_HAND = 1000;
const FILES = 20_000;
const FILE = 25 * 1024 * 1024;

const folder = process.argv[2] ?? join(import.meta.dirname, '../dist');
const site = openSite(folder);
const { weigh, firstView, scene, second } = openWeights(site);
const kB = (bytes: number) => bytes / 1000;
const homes = site.pages.filter(({ path }) => /^\/(\w\w\/)?$/.test(path));
if (!homes.length) {
  console.error(styleText('red', `✖ There is no home page in ${folder}. The build is not complete.`));
  process.exit(1);
}
const heaviest = homes
  .map((page) => {
    const parts = Object.entries(firstView(page)).map(([part, files]) => ({ part, weight: weigh(files) }));
    return { page, parts, total: parts.reduce((sum, { weight }) => sum + weight, 0) };
  })
  .sort((a, b) => b.total - a.total)[0];
const [films, others] = [true, false].map((film) =>
  [...site.files].filter(([name]) => name.startsWith('/media/') === film),
);
const [largest, size] = [...site.files].sort(([, a], [, b]) => b - a)[0];

const rows: [what: string, value: number, limit: number, unit: string, details: string][] = [
  [
    'First view on a phone',
    kB(heaviest.total),
    FIRST_VIEW,
    'kB',
    `${heaviest.page.path}  ${heaviest.parts.map(({ part, weight }) => `${part} ${Math.ceil(kB(weight))}`).join(', ')}`,
  ],
  ['Scripts before the first touch', kB(weigh(firstView(heaviest.page).scripts)), FIRST_SCRIPTS, 'kB', ''],
  ['3D scene with its light', kB(weigh(scene(heaviest.page))), SCENE, 'kB', ''],
  ['Afterwards, on a large screen', kB(weigh(second(heaviest.page, 'large'))), CLEARER, 'kB', 'surfaces of the scene'],
  ['Afterwards, on a phone', kB(weigh(second(heaviest.page, 'small'))), CLEARER_ON_PHONES, 'kB', ''],
  ['Files without films', others.length, FILES_BY_HAND, '', `${site.pages.length} pages`],
  ['Files with films', site.files.size, FILES, '', films.length ? '' : 'there are no films on this computer'],
  ['Largest file', size / 1024 / 1024, FILE / 1024 / 1024, 'MiB', largest],
];

let failed = false;
for (const [what, value, limit, unit, details] of rows) {
  const over = value > limit;
  failed ||= over;
  const number = unit === 'MiB' ? value.toFixed(1) : String(Math.ceil(value));
  const text = `${over ? '✖' : '✔'} ${what.padEnd(32)}${number.padStart(6)} of ${limit} ${unit}`;
  console.log(styleText(over ? 'red' : 'green', text.padEnd(58)), details);
}

const faults = findFaults(site);
const counted = new Map<string, number>();
for (const fault of faults) counted.set(fault, (counted.get(fault) ?? 0) + 1);
for (const [fault, times] of counted)
  console.error(styleText('red', `✖ ${fault}${times > 1 ? ` (${times} times)` : ''}`));
if (!faults.length)
  console.log(
    styleText('green', '✔ No dead links, nothing inside the pages that is blocked, every page in every language'),
  );
if (failed || faults.length) process.exitCode = 1;
