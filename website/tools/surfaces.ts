// Makes the pictures of the fine surfaces from photo scans: node tools/surfaces.ts <folder with the scans> [names]
// Each one is grey and says only where a surface is lighter or darker than its paint, never which colour it has. The
// scans come from Poly Haven, in 1024 pixels: https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<scan>/<scan>_<map>_1k.jpg
// Who made them stands in src/assets/surfaces/sources.json. Needs ImageMagick with WebP.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/server.ts';

const OUT = join(ROOT, 'src/assets/surfaces');
/** Pixels along one side of a scan. */
const SIZE = 1024;

/** Part of a scan. `radius`: what is wider than so many pixels is taken away. `share`: how much of it is in the picture. */
type Part = [scan: string, map: 'diff' | 'disp' | 'ao', radius: number, share: number];

interface Recipe {
  parts: Part[];
  /** Pixels and quality of the picture for large screens and of the one for phones. */
  large: [size: number, quality: number];
  small: [size: number, quality: number];
}

const RECIPES: Record<string, Recipe> = {
  meadow: {
    parts: [
      ['leafy_grass', 'diff', 40, 0.75],
      ['leafy_grass', 'disp', 24, 0.45],
      ['leafy_grass', 'ao', 30, 0.35],
    ],
    large: [1024, 25],
    small: [512, 25],
  },
  plaster: {
    // Sand of two walls, and a little of the hand that has spread it.
    parts: [
      ['white_stucco', 'disp', 5, 0.6],
      ['plaster_grey_04', 'diff', 9, 0.6],
      ['plaster_grey_04', 'diff', 60, 0.2],
    ],
    large: [1024, 25],
    small: [512, 25],
  },
  stone: {
    parts: [
      ['worn_rock_natural_01', 'diff', 50, 0.7],
      ['worn_rock_natural_01', 'disp', 24, 0.6],
    ],
    large: [1024, 25],
    small: [512, 25],
  },
  earth: {
    parts: [
      ['farm_soil', 'diff', 40, 0.5],
      ['farm_soil', 'disp', 20, 0.6],
      ['farm_soil', 'ao', 30, 0.4],
    ],
    large: [1024, 25],
    small: [512, 25],
  },
  wood: {
    parts: [
      ['rough_wood', 'diff', 50, 0.8],
      ['rough_wood', 'disp', 24, 0.3],
    ],
    large: [512, 40],
    small: [256, 40],
  },
};

const mean = (list: Float32Array) => list.reduce((sum, x) => sum + x, 0) / list.length;

/** Three box blurs in both directions come close to a soft one. They go on at the opposite edge, so the picture still repeats. */
function blur(source: Float32Array, radius: number) {
  let from = source;
  for (let pass = 0; pass < 6; pass++) {
    const [step, line] = pass % 2 ? [SIZE, 1] : [1, SIZE];
    const to = new Float32Array(from.length);
    for (let l = 0; l < SIZE; l++) {
      const at = (i: number) => from[l * line + ((i + SIZE) % SIZE) * step];
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < SIZE; i++) {
        to[l * line + i * step] = sum / (2 * radius + 1);
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
    from = to;
  }
  return from;
}

/** Without wide stains and with about the same contrast everywhere, so nothing catches the eye when the picture repeats. */
function even(map: Float32Array, radius: number) {
  const wide = blur(map, radius);
  const detail = map.map((x, i) => x - wide[i]);
  const strength = blur(
    detail.map((x) => x * x),
    radius,
  ).map(Math.sqrt);
  const usual = mean(strength);
  return detail.map((x, i) => x / (usual * 0.3 + strength[i] * 0.7));
}

/** The highest and lowest values are drawn in, then everything gets the same average and the same contrast. */
function develop(detail: Float32Array) {
  const calm = detail.map((x) => Math.tanh(x / 2.6) * 2.6);
  const middle = mean(calm);
  const spread = Math.sqrt(mean(calm.map((x) => (x - middle) ** 2)));
  return calm.map((x) => 128 + (38 * (x - middle)) / spread);
}

/** Half as many pixels in both directions. Always four become one, so the edges still fit together. */
function halve(grey: Float32Array) {
  const from = Math.sqrt(grey.length);
  const to = from / 2;
  return Float32Array.from({ length: to * to }, (_, i) => {
    const at = 2 * ((i % to) + Math.floor(i / to) * from);
    return (grey[at] + grey[at + 1] + grey[at + from] + grey[at + from + 1]) / 4;
  });
}

function read(folder: string, scan: string, map: string) {
  const file = join(folder, `${scan}_${map}_1k.jpg`);
  const to = ['-colorspace', 'Gray', '-depth', '8', 'gray:-'];
  const grey = execFileSync('magick', [file, '-resize', `${SIZE}x${SIZE}!`, ...to], { maxBuffer: 1 << 24 });
  return Float32Array.from(grey);
}

const [folder, ...names] = process.argv.slice(2);
let [large, small] = [0, 0];
for (const [name, recipe] of Object.entries(RECIPES)) {
  if (names.length && !names.includes(name)) continue;
  const sum = new Float32Array(SIZE * SIZE);
  for (const [scan, map, radius, share] of recipe.parts)
    even(read(folder, scan, map), radius).forEach((x, i) => (sum[i] += x * share));
  const write = (file: string, [size, quality]: [number, number]) => {
    let grey = develop(sum);
    while (grey.length > size * size) grey = halve(grey);
    const how = ['-size', `${size}x${size}`, '-depth', '8', 'gray:-', '-quality', `${quality}`];
    execFileSync('magick', [...how, '-define', 'webp:method=6', join(OUT, file)], {
      input: Uint8ClampedArray.from(grey, Math.round),
    });
    return statSync(join(OUT, file)).size;
  };
  const sizes = [write(`surface-${name}.webp`, recipe.large), write(`surface-${name}-small.webp`, recipe.small)];
  large += sizes[0];
  small += sizes[1];
  console.log(name.padEnd(10), ...sizes.map((size) => `${Math.round(size / 1000)} kB`.padStart(8)));
}
console.log('all'.padEnd(10), ...[large, small].map((size) => `${Math.round(size / 1000)} kB`.padStart(8)));
