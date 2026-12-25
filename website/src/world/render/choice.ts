// A weak graphics card only gets what a camera or a light can see. This decides when that has to be found out again.
import { dot, sub, type Matrix, type Vec } from '../math.ts';

/** Left, bottom, right and top of a part of the picture, which goes from -1 to 1. */
export type Part = [number, number, number, number];
const ALL: Part = [-1, -1, 1, 1];

/** The four sides of what a camera sees in one part of its picture, each as a direction inwards and a distance. */
export function sidesOf(m: Matrix, [left, bottom, right, top] = ALL) {
  const side = (row: number, at: number, sign: number) => {
    const p = [0, 1, 2, 3].map((k) => sign * (m[k * 4 + row] - at * m[k * 4 + 3]));
    const length = Math.hypot(p[0], p[1], p[2]);
    return p.map((x) => x / length);
  };
  return [side(0, left, 1), side(0, right, -1), side(1, bottom, 1), side(1, top, -1)];
}

/**
 * Whether a box lies outside of one of these sides. Six numbers from `at` on: its middle, and half its size. Thousands
 * of boxes are asked for one picture, so this makes no lists.
 */
export function isOutside(boxes: Float32Array, at: number, sides: Vec[], slack: number) {
  for (let i = 0; i < sides.length; i++) {
    const side = sides[i];
    const middle = side[0] * boxes[at] + side[1] * boxes[at + 1] + side[2] * boxes[at + 2] + side[3];
    const size =
      Math.abs(side[0]) * (boxes[at + 3] + slack) +
      Math.abs(side[1]) * (boxes[at + 4] + slack) +
      Math.abs(side[2]) * (boxes[at + 5] + slack);
    if (middle < -size) return true;
  }
  return false;
}

/** From where something is seen. */
export interface Aim {
  eye: Vec;
  sides: Vec[];
  /** The corners of the view, as directions. */
  corners: Vec[];
}

/** The eye may move so many metres, and what it sees may turn so far, before everything is chosen again. */
const SLACK = 1;
/** For the light, which is far away: so far it may turn, as a sine. */
const TURN = 0.03;

export abstract class Choice {
  private aim: Aim | null = null;

  /**
   * Finds everything between these sides. The eye may still move by `slack` metres, or turn by `turn` when it is a light,
   * and nothing may be missing.
   */
  protected abstract choose(sides: Vec[], eye: Vec, slack: number, turn: number): void;

  /** `wide` is a little more than the camera sees. As long as `now` stays inside it, nothing has to be done. */
  look(now: Aim, wide: () => Aim) {
    const { aim } = this;
    if (
      aim &&
      Math.hypot(...sub(now.eye, aim.eye)) < SLACK &&
      now.corners.every((corner) => aim.sides.every((side) => dot(corner, side) >= 0))
    )
      return;
    this.aim = wide();
    this.choose(this.aim.sides, this.aim.eye, SLACK, 0);
  }

  /** The same for a light that shines from far away on everything around `middle`. */
  shine(sides: Vec[], direction: Vec, middle: Vec, reach: number) {
    const { aim } = this;
    if (
      aim &&
      dot(aim.eye, direction) > Math.sqrt(1 - TURN * TURN) &&
      Math.hypot(...sub(aim.corners[0], middle)) + Math.abs(aim.corners[0][3] - reach) < SLACK
    )
      return;
    this.aim = { eye: direction, sides, corners: [[...middle, reach]] };
    const eye = direction.map((x) => x * 1e5);
    this.choose(sides, eye, SLACK + TURN * 40, TURN);
  }
}
