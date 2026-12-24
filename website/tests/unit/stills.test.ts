// While a still picture loads, its sketch stands in for it. So each picture has one, and they lie exactly on each other.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { LANGUAGES } from '../../src/i18n/languages.ts';
import { MOMENTS } from '../../tools/draw/moments.ts';

const ASSETS = join(import.meta.dirname, '../../src/assets');

for (const [name, { sheet }] of Object.entries(MOMENTS))
  test(`the sketches of "${name}" have the shape of their pictures`, async () => {
    for (const shape of ['wide', 'tall'] as const)
      for (const language of LANGUAGES) {
        const file = `${name}-${shape}-${language}`;
        const { width, height } = sheet[shape];
        const sketch = readFileSync(join(ASSETS, 'drawings/sketches', `${file}.svg`), 'utf8');
        assert.ok(sketch.includes(`viewBox="0 0 ${width} ${height}"`), `${file}: run node tools/draw.ts sketches`);
        const picture = await sharp(join(ASSETS, 'stills', `${file}.webp`)).metadata();
        assert.equal(picture.width * height, picture.height * width, `${file}: run node tools/stills.ts`);
      }
  });
