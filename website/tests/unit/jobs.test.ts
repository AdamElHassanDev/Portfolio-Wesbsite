// Every photo and film of our work has its words, every photo its files, and none of them tells where it was taken.
import assert from 'node:assert/strict';
import { existsSync, globSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { SERVICES } from '../../src/content/business.ts';
import { JOBS, jobsOf, jobText, photoOf, type Job } from '../../src/content/jobs.ts';
import { LANGUAGES, messages } from '../../src/i18n/index.ts';

const ASSETS = join(import.meta.dirname, '../../src/assets');
const FOLDER = join(ASSETS, 'jobs');
const ALL = Object.keys(JOBS) as Job[];

test('every photo and film has its words in every language, and no words are left over', () => {
  for (const language of LANGUAGES) {
    for (const job of ALL) jobText(language, job);
    for (const name of Object.keys(messages(language).jobs.items))
      assert.ok(name in JOBS, `src/i18n/${language}.ts has words for "${name}", which is not in src/content/jobs.ts`);
  }
});

test('every photo has its files', async () => {
  for (const job of ALL.filter(photoOf)) {
    const make = `Run: node tools/jobs.ts ${job}`;
    const file = join(FOLDER, `${job}.webp`);
    assert.ok(existsSync(file), make);
    const { width, height } = await sharp(file).metadata();
    assert.ok(width <= height || existsSync(join(FOLDER, `${job}-upright.webp`)), make);
  }
});

test('no picture tells where or with what it was taken', async () => {
  // The photos, the first and last pictures of the films, and everything else that the pages show.
  for (const file of globSync('**/*.{webp,avif,jpg,png}', { cwd: ASSETS })) {
    const { exif, iptc, xmp, icc, tifftagPhotoshop } = await sharp(join(ASSETS, file)).metadata();
    // Chats need to be told about colours. Those pictures are drawn, not taken.
    const profile = file.startsWith('share/') ? undefined : icc;
    assert.deepEqual([exif, iptc, xmp, profile, tifftagPhotoshop].filter(Boolean), [], file);
  }
});

test('the home page shows all photos, a service only its own', () => {
  assert.deepEqual(jobsOf().filter(photoOf), ALL.filter(photoOf));
  for (const service of SERVICES)
    assert.ok(
      jobsOf(service).every((job) => (JOBS[job].services as string[]).includes(service)),
      service,
    );
});
