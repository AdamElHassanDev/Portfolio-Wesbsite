// The sky for weak graphics cards. The other programs find the colour of every direction anew, from three dimensions and
// with several powers. Here that is done once for the light of a moment, for a small dome of directions, so that a program
// only has to look there.
import { clamp, mix, smooth, type Vec } from '../math.ts';
import { SKY, type Sky } from '../sky.ts';

const { width, height, depth } = SKY;
const ROW = width * 4;
const SIZE = ROW * height;

/** What the full programs know of the light, by the same names. */
export interface Moment {
  uSlice: number;
  uSkyPower: number;
  uSqueeze: number;
  uMute: number;
  uNight: Vec;
}

/** Along the picture runs the sine of half the angle from the sun, and up the root of the height: both cost a program little. */
export class Dome {
  readonly picture = new Float32Array(SIZE);
  private readonly skies = new Float32Array(SIZE * depth);

  constructor({ data }: Sky) {
    for (let o = 0, slice = 0; slice < depth; slice++)
      for (let j = 0; j < height; j++) {
        const y = Math.sqrt(Math.asin((j / (height - 1)) ** 2) / (Math.PI / 2)) * (height - 1);
        const row = Math.min(height - 2, Math.floor(y));
        for (let i = 0; i < width; i++, o += 4) {
          const x = ((2 * Math.asin(i / (width - 1))) / Math.PI) * (width - 1);
          const column = Math.min(width - 2, Math.floor(x));
          const from = ((slice * height + row) * width + column) * 4;
          for (let k = 0; k < 3; k++) {
            const lower = mix(data[from + k], data[from + k + 4], x - column);
            const upper = mix(data[from + ROW + k], data[from + ROW + k + 4], x - column);
            this.skies[o + k] = mix(lower, upper, y - row);
          }
        }
      }
  }

  /** Does what `skyLight` of the full programs does, see shaders/common.ts. */
  paint({ uSlice, uSkyPower, uSqueeze, uMute, uNight }: Moment) {
    const { picture, skies } = this;
    const z = clamp(uSlice * depth - 0.5, 0, depth - 1);
    const slice = Math.min(depth - 2, Math.floor(z));
    const near = z - slice;
    for (let o = 0, a = slice * SIZE, j = 0; j < height; j++) {
      const up = smooth(0, 0.5, (j / (height - 1)) ** 2);
      const dark = [mix(1.7, 0.8, up) * uNight[0], mix(1.55, 0.92, up) * uNight[1], mix(1.4, 1.05, up) * uNight[2]];
      for (let i = 0; i < width; i++, o += 4, a += 4) {
        let r = mix(skies[a], skies[a + SIZE], near);
        let g = mix(skies[a + 1], skies[a + SIZE + 1], near);
        let b = mix(skies[a + 2], skies[a + SIZE + 2], near);
        g += Math.max(0, Math.min(r, b) - g) * 0.85;
        r = mix(r, Math.min(r, g * 0.74), smooth(1.05, 1.6, b / Math.max(g, 1e-4)));
        g = Math.max(g, r * 0.36);
        b = Math.max(b, r * 0.13);
        const grey = r * 0.2126 + g * 0.7152 + b * 0.0722;
        r = mix(grey, r, uMute) * 1.02;
        g = mix(grey, g, uMute);
        b = mix(grey, b, uMute) * 0.93;
        const light = Math.max(r * 0.2126 + g * 0.7152 + b * 0.0722, 0.05) ** -uSqueeze * uSkyPower;
        picture[o] = r * light + dark[0];
        picture[o + 1] = g * light + dark[1];
        picture[o + 2] = b * light + dark[2];
      }
    }
    return picture;
  }
}
