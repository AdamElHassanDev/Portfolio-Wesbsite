// What the opening looks like on every screen: text at the lower start, house at the lower end, the sign above it, the sunset beside it.
import { PLATES, type Script } from '../world/lettering/sign.ts';
import { smooth } from '../world/math.ts';
import { between, compose, type Composition, type Setting } from './composition.ts';
import type { Place } from './place.ts';

const PHONE: Composition = {
  fov: 46,
  from: 150,
  house: { x: 0.04, width: 0.84 },
  sign: { x: 0, width: 0.89, behind: 76, turn: 6 },
  sun: { x: -0.6, high: 1.1 },
  gaps: [0.055, 0.12, 0.1],
};
/** A phone whose browser shows its own bars: the text covers more than half of the height, so house and sign move together. */
const SHORT: Composition = {
  fov: 44,
  from: 150,
  house: { x: 0.1, width: 0.52 },
  sign: { x: 0, width: 0.82, behind: 76, turn: 6 },
  sun: { x: -0.62, high: 0.6 },
  gaps: [0.035, 0.09, 0.02],
};
const TABLET: Composition = {
  fov: 42,
  from: 150,
  house: { x: 0.12, width: 0.58 },
  sign: { x: 0.02, width: 0.82, behind: 78, turn: 6 },
  sun: { x: -0.6, high: 0.75 },
  gaps: [0.06, 0.1, 0.1],
};
const WIDE: Composition = {
  fov: 33,
  from: 160,
  house: { x: 0.4, width: 0.46 },
  sign: { x: 0.35, width: 0.57, behind: 82, turn: 9 },
  sun: { x: -0.58, high: 1.15 },
  gaps: [0.075, 0.03, 0.1],
};

/** Arabic is read from the right: the same picture in a mirror. Its name is half as wide and taller. */
const mirrored = (c: Composition, width: number, from = c.from): Composition => ({
  ...c,
  from,
  house: { ...c.house, x: -c.house.x },
  sign: { ...c.sign, x: -c.sign.x, width, turn: -c.sign.turn },
  sun: { ...c.sun, x: -c.sun.x },
});

const SHAPES: Record<Script, [aspect: number, shape: Composition][]> = {
  latin: [
    [0.47, PHONE],
    [0.58, SHORT],
    [0.75, TABLET],
    [1.3, WIDE],
  ],
  arabic: [
    [0.47, mirrored(PHONE, 0.56)],
    [0.58, mirrored(SHORT, 0.46)],
    [0.75, mirrored(TABLET, 0.5)],
    [1.3, mirrored(WIDE, 0.285, 145)],
  ],
};

function shape(script: Script, aspect: number): Composition {
  const shapes = SHAPES[script];
  if (aspect < 1.6) {
    const i = shapes.findIndex(([a]) => aspect < a);
    if (i === 0) return shapes[0][1];
    if (i < 0) return shapes[shapes.length - 1][1];
    const [[low, a], [high, b]] = [shapes[i - 1], shapes[i]];
    return between(a, b, smooth(low, high, aspect));
  }
  // On very wide screens everything keeps its size, and the landscape gets the rest.
  const [, wide] = shapes[shapes.length - 1];
  const k = 1.6 / aspect;
  return {
    ...wide,
    house: { x: wide.house.x, width: wide.house.width * k },
    sign: { ...wide.sign, width: wide.sign.width * k },
    sun: { ...wide.sun, x: wide.sun.x * (0.6 + 0.4 * k) },
  };
}

let last: { key: string; setting: Setting } | undefined;

/** Where camera, sign and sunset stand on this screen. */
export function hillside({ width, height, free, language }: Place): Setting {
  const key = [width, height, free[3], language].join();
  if (last?.key !== key) {
    const script: Script = language === 'ar' ? 'arabic' : 'latin';
    const aspect = width / height;
    last = { key, setting: compose(shape(script, aspect), PLATES[script], aspect, free[3]) };
  }
  return last.setting;
}
