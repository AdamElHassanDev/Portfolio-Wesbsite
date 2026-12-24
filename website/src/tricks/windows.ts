// The windows of the apartment block. A tap switches the lamp of one room, and a stroke across the front draws with
// light. The people who live there have the last word: after a while the windows show again what they wrote before.
import { start } from '../story/evening.ts';
import { add, clamp, mix } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import { CELL } from '../world/render/storey.ts';
import type { Aim } from './aim.ts';
import { twitch, type Found, type Trick } from './trick.ts';

type Block = NonNullable<Frame['block']>;
type Cell = [column: number, row: number];

/** Windows that are narrower on the screen, in pixels, are not seen as windows. */
const LEAST = 4.5;
/** From here on a window counts as lit. Neighbours who are still awake have weaker lamps. */
const LIT = 100;
/** When so many lit windows have gone dark by themselves, the building writes something else, and every change is over. */
const REWRITTEN = 12;
/** Seconds for a lamp to go on or out. */
const SETTLED = 0.6;
/** So many seconds after the last touch people begin to switch back, and so long it takes until all have done it. */
const [PATIENCE, PARTING] = [12, 3];

/** Seconds in which a window lights up for a mouse that passes. */
const GLANCE = 0.45;
/** The window that gives the hint, by its number: in the third row from below. */
const HINT = 48 * 2 + 21;

/** Not everybody reaches for the switch at the same time. */
const chance = (i: number) => ((i * 7919) % 97) / 97;

interface Lamp {
  isOn: boolean;
  since: number;
  /** Somebody has switched it back. When it has settled, the building decides about it again. */
  isBack: boolean;
}

export class Windows implements Trick {
  private readonly lamps = new Map<number, Lamp>();
  /** Windows that the mouse has passed: the seconds since then. */
  private readonly glances = new Map<number, number>();
  /** What the building lights by itself, and how many of these windows have gone dark since somebody touched one. */
  private own: Uint8Array | null = null;
  private gone = 0;
  private idle = 0;
  /** Where the stroke has come. */
  private last: Cell | null = null;

  find(aim: Aim, { block }: Frame): Found | null {
    const cell = block && this.cellAt(aim, block);
    if (!cell) return null;
    const i = cell[1] * block.columns + cell[0];
    const isOn = this.lamps.get(i)?.isOn ?? block.light[i] > LIT;
    const depth = aim.eye[2] - block.at[2];
    return { away: 0, depth, thing: i, tap: () => this.set(i, !isOn), lean: () => this.glances.set(i, 0) };
  }

  /** In the dark below the word somebody tries a switch, twice. */
  hint() {
    this.glances.set(HINT, -0.5);
  }

  /** A finger or the mouse is pulled across the front. */
  stroke(aim: Aim, { block }: Frame, isFirst: boolean) {
    const cell = block && this.cellAt(aim, block);
    if (cell) {
      const from = (!isFirst && this.last) || cell;
      const steps = Math.max(1, ...cell.map((x, k) => Math.abs(x - from[k])));
      for (let i = 0; i <= steps; i++) {
        const [column, row] = cell.map((x, k) => Math.round(mix(from[k], x, i / steps)));
        const at = row * block.columns + column;
        if (!(this.lamps.get(at)?.isOn ?? block.light[at] > LIT)) this.set(at, true);
      }
    }
    this.last = cell ?? null;
    return !!cell || !isFirst;
  }

  private set(i: number, isOn: boolean) {
    this.lamps.set(i, { isOn, since: 0, isBack: false });
    this.idle = 0;
  }

  private cellAt(aim: Aim, { columns, rows, at, isFixed }: Block): Cell | null {
    if (isFixed) return null;
    // Between the wall and the bays that stand in front of it.
    const place = aim.on(2, at[2] + 0.5);
    if (!place) return null;
    const cell: Cell = [
      Math.floor((place[0] - at[0]) / CELL[0] + columns / 2),
      Math.floor((place[1] - at[1]) / CELL[1]),
    ];
    if (cell[0] < 0 || cell[0] >= columns || cell[1] < 0 || cell[1] >= rows) return null;
    const [here, beside] = [aim.place(place), aim.place(add(place, [CELL[0], 0, 0]))];
    return here && beside && beside.x - here.x > LEAST ? cell : null;
  }

  advance(seconds: number) {
    for (const [i, since] of this.glances)
      if (since + seconds < GLANCE) this.glances.set(i, since + seconds);
      else this.glances.delete(i);
    if (!this.lamps.size) return;
    this.idle += seconds;
    for (const [i, lamp] of this.lamps) {
      lamp.since += seconds;
      if (lamp.isBack && lamp.since > SETTLED) this.lamps.delete(i);
      if (lamp.isBack || this.idle < PATIENCE + PARTING * chance(i)) continue;
      const isOn = !!this.own && this.own[i] > LIT;
      if (isOn !== lamp.isOn) lamp.since = 0;
      [lamp.isOn, lamp.isBack] = [isOn, true];
    }
  }

  get isMoving() {
    return this.glances.size > 0 || [...this.lamps.values()].some(({ since }) => since < SETTLED);
  }

  dress(frame: Frame): Frame {
    const { block } = frame;
    if (!block || block.isFixed || (this.own && this.own.length !== block.light.length)) return this.forget(frame);
    if (!this.lamps.size) this.release();
    else {
      this.own?.forEach((v, i) => (this.gone += v > LIT && block.light[i] <= LIT ? 1 : 0));
      if (this.gone > REWRITTEN) return this.forget(frame);
      this.own = block.light;
    }
    if (!this.lamps.size && !this.glances.size) return frame;
    const light = block.light.slice();
    // The picture holds the root of the brightness, see story/apartments.ts.
    for (const [i, { isOn, since }] of this.lamps)
      light[i] = 255 * Math.sqrt(isOn ? 0.97 * start(since) : clamp(1 - since * 14));
    for (const [i, since] of this.glances)
      light[i] = mix(light[i], light[i] > LIT ? 150 : 190, twitch(since, GLANCE) + twitch(since + 0.5, GLANCE));
    return { ...frame, block: { ...block, light } };
  }

  /** The windows belong to the building again. */
  private forget(frame: Frame) {
    this.lamps.clear();
    this.glances.clear();
    this.release();
    return frame;
  }

  private release() {
    [this.own, this.gone] = [null, 0];
  }
}
