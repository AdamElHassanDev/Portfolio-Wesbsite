import { Builder } from '../builder.ts';
import { random, type Vec } from '../math.ts';
import type { Shape } from '../render/shapes.ts';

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
  /** How far the wind moves it, in metres. */
  bend: number;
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
  /** How much it trembles by itself, and how far it goes with its tree, in metres and in which rhythm. */
  sway: number;
  bend?: number;
  rhythm?: number;
}

/** Collects everything that stands in the scene while it is being built. */
export class Scene {
  readonly solid = new Builder(9);
  readonly panels: Quad[] = [];
  readonly glass: Quad[] = [];
  readonly lamps: Lamp[] = [];
  readonly glows: Glow[] = [];
  readonly cards: Card[] = [];
  /** The family car around its own origin, for the cars on the road. */
  car!: Shape;
  readonly random = random(7);

  /** A lamp and the soft glow around it. */
  light(group: number, at: Vec, power: number, radius: number, glow: number) {
    this.lamps.push({ group, at, radius, power });
    this.glows.push({ at, size: glow, group, bend: 0 });
    // Every lamp takes a number. Without that all shapes after it would be others, and their light too.
    this.random();
  }
}
