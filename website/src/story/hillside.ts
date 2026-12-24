// What the opening looks like on every screen: the sign above the house, the sunset beside it, and the words of the page at the lower start.
import { PLATES, type Script } from '../world/lettering/sign.ts';
import { RAD, clamp, mix, smooth } from '../world/math.ts';
import { HALF, compose, type Composition, type Setting } from './composition.ts';
import type { Place } from './place.ts';

/** The page has a button in the upper end corner of the picture. In pixels, with some air around it. */
const BUTTON = 56;
/** Width of the title of the page with its margin, in pixels. On large screens it grows, but there it has room enough. */
const TITLE: Record<Script, number> = { latin: 680, arabic: 460 };
/** Share of the screen for the name. Arabic is half as wide and taller. */
const NAME = {
  latin: { low: 0.83, high: 0.89, wide: 0.58 },
  arabic: { low: 0.45, high: 0.53, wide: 0.29 },
};
/** Height of the house, measured in its own width. */
const HOUSE = 0.6;
/** The camera never stands further away, in metres: the land ends behind it, and a tall screen would show its edge. */
const FAR = 78;

/**
 * Upright screens: the words stand below the picture. Everything is measured in widths of the screen. The name comes
 * first, the sun has its place between the name and the sea, and the house fills what is left above the words.
 */
function upright({ width, height, free }: Place, script: Script): Composition {
  const aspect = width / height;
  const [top, words] = free[1] > -0.9 ? [free[3], free[1]] : [1, -0.1];
  const room = (top - words) / 2 / aspect;
  const airy = smooth(0.66, 1.06, room);
  const corner = BUTTON / width;

  let name = mix(NAME[script].low, NAME[script].high, airy);
  let [x, above] = [0, 0.06];
  if ((1 + name) / 2 > 0.985 - corner) {
    // The button is in the way: the name begins below it, or on low screens beside it.
    if (room > 0.95) above = corner + 0.015;
    else {
      name = Math.min(name, 1 - corner - 0.06);
      x = 1 - 2 * corner - 0.045 - name;
    }
  }
  const plate = PLATES[script];
  const sea = mix(0.1, 0.115, airy);
  const shore = mix(0.015, 0.05, airy);
  const rest = room - above - (name * (plate.height - plate.low)) / plate.width - sea - shore + 0.03;
  const house = clamp(rest / HOUSE, 0.5, 0.86);
  const spare = Math.max(0, rest - house * HOUSE);
  /** Half the width of the picture, one metre from the camera. */
  const lens = Math.max(mix(0.235, 0.196, airy), HALF / (house * FAR));
  return {
    fov: (2 * Math.atan(lens / aspect)) / RAD,
    from: 150,
    house: { x: mix(0.1, 0.04, airy), width: house },
    sign: { x, width: name, behind: 76, turn: 6 },
    sun: { x: -0.6, high: Math.atan(sea * 0.38 * 2 * lens) / RAD, wide: Math.max(0.036, 0.15 * lens) },
    gaps: [(above + spare * 0.35) * 2 * aspect, sea * 2 * aspect, (shore + spare * 0.4) * 2 * aspect],
  };
}

/** Wide screens: the words stand beside the house. */
function wide({ width, height }: Place, script: Script): Composition {
  // On very wide screens everything keeps its size, and the landscape gets the rest.
  const k = Math.min(1, (1.6 * height) / width);
  const name = NAME[script].wide * k;
  // On small ones the house makes room for the title. In the smallest ones there is none, so the title stands on the house.
  const left = (2 * TITLE[script]) / width - 0.95;
  const house = Math.min(0.46 * k, Math.max(0.28, (0.97 - left) / 2));
  return {
    fov: 33,
    from: script === 'arabic' ? 145 : 160,
    house: { x: Math.min(0.95 - house, Math.max(0.4, left + house)), width: house },
    sign: { x: Math.min(0.35, 0.96 - (2 * BUTTON) / width - name), width: name, behind: 82, turn: 9 },
    sun: { x: -0.58 * (0.6 + 0.4 * k), high: 1.15, wide: 0.036 },
    gaps: [0.075, 0.03, 0.1],
  };
}

/** Arabic is read from the right: the same picture in a mirror. */
const mirrored = (c: Composition): Composition => ({
  ...c,
  house: { ...c.house, x: -c.house.x },
  sign: { ...c.sign, x: -c.sign.x, turn: -c.sign.turn },
  sun: { ...c.sun, x: -c.sun.x },
});

let last: { key: string; size: string; setting: Setting } | undefined;

/**
 * Where camera, sign and sunset stand on this screen. When the chapter `leaves`, the free area already turns into that
 * of the next one. The landscape must not follow it.
 */
export function hillside(place: Place, leaves = false): Setting {
  const { width, height, free, language } = place;
  const size = [width, height, language].join();
  const key = [size, ...free].join();
  if (last && (last.key === key || (leaves && last.size === size))) return last.setting;
  const script: Script = language === 'ar' ? 'arabic' : 'latin';
  const aspect = width / height;
  const isWide = aspect > 1.2;
  const shape = (isWide ? wide : upright)(place, script);
  const top = isWide || free[1] > -0.9 ? free[3] : 1;
  last = { key, size, setting: compose(script === 'arabic' ? mirrored(shape) : shape, PLATES[script], aspect, top) };
  return last.setting;
}
