// The colours of the ground. Grass takes the colour of the earth it grows on, so it never looks set on top.
import { lerp, mix, noise2, smooth, type Vec } from '../math.ts';
import { STEP, inPlot, slope } from './terrain.ts';

const FALLOW: Vec = [142, 131, 103];
const FRESH: Vec = [115, 115, 86];
const EARTH: Vec = [131, 109, 88];
const LAWN: Vec = [114, 115, 87];
const WORN: Vec = [139, 128, 102];

/** Every terrace has its own farmer: earth, young green, or the dry grass of the summer. */
export function field(x: number, z: number, level: number, strength: number): Vec {
  const own = level * strength;
  const kind = noise2(own * 3.7 + x * 0.012, z * 0.045 + own * 1.9);
  const patch = noise2(x * 0.11, z * 0.11) - 0.5;
  const dry = smooth(0.25, 0.7, kind + patch * 0.5);
  const ploughed = strength && smooth(0.62, 0.7, noise2(own * 5.1 + 40, z * 0.03 + 7)) * strength * 0.85;
  const light = mix(1, 0.88, smooth(40, 170, Math.sqrt(x * x + z * z))) * (1 + patch * 0.12);
  const tone = (k: number) => mix(mix(FRESH[k], FALLOW[k], dry), EARTH[k], ploughed) * light;
  return [tone(0), tone(1), tone(2)];
}

/** The garden: cut grass, worn where people walk. */
export function lawn(x: number, z: number): Vec {
  const patch = noise2(x * 0.45 + 3, z * 0.45);
  return lerp(LAWN, WORN, smooth(0.52, 0.86, patch * 0.7 + noise2(x * 0.17, z * 0.17 + 5) * 0.4));
}

export function soil(x: number, z: number): Vec {
  if (inPlot(x, z)) return lawn(x, z);
  const [y, strength] = slope(x, z);
  return field(x, z, Math.floor(y / STEP), strength);
}
