// The panels on the roof. By day somebody wipes one with a finger, and the light of the sun runs from there to both sides
// over the clean glass of the whole row.
import { dot, sub, type Vec } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import { SLANT } from '../world/render/shaders/surfaces.ts';
import { PANEL, ROOFS } from '../world/scene/solar.ts';
import type { Aim } from './aim.ts';
import type { Found, Say, Trick } from './trick.ts';

/** Metres a second. */
const SPEED = 4.2;
/** Seconds that the light runs, and how strong it is: after a finger, and when only the mouse has come. */
const [WIPED, PASSED] = [
  { length: 1.3, strength: 1 },
  { length: 0.5, strength: 0.4 },
];
/** Degrees. When the sun is lower there is nothing that could gleam. */
const LOW = -1;
/** So wide is a panel on the stage, in pixels, that the light on it can be seen, and the picture is not only panels. */
const [LEAST, MOST] = [14, 130];

const [WIDE, LONG] = [PANEL.width + PANEL.gap, PANEL.length + PANEL.gap];

/** The groups one after another, with the numbers of their panels. */
const GROUPS = ROOFS.map((roof, i) => {
  const from = ROOFS.slice(0, i).reduce((sum, { columns, rows }) => sum + columns * rows, 0);
  return { ...roof, from, to: from + roof.columns * roof.rows };
});

export class Panels implements Trick {
  private group = GROUPS[0];
  private place = 0;
  private since = Infinity;
  private kind = WIPED;
  private readonly say: Say;

  constructor(say: Say) {
    this.say = say;
  }

  find(aim: Aim, { sun }: Frame): Found | null {
    if (sun.height < LOW) return null;
    let nearest: Found | null = null;
    for (const group of GROUPS) {
      const { columns, rows, across, down, up, at } = group;
      const corner = at(0, 0);
      const place = aim.meet(corner, up);
      if (!place) continue;
      const way = sub(place, corner);
      const [column, row] = [Math.floor(dot(way, across) / WIDE), Math.floor(dot(way, down) / LONG)];
      const [left, right] = [at(0, 0), at(WIDE, 0)].map((p) => aim.place(p));
      if (column < 0 || column >= columns || row < 0 || row >= rows || !left || !right) continue;
      const wide = Math.hypot(right.x - left.x, right.y - left.y);
      const depth = Math.hypot(...sub(place, aim.eye));
      if (wide < LEAST || wide > MOST || (nearest && nearest.depth < depth)) continue;
      nearest = {
        away: 0,
        depth,
        thing: group.from + row * columns + column,
        tap: () => this.wipe(group, place, WIPED, column),
        lean: () => this.wipe(group, place, PASSED, column),
        isLarge: true,
      };
    }
    return nearest;
  }

  private wipe(group: (typeof GROUPS)[number], [x, , z]: Vec, kind: typeof WIPED, column: number) {
    // The mouse that has just clicked goes on over the next panel.
    if (kind === PASSED && this.kind === WIPED && this.isMoving) return;
    [this.group, this.place, this.since, this.kind] = [group, x + SLANT * z, 0, kind];
    this.say('panel', column, kind.strength);
  }

  advance(seconds: number) {
    this.since += seconds;
  }

  get isMoving() {
    return this.since < this.kind.length;
  }

  dress(frame: Frame): Frame {
    if (!this.isMoving) return frame;
    const { from, to } = this.group;
    const { length, strength } = this.kind;
    const gone = this.since / length;
    const gleam = {
      from,
      to,
      place: this.place,
      run: this.since * SPEED,
      strength: strength * Math.min(1, gone * 9) * (1 - gone ** 2),
    };
    return { ...frame, touched: { ...frame.touched, gleam } };
  }
}
