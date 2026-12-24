// Every photo of our work has its words and its files, and none of them tells where it was taken.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { SERVICES } from '../../src/content/business.ts';
import { JOBS, jobsOf, jobText } from '../../src/content/jobs.ts';
import { LANGUAGES, messages } from '../../src/i18n/index.ts';

const FOLDER = join(import.meta.dirname, '../../src/assets/jobs');

test('every photo has its words in every language, and no words are left over', () => {
  for (const language of LANGUAGES) {
    for (const job of jobsOf()) jobText(language, job);
    for (const name of Object.keys(messages(language).jobs.items))
      assert.ok(name in JOBS, `src/i18n/${language}.ts has words for "${name}", which is not in src/content/jobs.ts`);
  }
});

test('every photo has its files', async () => {
  for (const job of jobsOf()) {
    const make = `Run: node tools/jobs.ts ${job}`;
    const file = join(FOLDER, `${job}.webp`);
    assert.ok(existsSync(file), make);
    const { width, height } = await sharp(file).metadata();
    assert.ok(width <= height || existsSync(join(FOLDER, `${job}-upright.webp`)), make);
  }
});

test('no file tells where or with what a photo was taken', async () => {
  for (const file of readdirSync(FOLDER)) {
    const { exif, iptc, xmp, icc, tifftagPhotoshop } = await sharp(join(FOLDER, file)).metadata();
    assert.deepEqual([exif, iptc, xmp, icc, tifftagPhotoshop].filter(Boolean), [], file);
  }
});

test('the home page shows all photos, a service only its own', () => {
  assert.deepEqual(jobsOf(), Object.keys(JOBS));
  for (const service of SERVICES)
    assert.ok(
      jobsOf(service).every((job) => (JOBS[job].services as string[]).includes(service)),
      service,
    );
});
