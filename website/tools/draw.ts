// Makes the line drawings of the site from the 3D model. Run it after a change of the house or of the story:
//   node tools/draw.ts                        all of them, about a minute
//   node tools/draw.ts services               the drawings that explain a service
//   node tools/draw.ts shop                   the pieces of the small shop to try
//   node tools/draw.ts guides floors,pump     the drawings in the guides
//   node tools/draw.ts sketches solar,sunset  the sketches that stand in for a picture while it loads
// --lang    en,ar,fr         --shape   wide,tall         only for sketches
// --out     another folder than src/assets/drawings
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { LANGUAGES, type Language } from '../src/i18n/languages.ts';
import { GUIDES, guide } from './draw/guides/index.ts';
import { MOMENTS, motif, type Name, type Shape } from './draw/moments.ts';
import { pieces } from './draw/pieces.ts';
import { PLATES } from './draw/services/index.ts';
import { plate } from './draw/services/plate.ts';
import { sketch } from './draw/sketch.ts';
import { createWorld } from './draw/world.ts';
import { ROOT } from './lib/server.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    lang: { type: 'string', default: LANGUAGES.join() },
    shape: { type: 'string', default: 'wide,tall' },
    out: { type: 'string', default: join(ROOT, 'src/assets/drawings') },
  },
});
const [kind, names] = positionals;
const wants = (one: string) => !kind || kind === one;

function save(folder: string, name: string, text: string) {
  const file = join(resolve(values.out), folder, `${name}.svg`);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  console.log(`${file}  ${(text.length / 1000).toFixed(1)} kB`);
}

if (wants('services'))
  for (const service of (names?.split(',') ?? Object.keys(PLATES)) as (keyof typeof PLATES)[])
    save('services', service, plate(PLATES[service]()));

if (wants('shop')) save('.', 'shop', pieces());
if (wants('guides')) for (const name of names?.split(',') ?? Object.keys(GUIDES)) save('guides', name, guide(name));

if (wants('sketches')) {
  const world = createWorld();
  for (const name of (names?.split(',') ?? Object.keys(MOMENTS)) as Name[])
    for (const shape of values.shape.split(',') as Shape[])
      for (const language of values.lang.split(',') as Language[]) {
        const text = sketch(world, motif(name, shape, language));
        save('sketches', `${name}-${shape}-${language}`, text);
      }
}
