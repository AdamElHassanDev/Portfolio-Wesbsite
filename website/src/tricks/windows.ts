// The windows of the apartment block. A click switches the lamp of one room, a finger on a light those of a whole
// apartment, and a stroke across the front draws with light. The people who live there have the last word: after a while
// the windows show again what they wrote before.
import { start } from '../story/evening.ts';
import { add, clamp, mix } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import { CELL } from '../world/render/storey.ts';
import type { Aim } from './aim.ts';
import { twitch, type Found, type Say, type Trick } from './trick.ts';

type Block = NonNullable<Frame['block']>;
type Cell = [column: number, row: number];

/** Windows that are narrower on the screen, in pixels, are not seen as windows. On a low phone those of the word have 4.3. */
const LEAST = 3.5;
/** From here on a window counts as lit. Neighbours who are still awake have weaker lamps. */
const LIT = 100;
/** A window that the building leaves dark shines like those of the word. */
const BRIGHT = 251;
/** When so many lit windows have gone dark by themselves, the building writes something else, and every change is over. */
const REWRITTEN = 12;
/** Seconds for a lamp to go on or out. */
const SETTLED = 0.6;
/** So many seconds after the last touch people begin to switch back, and so long it takes until all have done it. */
const [PATIENCE, PARTING] = [12, 3];

/** An apartment has at most so many windows. They follow one after another, so many seconds apart. */
const [ROOMS, LATER] = [5, 0.12];
/** A finger means a light that is so many windows beside it, or above or below it. */
const NEAR: Cell = [2, 1];
/** Seconds in which a window lights up for a mouse that passes. */
const GLANCE = 0.45;
/** So many windows around a hint are dark, or else it would look like a part of the word. */
const ALONE = 4;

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
  /** Of a window on the stage, in pixels. */
  private width = 0;
  /** The apartment that has given the hint. */
  private hinted: number[] = [];
  private readonly say: Say;

  constructor(say: Say) {
    this.say = say;
  }

  find(aim: Aim, { block }: Frame): Found | null {
    const under = block && this.cellAt(aim, block);
    // The building fills most of the picture on a phone, and nothing says before a tap what it will do. So where all
    // windows around a finger are dark, the tap belongs to the day.
    const cell = under && (aim.isFinger ? this.lightNear(block, under) : under);
    if (!cell) return null;
    const i = cell[1] * block.columns + cell[0];
    const isOn = !this.isLit(block, i);
    return {
      away: 0,
      depth: aim.eye[2] - block.at[2],
      thing: i,
      tap: () => {
        this.rooms(aim, block, cell).forEach((room, k) => this.set(block, room, isOn, k * LATER));
        this.say('window', cell[0]);
      },
      lean: () => this.glances.set(i, 0),
    };
  }

  private isLit = ({ light }: Block, i: number) => this.lamps.get(i)?.isOn ?? light[i] > LIT;

  /** The nearest window that is lit, that somebody has switched, or that has given the hint. */
  private lightNear(block: Block, [column, row]: Cell) {
    let [found, best]: [Cell | null, number] = [null, Infinity];
    for (let r = Math.max(0, row - NEAR[1]); r <= Math.min(block.rows - 1, row + NEAR[1]); r++)
      for (let c = Math.max(0, column - NEAR[0]); c <= Math.min(block.columns - 1, column + NEAR[0]); c++) {
        const i = r * block.columns + c;
        const far = Math.hypot(c - column, r - row);
        if (far < best && (this.isLit(block, i) || this.lamps.has(i) || this.hinted.includes(i)))
          [found, best] = [[c, r], far];
      }
    return found;
  }

  /** The windows that a finger covers, or the mouse, on one floor and from the middle outwards. A single one would be lost under a thumb. */
  private rooms(aim: Aim, { columns }: Block, [column, row]: Cell) {
    const wide = Math.min(ROOMS, Math.ceil(aim.point.reach / this.width));
    const first = clamp(column - Math.floor(wide / 2), 0, columns - wide);
    const rooms = Array.from({ length: wide }, (_, k) => first + k);
    return rooms.sort((a, b) => Math.abs(a - column) - Math.abs(b - column)).map((at) => row * columns + at);
  }

  /** Far from the word somebody tries the switch of a dark apartment, twice. */
  hint({ block }: Frame) {
    if (!block || block.isFixed) return;
    const { columns, rows } = block;
    const lit: Cell[] = [];
    block.light.forEach((_, i) => this.isLit(block, i) && lit.push([i % columns, Math.floor(i / columns)]));
    const middle = columns / 2;
    let [found, best]: [Cell | null, number] = [null, Infinity];
    for (let row = 1; row < rows - 1; row++)
      for (let column = ALONE; column < columns - ALONE; column++) {
        const isAlone = lit.every(([c, r]) => Math.max(Math.abs(c - column) - 1, Math.abs(r - row)) > ALONE);
        const far = Math.abs(column - middle) + row;
        if (isAlone && far < best) [found, best] = [[column, row], far];
      }
    if (!found) return;
    const at = found[1] * columns + found[0];
    this.hinted = [at - 1, at, at + 1];
    for (const i of this.hinted) this.glances.set(i, -GLANCE);
  }

  /** A finger or the mouse is pulled across the front. */
  stroke(aim: Aim, { block }: Frame, isFirst: boolean) {
    const cell = block && this.cellAt(aim, block);
    if (cell) {
      const from = (!isFirst && this.last) || cell;
      const steps = Math.max(1, ...cell.map((x, k) => Math.abs(x - from[k])));
      let isNew = false;
      for (let i = 0; i <= steps; i++) {
        const [column, row] = cell.map((x, k) => Math.round(mix(from[k], x, i / steps)));
        isNew = this.set(block, row * block.columns + column, true) || isNew;
      }
      // Many windows at once are one sound.
      if (isNew) this.say('window', cell[0]);
    }
    this.last = cell ?? null;
    return !!cell || !isFirst;
  }

  /** Tells whether that changes anything. */
  private set(block: Block, i: number, isOn: boolean, after = 0) {
    this.idle = 0;
    if (this.isLit(block, i) === isOn) return false;
    this.lamps.set(i, { isOn, since: -after, isBack: false });
    return true;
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
    this.width = here && beside ? beside.x - here.x : 0;
    return this.width > LEAST ? cell : null;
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
    for (const [i, { isOn, since }] of this.lamps) {
      const full = light[i] > LIT ? light[i] : BRIGHT;
      // The picture holds the root of the brightness, see story/apartments.ts.
      light[i] = full * Math.sqrt(isOn ? start(since) : clamp(1 - since * 14));
    }
    for (const [i, since] of this.glances)
      light[i] = mix(light[i], light[i] > LIT ? 150 : 190, twitch(since, GLANCE) + twitch(since + GLANCE, GLANCE));
    return { ...frame, block: { ...block, light } };
  }

  /** The windows belong to the building again. */
  private forget(frame: Frame) {
    this.lamps.clear();
    this.glances.clear();
    this.hinted = [];
    this.release();
    return frame;
  }

  private release() {
    [this.own, this.gone] = [null, 0];
  }
}
