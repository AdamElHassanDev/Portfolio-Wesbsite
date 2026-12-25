// What the opening looks like on every screen: the sign above the house, the sunset beside it, and the words of the page at the lower start.
import { PLATES, type Script } from '../world/lettering/sign.ts';
import { RAD, clamp, lerp, mix, smooth } from '../world/math.ts';
import { HALF, compose, type Composition, type Setting } from './composition.ts';
import { wayLeft, type Way } from './glide.ts';
import type { Place } from './place.ts';

/** Width of the title of the page with its margin, in pixels. On large screens it grows, but there it has room enough. */
const TITLE: Record<Script, number> = { latin: 680, arabic: 460 };
/** Share of the screen for the name. Arabic is half as wide and taller. */
const NAME = {
  latin: { upright: 0.885, wide: 0.58 },
  arabic: { upright: 0.465, wide: 0.29 },
};
/**
 * Where the camera comes from. The land ends in front of the house, and an upright picture reaches far down: so there it
 * comes from the east, where the land goes on. In a wide one the house must not come near the title. The tests know both.
 * Wide: in metres. Upright: `back` and `right` as shares of the distance to the sign, `up` also of half the width that the
 * picture has there. So the sign, the sea and the sun move in the same way on every upright screen.
 */
const WAY: Record<'upright' | 'wide', Record<Script, Way>> = {
  upright: { latin: [0.123, 0.052, 0.27], arabic: [0.11, 0.032, 0.27] },
  wide: { latin: [18, -5, 8], arabic: [18, 5, 8] },
};
/** Height of the house, measured in its own width. */
const HOUSE = 0.6;
/** The camera never stands further away, in metres: the land ends behind it, and a tall screen would show its edge. */
const FAR = 78;
/** How far behind the house the sign stands on upright screens, in metres. */
const BEHIND = 76;
/** Free space over the sign, and between the sign and the sea, in widths of an upright screen. */
const [ABOVE, SEA] = [0.055, 0.1];
/** So far the panels reach over the sea where there is little room, so that the words do not cover the lit floor. */
const OVER: Record<Script, number> = { latin: 0.075, arabic: 0.11 };

/**
 * Height above the words in the still picture of the sunset, in widths of the screen. With less, tall screens would show
 * where the land ends. With more, the house would shrink at first on small ones. See tools/draw/moments.ts.
 */
const STILL = 0.68;

/** Height above the words on this screen. */
function roomOf({ width, height, free }: Place) {
  const [top, words] = free[1] > -0.9 ? [free[3], free[1]] : [1, -0.1];
  return ((top - words) / 2) * (height / width);
}

/**
 * Upright screens: the words stand below the picture. Everything is measured in widths of the screen. The name comes
 * first, the sun has its place between the name and the sea, and the house fills what is left above the words. Sky and
 * sea are the same on all of them.
 */
function upright(room: number, aspect: number, script: Script): Composition {
  const airy = smooth(0.66, 1.06, room);
  const name = NAME[script].upright;
  const plate = PLATES[script];
  const shore = mix(-OVER[script], 0.05, airy);
  const rest = room - ABOVE - (name * (plate.height - plate.low)) / plate.width - SEA - shore + 0.03;
  const house = clamp(rest / HOUSE, 0.5, 0.86);
  const spare = Math.max(0, rest - house * HOUSE);
  /** Half the width of the picture, one metre from the camera. */
  const lens = Math.max(mix(0.235, 0.196, airy), HALF / (house * FAR));
  /** From the camera to the sign, in metres. */
  const distance = HALF / (house * lens) + BEHIND;
  const [back, right, up] = WAY.upright[script];
  return {
    fov: (2 * Math.atan(lens / aspect)) / RAD,
    from: 150,
    house: { x: mix(0.1, 0.04, airy), width: house },
    sign: { x: 0, width: name, behind: BEHIND, turn: 6 },
    // Beside the name, and so far from the edge that it is still in the picture when it has sunk.
    sun: { x: -0.805, high: Math.atan(SEA * 0.38 * 2 * lens) / RAD, wide: Math.max(0.036, 0.15 * lens) },
    way: [back * distance, right * distance, up * lens * distance],
    gaps: [ABOVE * 2 * aspect, SEA * 2 * aspect, (shore + spare * 0.6) * 2 * aspect],
  };
}

/** Wide screens: the words stand beside the house. */
function wide({ width, height }: Place, script: Script): Composition {
  // On very wide screens everything keeps its size and its distances, and the landscape gets the rest. The still picture
  // is such a wide one, and the page cuts it off at the sides: so everything stands in it where the scene has it.
  const k = Math.min(1, (1.6 * height) / width);
  const name = NAME[script].wide * k;
  // On small ones the house makes room for the title. In the smallest ones there is none, so the title stands on the house.
  const left = (2 * TITLE[script]) / width - 0.95;
  const house = Math.min(0.46 * k, Math.max(0.28, (0.97 - left) / 2));
  const away = (HALF * height) / (house * Math.tan((33 * RAD) / 2) * width);
  const [back, ...rest] = WAY.wide[script];
  return {
    fov: 33,
    from: script === 'arabic' ? 145 : 160,
    house: { x: Math.min(0.95 - house, Math.max(0.4, left + house)), width: house },
    sign: { x: 0.35, width: name, behind: 82, turn: 9 },
    sun: { x: 0.35 - (1.49 * height) / width, high: 1.15, wide: 0.036 },
    way: [Math.min(back, 97 - away), ...rest],
    gaps: [0.075, 0.03, 0.1],
  };
}

/** The sign and the direction of the evening are the same in both. */
const between = (a: Composition, b: Composition, t: number): Composition => ({
  ...a,
  fov: mix(a.fov, b.fov, t),
  house: { x: mix(a.house.x, b.house.x, t), width: mix(a.house.width, b.house.width, t) },
  sun: { x: a.sun.x, high: mix(a.sun.high, b.sun.high, t), wide: mix(a.sun.wide, b.sun.wide, t) },
  way: lerp(a.way, b.way, t) as Way,
  gaps: lerp(a.gaps, b.gaps, t) as Composition['gaps'],
});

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
 *
 * There is one still picture for all upright screens, and the film goes on from it at `second` 0. The house has the size
 * that it has there. On the way it takes the one for which this screen has room.
 */
export function hillside(place: Place, second: number, leaves = false): Setting {
  const { width, height, free, language } = place;
  const aspect = width / height;
  const isWide = aspect > 1.2;
  const left = isWide ? 0 : wayLeft(second) ** 1.5;
  const size = [width, height, language].join();
  const key = [size, ...free, left].join();
  if (last && (last.key === key || (leaves && last.size === size))) return last.setting;
  const script: Script = language === 'ar' ? 'arabic' : 'latin';
  const own = isWide ? wide(place, script) : upright(roomOf(place), aspect, script);
  const shape = left ? between(own, upright(STILL, aspect, script), left) : own;
  const top = isWide || free[1] > -0.9 ? free[3] : 1;
  last = { key, size, setting: compose(script === 'arabic' ? mirrored(shape) : shape, PLATES[script], aspect, top) };
  return last.setting;
}
