// Cables as rows of points with weight. They fall, keep their length, bend like thick rubber, and lie on the wall and on
// each other. Every method works on the points from one place to another, so what hangs still costs nothing.
import { clamp } from '../math.ts';

export interface Wall {
  /** How far west the face of the wall is at a height y and a place z. */
  face: (y: number, z: number) => number;
  /** Nothing hangs lower than this. */
  ground: number;
}

const GRAVITY = 9.8;
/** Loose cable leans against the wall this strongly. */
const LEAN = 14;
/** How strongly a cable resists bends it did not have before, and the tightest bend it allows, as a radius in metres. */
const STIFF = 0.16;
const TIGHT = 0.3;

/** Squares of the wall, a little bigger than the distance between two points, to find crossings quickly. */
const CELL = 0.17;
const COLUMNS = 120;
const ROWS = 56;

export class Ropes {
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly z: Float64Array;
  /** 1 for points that can move, 0 for those that are held. */
  readonly free: Float64Array;
  /** The bend every point had when the cable was stored, in radians per metre. */
  readonly curl: Float64Array;
  /** 1 for points whose crossings must be looked after. */
  readonly awake: Uint8Array;

  private readonly speed: Float64Array;
  private readonly old: Float64Array;
  private readonly cell: Int16Array;
  private readonly next: Int16Array;
  private readonly head = new Int16Array(COLUMNS * ROWS);
  private readonly count: number;
  private readonly each: number;
  private readonly wall: Wall;
  private readonly radius: number;
  private readonly dt: number;

  /** `count` points in cables of `each`, and the seconds of one step. */
  constructor(count: number, each: number, wall: Wall, radius: number, dt: number) {
    this.count = count;
    this.each = each;
    this.wall = wall;
    this.radius = radius;
    this.dt = dt;
    this.x = new Float64Array(count);
    this.y = new Float64Array(count);
    this.z = new Float64Array(count);
    this.free = new Float64Array(count);
    this.curl = new Float64Array(count);
    this.awake = new Uint8Array(count);
    this.speed = new Float64Array(count * 3);
    this.old = new Float64Array(count * 3);
    this.cell = new Int16Array(count);
    this.next = new Int16Array(count);
  }

  rest() {
    this.speed.fill(0);
  }

  fall(from: number, to: number, drag: number) {
    const { x, y, z, speed, old, free, wall, radius, dt } = this;
    const keep = 1 - drag * dt;
    for (let i = from, k = from * 3; i <= to; i++, k += 3) {
      old[k] = x[i];
      old[k + 1] = y[i];
      old[k + 2] = z[i];
      if (!free[i]) continue;
      x[i] += (speed[k] + (wall.face(y[i], z[i]) - radius - x[i]) * LEAN * dt) * keep * dt;
      y[i] += (speed[k + 1] - GRAVITY * dt) * keep * dt;
      z[i] += speed[k + 2] * keep * dt;
    }
  }

  /** Keeps the length of the cable, its own bends, and no bend too tight. `way` is 1 or -1: from which end it works. */
  hold(from: number, to: number, step: number, way: number) {
    const { x, y, z, free, curl } = this;
    const least = 2 * step * Math.cos(step / TIGHT / 2);
    for (let i = way > 0 ? from : to - 1; i >= from && i < to; i += way) {
      const j = i + 1;
      const w = free[i] + free[j];
      if (w) {
        const dx = x[j] - x[i];
        const dy = y[j] - y[i];
        const dz = z[j] - z[i];
        const long = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        const pull = (long - step) / long / w;
        x[i] += dx * pull * free[i];
        y[i] += dy * pull * free[i];
        z[i] += dz * pull * free[i];
        x[j] -= dx * pull * free[j];
        y[j] -= dy * pull * free[j];
        z[j] -= dz * pull * free[j];
      }
      const h = i - 1;
      if (i === from || !(w + free[h])) continue;

      const ex = x[j] - x[h];
      const ey = y[j] - y[h];
      const ez = z[j] - z[h];
      const bow = curl[i] * step * 0.25;
      const mx = (x[h] + ex / 2 - x[i]) * STIFF;
      const my = (y[h] + ey / 2 + ez * bow - y[i]) * STIFF;
      const mz = (z[h] + ez / 2 - ey * bow - z[i]) * STIFF;
      x[i] += mx * free[i];
      y[i] += my * free[i];
      z[i] += mz * free[i];
      const wide = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-9;
      const ends = free[h] + free[j];
      const open = wide < least && ends ? (least - wide) / wide / ends : 0;
      x[h] -= (mx / 2 + ex * open) * free[h];
      y[h] -= (my / 2 + ey * open) * free[h];
      z[h] -= (mz / 2 + ez * open) * free[h];
      x[j] -= (mx / 2 - ex * open) * free[j];
      y[j] -= (my / 2 - ey * open) * free[j];
      z[j] -= (mz / 2 - ez * open) * free[j];
    }
  }

  /** Cables that cross lie on each other, not in each other. */
  stack() {
    const { y, z, awake, cell, next, head, count, each } = this;
    head.fill(-1);
    for (let i = 0; i < count - 1; i++) {
      if ((i + 1) % each === 0) continue;
      const column = clamp(Math.floor(((z[i] + z[i + 1]) / 2 + 9.5) / CELL), 1, COLUMNS - 2);
      const row = clamp(Math.floor((y[i] + y[i + 1]) / 2 / CELL), 1, ROWS - 2);
      cell[i] = column + row * COLUMNS;
      next[i] = head[cell[i]];
      head[cell[i]] = i;
    }
    for (let i = 0; i < count - 1; i++) {
      if (!awake[i] || (i + 1) % each === 0) continue;
      for (let row = -COLUMNS; row <= COLUMNS; row += COLUMNS)
        for (let k = cell[i] + row - 1; k <= cell[i] + row + 1; k++)
          for (let j = head[k]; j >= 0; j = next[j]) {
            const twice = awake[j] && j < i;
            if (!twice && Math.abs(i - j) > 3) this.part(i, j);
          }
    }
  }

  /** Moves two pieces of cable apart where they cross. */
  private part(i: number, j: number) {
    const { x, y, z, free, radius } = this;
    const az = z[i + 1] - z[i];
    const ay = y[i + 1] - y[i];
    const bz = z[j + 1] - z[j];
    const by = y[j + 1] - y[j];
    const cz = z[j] - z[i];
    const cy = y[j] - y[i];
    const d = az * by - ay * bz;
    const s = (cz * by - cy * bz) / d;
    const t = (cz * ay - cy * az) / d;
    if (!(s >= 0 && s <= 1 && t >= 0 && t <= 1)) return;
    const gap = x[i] + (x[i + 1] - x[i]) * s - x[j] - (x[j + 1] - x[j]) * t;
    const wi = free[i] + free[i + 1];
    const wj = free[j] + free[j + 1];
    if (Math.abs(gap) >= 2 * radius || !(wi + wj)) return;
    // Whoever is nearer to the wall stays there. In doubt it is the one that is laid already.
    const under = Math.abs(gap) > radius * 0.6 ? gap > 0 : wi < wj;
    const push = (((under ? 2 * radius : -2 * radius) - gap) / (wi + wj)) * 0.6;
    x[i] += push * wi * free[i];
    x[i + 1] += push * wi * free[i + 1];
    x[j] -= push * wj * free[j];
    x[j + 1] -= push * wj * free[j + 1];
  }

  /** What hangs still gives way when another cable is pulled through under it. */
  yield(from: number, to: number) {
    const { x, y, z, free, wall, radius } = this;
    for (let i = from; i <= to; i++)
      if (free[i]) {
        const flat = wall.face(y[i], z[i]) - radius;
        x[i] = Math.min(flat, x[i] + ((x[i - 1] + x[i + 1]) / 2 - x[i]) * 0.3 + (flat - x[i]) * 0.002);
      }
  }

  /** Nothing goes into the wall or the ground. How far a point has come in this step is its new speed. */
  land(from: number, to: number) {
    const { x, y, z, speed, old, free, wall, radius, dt } = this;
    for (let i = from, k = from * 3; i <= to; i++, k += 3) {
      if (!free[i]) continue;
      x[i] = Math.min(x[i], wall.face(y[i], z[i]) - radius);
      y[i] = Math.max(y[i], wall.ground);
      speed[k] = (x[i] - old[k]) / dt;
      speed[k + 1] = (y[i] - old[k + 1]) / dt;
      speed[k + 2] = (z[i] - old[k + 2]) / dt;
    }
  }
}
