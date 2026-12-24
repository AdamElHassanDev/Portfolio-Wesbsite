// The panels on the roof. By day somebody wipes one with a finger, and the light of the sun runs over the clean glass.
import { dot, sub } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import { PANEL, ROOFS } from '../world/scene/solar.ts';
import type { Aim } from './aim.ts';
import { twitch, type Found, type Trick } from './trick.ts';

/** Seconds that the light needs, and how strong it is when only the mouse has come. */
const [RUN, FAINT] = [1.1, 0.35];
/** Degrees. When the sun is lower there is nothing that could gleam. */
const LOW = -1;
/** Narrower panels, in pixels, are too small to be meant. */
const LEAST = 14;

const [WIDE, LONG] = [PANEL.width + PANEL.gap, PANEL.length + PANEL.gap];

export class Panels implements Trick {
  private panel = -1;
  private since = RUN;
  private strength = 1;

  find(aim: Aim, { sun }: Frame): Found | null {
    if (sun.height < LOW) return null;
    let first = 0;
    let found: Found | null = null;
    for (const { columns, rows, across, down, up, at } of ROOFS) {
      const corner = at(0, 0);
      const place = aim.meet(corner, up);
      const way = place && sub(place, corner);
      const [column, row] = way ? [Math.floor(dot(way, across) / WIDE), Math.floor(dot(way, down) / LONG)] : [-1, -1];
      if (place && column >= 0 && column < columns && row >= 0 && row < rows) {
        const [left, right] = [at(0, 0), at(WIDE, 0)].map((p) => aim.place(p));
        const wide = left && right ? Math.hypot(right.x - left.x, right.y - left.y) : Infinity;
        const depth = Math.hypot(...sub(place, aim.eye));
        const thing = first + row * columns + column;
        if (wide > LEAST && (!found || depth < found.depth))
          found = { away: 0, depth, thing, tap: () => this.wipe(thing, 1), lean: () => this.wipe(thing, FAINT) };
      }
      first += columns * rows;
    }
    return found;
  }

  private wipe(panel: number, strength: number) {
    [this.panel, this.since, this.strength] = [panel, 0, strength];
  }

  advance(seconds: number) {
    this.since += seconds;
  }

  get isMoving() {
    return this.since < RUN;
  }

  dress(frame: Frame): Frame {
    if (!this.isMoving) return frame;
    const gleam = [this.panel, this.since / RUN, this.strength * Math.sqrt(twitch(this.since, RUN))];
    return { ...frame, touched: { ...frame.touched, gleam } };
  }
}
