import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { LAYERS } from '../../src/world/render/shaders/surfaces.ts';

const ROOT = join(import.meta.dirname, '../..');
const FOLDER = join(ROOT, 'src/assets/surfaces');
const SIZES = {
  large: { ending: '', most: 1024, together: 800_000 },
  small: { ending: '-small', most: 512, together: 250_000 },
};
const hasMagick = !spawnSync('magick', ['-version']).error;

for (const [size, { ending, most, together }] of Object.entries(SIZES)) {
  const files = LAYERS.map((name) => join(FOLDER, `surface-${name}${ending}.webp`));

  test(`the ${size} pictures of the surfaces are light, and the graphics card can halve them down to one pixel`, () => {
    let bytes = 0;
    for (const file of files) {
      const picture = readFileSync(file);
      bytes += picture.length;
      assert.equal(picture.toString('latin1', 8, 16), 'WEBPVP8 ', file);
      const [width, height] = [picture.readUInt16LE(26) & 0x3fff, picture.readUInt16LE(28) & 0x3fff];
      assert.equal(width, height, file);
      assert.ok(width <= most && Number.isInteger(Math.log2(width)), `${file} has ${width} pixels`);
    }
    assert.ok(bytes < together, `${bytes} bytes`);
  });

  test(`the ${size} pictures change no colour of the scene`, { skip: !hasMagick && 'needs ImageMagick' }, () => {
    for (const file of files) {
      const grey = execFileSync('magick', [file, '-colorspace', 'Gray', '-depth', '8', 'gray:-'], {
        maxBuffer: 1 << 24,
      });
      const mean = grey.reduce((sum, x) => sum + x, 0) / grey.length;
      assert.ok(Math.abs(mean - 128) < 1, `${file} has ${mean.toFixed(2)} on average`);
    }
  });
}

test('every scan is named with its author, and all may be used freely', () => {
  const { licence, scans } = JSON.parse(readFileSync(join(FOLDER, 'sources.json'), 'utf8')) as {
    licence: string;
    scans: Record<string, { author: string; page: string }>;
  };
  const tool = readFileSync(join(ROOT, 'tools/surfaces.ts'), 'utf8');
  const used = [...tool.matchAll(/\['(\w+)', '(?:diff|disp|ao)'/g)].map(([, scan]) => scan);
  assert.match(licence, /^CC0/);
  assert.deepEqual(Object.keys(scans).sort(), [...new Set(used)].sort());
  for (const [name, { author, page }] of Object.entries(scans)) {
    assert.ok(author);
    assert.equal(page, `https://polyhaven.com/a/${name}`);
  }
});
