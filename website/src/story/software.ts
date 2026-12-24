// Software: across the valley an apartment block writes with its windows, first the name of the service, then whatever
// the visitor types, and in the end the phone number. From t = 1 to 2 it stands beside the contact details.
import { BUSINESS } from '../content/business.ts';
import type { Language } from '../i18n/languages.ts';
import { setText, switchWindows, typeWindows, type WindowText } from '../world/lettering/windows.ts';
import { RAD, add, lerp, mix, placed, sub, type Vec } from '../world/math.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import { CELL } from '../world/render/storey.ts';
import { blend, during, ease } from './blend.ts';
import { calm } from './calm.ts';
import { carry, type Light } from './carry.ts';
import { fit } from './framing.ts';
import { late } from './handover.ts';
import type { Clock, Place } from './place.ts';

const NAME: Record<Language, string> = { en: 'Software', ar: 'برمجيات', fr: 'Logiciels' };
/** The lowest floor of the block, in the middle of its front. */
const AT: Vec = [34, 4, -200];

/** The red dot of the router flies ahead of the camera and becomes the cursor. */
const FLYING = [0.01, 0.2];
const TYPING = [0.22, 0.42];
/** The number comes while the contact details come up. Whoever jumps to them, to t = 1, finds it there. */
const CALLING = [0.84, 0.94];
/** The camera goes on from the whole front to the number. */
const COMING = [0.9, 1.8];

/** Very wide screens get a longer block. This only depends on the screen, so nothing changes while texts come and go. */
const windows = ({ width, height }: Place): [number, number] => (width / height > 2.2 ? [72, 20] : [48, 24]);

/**
 * Looks at a part of the front, given in metres from the middle of its lowest floor, from a distance and from one side.
 * The lens suits the screen, so the building has the same depth on all of them.
 */
function look(place: Place, [x0, y0, x1, y1]: number[], margin: number, distance: number, from: Vec): Camera {
  const [left, bottom, right, top] = place.free;
  const wide = Math.max((x1 - x0) / (right - left), ((y1 - y0) / (top - bottom)) * (place.width / place.height));
  const fov = (2 * Math.atan(((wide / (1 - margin)) * place.height) / place.width / distance)) / RAD;
  const points = [x0, x1].flatMap((x) => [y0, y1].map((y) => add(AT, [x, y, 0])));
  return fit({ points, from, fov, margin }, place);
}

const angles = ({ eye, target }: Camera) => {
  const [x, y, z] = sub(target, eye);
  return [Math.atan2(x, -z), Math.atan2(y, Math.hypot(x, z))];
};

/** From one camera to another. The look goes ahead of the movement. */
function fly(a: Camera, b: Camera, looking: number, moving = looking): Camera {
  const [turn, rise] = lerp(angles(a), angles(b), looking);
  const eye = lerp(a.eye, b.eye, moving);
  return {
    eye,
    target: add(eye, [Math.sin(turn) * Math.cos(rise), Math.sin(rise), -Math.cos(turn) * Math.cos(rise)]),
    fov: mix(a.fov, b.fov, looking),
    shift: lerp(a.shift ?? [0, 0], b.shift ?? [0, 0], looking),
  };
}

/** `before` is what stood there until now. Without it a letter has been added. */
interface Writing {
  text: string;
  since: number;
  before?: string;
}

/** What the windows show, and which text the cursor belongs to. */
function write(t: number, { text, since, before }: Writing, language: Language, grid: [number, number]) {
  const set = (words: string) => setText(words.trim() || NAME[language], ...grid);
  const wanted = set(text);
  const lamps = new Float32Array(grid[0] * grid[1]);
  if (t < TYPING[1]) {
    const letters = wanted.letters * during(TYPING[0], TYPING[1], t);
    typeWindows(wanted, letters, lamps);
    return { shown: wanted, lamps, letters: Math.ceil(letters) };
  }
  const number = setText(BUSINESS.phoneShown, ...grid);
  const calling = t >= 1 ? 1 : during(CALLING[0], CALLING[1], t);
  if (calling > 0) switchWindows(wanted, number, calling * 0.5, lamps);
  else switchWindows(set(before ?? [...text].slice(0, -1).join('')), wanted, since, lamps);
  const shown: WindowText = calling > 0.5 ? number : wanted;
  return { shown, lamps, letters: shown.letters };
}

export function software(t: number, place: Place, clock: Clock): Frame {
  if (t <= 0) return late(place, clock);
  const grid = windows(place);
  const [columns, rows] = grid;
  const [half, high] = [(columns * CELL[0]) / 2, rows * CELL[1]];
  const start = late(place, clock);

  const { shown, lamps, letters } = write(t, clock.writing, place.language, grid);
  const light = new Uint8Array(lamps.length);
  // Weak lamps need fine steps, so the picture holds the root of the brightness.
  lamps.forEach((v, i) => (light[i] = Math.round(Math.sqrt(Math.max(v, shown.awake[i] * 0.055)) * 255)));

  // The camera always drifts a little to the side, so the balconies move in front of their windows.
  const seen = (side: number): Vec => [side + clock.pointer[0] * 0.03, clock.pointer[1] * 0.012 - 0.06, 1];
  const from = seen(-0.1 - 0.13 * Math.min(t, 1));
  const whole = look(place, [-half - 6, -7, half + 6, high + 7], 0.04, 150, from);
  const near = look(place, [-half - 6, 0, half + 6, high], 0.01, 150, from);
  let there = fly(whole, near, ease(during(0.2, 0.55, t)));
  if (t > COMING[0]) {
    const [x0, y0, x1, y1] = setText(BUSINESS.phoneShown, columns, rows).box;
    const box = [(x0 - 1) * CELL[0] - half, (y0 - 1) * CELL[1], (x1 + 1) * CELL[0] - half, (y1 + 1) * CELL[1]];
    there = fly(there, look(place, box, 0.02, 105, seen(-0.06)), ease(during(COMING[0], COMING[1], t)));
  }

  const end = shown.ends[letters];
  const at = add(AT, [end.x * CELL[0] - half, end.y * CELL[1], 2.6]);
  const cursor: Light = {
    dot: { matrix: placed(at, 0, (shown.cursor * CELL[0]) / 2.24), colour: [0, 0, 0], paint: 1, horizon: -1 },
    flare: { at: add(at, [0, 0, shown.cursor]), reach: shown.cursor * 4, colour: [0.18, 0.032, 0.012], horizon: -1 },
  };
  const camera = fly(start, there, ease(during(0, 0.17, t)), ease(during(0.01, 0.24, t)));
  const [dot = cursor.dot] = start.dots;
  const [flare = cursor.flare] = start.flares;
  const red = carry({ dot, flare }, start.eye, cursor, camera.eye, ease(during(FLYING[0], FLYING[1], t)) ** 1.4);
  const shines = t < TYPING[1] || clock.writing.since % 1.05 < 0.6;
  return {
    ...blend(
      start,
      { ...calm(clock), sun: { height: -10, azimuth: 300 }, stars: 1, village: [0.3, 0.5], board: 1 },
      ease(during(0, 0.2, t)),
    ),
    ...camera,
    block: { columns, rows, at: AT, light },
    dots: shines ? [red.dot] : [],
    flares: shines ? [red.flare] : [],
  };
}
