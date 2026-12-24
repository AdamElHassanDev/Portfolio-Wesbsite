// Small textures drawn in code: noise for surfaces, leaves and grass, and pictures of words.
import { TAU, random } from '../math.ts';
import type { Word } from '../lettering/alphabet.ts';
import { SHEET, drawLeaves } from './leafSheet.ts';

export interface Picture {
  data: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
}

function board(width: number, height: number) {
  const g = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('no 2D canvas');
  return g;
}

/**
 * Four channels of soft noise. It is made of waves of every length and direction, so it repeats without a seam
 * and no grid shows in it. One transform gives two channels: the real and the imaginary part.
 */
export function noisePicture(size = 256): Picture {
  const data = new Uint8Array(size * size * 4);
  const r = random(5);
  for (const first of [0, 2]) {
    const waves = [new Float32Array(size * size), new Float32Array(size * size)];
    const wave = (k: number) => (k < size / 2 ? k : k - size);
    for (let i = 0; i < size * size; i++) {
      const length = Math.hypot(wave(i % size), wave(Math.floor(i / size)));
      if (length < 1 || length > 100) continue;
      // Long waves are the strongest. The two numbers of a wave are its strength and its place, both by chance.
      const strength = (length * length + 14) ** -1.22 * Math.sqrt(-2 * Math.log(1 - r()));
      const place = r() * TAU;
      waves[0][i] = strength * Math.cos(place);
      waves[1][i] = strength * Math.sin(place);
    }
    for (let line = 0; line < size; line++) transform(waves, line * size, 1, size);
    for (let line = 0; line < size; line++) transform(waves, line, size, size);
    waves.forEach((channel, k) => {
      const spread = Math.sqrt(channel.reduce((sum, v) => sum + v * v, 0) / channel.length);
      channel.forEach((v, i) => (data[i * 4 + first + k] = Math.min(255, Math.max(0, 128 + (44 * v) / spread))));
    });
  }
  return { data, width: size, height: size };
}

/** Adds up waves (a fast Fourier transform) along one line of a picture; `size` is a power of two. */
function transform([re, im]: Float32Array[], start: number, step: number, size: number) {
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i >= j) continue;
    const [a, b] = [start + i * step, start + j * step];
    [re[a], re[b], im[a], im[b]] = [re[b], re[a], im[b], im[a]];
  }
  for (let half = 1; half < size; half *= 2)
    for (let k = 0; k < half; k++) {
      const c = Math.cos((Math.PI * k) / half);
      const s = Math.sin((Math.PI * k) / half);
      for (let i = k; i < size; i += 2 * half) {
        const a = start + i * step;
        const b = a + half * step;
        const x = re[b] * c - im[b] * s;
        const y = re[b] * s + im[b] * c;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
}

/** Reads the shapes of a canvas as one grey channel, upside down as WebGL wants it. */
function grey(g: OffscreenCanvasRenderingContext2D): Picture {
  const { width, height } = g.canvas;
  const pixels = g.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data[y * width + x] = pixels[((height - 1 - y) * width + x) * 4 + 3];
  return { data, width, height };
}

/** Three quick box blurs, close to a real soft blur. */
function blur(source: Float32Array, width: number, height: number, radius: number) {
  let s = source;
  for (let pass = 0; pass < 3; pass++)
    for (const [step, line, count, lines] of [
      [1, width, width, height],
      [width, 1, height, width],
    ]) {
      const out = new Float32Array(s.length);
      const from = s;
      for (let l = 0; l < lines; l++) {
        const at = (i: number) => (i < 0 || i >= count ? 0 : from[l * line + i * step]);
        let sum = 0;
        for (let i = -radius; i <= radius; i++) sum += at(i);
        for (let i = 0; i < count; i++) {
          out[l * line + i * step] = sum / (2 * radius + 1);
          sum += at(i + radius + 1) - at(i - radius);
        }
      }
      s = out;
    }
  return s;
}

/** The part of the sign the glow covers, in metres: left, bottom, right, top. */
export type Box = [number, number, number, number];

/** The name, blurred: light in the air around the sign, four pixels a metre. */
export function haloPicture(outlines: [string, number][], box: Box): Picture {
  const scale = 4;
  const g = board(Math.ceil((box[2] - box[0]) * scale), Math.ceil((box[3] - box[1]) * scale));
  for (const [path, down] of outlines) {
    g.setTransform(scale / 100, 0, 0, scale / 100, -box[0] * scale, box[3] * scale + (down * scale) / 100);
    g.fill(new Path2D(path));
  }
  const { data, width, height } = grey(g);
  const sharp = Float32Array.from(data);
  const near = blur(sharp, width, height, 2);
  const far = blur(sharp, width, height, 8);
  return { data: Uint8Array.from(near, (v, i) => Math.min(255, v * 0.45 + far[i] * 0.75)), width, height };
}

/** A word as a soft grey picture that it fills almost to the edges: `wide` and `tall` are its share of width and height. */
export function wordPicture({ outlines, width }: Word): Picture & { wide: number; tall: number } {
  const [w, h, room] = [1024, 256, 16];
  const numbers = outlines.flatMap(([path]) =>
    (path.match(/-?\d+(\.\d+)?/g) ?? []).filter((_, i) => i % 2).map(Number),
  );
  const [top, bottom] = [Math.min(...numbers), Math.max(...numbers)];
  const [across, down] = [(w - 2 * room) / width, (h - 2 * room) / (bottom - top)];
  const g = board(w, h);
  for (const [path, shift] of outlines) {
    g.setTransform(across, 0, 0, down, room + shift * across, room - top * down);
    g.fill(new Path2D(path));
  }
  const data = Uint8Array.from(blur(Float32Array.from(grey(g).data), w, h, 2));
  return { data, width: w, height: h, wide: 1 - (2 * room) / w, tall: 1 - (2 * room) / h };
}

/** The leaf sheet, its lower row first as WebGL reads it. */
export function leafPicture(): Picture {
  const width = SHEET.columns * SHEET.cell;
  const height = SHEET.rows * SHEET.cell;
  const g = board(width, height);
  drawLeaves(g);
  const pixels = new Uint32Array(g.getImageData(0, 0, width, height).data.buffer);
  const data = new Uint32Array(width * height);
  // Empty places keep the grey of a leaf in the shade, so edges do not turn black when the picture is made smaller.
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const pixel = pixels[(height - 1 - y) * width + x];
      data[y * width + x] = pixel >>> 24 < 8 ? 0x005c5c5c : pixel;
    }
  return { data: new Uint8Array(data.buffer), width, height };
}
