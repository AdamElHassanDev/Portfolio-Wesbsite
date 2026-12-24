// Makes the photos of our work from the originals, which stay on the owner's computer: node tools/jobs.ts [names]
// --from  the folder with the originals, default ../Solar
//
// The list is src/content/jobs.ts. A photo is only turned upright, framed and made smaller, and its colours are brought
// into the range that every screen has. What the camera wrote into the file, such as the place, never gets into the site.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { JOBS, jobText, type Job, type Photo } from '../src/content/jobs.ts';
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
const known = Object.keys(JOBS) as Job[];
const jobs = known.filter((job) => !positionals.length || positionals.includes(job));
const strange = positionals.filter((name) => !known.includes(name as Job));
if (strange.length) throw new Error(`Not in src/content/jobs.ts: ${strange.join(', ')}`);

/** The size of the original as one sees it. Many cameras store it lying on its side. */
async function sizeOf(file: string) {
  const { autoOrient } = await sharp(file).metadata();
  return autoOrient;
}

/** What the picture shows, in dots of the original. */
function whole({ frame: [left, top, right, bottom] = [0, 0, 1, 1] }: Photo, width: number, height: number): Area {
  const [x, y] = [Math.round(left * width), Math.round(top * height)];
  return { left: x, top: y, width: Math.round(right * width) - x, height: Math.round(bottom * height) - y };
}

/** What phones show of a wide photo: the part that was chosen by hand, or else the middle. */
function part({ upright }: Photo, all: Area, width: number, height: number): Area {
  if (!upright) {
    const across = Math.round(all.height * UPRIGHT);
    return { ...all, left: all.left + Math.round((all.width - across) / 2), width: across };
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

async function save(name: string, file: string, area: Area, longest = LONGEST) {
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
for (const job of jobs) {
  const photo: Photo = JOBS[job];
  const file = resolve(values.from, photo.file);
  if (!existsSync(file)) throw new Error(`The original of "${job}" is not there: ${file}`);
  const { width, height } = await sizeOf(file);
  const all = whole(photo, width, height);
  await save(job, file, all);
  if (all.width > all.height) await save(`${job}-upright`, file, part(photo, all, width, height), LONGEST_UPRIGHT);
}

// A photo that left the list leaves the site too.
for (const file of readdirSync(FOLDER))
  if (!known.some((job) => [`${job}.webp`, `${job}-upright.webp`].includes(file))) {
    rmSync(join(FOLDER, file));
    console.log(`${file} is no longer in the list and was removed`);
  }

for (const job of known)
  for (const language of LANGUAGES)
    try {
      jobText(language, job);
    } catch (error) {
      console.log(`Still to do: ${(error as Error).message}`);
    }
