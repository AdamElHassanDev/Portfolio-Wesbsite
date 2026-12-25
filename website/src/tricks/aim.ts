// From a finger or the mouse on the stage to the things of the scene that lie under it.
import { RAD, add, dot, lookAt, mul, sub, transform, type Matrix, type Vec } from '../world/math.ts';
import type { Camera } from '../world/render/frame.ts';
import { viewOf } from '../world/render/renderer.ts';
import { EAST, LIVING_SOUTH, NORTH, NOTCH, ROOF, SOUTH, TERRACE, UPPER_SOUTH, WEST } from '../world/scene/plan.ts';

export interface Point {
  /** Pixels from the upper left corner of the stage. */
  x: number;
  y: number;
  /** So many pixels around it still belong to it. */
  reach: number;
}

/** A finger is larger than the tip of a mouse pointer. */
export const [FINGER, MOUSE] = [22, 8];

/** Of the stage, in pixels. */
export type Size = [width: number, height: number];

/** Everything between two corners, in metres. */
export type Box = [low: Vec, high: Vec];

/** What is smaller in the picture than so many pixels, along its longer side, is not seen, so nobody means it. */
const LEAST = 9;

/** The ground floor, and the two halves of the floor above it with the roofs. A little smaller than they are, so that what hangs on their walls is not behind them. */
const GROUND: Box = [
  [WEST + 0.1, 0, NORTH + 0.1],
  [EAST - 0.1, TERRACE - 0.1, SOUTH - 0.1],
];
const UPSTAIRS: Box[] = [
  [
    [WEST + 0.1, TERRACE - 0.2, NORTH + 0.1],
    [NOTCH - 0.1, ROOF - 0.1, LIVING_SOUTH - 0.1],
  ],
  [
    [NOTCH - 0.2, TERRACE - 0.2, NORTH + 0.1],
    [EAST - 0.1, ROOF - 0.1, UPPER_SOUTH - 0.1],
  ],
];

/** After which part of a way it meets a box, or Infinity when it passes by. */
function entry([low, high]: Box, from: Vec, way: Vec) {
  let [enter, leave] = [0, Infinity];
  for (let k = 0; k < 3; k++) {
    const step = way[k] || 1e-9;
    const [a, b] = [(low[k] - from[k]) / step, (high[k] - from[k]) / step];
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter < leave ? enter : Infinity;
}

/** A look from the camera through one point of the stage. */
export class Aim {
  readonly eye: Vec;
  readonly point: Point;
  private readonly view: Matrix;
  private readonly size: Size;
  private readonly along: Vec;

  constructor(camera: Camera, size: Size, point: Point) {
    const [width, height] = size;
    const aspect = width / height;
    this.eye = camera.eye;
    this.point = point;
    this.size = size;
    this.view = viewOf(camera, aspect);
    const look = lookAt(camera.eye, camera.target);
    const axis = (i: number) => [look[i], look[4 + i], look[8 + i]];
    const wide = Math.tan((camera.fov * RAD) / 2);
    const [right, up] = camera.shift ?? [0, 0];
    const x = ((point.x / width) * 2 - 1 + right) * wide * aspect;
    const y = (1 - (point.y / height) * 2 + up) * wide;
    this.along = add(add(mul(axis(0), x), mul(axis(1), y)), mul(axis(2), -1));
  }

  /** Where a point of the scene stands on the stage, in pixels, and how many metres away. Nothing for what lies behind the camera. */
  place(p: Vec): { x: number; y: number; away: number } | null {
    const [x, y, , away] = transform(this.view, p);
    return away > 0.1 ? { x: ((x + 1) / 2) * this.size[0], y: ((1 - y) / 2) * this.size[1], away } : null;
  }

  /**
   * Pixels between the point and the picture of a box, or Infinity where the box is not meant. However small it is
   * there, it gets the room of a finger. Below `least` pixels along its longer side nobody sees it, or what it does.
   */
  to([low, high]: Box, least = LEAST): number {
    const places = Array.from({ length: 8 }, (_, i) => this.place(low.map((v, k) => (i & (1 << k) ? high[k] : v))));
    if (!places.every((place) => place !== null)) return Infinity;
    const { x, y, reach } = this.point;
    const [xs, ys] = [places.map((place) => place.x), places.map((place) => place.y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (Math.max(right - left, bottom - top) < least) return Infinity;
    const beside = Math.max(left - x, x - right, 0);
    const over = Math.max(top - y, y - bottom, 0);
    const isNear = beside <= Math.max(0, reach - (right - left) / 2) && over <= Math.max(0, reach - (bottom - top) / 2);
    return isNear ? Math.hypot(beside, over) : Infinity;
  }

  /** Where the look meets a plane across one axis: 0 is x, 1 is y, 2 is z. */
  on(axis: 0 | 1 | 2, value: number): Vec | null {
    return this.at((value - this.eye[axis]) / this.along[axis]);
  }

  /** Where it meets the front of any plane. `up` points away from the front. */
  meet(corner: Vec, up: Vec): Vec | null {
    const high = dot(sub(this.eye, corner), up);
    return high > 0 ? this.at(-high / dot(this.along, up)) : null;
  }

  private at(steps: number) {
    return steps > 0 && Number.isFinite(steps) ? add(this.eye, mul(this.along, steps)) : null;
  }

  /** The hand cannot be seen beforehand, and it hides what it touches. */
  get isFinger() {
    return this.point.reach >= FINGER;
  }

  /** Where the look meets the upper floor or the roof above it. */
  onRoof() {
    return this.at(Math.min(...UPSTAIRS.map((box) => entry(box, this.eye, this.along))));
  }

  /** Whether the house stands in front of a place. */
  isHidden(place: Vec) {
    return [GROUND, ...UPSTAIRS].some((box) => entry(box, this.eye, sub(place, this.eye)) < 1);
  }
}
