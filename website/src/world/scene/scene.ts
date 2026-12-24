import { Builder } from '../builder.ts';
import { random, type Vec } from '../math.ts';

/** Lamps that are switched on together. */
export const GROUP = { living: 0, upstairs: 1, ground: 2, garden: 3, village: 5 } as const;

/** Places on the leaf sheet, see render/leafSheet.ts. */
export const SPRITE = {
  needles: 0,
  star: 1,
  olive: 2,
  scales: 3,
  broad: 4,
  blossom: 5,
  grass: 6,
  rosette: 7,
} as const;

export interface Quad {
  origin: Vec;
  u: Vec;
  v: Vec;
  chart?: number;
}

export interface Lamp {
  group: number;
  at: Vec;
  radius: number;
  power: number;
}

export interface Glow {
  at: Vec;
  size: number;
  group: number;
  seed: number;
}

/** A small flat picture of leaves or grass. */
export interface Card {
  at: Vec;
  right: Vec;
  up: Vec;
  normal: Vec;
  colour: Vec;
  sprite: number;
  chart: number;
  sway: number;
}

/** Collects everything that stands in the scene while it is being built. */
export class Scene {
  readonly solid = new Builder(9);
  readonly panels: Quad[] = [];
  readonly glass: Quad[] = [];
  readonly lamps: Lamp[] = [];
  readonly glows: Glow[] = [];
  readonly cards: Card[] = [];
  readonly random = random(7);

  /** A lamp and the soft glow around it. */
  light(group: number, at: Vec, power: number, radius: number, glow: number) {
    this.lamps.push({ group, at, radius, power });
    this.glows.push({ at, size: glow, group, seed: this.random() });
  }
}
