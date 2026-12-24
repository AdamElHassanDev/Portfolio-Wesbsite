// Prepares the films of our jobs for the website: node tools/films.ts [films] [--from folder]
// films   for example roof-wide cupboard-tall; without any, every film in the folder
// --from  the folder with the finished films, default ../private/website/films
//
// Every film is made in several sizes and cut into pieces of two seconds. HLS and DASH use the same files, in
// media/<film>-<shape>-<content>/. Also writes the list in src/content/films.ts, and the first and the last picture of
// each film in src/assets/posters/. Needs ffmpeg with libx264 and libwebp.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { FILMS, type FilmName, type Shape } from '../src/content/films.ts';
import { encode, open, picture, type Source } from './films/ffmpeg.ts';
import { ladder } from './films/ladder.ts';
import { manifest, master, peakOf, playlist, secondsOf, type Track } from './films/manifests.ts';
import { cut } from './films/pieces.ts';
import { ROOT } from './lib/server.ts';

const MEDIA = join(ROOT, 'media');
const LIST = join(ROOT, 'src/content/films.ts');
const POSTERS = join(ROOT, 'src/assets/posters');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { from: { type: 'string', default: join(ROOT, '../private/website/films') } },
});

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

/** Makes every file of a film, by its name inside the folder of the film. */
async function make(source: Source) {
  const files = new Map<string, string | Buffer>();
  const sizes = ladder(source.width, source.height);
  const films = await Promise.all(sizes.map((size) => encode(source, size)));
  const tracks = sizes.map((size, step): Track => {
    const { codec, timescale, head, pieces } = cut(films[step], source.rate);
    const track = {
      ...{ name: `${size.height}`, width: size.width, height: size.height, codec, timescale },
      pieces: pieces.map(({ data, duration }) => ({ bytes: data.length, duration })),
    };
    files.set(`${track.name}/head.mp4`, head);
    pieces.forEach(({ data }, i) => files.set(`${track.name}/${i + 1}.m4s`, data));
    files.set(`${track.name}/list.m3u8`, playlist(track));
    return track;
  });
  files.set('master.m3u8', master(tracks, source.rate));
  files.set('manifest.mpd', manifest(tracks, source.rate));
  // The page measures the line and picks the list that ends with the best size for it.
  tracks.forEach((track, i) => files.set(`to-${track.name}.m3u8`, master(tracks.slice(0, i + 1), source.rate)));
  return { files, tracks };
}

/** Writes the files into a folder that is named after their content, instead of the earlier ones. Returns its name. */
function store(name: string, files: Map<string, string | Buffer>) {
  const content = createHash('sha256');
  for (const [path, data] of files) content.update(path).update(data);
  const folder = `${name}-${content.digest('hex').slice(0, 8)}`;
  for (const [path, data] of files) {
    mkdirSync(join(MEDIA, folder, dirname(path)), { recursive: true });
    writeFileSync(join(MEDIA, folder, path), data);
  }
  for (const old of readdirSync(MEDIA))
    if (old !== folder && old.replace(/-[0-9a-f]{8}$/, '') === name) rmSync(join(MEDIA, old), { recursive: true });
  return folder;
}

async function writeList() {
  const [types] = readFileSync(LIST, 'utf8').split('export const FILMS');
  const list = `${types}export const FILMS: Record<FilmName, Partial<Record<Shape, Film>>> = ${JSON.stringify(FILMS)};`;
  // The plugin for .astro files is only found from inside the website folder, and this file does not need it.
  writeFileSync(LIST, await format(list, { ...(await resolveConfig(LIST)), plugins: [], filepath: LIST }));
}

const finished = existsSync(values.from)
  ? readdirSync(values.from).flatMap((file) => (file.endsWith('.mp4') ? file.slice(0, -4) : []))
  : [];
const names = positionals.length ? positionals : finished;
const missing = names.filter((name) => !finished.includes(name));
if (missing.length || !names.length)
  throw new Error(`There is no ${missing.join(', ') || 'film'} in ${values.from}. For another folder, use --from.`);
for (const name of names) {
  const [film, shape, ...more] = name.split('-') as [FilmName, Shape, ...string[]];
  if (!FILMS[film] || !['wide', 'tall'].includes(shape) || more.length)
    throw new Error(`"${name}" is not a film from src/content/films.ts with "-wide" or "-tall" behind it.`);
  const source = await open(join(values.from, `${name}.mp4`));
  if ((source.width > source.height ? 'wide' : 'tall') !== shape)
    throw new Error(`${name} has the wrong name: it is ${source.width}x${source.height}.`);
  const { files, tracks } = await make(source);
  const seconds = secondsOf(tracks[0]);
  const last = Math.round((seconds * source.rate[0]) / source.rate[1]) - 1;
  mkdirSync(POSTERS, { recursive: true });
  await picture(source, 0, join(POSTERS, `${name}.webp`));
  await picture(source, last, join(POSTERS, `${name}-last.webp`));
  FILMS[film][shape] = {
    folder: store(name, files),
    seconds: Number(seconds.toFixed(2)),
    bytes: sum([...files.values()].map((data) => Buffer.byteLength(data))),
    qualities: tracks.map((track) => ({
      ...{ name: track.name, width: track.width, height: track.height },
      peak: Math.ceil(peakOf(track) / 8),
    })),
  };
  // After every film, so that an interruption loses only one.
  await writeList();

  const { folder, bytes } = FILMS[film][shape];
  console.log(`\n${folder}: ${seconds.toFixed(1)} s, ${files.size} files, ${(bytes / 1e6).toFixed(1)} MB`);
  console.table(
    tracks.map((track) => {
      const size = sum(track.pieces.map((piece) => piece.bytes));
      return {
        size: `${track.width}x${track.height}`,
        'average kbit/s': Math.round((size * 8) / seconds / 1000),
        'peak kbit/s': Math.round(peakOf(track) / 1000),
        'first piece kB': Math.round(track.pieces[0].bytes / 1000),
        'whole film kB': Math.round(size / 1000),
      };
    }),
  );
}
