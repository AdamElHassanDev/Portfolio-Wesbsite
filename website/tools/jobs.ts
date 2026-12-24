// Makes the photos of our work from the originals, which stay on the owner's computer: node tools/jobs.ts [names]
// names   for example roof corner; without any, every photo in src/content/jobs.ts
// --from  the folder with the originals, default ../Solar
//
// A photo is only turned upright, framed and made smaller, and its colours are brought into the range that every screen
// has. What the camera wrote into the file, such as the place, never gets into the site.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { JOBS, jobText, photoOf, type Job, type JobPhoto } from '../src/content/jobs.ts';
import { LANGUAGES } from '../src/i18n/index.ts';

const SITE = join(import.meta.dirname, '..');
const FOLDER = join(SITE, 'src/assets/jobs');
/** The longest side in dots. No page shows a photo larger, not even on a 4K screen. */
const LONGEST = 2560;
/** Phones show an upright part of a wide photo, 4 wide and 5 high, and need fewer dots. */
const UPRIGHT = 4 / 5;
const LONGEST_UPRIGHT = 1600;

interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { from: { type: 'string', default: join(SITE, '../Solar') } },
});
const jobs = Object.keys(JOBS) as Job[];
const photos = jobs.filter(photoOf);
const strange = positionals.filter((name) => !photos.includes(name as Job));
if (strange.length) throw new Error(`Not a photo in src/content/jobs.ts: ${strange.join(', ')}`);

/** The size of the original as one sees it. Many cameras store it lying on its side. */
async function sizeOf(file: string) {
  const { autoOrient } = await sharp(file).metadata();
  return autoOrient;
}

/** What the picture shows, in dots of the original. */
function framed({ frame: [left, top, right, bottom] = [0, 0, 1, 1] }: JobPhoto, width: number, height: number): Area {
  const [x, y] = [Math.round(left * width), Math.round(top * height)];
  return { left: x, top: y, width: Math.round(right * width) - x, height: Math.round(bottom * height) - y };
}

/** What phones show of a wide picture: the part that was chosen by hand, or else the middle. */
function partOf(picture: Area, { upright }: JobPhoto, width: number, height: number): Area {
  if (!upright) {
    const across = Math.round(picture.height * UPRIGHT);
    return { ...picture, left: picture.left + Math.round((picture.width - across) / 2), width: across };
  }
  const [left, top, share] = upright;
  const across = Math.round(share * width);
  return {
    left: Math.round(left * width),
    top: Math.round(top * height),
    width: across,
    height: Math.round(across / UPRIGHT),
  };
}

async function save(name: string, file: string, area: Area, longest: number) {
  const { width, height, size } = await sharp(file)
    .autoOrient()
    .extract(area)
    .resize({ width: longest, height: longest, fit: 'inside', withoutEnlargement: true })
    .toColourspace('srgb')
    .webp({ quality: 88, effort: 6, smartSubsample: true })
    .toFile(join(FOLDER, `${name}.webp`));
  console.log(`${name.padEnd(20)} ${width} x ${height}  ${Math.round(size / 1000)} kB`);
}

sharp.concurrency(4);
mkdirSync(FOLDER, { recursive: true });
for (const job of photos) {
  if (positionals.length && !positionals.includes(job)) continue;
  const entry = photoOf(job)!;
  const file = resolve(values.from, entry.photo);
  if (!existsSync(file)) throw new Error(`The original of "${job}" is not there: ${file}`);
  const { width, height } = await sizeOf(file);
  const picture = framed(entry, width, height);
  await save(job, file, picture, LONGEST);
  if (picture.width > picture.height)
    await save(`${job}-upright`, file, partOf(picture, entry, width, height), LONGEST_UPRIGHT);
}

// A photo that left the list leaves the site too.
for (const file of readdirSync(FOLDER))
  if (!photos.some((job) => [`${job}.webp`, `${job}-upright.webp`].includes(file))) {
    rmSync(join(FOLDER, file));
    console.log(`${file} is no longer in the list and was removed`);
  }

for (const job of jobs)
  for (const language of LANGUAGES)
    try {
      jobText(language, job);
    } catch (error) {
      console.log(`Still to do: ${(error as Error).message}`);
    }
