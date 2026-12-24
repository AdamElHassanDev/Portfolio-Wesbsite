// Makes the line drawings of the site from the 3D model. Run it after a change of the house or of the story:
//   node tools/draw.ts                        all of them, less than a minute
//   node tools/draw.ts services               the drawings that explain a service
//   node tools/draw.ts sketches solar,open    the sketches that stand in for a picture while it loads
// --lang    en,ar,fr         --shape   wide,tall         only for sketches
// --out     another folder than src/assets/drawings
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { SERVICES, type Service } from '../src/content/business.ts';
import { LANGUAGES, type Language } from '../src/i18n/languages.ts';
import { frameOf, MOMENTS, type Chapter, type Shape } from './draw/moments.ts';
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

function save(folder: string, name: string, text: string) {
  const file = join(resolve(values.out), folder, `${name}.svg`);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  console.log(`${file}  ${(text.length / 1000).toFixed(1)} kB`);
}

if (kind !== 'sketches')
  for (const service of (names?.split(',') ?? SERVICES) as Service[])
    save('services', service, plate(PLATES[service]()));

if (kind !== 'services') {
  const world = createWorld();
  for (const chapter of (names?.split(',') ?? Object.keys(MOMENTS)) as Chapter[])
    for (const shape of values.shape.split(',') as Shape[])
      for (const language of values.lang.split(',') as Language[]) {
        const name = `${chapter}-${shape}-${language}`;
        save(
          'sketches',
          name,
          sketch(world, frameOf(chapter, shape, language), MOMENTS[chapter].sheet[shape], language),
        );
      }
}
