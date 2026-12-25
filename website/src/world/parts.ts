// Everything that is calculated once, before the first frame. It uses no page, so it can run in a worker.
import type { Language } from '../i18n/languages.ts';
import type { SolidArrays } from './builder.ts';
import { spell } from './lettering/alphabet.ts';
import { createCable, type Cable } from './lettering/cable.ts';
import { createSign, type Sign } from './lettering/sign.ts';
import { pebble, thinWord, type Solid } from './lettering/solid.ts';
import { RAD, add, cross, mul, norm, random } from './math.ts';
import { haloPicture, leafPicture, noisePicture, wordPicture, type Box, type Picture } from './render/pictures.ts';
import { cut, type Pieces } from './render/pieces.ts';
import type { Shape } from './render/shapes.ts';
import { thicket, type Thicket } from './render/thicket.ts';
import { createScene } from './scene/index.ts';
import { bondPicture } from './scene/masonry.ts';
import { GROUP, SPRITE, type Card, type Glow, type Quad, type Scene } from './scene/scene.ts';
import { packed } from './scene/wind.ts';
import { createSky, type Sky } from './sky.ts';

export type { Language };

/** The four services as the scene writes them. */
export const WORDS: Record<Language, { shadow: string; cable: string; rings: string; windows: string }> = {
  en: { shadow: 'Solar', cable: 'Electrical', rings: 'Networks', windows: 'Software' },
  ar: { shadow: 'طاقة شمسية', cable: 'كهرباء', rings: 'شبكات', windows: 'برمجيات' },
  fr: { shadow: 'Solaire', cable: 'Électricité', rings: 'Réseaux', windows: 'Logiciels' },
};

export interface QuadArrays {
  position: Float32Array<ArrayBuffer>;
  normal: Float32Array<ArrayBuffer>;
  place: Float32Array<ArrayBuffer>;
  light: Float32Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}

export interface CardArrays {
  centre: Float32Array<ArrayBuffer>;
  right: Float32Array<ArrayBuffer>;
  up: Float32Array<ArrayBuffer>;
  normal: Int8Array<ArrayBuffer>;
  colour: Uint8Array<ArrayBuffer>;
  light: Float32Array<ArrayBuffer>;
  count: number;
  /** The first so many throw shadows; the grass after them does not. */
  casting: number;
}

export interface Parts {
  solid: SolidArrays;
  panels: QuadArrays;
  glass: QuadArrays;
  leaves: CardArrays;
  glows: { at: Float32Array<ArrayBuffer>; style: Float32Array<ArrayBuffer>; count: number };
  /** Place and power of the lamps in the garden and on the terrace, for what moves there. */
  lamps: Float32Array<ArrayBuffer>;
  /** The family car around its own origin, for the cars on the road. */
  car: Shape;
  sign: Sign;
  shadowWord: Solid & { width: number };
  dot: Solid;
  cable: Cable;
  rings: Picture & { wide: number; tall: number };
  sky: Sky;
  noise: Picture;
  leafPicture: Picture;
  /** Which stone covers which piece of the house. */
  bond: Picture;
  halo: Picture;
  haloBox: Box;
  lightSize: [number, number];
  exactRows: number;
  /** The solids and the leaves once more, sorted by their places. A weak graphics card gets only those in view. */
  sorted?: { pieces: Pieces; thicket: Thicket };
}

export const LIGHT_WIDTH = 768;

/**
 * The scene itself, with everything the light falls on. It is the same for every page and every screen, so a worker can
 * begin with it before anybody has asked.
 */
export type Base = Pick<
  Parts,
  'solid' | 'panels' | 'glass' | 'leaves' | 'glows' | 'lamps' | 'car' | 'lightSize' | 'exactRows' | 'sorted'
>;
/** Words, sky and small pictures. They need nothing of the base, so a second worker makes them at the same time. */
export type Rest = Omit<Parts, keyof Base>;

export const sort = ({ solid, leaves }: Base) => ({ pieces: cut(solid), thicket: thicket(leaves) });

/** Everything at once, for tools and tests. */
export function createParts(language: Language, isWeak = false): Parts {
  const base = createBase();
  const rest = SHARES.map((make) => make(language));
  return Object.assign(base, isWeak && { sorted: sort(base) }, ...rest) as Parts;
}

/**
 * The rest in shares of its own. One worker begins with the first share and the other one with the last, so the longest
 * ones stand at the ends.
 */
export const SHARES: ((language: Language) => Partial<Rest>)[] = [
  () => ({ sky: createSky() }),
  (language) => {
    const sign = createSign(language === 'ar' ? 'arabic' : 'latin');
    const haloBox: Box = [-6.4, -6, sign.width + 6.4, sign.height + 5];
    return { sign, halo: haloPicture(sign.outlines, haloBox), haloBox };
  },
  () => ({ noise: noisePicture() }),
  () => ({ leafPicture: leafPicture() }),
  (language) => ({ shadowWord: thinWord(spell(WORDS[language].shadow, 120)), dot: pebble() }),
  (language) => ({ rings: wordPicture(spell(WORDS[language].rings, 92)) }),
  () => ({ bond: bondPicture() }),
  (language) => ({ cable: createCable(WORDS[language].cable) }),
];

export function createBase(): Base {
  const scene = createScene();
  const b = scene.solid.pack(LIGHT_WIDTH);
  return {
    solid: b.arrays(),
    panels: quads(scene, scene.panels),
    glass: quads(scene, scene.glass),
    leaves: cards(scene),
    glows: glows(scene.glows),
    lamps: new Float32Array(
      scene.lamps.filter(({ group }) => group === GROUP.garden).flatMap(({ at, power }) => [...at, power]),
    ),
    car: scene.car,
    lightSize: [b.width, b.height],
    exactRows: b.exactRows,
  };
}

function quads(scene: Scene, list: Quad[]): QuadArrays {
  const position: number[] = [];
  const normal: number[] = [];
  const place: number[] = [];
  const light: number[] = [];
  const index: number[] = [];
  for (const q of list) {
    const n = norm(cross(q.u, q.v));
    const first = position.length / 3;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      position.push(...add(add(q.origin, mul(q.u, a)), mul(q.v, b)));
      normal.push(...n);
      place.push(a, b);
      light.push(...(q.chart === undefined ? [0, 0] : scene.solid.lightPosition(q.chart, a, b)));
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    place: new Float32Array(place),
    light: new Float32Array(light),
    index: new Uint32Array(index),
  };
}

function cards(scene: Scene): CardArrays {
  const isGrass = (c: Card) => c.sprite === SPRITE.grass;
  const list = [...scene.cards.filter((c) => !isGrass(c)), ...scene.cards.filter(isGrass)];
  const n = list.length;
  const out: CardArrays = {
    centre: new Float32Array(n * 4),
    right: new Float32Array(n * 3),
    up: new Float32Array(n * 3),
    normal: new Int8Array(n * 4),
    colour: new Uint8Array(n * 4),
    light: new Float32Array(n * 2),
    count: n,
    casting: list.findIndex(isGrass),
  };
  list.forEach((c, i) => {
    out.centre.set([...c.at, c.sway], i * 4);
    out.right.set(c.right, i * 3);
    out.up.set(c.up, i * 3);
    out.normal.set([c.normal[0] * 127, c.normal[1] * 127, c.normal[2] * 127, packed(c.bend ?? 0, 127)], i * 4);
    out.colour.set([...c.colour, c.sprite + 8 * (c.rhythm ?? 0)], i * 4);
    out.light.set(scene.solid.lightPosition(c.chart, 0, 0), i * 2);
  });
  return out;
}

/** The glow around every lamp, and the lights of the villages towards the coast, in clusters along the slopes. */
function glows(lamps: Glow[]) {
  const at: number[] = [];
  const style: number[] = [];
  for (const g of lamps) {
    at.push(...g.at, g.size);
    style.push(g.group, Math.sqrt(g.bend));
  }
  const r = random(77);
  for (let village = 0; village < 24; village++) {
    const north = village < 13;
    const azimuth = north ? 322 + (village / 13) * 50 + r() * 4 : 278 + ((village - 13) / 11) * 60 + r() * 5;
    const height = north ? -1.4 - r() * 4.2 : -2.6 - r() * 5.5;
    const homes = 10 + Math.floor(r() * 34);
    const wide = 1.2 + r() * 2.6;
    for (let i = 0; i < homes; i++) {
      const s = (r() + r() + r() - 1.5) / 1.5;
      const a = (azimuth + s * wide) * RAD;
      const h = (height + (r() - 0.5) * 0.5 - s * s * 0.5) * RAD;
      const d = 2600 + r() * 1500;
      at.push(
        Math.sin(a) * Math.cos(h) * d,
        12 + Math.sin(h) * d,
        -Math.cos(a) * Math.cos(h) * d,
        1.1 + r() * r() * 1.6,
      );
      style.push(GROUP.village, r());
    }
  }
  return { at: new Float32Array(at), style: new Float32Array(style), count: at.length / 4 };
}

/** The big arrays inside something, so a worker can hand them over without copying. */
export function buffers(made: object) {
  const found = new Set<ArrayBuffer>();
  const visit = (value: unknown) => {
    if (ArrayBuffer.isView(value)) found.add(value.buffer as ArrayBuffer);
    else if (value && typeof value === 'object') Object.values(value).forEach(visit);
  };
  visit(made);
  return [...found];
}
