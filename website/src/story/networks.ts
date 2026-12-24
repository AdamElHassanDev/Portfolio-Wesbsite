// Just after sunset the house goes online. A light runs along the wire from the street, the red dot of the router
// wakes up, and its rings spread over house and garden. Where they cross the letters of the word they swell.
import type { Language } from '../i18n/languages.ts';
import { RAD, add, len, lerp, lookAt, mix, mul, norm, sub, type Matrix, type Vec } from '../world/math.ts';
import type { Camera, Flare, Frame } from '../world/render/frame.ts';
import { TERRACE } from '../world/scene/plan.ts';
import { LINE, hanging } from '../world/scene/street.ts';
import { blend, during, ease } from './blend.ts';
import { corners, thrown, type Floor } from './floor.ts';
import { fit } from './framing.ts';
import { dusk, late } from './handover.ts';
import type { Clock, Place } from './place.ts';

/** On the edge of the roof beside the dishes: every corner of house and garden can see it. */
const ROUTER: Vec = [0, 7.42, -1.45];

/** The way of the signal: from the pole along the wire, then along the edge of the roof to the router. */
const WAY: Vec[] = [
  ...Array.from({ length: 13 }, (_, i) => hanging(LINE.from, LINE.to, LINE.sag, i / 12)),
  [7.15, 7.24, 1.3],
  [7.1, 7.24, 2],
  [0.5, 7.24, 2],
  [0.5, 7.24, -1.4],
  ROUTER,
];
const STEPS = WAY.slice(1).map((p, i) => len(sub(p, WAY[i])));
const LENGTH = STEPS.reduce((sum, step) => sum + step);

/** The point so many metres along the way. */
function along(metres: number): Vec {
  let [i, rest] = [0, Math.max(0, metres)];
  while (i < STEPS.length - 1 && rest > STEPS[i]) rest -= STEPS[i++];
  return lerp(WAY[i], WAY[i + 1], Math.min(1, rest / STEPS[i]));
}

/** Letters on a floor are drawn longer, like writing on a road, so they look right from above. */
const SIZE: Record<Language, { width: number; depth: number }> = {
  en: { width: 28, depth: 5.1 },
  fr: { width: 27, depth: 6 },
  ar: { width: 23, depth: 9.9 },
};

/** The camera reads the word from the south-south-west, high above the garden. */
const AZIMUTH = -16 * RAD;
const HEIGHT = 55 * RAD;
const FROM: Vec = [Math.sin(AZIMUTH) * Math.cos(HEIGHT), Math.sin(HEIGHT), Math.cos(AZIMUTH) * Math.cos(HEIGHT)];

/** What must stay in the picture so that one still sees a house: the south wall and the ridge of the roof. */
const HEART: Vec[] = [
  [-8, 0, 11],
  [7.2, 0, 11],
  [-8, 7.4, -1.7],
  [7.2, 9, -2],
];

/** Metres between two rings. Outside the word one sees every sixth. */
const RINGS = 0.25;
const SEEN = 6;

const floorOf = (language: Language): Floor => ({ middle: [-0.4, TERRACE, 6.4], turn: -AZIMUTH, ...SIZE[language] });

const reading = (floor: Floor, place: Place): Camera =>
  fit({ points: [...corners(floor), ...HEART], from: FROM, fov: 34, margin: 0.07 }, place);

/** The dot of the logo, turned towards the camera. */
function facing(at: Vec, { eye, target }: Camera, size: number): Matrix {
  const v = lookAt(eye, target);
  const axis = (i: number) => [v[i] * size, v[4 + i] * size, v[8 + i] * size, 0];
  return [...axis(0), ...axis(1), ...axis(2), ...at, 1];
}

/** A light on its way to the router: a small bright head with a tail that lies along the wire. */
function runner(run: number, power: number, size: number): Flare[] {
  if (run <= 0 || run >= 1 || power <= 0) return [];
  return Array.from({ length: 16 }, (_, i) => {
    const old = i / 16;
    return {
      at: add(along(run * LENGTH - 2.8 * size * old), [0, 0.08, 0]),
      reach: size * (i ? mix(0.5, 0.26, old) : 1),
      colour: mul([1, 0.7, 0.42], power * (i ? 0.6 * (1 - old) ** 1.6 : 1.4)),
      horizon: -2,
    };
  });
}

export function networks(t: number, place: Place, clock: Clock): Frame {
  const floor = floorOf(place.language);
  const camera = reading(floor, place);
  // On a phone the house is small. The lights of the signal then grow a little, so that one still sees them.
  const metre = place.height / (2 * Math.tan((camera.fov * RAD) / 2) * len(sub(camera.eye, camera.target)));
  const size = Math.max(1, 19 / metre);
  // A slow walk around the word, and a step to the side for the mouse: it lies on terrace and garden, not on the glass.
  const aside = (t - 0.55) * 8 + clock.pointer[0] * 1.3;
  const evening: Frame = {
    ...dusk(place, clock),
    ...camera,
    eye: add(camera.eye, [Math.cos(floor.turn) * aside, clock.pointer[1] * 0.9, Math.sin(floor.turn) * aside]),
    sun: { height: -4.6, azimuth: 299 },
    exposure: 1.15,
    lamps: [0.36, 0.34, 0.26, 0.13],
    village: [0.5, 1],
  };
  const arriving = blend(dusk(place, clock), evening, ease(during(0, 0.38, t)));
  const frame = blend(arriving, late(place, clock), ease(during(0.74, 1, t)));

  const phase = clock.time * 1.2 + t * 40;
  const beat = (phase / SEEN) % 1;
  const reach = 80 * during(0.16, 0.42, t) ** 2.2 + 80 * during(0.69, 0.93, t) ** 1.6;
  if (reach > 0 && reach < 160)
    frame.wave = {
      now: [0.9, phase % SEEN, RINGS, reach],
      from: ROUTER,
      box: [0, 0, floor.width / 2, floor.depth / 2],
      view: thrown(camera.eye, floor),
    };
  const awake = ease(during(0.14, 0.17, t)) * (1 - ease(during(0.92, 0.99, t)));
  if (awake > 0) {
    const flash = Math.exp(-beat * 5);
    const glow = add(ROUTER, mul(norm(sub(frame.eye, ROUTER)), 0.6));
    frame.dots = [
      { matrix: facing(ROUTER, frame, 0.26 * size * awake), colour: [1, 0.12, 0.03], paint: 0.75, horizon: -2 },
    ];
    frame.flares = [
      { at: glow, reach: 2.6 * size, colour: mul([1, 0.14, 0.04], (0.34 + 0.4 * flash) * awake), horizon: -2 },
    ];
  }
  // The first light comes with the scrolling. After that one arrives for every ring that leaves.
  const calling = during(0.16, 0.2, t) * (1 - during(0.69, 0.73, t));
  frame.flares = [
    ...frame.flares,
    ...runner(during(0.02, 0.145, t), 1, size),
    ...runner(beat * 2 - 1, 0.7 * calling, size),
  ];
  return frame;
}
