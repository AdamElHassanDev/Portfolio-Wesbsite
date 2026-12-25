// Watches the pictures while the page moves, and chooses how finely the next ones are drawn: see quality.ts.
import { mix } from '../../world/math.ts';
import { BEAT, GOOD, STEP } from './quality.ts';

/** Nobody sees more pictures than one in so many milliseconds. Quicker screens show each of ours twice, or more often. */
const ENOUGH = 9.5;
/** A picture stays at most so long, or everything seems to jerk. */
const LONGEST = 34;
/**
 * At the beginning the browser is busy with the rest of the page: on a cheap phone every fourth picture is late then, in
 * any quality. So many milliseconds say nothing about the card.
 */
const BEGINNING = 1500;
/** So many pictures are judged together, and so many are left out after every change. */
const GROUP = 24;
const SETTLE = 4;
/** So many pictures of a group have missed their turn on the screen: more than a hiccup, and enough to feel it. */
const LATE = 8;
const NOTICED = 3;
/** Pictures in time before a finer level is tried: about ten seconds of scrolling. Until one has failed, two are enough. */
const [PATIENCE, HASTE] = [600, 120];

/** So much counts what was before, where an average is meant. */
const EVEN = 0.7;

/** So many turns of the screen every picture stays at least. */
const turnsOf = (beat: number) => Math.ceil(ENOUGH / beat);
/** Milliseconds from one picture to the next when none is late. */
export const rhythmOf = (beat: number) => turnsOf(beat) * beat;

/** What a group of pictures has shown. */
interface Group {
  /** So many have missed their turn, and so many turns each of them took on average, in shares of the rhythm. */
  late: number;
  lateness: number;
  /** Shortest work of the graphics card in milliseconds. Infinity when nobody knows. */
  work: number;
}

export abstract class Pace {
  level: number;
  /** So many turns of the screen each picture stays. */
  every: number;
  /** Milliseconds of one turn of the screen. */
  protected readonly beat: number;
  protected readonly quickest: number;
  protected readonly least: number;
  private beginning = BEGINNING;
  private group: number[] = [];
  private work = Infinity;
  protected skip = SETTLE;

  constructor(first: number, quickest: number, beat = BEAT) {
    this.level = first;
    this.quickest = quickest;
    this.beat = beat;
    this.least = this.every = turnsOf(beat);
  }

  /** Milliseconds from one picture to the next when none is late. */
  get rhythm() {
    return this.every * this.beat;
  }

  /** Whether the finest level is there to stay. */
  get isFinest() {
    return this.level === 0;
  }

  /** So many corners the last picture has sent to the card. A weak one goes by them. */
  weigh?(corners: number): void;

  /** Milliseconds between two pictures that followed each other, and for the work of the graphics card, if it is known. */
  note(interval: number, work = Infinity) {
    if (this.beginning > 0) {
      this.beginning -= interval;
      return;
    }
    if (this.skip-- > 0) return;
    const isLate = (time: number) => time > 1 + 0.5 / this.every;
    const time = Math.min(interval / this.rhythm, 4);
    this.learn?.(isLate(time));
    this.group.push(time);
    this.work = Math.min(this.work, work);
    if (this.group.length < GROUP) return;
    const late = this.group.filter(isLate).length;
    const lateness = this.group.reduce((sum, time) => sum + time, 0) / GROUP;
    this.judge({ late, lateness, work: this.work });
    this.group = [];
    this.work = Infinity;
  }

  /** What a single picture shows. */
  protected learn?(isLate: boolean): void;

  protected abstract judge(group: Group): void;

  /** Another chapter has begun. Most cards go on as they are. */
  renew?(): void;

  /** The day runs to another moment, or the camera flies there. */
  hurry?(): void;

  /** The canvas gets another size. The next pictures are late for that, and say nothing about the level. */
  rest() {
    this.group = [];
    this.work = Infinity;
    this.skip = SETTLE;
  }

  protected change(level: number) {
    this.level = level;
    this.rest();
  }
}

/**
 * Late pictures lead to a quicker level, a long time without them back to a finer one. Whatever does not help is taken
 * back, and what has failed is tried less and less often, so nothing flickers.
 */
export class StrongPace extends Pace {
  private wasSlow = false;
  private inTime = 0;
  /** A finer level is being tried, and how often that has failed. */
  private isTrying = false;
  private failures = 0;
  /** Late pictures of a group on average while nothing is tried. Some devices always have a few. */
  private usual = 0;
  /** Where the present steps towards quicker levels began, and how late the pictures were there. */
  private began: { level: number; lateness: number } | null = null;
  /** Pictures until quicker levels are tried again after they have not helped, and how often that has happened. */
  private wait = 0;
  private vain = 0;
  /** The card tells its time. */
  private isKnown = false;

  /** A card that does not tell its time has to hold it for a while first. */
  override get isFinest() {
    return super.isFinest && (this.isKnown || !this.isTrying);
  }

  protected judge(group: Group) {
    const isSlow = this.isSlow(group);
    this.isKnown = group.work < Infinity;
    this.wait -= GROUP;
    // A slow graphics card is late all the time, a busy device only for a moment. But a finer level has to prove itself.
    if (isSlow && this.isTrying) this.giveUp();
    else if (isSlow && this.wasSlow) this.slower(group.lateness);
    else if (!isSlow && group.late < LATE) this.steady(group);
    this.wasSlow = isSlow;
  }

  /** Whether the graphics card is the reason for so many late pictures. */
  private isSlow({ late, lateness, work }: Group) {
    // A card that tells its time speaks for itself.
    if (work < Infinity) return late >= NOTICED && work > (late < LATE ? this.good : this.good / 2);
    if (this.isTrying) return late >= Math.min(LATE, NOTICED + 1.5 * this.usual);
    // Every second turn from the start: a phone that saves its battery shows 30 pictures a second, whatever is drawn.
    const isHalf = late === GROUP && lateness < 2.2 && !this.began;
    return late >= LATE && !isHalf;
  }

  private get good() {
    return (GOOD * this.rhythm) / BEAT;
  }

  protected override change(level: number) {
    super.change(level);
    this.inTime = 0;
  }

  private giveUp() {
    this.failures++;
    this.isTrying = false;
    this.change(this.level + 1);
  }

  private slower(lateness: number) {
    // Nothing is quicker than this, or it has not helped a moment ago. That says nothing about the finer levels.
    if (this.wait > 0 || (this.level === this.quickest && !this.began)) return this.change(this.level);
    this.began ??= { level: this.level, lateness };
    const { began } = this;
    // Three steps without a gain: something else is slow than the painting of pixels.
    if (this.level >= Math.min(this.quickest, began.level + 3) && lateness > began.lateness * 0.93) {
      this.change(began.level);
      this.began = null;
      this.wait = PATIENCE * 4 ** Math.min(++this.vain, 2);
    } else this.change(Math.min(this.quickest, this.level + 1));
  }

  private steady({ late, work }: Group) {
    this.began = null;
    this.inTime += GROUP;
    if (this.inTime > PATIENCE / 2) this.isTrying = false;
    if (!this.isTrying) this.usual = mix(late, this.usual, EVEN);
    if (this.level === 0) return;
    // Who knows the time of the card does not have to guess, only to be careful after a failure.
    if (this.isKnown && work * STEP > this.good * 0.8) return;
    if (this.inTime < (this.failures ? PATIENCE * 2 ** Math.min(this.failures, 5) : this.isKnown ? GROUP * 2 : HASTE))
      return;
    this.change(this.level - 1);
    this.isTrying = true;
  }
}

/**
 * How much a weak card holds in one turn of the screen shows in every picture that asks for nearly so much. After a late
 * one it is less. After one in time it is at least about what was asked for, and may be a little more: a hundredth in a
 * second, and four of them as long as it has never been too much.
 */
const NEAR = 0.7;
const LESS = 0.96;
const PROVEN = 0.01;
const [MORE, EARLY] = [1.000125, 1.0004];
/**
 * A finer level has to leave some room, or it would soon be too much again, and every change makes a picture late. Three
 * late ones are an excess.
 */
const [ROOM, EXCESS] = [0.92, 1.05];
/** Groups after a quick movement, about a second: the text of the new chapter comes up, and the picture stays as it is. */
const CALM = 4;
/**
 * The last ten groups at the quickest level, about three seconds, show whether a weak card holds every turn of the
 * screen. It may miss one of eight. Where only 30 pictures a second would be left, one of three: a few late ones of 60
 * look better than those.
 */
const PROOF = 10;
const MISSED = [(PROOF * GROUP) / 8, (PROOF * GROUP) / 3];
const FEW = 30;
/** So many milliseconds with half of the turns, and then all of them are tried again. After a failure it takes longer. */
const AGAIN = 3000;
const LATER = 2;

/**
 * For a weak card smooth movement comes first. It gives up pixels, and only when even the quickest level cannot hold the
 * turns of the screen, every second one of them: the eye forgives a slow rhythm, but not an uneven one. Soon it tries all
 * of them again.
 *
 * It works on a corner of the scene about as long as on a pixel. So the corners tell beforehand how many pixels there is
 * time for, and nothing has to be tried blindly.
 */
export class WeakPace extends Pace {
  /** The level of the beginning of the day. After the window has changed, the first one here may be a finer one. */
  private readonly careful: number;
  /** The pixels of every level. */
  private readonly pixels: number[];
  /** Corners of a picture, on average. */
  private corners = 0;
  /** So many corners and pixels together the card holds in one turn of the screen, as far as it has shown. 0 at first. */
  private limit = 0;
  /** It has been given too much once, so the limit is known. */
  private hasFailed = false;
  /** Turns of the screen that the last groups at the quickest level have missed. */
  private missed: number[] = [];
  /** Milliseconds until every turn is tried again, and how often that has failed. */
  private wait = 0;
  private falls = 0;
  /** So many groups have to pass before a finer level comes. */
  private pause = 0;

  constructor(first: number, pixels: number[], beat?: number, careful = first) {
    super(first, pixels.length - 1, beat);
    this.careful = careful;
    this.pixels = pixels;
  }

  override weigh(corners: number) {
    // The shadow map comes in shares that are not equal, so a single picture says little.
    this.corners = mix(corners, this.corners || corners, EVEN);
  }

  override note(interval: number) {
    if (this.every > this.least && (this.wait -= interval) <= 0) return this.quicken();
    super.note(interval);
    if (!this.limit) return;
    // Where the scene has more corners than before, the pixels have to go before a picture comes late.
    let { level } = this;
    while (level < this.quickest && this.load(level) > this.limit * EXCESS) level++;
    if (level > this.level) this.change(level);
  }

  /** What a picture of a level asks for in one turn of the screen. */
  private load(level: number) {
    return (this.corners + this.pixels[level]) / this.every;
  }

  /** Whatever was too much before may be easy in another chapter, so it gets all turns of the screen at once. */
  override renew() {
    this.every = this.least;
    this.falls = 0;
    this.change(this.level);
  }

  /**
   * More of the scene passes by than in any chapter, and nobody looks for details. So there are not more pixels than at
   * the beginning of the day, until the new place has been there for a moment.
   */
  override hurry() {
    this.pause = CALM;
    if (this.level < this.careful) this.change(this.careful);
  }

  protected override learn(isLate: boolean) {
    const now = this.load(this.level);
    this.limit ||= now;
    if (now < this.limit * NEAR) return;
    if (isLate) {
      this.limit = Math.min(this.limit, now * EXCESS) * LESS;
      this.hasFailed ||= now > this.limit * EXCESS;
    } else if (now > this.limit) this.limit += (now - this.limit) * PROVEN;
    else this.limit *= this.hasFailed ? MORE : EARLY;
  }

  protected judge({ lateness }: Group) {
    if (this.level === this.quickest && !this.holds(lateness)) return this.slacken();
    // With half of the turns the rhythm comes first.
    if (this.every > this.least || this.level === 0 || this.pause-- > 0) return;
    if (this.load(this.level - 1) < this.limit * ROOM) this.change(this.level - 1);
  }

  protected override change(level: number) {
    super.change(level);
    this.missed = [];
  }

  /** Whether the quickest level is quick enough for the present rhythm. */
  private holds(lateness: number) {
    const { missed } = this;
    missed.push((lateness - 1) * GROUP);
    if (missed.length > PROOF) missed.shift();
    const isLong = this.rhythm + this.beat > FEW;
    const holds = missed.reduce((sum, turns) => sum + turns, 0) <= MISSED[isLong ? 1 : 0];
    if (holds && missed.length === PROOF && this.every === this.least) this.falls = 0;
    return holds;
  }

  /** Even the quickest level is too slow: each picture stays for one more turn, and there is time for more pixels. */
  private slacken() {
    if (this.rhythm + this.beat >= LONGEST) return this.change(this.level);
    this.every++;
    this.wait = AGAIN * 2 ** Math.min(this.falls++, LATER);
    // So many late pictures have pressed the limit down too far.
    this.limit = 0;
    this.change(Math.max(0, this.quickest - 2));
  }

  private quicken() {
    this.every--;
    this.change(this.quickest);
  }
}
