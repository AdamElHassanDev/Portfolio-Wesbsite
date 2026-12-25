import type { Matrix, Vec } from '../math.ts';
import type { Body } from './bodies.ts';

export interface Camera {
  eye: Vec;
  target: Vec;
  /** Height of the view in degrees. */
  fov: number;
  /** Moves the picture sideways and up without turning the camera, as a share of the screen. */
  shift?: number[];
}

/** Lamps that somebody can switch or make blink: those of the word on the west wall, of the display in the box beside it, and of the router. */
export type Wired = 'word' | 'board' | 'router';

export interface Dot {
  matrix: Matrix;
  colour: Vec;
  /** 0 is a shining sun, 1 is painted steel in the red of the logo. */
  paint: number;
  /** The dot disappears below this height above the horizon. */
  horizon: number;
  wired?: Wired;
}

export interface Flare {
  at: Vec;
  reach: number;
  colour: Vec;
  horizon: number;
  wired?: Wired;
}

/** What somebody has changed in the scene with a finger. Without it everything is as it was built. */
export interface Touched {
  /** How far the levers of the breakers have been turned down, from 0 to 1. */
  levers: number[];
  /** Single rings of signal: where each comes from, and how many metres it has run. */
  rings: number[][];
  /** Things of the still scene that move: `room` takes the room around each to the cube from -1 to 1, `place` takes it back. */
  moved: { room: Matrix; place: Matrix }[];
  /** Light that runs over a group of solar panels: the first of them, the first behind them, where it began, how far it has run, and how strong it is. */
  gleam: { from: number; to: number; place: number; run: number; strength: number };
}

/** The light that a car throws ahead of itself. */
export interface Beam {
  /** The middle between its two lamps, and where they point. */
  at: Vec;
  aim: Vec;
  power: number;
}

/** Everything the renderer needs to know to draw one picture. */
export interface Frame extends Camera {
  time: number;
  sun: { height: number; azimuth: number };
  moon?: { strength: number; height: number; azimuth: number };
  exposure?: number;
  /** Brightness of the lamps: living room, upstairs, ground floor, garden. */
  lamps: number[];
  /** Share of the neighbours who have light, and how strong it is. */
  village: number[];
  stars: number;
  starTurn: number;
  /** Where clouds begin (0 to 1, lower is more) and how strong they are. */
  clouds: number[];
  /** Colour of the glow around the sun, and its strength on the sea. */
  disc: number[];
  /** `seen` is 0 when it is out of sight, and 1 when it is missing. In between one sees through it. */
  sign?: { matrix: Matrix; front: Vec; lit: number[]; seen?: number };
  dots: Dot[];
  flares: Flare[];
  /** Shapes that move, the glow of their lamps, and the light in front of cars, of which the first two are drawn. */
  bodies?: Body[];
  glints?: Flare[];
  beams?: Beam[];
  /** The thin word that throws a shadow. It is not visible itself. */
  word?: Matrix;
  /** What the shadow map looks at: a middle and a reach in metres. */
  shadow: { middle: Vec; reach: number; blur: number };
  /** How far the cables have been pulled straight; place, strength and rest of the current in them. */
  cable?: { pull: number; current: number[] };
  board: number;
  /** Strength, movement, distance between rings, how far they have come; where the word stands on the screen of `view`. */
  wave?: { now: number[]; from: Vec; box: number[]; view: Matrix };
  /**
   * The lamps in its windows. `seen` as for the sign. `isFixed`: nobody may play with them, because they show the phone
   * number.
   */
  block?: {
    columns: number;
    rows: number;
    at: Vec;
    light: Uint8Array<ArrayBuffer>;
    seen?: number;
    isFixed?: boolean;
  };
  touched?: Partial<Touched>;
}
