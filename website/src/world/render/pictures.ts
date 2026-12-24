// Small textures drawn in code: noise for surfaces, leaves and grass, and pictures of words.
import { TAU, random } from '../math.ts';
import type { Word } from '../lettering/alphabet.ts';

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

/** Four channels of cloudy noise that repeats without a seam. */
export function noisePicture(size = 256): Picture {
  const data = new Uint8Array(size * size * 4);
  const r = random(5);
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(size * size);
    for (let octave = 0; octave < 5; octave++) {
      const n = 6 << octave;
      const grid = Float32Array.from({ length: n * n }, () => r());
      const power = 0.55 ** octave;
      const cell = (i: number) => {
        const f = (i * n) / size;
        const t = f - Math.floor(f);
        return [Math.floor(f) % n, (Math.floor(f) + 1) % n, t * t * (3 - 2 * t)];
      };
      const across = Array.from({ length: size }, (_, x) => cell(x));
      for (let y = 0; y < size; y++) {
        const [j0, j1, v] = across[y];
        for (let x = 0; x < size; x++) {
          const [i0, i1, u] = across[x];
          const low = grid[j0 * n + i0] * (1 - u) + grid[j0 * n + i1] * u;
          const high = grid[j1 * n + i0] * (1 - u) + grid[j1 * n + i1] * u;
          sum[y * size + x] += power * (low * (1 - v) + high * v);
        }
      }
    }
    let [low, high] = [Infinity, -Infinity];
    for (const s of sum) [low, high] = [Math.min(low, s), Math.max(high, s)];
    for (let i = 0; i < sum.length; i++) data[i * 4 + c] = ((sum[i] - low) / (high - low)) * 255;
  }
  return { data, width: size, height: size };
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

/** Four sprites side by side: pine needles, leaves, cypress scales and a tuft of grass. */
export function leafPicture(): Picture {
  const size = 256;
  const g = board(size * 4, size);
  const r = random(11);
  const tone = (v: number) => `rgb(${v} ${v} ${v})`;
  g.lineCap = 'round';
  // Thick in some places, thin in others, so no card looks like a disc.
  const lumps = Array.from({ length: 3 }, () => Array.from({ length: 7 }, () => [r() * TAU, 20 + r() * 52]));
  const spot = (sprite: number) => {
    const [b, m] = r.pick(lumps[sprite]);
    const a = r() * TAU;
    const k = r() ** 0.8 * 46;
    return [sprite * size + size / 2 + Math.cos(b) * m + Math.cos(a) * k, size / 2 + Math.sin(b) * m + Math.sin(a) * k];
  };
  const stroke = (x: number, y: number, angle: number, length: number, width: number, shade: number) => {
    g.strokeStyle = tone(shade);
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    g.stroke();
  };

  for (let i = 0; i < 150; i++) {
    const [x, y] = spot(0);
    const shade = 66 + i * 0.7 + r() * 45;
    for (let k = 0; k < 11; k++)
      stroke(x, y, -Math.PI / 2 + (r() - 0.5) * 4.4, 8 + r() * 13, 1.6 + r() * 1.4, shade + r() * 30);
  }
  for (let i = 0; i < 125; i++) {
    const [x, y] = spot(1);
    const length = 9 + r() * 9;
    g.save();
    g.translate(x, y);
    g.rotate(r() * TAU);
    g.fillStyle = tone(70 + i * 0.75 + r() * 55);
    g.beginPath();
    g.ellipse(0, 0, length, length * 0.34, 0, 0, TAU);
    g.fill();
    stroke(-length, 0, 0, length * 2, 0.8, 60 + i * 0.5);
    g.restore();
  }
  for (let i = 0; i < 300; i++) {
    const [x, y] = spot(2);
    stroke(x, y, -Math.PI / 2 + (r() - 0.5) * 1.5, 8 + r() * 16, 3 + r() * 3, 64 + i * 0.35 + r() * 50);
  }
  const middle = size * 3.5;
  for (let i = 0; i < 95; i++) {
    // Blades: broad at the foot, dark near the ground.
    const x = middle + (r() + r() - 1) * 96;
    const foot = size - Math.abs(x - middle) * 0.35 - r() * 34;
    const lean = (x - middle) * 0.35 + (r() - 0.5) * 70;
    const h = 50 + r() * r() * 190;
    const w = 2 + r() * 2.2;
    const shade = g.createLinearGradient(0, foot, 0, foot - h);
    shade.addColorStop(0, tone(62));
    shade.addColorStop(1, tone(98 + r() * 62));
    g.fillStyle = shade;
    g.beginPath();
    g.moveTo(x - w, foot);
    g.quadraticCurveTo(x + lean * 0.25 - w * 0.6, foot - h * 0.6, x + lean, foot - h);
    g.quadraticCurveTo(x + lean * 0.25 + w * 0.6, foot - h * 0.55, x + w, foot);
    g.fill();
  }

  const { data } = g.getImageData(0, 0, size * 4, size);
  // Empty places keep a middle grey, so the edges of leaves do not turn black when the picture is made smaller.
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 8) data.fill(120, i, i + 3);
  return { data: new Uint8Array(data.buffer), width: size * 4, height: size };
}
