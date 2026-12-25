// Draws any moment of the day, as finely as the graphics card of this device can do it in time.
import type { Language } from '../../i18n/languages.ts';
import { CHAPTERS, type Clock, type Place } from '../../story/index.ts';
import { journey, swingOf, type Journey } from '../../story/journey.ts';
import type { Inhabit } from '../../story/life/index.ts';
import { clamp, mix } from '../../world/math.ts';
import { breathe, openWorld, settled, type Renderer } from '../../world/index.ts';
import type { Frame } from '../../world/render/frame.ts';
import { beatOf } from './beat.ts';
import type { Name } from './chapters.ts';
import { split } from './day.ts';
import type { Box } from './place.ts';
import { StrongPace, WeakPace, rhythmOf, type Pace } from './pace.ts';
import { BEAT, CORNERS, GOOD, PLENTY, WEAK, choose, finest, levels, within, type Quality } from './quality.ts';
import type { Room } from './room.ts';
import { Stopwatch } from './stopwatch.ts';
import type { Touch } from './touch.ts';

const language = document.documentElement.lang as Language;

/** Milliseconds for the rehearsal. A device that needs more is not made for this. */
const PATIENCE = 6000;
/** The moments of a chapter for the rehearsal. */
const QUARTERS = [0, 0.25, 0.5, 0.75];
/**
 * On a weak graphics card every moment takes long, so these are only the ones that show a program or a mesh for the first
 * time. Counted with the calls to WebGL: in sixteen moments of each chapter there is nothing that these do not show.
 */
const FEW: Record<Name, number[]> = {
  open: [0, 0.75],
  solar: [0.0625, 0.5, 0.875],
  electrical: [0.6875, 0.8125],
  networks: [0.125, 0.75],
  software: [0, 0.0625],
  contact: [0.5],
};
/** With more milliseconds between its pictures, a flight would only be a row of jumps. */
const JERKY = 45;
/** Milliseconds for the picture that stays when nothing moves any more. After a longer one the page would seem to hang. */
const LASTING = 500;
/** No screen of a phone has longer turns than this, in milliseconds, unless it saves its battery. */
const LAZY = 20;
/** With less than a fifth more pixels, along one side, nobody sees that it has become sharper. */
const SHARPER = 1.2;

const placeAt = (room: Room, moment: number): Place => ({
  width: room.width,
  height: room.height,
  free: room.freeAt(moment),
  language,
});

export class Picture {
  readonly renderer: Renderer;
  private readonly room: Room;
  private readonly names: Name[];
  private readonly watch: Stopwatch;
  /** Milliseconds that this screen shows one picture. */
  private beat: number;
  private list: Quality[] = [];
  /** The pixels of every level. */
  private counts: number[] = [];
  private pace: Pace = new StrongPace(0, 0);
  private present: Quality = { ratio: 1, shadow: 2048, leaves: 1 };
  /** Pixels this graphics card draws in time, as far as it has shown. */
  private budget = Infinity;
  /** What it has shown at the beginning. On a weak one a flight has no more, whatever it reaches later. */
  private careful = Infinity;
  /** Pixels it draws with much time left. It is asked when everything is loaded. */
  private plenty = 0;
  /** Milliseconds for a picture at the beginning, for one without pixels, and for each of them. */
  private taken = Infinity;
  private always = 0;
  private each = Infinity;
  /** The picture has as many pixels as the screen, because nothing moves. */
  private isSharp = false;
  private measured = '';
  /** Adds what lives in the scene, once it is there. */
  private inhabit: Inhabit = (frame) => frame;
  /** Milliseconds from one picture to the next while something moves, on average. */
  private interval = 0;
  /** Draws what was drawn last. */
  private repeat = () => {};
  /** The picture that was drawn last, the one before it, and the seconds between them. 0 when they did not follow each other. */
  private last: Frame | null = null;
  private before: Frame | null = null;
  private passed = 0;
  /** The chapter of that picture. */
  private chapter = -1;
  /** The camera flies to the moment that is drawn, for so many seconds already. */
  private flight: { way: Journey; second: number } | null = null;
  /** New surfaces are on their way to the graphics card. */
  isFed = false;
  /** What the visitor can touch: it changes the pictures of the story, and gets each one as it is drawn. */
  touch: Touch | null = null;

  /** Rejects when something is missing, when the graphics card is too slow, and when `signal` says stop. */
  static async open(
    canvas: HTMLCanvasElement,
    room: Room,
    names: Name[],
    now: { moment: number; clock: Clock },
    signal: AbortSignal,
  ) {
    const beat = beatOf(signal);
    await breathe();
    // Early in its chapter the block writes only one text, so asking for it is quick.
    const { block } = CHAPTERS.software(0.3, placeAt(room, now.moment), now.clock);
    const renderer = await openWorld(canvas, block, signal);
    try {
      const picture = new Picture(renderer, room, names, await beat);
      await picture.rehearse(now.clock, signal);
      await picture.choose(now.moment, now.clock, signal);
      return picture;
    } catch (reason) {
      renderer.dispose();
      throw reason;
    }
  }

  private constructor(renderer: Renderer, room: Room, names: Name[], beat: number) {
    this.renderer = renderer;
    this.room = room;
    this.names = names;
    this.beat = beat;
    this.watch = new Stopwatch(renderer.gl);
  }

  /** Draws the part `seen` of the stage, or all of it, so many seconds after the picture before. */
  draw(moment: number, clock: Clock, seen?: Box, seconds = 0) {
    const { flight } = this;
    if (flight) flight.second += seconds;
    const { chapter } = split(moment, this.names.length);
    if (chapter !== this.chapter) {
      this.follow((pace) => pace.renew?.());
      void this.listen();
    }
    this.chapter = chapter;
    [this.before, this.passed] = [this.last, seconds];
    this.repeat = () => {
      const goal = this.frameAt(moment, clock);
      // The next flight starts from this one, so nothing is added to it.
      this.last = flight ? flight.way.at(flight.second, goal) : goal;
      const touched = this.touch?.dress(this.last) ?? this.last;
      // Whoever lives there goes by what the finished picture shows: its light, the sign, the windows.
      this.paint(this.inhabit(touched, placeAt(this.room, moment), clock), seen);
    };
    this.watch.measure(this.repeat);
    if (flight && flight.second >= flight.way.seconds) this.flight = null;
  }

  /** The camera leaves for another moment of the day, from wherever it is. Returns how many seconds it takes. */
  fly(moment: number, clock: Clock) {
    const { before, last, passed } = this;
    if (!last) return 0;
    const swing = before && passed ? swingOf(before, last, passed) : undefined;
    // The cursor in the windows blinks, but the red dot that flies there always shines.
    const steady = { ...clock, writing: { ...clock.writing, since: 0 } };
    const way = journey(last, this.frameAt(moment, steady), placeAt(this.room, moment), swing);
    this.flight = { way, second: 0 };
    return way.seconds;
  }

  /** Forgets where the camera was going. */
  land() {
    this.flight = null;
  }

  get isFlying() {
    return !!this.flight;
  }

  /** Whether this device draws quickly enough for a flight. */
  get canFly() {
    return this.interval < JERKY;
  }

  private frameAt(moment: number, clock: Clock) {
    const { chapter, t } = split(moment, this.names.length);
    const name = this.names[chapter];
    const place = placeAt(this.room, moment);
    // The building of the software goes on, from 1 to 2, and writes the phone number beside the contact details.
    return name === 'contact' ? CHAPTERS.software(1 + t, place, clock) : CHAPTERS[name](t, place, clock);
  }

  /** Brings the animals, the cars and the people. The first picture does not wait for them. */
  async enliven(clock: Clock, signal: AbortSignal) {
    const { settle } = await import('../../story/life/index.ts');
    signal.throwIfAborted();
    // They appear softly. For whoever has stopped the day before, no second passes, so they are there at once.
    const inhabit = await settle(this.renderer, () => (clock.lively ? clock.time : -Infinity));
    signal.throwIfAborted();
    this.inhabit = inhabit;
  }

  private paint(frame: Frame, seen?: Box) {
    const { renderer, present } = this;
    // Leaves go and come one after the other, so nobody sees it happen.
    renderer.leaves += clamp(present.leaves - renderer.leaves, -0.01, 0.01);
    // The same for the edges of the shadows on a finer map.
    renderer.softest = Math.max(renderer.softest - 1.5e-5, 2 / present.shadow);
    renderer.window = seen ? this.pixels(seen) : null;
    this.touch?.show(frame);
    if (this.isSharp) renderer.drawStill(frame);
    else renderer.draw(frame);
  }

  /**
   * A busy start hides turns of the screen, and in Safari one of them seems as long as two or three then. So every
   * chapter looks again, until they are as short as on other phones.
   */
  private async listen() {
    if (this.beat < LAZY) return;
    const beat = await beatOf(new AbortController().signal);
    if (beat > this.beat * 0.75) return;
    this.beat = beat;
    this.pace = this.paceFrom(this.pace.level);
  }

  /** Shortest time from one picture to the next. Half a turn less than wanted, because the clocks of screens are not exact. */
  get rest() {
    return this.pace.rhythm - this.beat / 2;
  }

  /** Milliseconds between two pictures that followed each other. When they come too late, the next one is coarser. */
  note(interval: number, isRunning: boolean) {
    this.interval = mix(this.interval, interval, 0.1);
    this.follow((pace) => {
      if (this.flight || isRunning) pace.hurry?.();
      // A flight is short, and the browser changes the page meanwhile. It says nothing about the chapter where it lands.
      if (this.flight) return;
      const { taken } = this.watch;
      // New surfaces make pictures late in any size. Only the clock of the card can tell the difference.
      if (this.isFed && taken === Infinity) return;
      pace.weigh?.(this.renderer.corners);
      pace.note(interval, taken);
    });
  }

  /** How finely the picture can be drawn that stays, or 0 when nobody would see a difference. */
  private get lasting() {
    const { width, height } = this.room;
    const ratio = finest(width, height, devicePixelRatio, (LASTING - this.always) / this.each);
    return ratio > this.present.ratio * SHARPER ? ratio : 0;
  }

  /** Whether the picture becomes sharper when it stands still. */
  get isSoft() {
    return !this.isSharp && this.lasting > 0;
  }

  /** Nothing moves any more, so there is time for all pixels of the screen. The canvas is empty afterwards. */
  sharpen() {
    this.apply({ ...this.present, ratio: this.lasting });
    this.isSharp = true;
  }

  /** Something moves again, and that comes first. */
  loosen() {
    if (!this.isSharp) return;
    this.apply(this.list[this.pace.level]);
    this.pace.rest();
  }

  /** Whatever the pace learns, the canvas follows. */
  private follow(learn: (pace: Pace) => void) {
    const { level } = this.pace;
    learn(this.pace);
    if (this.pace.level !== level) this.apply(this.list[this.pace.level]);
  }

  /** After a change of the window. The canvas may be empty afterwards, so a picture has to follow at once. */
  fit() {
    const { width, height } = this.room;
    const size = [width, height, devicePixelRatio, this.plenty].join();
    if (size === this.measured) return;
    this.measured = size;
    this.budget = Math.max(this.budget, this.plenty, this.counts[this.pace.level] ?? 0);
    this.list = this.levelsWith(this.plenty);
    this.counts = this.list.map(({ ratio }) => ratio ** 2 * width * height);
    this.pace = this.paceFrom(within(this.counts, this.budget));
    this.apply(this.list[this.pace.level]);
  }

  /** Watches the pictures from this level on. */
  private paceFrom(level: number): Pace {
    const { counts, beat } = this;
    return this.renderer.isPlain
      ? new WeakPace(level, counts, beat, within(counts, this.careful))
      : new StrongPace(level, counts.length - 1, beat);
  }

  private levelsWith(plenty: number) {
    return levels(this.room.width, this.room.height, devicePixelRatio, plenty, this.renderer.isPlain);
  }

  /** Whether this graphics card draws the scene as finely as the screen can show it. */
  get isFinest() {
    return this.pace.isFinest;
  }

  /** Looks how much time is left when everything is loaded. The next `fit` makes use of it. */
  async enrich(signal: AbortSignal) {
    const { ratio, shadow } = this.list[this.pace.level];
    const { width, height } = this.room;
    const [best] = this.levelsWith(Infinity);
    const hasMore = best.ratio > ratio || best.shadow > shadow;
    const { taken: known } = this.watch;
    // Without a clock only the first measurement speaks against it, and that may have met a busy device.
    if (!this.isFinest || !hasMore || (known < Infinity && Math.min(this.taken, known) > PLENTY)) return;
    let taken = await this.time(this.repeat, signal);
    for (let i = 0; i < 2 && taken < PLENTY * 2; i++) taken = Math.min(taken, await this.time(this.repeat, signal));
    this.plenty = (this.present.ratio ** 2 * width * height * PLENTY) / taken;
  }

  close() {
    this.renderer.dispose();
  }

  private apply(quality: Quality) {
    const { width, height } = this.room;
    this.present = quality;
    this.isSharp = false;
    this.renderer.resize(Math.round(width * quality.ratio), Math.round(height * quality.ratio));
    this.renderer.setShadowSize(quality.shadow);
    this.renderer.samples = Math.max(1, quality.ratio / devicePixelRatio);
  }

  /** From the page to the canvas, which counts from below. Two pixels more hide the edge under the panel. */
  private pixels({ left, top, right, bottom }: Box): [number, number, number, number] {
    const { ratio } = this.present;
    const [x, y] = [Math.floor(left * ratio) - 2, Math.floor((this.room.height - bottom) * ratio) - 2];
    return [x, y, Math.ceil((right - left) * ratio) + 4, Math.ceil((bottom - top) * ratio) + 4];
  }

  /**
   * Draws every chapter very small, in short steps. The first use is the slowest one, for the driver of the graphics card
   * and for the browser, and would be felt while scrolling.
   */
  private async rehearse(clock: Clock, signal: AbortSignal) {
    const { names, renderer } = this;
    const start = performance.now();
    const speck = await renderer.bodies?.speck();
    renderer.resize(64, 64);
    for (const [chapter, name] of names.entries()) {
      for (const t of renderer.isPlain ? FEW[name] : QUARTERS) {
        const frame = this.frameAt(chapter + t, clock);
        if (speck) frame.bodies = [...(frame.bodies ?? []), speck(frame.target)];
        await breathe();
        this.paint(frame);
        // While a weak card draws one moment, the processor prepares the next one.
        if (!renderer.isPlain) await settled(renderer.gl);
        signal.throwIfAborted();
      }
      await settled(renderer.gl);
      if (performance.now() - start > PATIENCE) throw new Error('the graphics card is much too slow');
    }
  }

  /** Milliseconds for one picture as the canvas is now. `draw` gets the number of the picture, from 0 to 3. */
  private async time(draw: (i: number) => void, signal: AbortSignal) {
    const watch = new Stopwatch(this.renderer.gl);
    const start = performance.now();
    watch.measure(() => {
      for (let i = 0; i < 4; i++) draw(i);
    });
    await settled(this.renderer.gl);
    signal.throwIfAborted();
    const all = performance.now() - start;
    watch.look();
    return Math.min(watch.taken, all) / 4;
  }

  /** Finds the finest quality that is quick enough on this device. */
  private async choose(moment: number, clock: Clock, signal: AbortSignal) {
    const { width, height } = this.room;
    const area = width * height;
    const list = this.levelsWith(0);
    // The sun moves a little every time, so each picture draws its own shadows, as while scrolling.
    const draw = (i: number) => this.paint(this.frameAt(moment + i / 100, clock));
    const rhythm = rhythmOf(this.beat);
    const { isPlain } = this.renderer;
    const time = async (quality: Quality) => {
      this.apply(quality);
      this.renderer.leaves = quality.leaves;
      this.taken = await this.time(draw, signal);
      // The difference between two short measurements says little on a phone that is waking up or falling asleep.
      if (isPlain) this.always = this.taken * CORNERS;
      this.each = Math.max(0, this.taken - this.always) / (quality.ratio ** 2 * area);
      return this.taken;
    };
    const limits = isPlain ? { ...WEAK, good: WEAK.good * rhythm } : { good: (GOOD * rhythm) / BEAT };
    if (!isPlain) this.always = await this.time(draw, signal);
    const level = await choose(list, area, () => this.always, time, limits);
    if (level < 0) throw new Error('the graphics card is too slow');
    // Whoever reaches the finest level here can do more in a larger window.
    if (level > 0) this.careful = this.budget = list[level].ratio ** 2 * area;
    this.renderer.leaves = list[level].leaves;
    this.fit();
  }
}
