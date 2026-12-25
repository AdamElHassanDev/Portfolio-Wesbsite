// A child has left its ball on the terrace. Touched, it rolls away from the finger, bounces off the walls and pushes
// against chairs and pots. Where it stops it stays, until somebody touches it again.
import { add, mul, norm, sub, transform, type Matrix, type Vec } from '../world/math.ts';
import type { Body, Model } from '../world/render/bodies.ts';
import type { Frame } from '../world/render/frame.ts';
import { EAST, LIVING_SOUTH, NOTCH, SOUTH, TERRACE, UPPER_SOUTH, WEST } from '../world/scene/plan.ts';
import { Aim, type Size } from './aim.ts';
import type { Things } from './things.ts';
import type { Found, Say, Trick } from './trick.ts';
import { turned } from './turned.ts';

/** Metres. */
export const RADIUS = 0.16;
/** Between the walls of the house and the parapet, as far as the middle of the ball can come. */
const [LEFT, RIGHT, FRONT] = [WEST + 0.18 + RADIUS, EAST - 0.18 - RADIUS, SOUTH - 0.18 - RADIUS];
const [LIVING, UPPER, CORNER] = [LIVING_SOUTH + RADIUS, UPPER_SOUTH + RADIUS, NOTCH + RADIUS];

/** Where it lies in the beginning, and the middle of the terrace. */
const [HOME, MIDDLE]: Vec[] = [
  [-1.7, TERRACE + RADIUS, 4.35],
  [-0.4, TERRACE + RADIUS, 7],
];

/** Metres a second, along the floor and up. */
const KICK = [4.4, 1.5];
const HOP = 1.3;
const WIND: Vec = [1.1, 0, 0];
/** How much of its speed is left after a wall, a thing, and the floor. */
const [WALL, THING, FLOOR] = [0.62, 0.5, 0.55];
/** What the tiles take from its speed in a second: a little of all, and always the same. */
const [DRAG, ROLLING] = [0.3, 0.5];
const GRAVITY = 9.8;
/** Seconds. No step is longer, so it never passes through a wall. */
const STEP = 1 / 120;
/** Fewer pixels across are too small to be meant. */
const LEAST = 6;

/** The band lies on top, so that one sees at once that it is a ball, and how it rolls. */
const LYING = turned(norm([1, 0.2, 0.7]), 1.3, [0, 0, 0]);

export class Ball implements Trick {
  /** It is there when its shape is, see ballShape.ts. */
  model: Model | null = null;
  /** The middle of the ball, and its speed. */
  private at = HOME;
  private isAway = false;
  private speed: Vec = [0, 0, 0];
  /** How it is turned: where its own three axes point. */
  private axes: Vec[] = [0, 4, 8].map((i) => LYING.slice(i, i + 3));
  private readonly things: Things;
  private readonly say: Say;

  constructor(things: Things, say: Say) {
    this.things = things;
    this.say = say;
  }

  find(aim: Aim): Found | null {
    const middle = aim.place(this.at);
    if (!this.model || !middle || aim.isHidden(this.at)) return null;
    // Seen from any side it is as large as the longest of three lines across it.
    const edges = [0, 1, 2].map((k) => aim.place(this.at.map((v, i) => (i === k ? v + RADIUS : v))));
    const size = Math.max(...edges.map((edge) => (edge ? Math.hypot(edge.x - middle.x, edge.y - middle.y) : 0)));
    const away = Math.hypot(aim.point.x - middle.x, aim.point.y - middle.y);
    if (2 * size < LEAST || away > Math.max(size, aim.point.reach)) return null;
    // Below 0 is right on it: then it comes before the chairs around it.
    return { away: away - size, depth: middle.away, thing: this, tap: () => this.kick(aim), lean: () => this.hop() };
  }

  /** Away from the finger and from whoever stands there, and a little towards the middle, where one can see it. */
  private kick(aim: Aim) {
    const flat = ([x, , z]: Vec): Vec => [x, 0, z];
    const under = aim.on(1, this.at[1]) ?? this.at;
    const ways = [
      mul(sub(this.at, under), 1 / RADIUS),
      mul(norm(flat(sub(this.at, aim.eye))), 0.6),
      mul(sub(MIDDLE, this.at), 0.2),
    ];
    this.speed = add(mul(norm(flat(ways.reduce(add))), KICK[0]), [0, KICK[1], 0]);
    this.isAway = true;
    this.say('ball');
  }

  private hop() {
    if (!this.isMoving) this.speed = [0, HOP, 0];
  }

  /** The wind rolls it a little to the side. */
  hint() {
    if (!this.isMoving) [this.speed, this.isAway] = [WIND, true];
  }

  get isMoving() {
    return this.speed.some((v) => v !== 0);
  }

  advance(seconds: number) {
    for (let left = seconds; left > 0 && this.isMoving; left -= STEP) this.step(Math.min(left, STEP));
  }

  private step(seconds: number) {
    const [x, y, z] = add(this.at, mul(this.speed, seconds));
    let [vx, vy, vz] = this.speed;
    const floor = TERRACE + RADIUS;
    const isDown = y <= floor;
    if (isDown && vy < -0.5) this.say('ball', 0, Math.min(1, -vy / 3));
    // It hops lower every time, and then it only rolls.
    vy = !isDown ? vy - GRAVITY * seconds : vy < -0.5 ? -vy * FLOOR : 0;
    this.at = [x, Math.max(y, floor), z];

    if ((x < LEFT && vx < 0) || (x > RIGHT && vx > 0)) vx *= -WALL;
    if (z > FRONT && vz > 0) vz *= -WALL;
    if (z < (x < CORNER ? LIVING : UPPER)) {
      // The wall of the living room ends at a corner, and the ball can come from both sides of it.
      const isCorner = z > UPPER && CORNER - x < LIVING - z;
      if (isCorner && vx < 0) vx *= -WALL;
      if (!isCorner && vz < 0) vz *= -WALL;
    }
    if (vx * this.speed[0] < 0 || vz * this.speed[2] < 0) this.say('ball', 1, Math.min(1, Math.hypot(vx, vz) / 3));
    this.speed = [vx, vy, vz];
    const normal = y < TERRACE + 0.6 && this.things.bump(this.at, RADIUS);
    if (normal) {
      const towards = this.speed[0] * normal[0] + this.speed[2] * normal[2];
      if (towards < 0) this.speed = add(this.speed, mul(normal, -(1 + THING) * towards));
    }
    this.roll(seconds, isDown);
  }

  private roll(seconds: number, isDown: boolean) {
    const [vx, vy, vz] = this.speed;
    const pace = Math.hypot(vx, vz);
    if (!pace) return;
    const axis = [vz / pace, 0, -vx / pace];
    const turn = turned(axis, (pace * seconds) / RADIUS, [0, 0, 0]);
    this.axes = this.axes.map((v) => transform(turn, v).slice(0, 3));
    if (!isDown) return;
    const left = Math.max(0, pace * (1 - DRAG * seconds) - ROLLING * seconds);
    this.speed = left || vy ? [(vx * left) / pace, vy, (vz * left) / pace] : [0, 0, 0];
  }

  /** A child brings it back when nobody looks: neither to where it lies nor to where it lay. */
  private tidyUp(frame: Frame, size: Size) {
    const [width, height] = size;
    const aim = new Aim(frame, size, { x: 0, y: 0, reach: 0 });
    const isSeen = [this.at, HOME].some((at) => {
      const place = aim.place(at);
      return place && place.x > 0 && place.x < width && place.y > 0 && place.y < height && !aim.isHidden(at);
    });
    if (!isSeen) [this.at, this.isAway] = [HOME, false];
  }

  dress(frame: Frame, size: Size): Frame {
    if (!this.model) return frame;
    if (this.isAway && !this.isMoving) this.tidyUp(frame, size);
    const [x, y, z] = this.axes.map((v) => mul(v, RADIUS));
    const joint: Matrix = [...x, 0, ...y, 0, ...z, 0, ...this.at, 1];
    const ball: Body = { model: this.model, joints: [joint], casts: true };
    return { ...frame, bodies: [...(frame.bodies ?? []), ball] };
  }
}
