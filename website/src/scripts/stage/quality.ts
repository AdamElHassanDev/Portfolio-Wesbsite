// How finely the scene is drawn: chosen once from a short measurement, then watched while the page moves.

export interface Quality {
  /** Pixels of the canvas for one pixel of the page, along one side. */
  ratio: number;
  /** Width of the shadow map in pixels. */
  shadow: number;
  /** Share of the leaves that is drawn. */
  leaves: number;
}

/** A 4K screen in full. */
const MOST = 8.3e6;
/** From one level to the next. */
const STEP = 4 / 3;
/** With fewer pixels than this, a still picture looks better. */
const LEAST = 0.6e6;
/** Smaller windows than this, in pixels of the page, are phones. Their shadow maps are half as wide. */
export const PHONE = 0.45e6;
/** On a phone a weak card may draw so many pixels for one of the page: a little soft, but everything moves smoothly. */
const SOFT = 0.72;
/** With less than half as many pixels again, nobody sees that there are more than the screen has. */
const WORTH = 1.5;

/** Milliseconds for a picture that is drawn finer than the screen. Nobody may ever feel it. */
export const PLENTY = 5;

/**
 * All levels for a screen, from the finest to the quickest, in even steps of about a quarter of the pixels. With `plenty`,
 * the pixels a card draws in that time, there are finer shadows and up to two by two pixels for every one of the page.
 * The last level saves on the leaves, which the plain programs choose themselves. These keep their shadow map: a word of
 * the story is a shadow, and a new map stops a weak card for five turns of the screen.
 */
export function levels(width: number, height: number, density: number, plenty = 0, isPlain = false): Quality[] {
  const area = width * height;
  const screen = Math.min(area * Math.min(density, 2) ** 2, MOST);
  const more = Math.min(area * 4, MOST, plenty);
  const most = more > screen * WORTH ? more : screen;
  const soft = isPlain && area < PHONE ? SOFT : 1;
  const least = Math.min(most, Math.max(Math.min(area * soft, LEAST), most / 6));
  const steps = Math.ceil(Math.log(most / least) / Math.log(STEP));
  const map = area < PHONE || isPlain ? 1024 : 2048;
  const list = Array.from({ length: steps + 1 }, (_, i) => {
    const pixels = most * (least / most) ** (i / Math.max(1, steps));
    return { ratio: Math.sqrt(pixels / area), shadow: plenty >= screen && pixels >= screen ? map * 2 : map, leaves: 1 };
  });
  return isPlain ? list : [...list, { ...list[steps], shadow: 1024, leaves: 0.6 }];
}

/** Milliseconds a picture may take, so the browser keeps enough of its 16 for the page itself. */
export const GOOD = 11;
/** Slower than this, scrolling feels broken. */
const BEARABLE = 33;
/**
 * A weak card is asked with pictures that wait for each other. While the day plays, the processor and the card work on
 * two pictures at the same time, so the card has more time than that says: so many times the turn of the screen. It is
 * not asked again and again before it may begin. `Pace` sees soon enough what it can do.
 */
export const WEAK = { good: 1.35, bearable: 45, isBrief: true };
/** A processor without a graphics card. Asking it again would only stop the page once more. */
const HOPELESS = 100;

/**
 * Finds the finest level this graphics card draws in time, or -1 when even the quickest takes too long. A picture costs
 * something in any size (`always`, in milliseconds) and more for every pixel, so one small level tells which one can
 * work. Then that one has to prove it. `time` draws a level and answers with the milliseconds for one picture, which may
 * take `good` of them, or at the very most `bearable`.
 */
export async function choose(
  list: Quality[],
  area: number,
  always: number,
  time: (level: Quality) => Promise<number>,
  { good = GOOD, bearable = BEARABLE, isBrief = false } = {},
) {
  // A resting graphics card needs a few pictures to wake up.
  const best = async (level: Quality) => {
    let taken = await time(level);
    const more = isBrief ? 0 : 2;
    for (let i = 0; i < more && taken > good && taken < HOPELESS; i++) taken = Math.min(taken, await time(level));
    return taken;
  };
  const last = list.length - 1;
  const pixels = ({ ratio }: Quality) => ratio ** 2 * area;
  const quickest = await best(list[last]);
  if (quickest > bearable) return -1;
  const each = Math.max(0, quickest - always) / pixels(list[last]);
  let level = list.findIndex((quality) => always + each * pixels(quality) <= good);
  if (level < 0) return last;
  if (isBrief) return level;
  while (level < last && (await best(list[level])) > good) level++;
  return level;
}

/** Time between two pictures of most screens. */
export const BEAT = 1000 / 60;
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
/** Pictures in time before a finer level is tried: about ten seconds of scrolling. */
const PATIENCE = 600;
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
 * Watches the pictures while the page moves. Late ones lead to a quicker level, a long time without them back to a finer
 * one. Whatever does not help is taken back, and what has failed is tried less and less often, so nothing flickers.
 *
 * For a weak card smooth movement comes first. It gives up pixels, and only when even the quickest level cannot hold the
 * turns of the screen, every second one of them: the eye forgives a slow rhythm, but not an uneven one. Soon it tries
 * all of them again.
 */
export class Pace {
  level: number;
  /** So many turns of the screen each picture stays. */
  every: number;
  /** Milliseconds of one turn of the screen. */
  private readonly beat: number;
  private readonly isWeak: boolean;
  /** The first level. A finer one is tried only with a graphics card that tells its own time. */
  private readonly first: number;
  private readonly quickest: number;
  private readonly least: number;
  private beginning = BEGINNING;
  private group: number[] = [];
  /** Shortest work of the graphics card in this group. */
  private work = Infinity;
  private skip = SETTLE;
  private wasSlow = false;
  private inTime = 0;
  /** A finer level is being tried, and how often that has failed. */
  private isTrying = false;
  private failures = 0;
  /** Where the present steps towards quicker levels began, and how late the pictures were there. */
  private began: { level: number; lateness: number } | null = null;
  /** Turns of the screen that the last groups at the quickest level have missed. */
  private missed: number[] = [];
  /** Milliseconds until every turn is tried again, and how often that has failed. */
  private wait = 0;
  private falls = 0;

  constructor(first: number, quickest: number, { beat = BEAT, isWeak = false } = {}) {
    this.first = this.level = first;
    this.quickest = quickest;
    this.beat = beat;
    this.isWeak = isWeak;
    this.least = this.every = Math.ceil(ENOUGH / beat);
  }

  /** Milliseconds from one picture to the next when none is late. */
  get rhythm() {
    return this.every * this.beat;
  }

  /** Milliseconds between two pictures that followed each other, and for the work of the graphics card, if it is known. */
  note(interval: number, work = Infinity) {
    if (this.beginning > 0) {
      this.beginning -= interval;
      return;
    }
    if (this.every > this.least && (this.wait -= interval) <= 0) return this.quicken();
    if (this.skip-- > 0) return;
    this.group.push(Math.min(interval / this.rhythm, 4));
    this.work = Math.min(this.work, work);
    if (this.group.length < GROUP) return;
    const late = this.group.filter((time) => time > 1 + 0.5 / this.every).length;
    const lateness = this.group.reduce((sum, time) => sum + time, 0) / GROUP;
    const isSlow = this.isSlow(late, lateness);
    if (this.isWeak && this.level === this.quickest && !this.holds(lateness)) this.slacken();
    // A slow graphics card is late all the time, a busy device only for a moment.
    else if (isSlow && this.wasSlow) this.slower(lateness);
    else if (!isSlow && late < this.late) this.steady();
    this.wasSlow = isSlow;
    this.group = [];
    this.work = Infinity;
  }

  /**
   * Another chapter: whatever was too much before may be easy now, so a weak card gets all turns of the screen at once.
   * What was easy may be too much, so it begins as carefully as at the start of the day.
   */
  renew() {
    if (!this.isWeak) return;
    this.every = this.least;
    this.falls = 0;
    this.wasSlow = this.isTrying = false;
    this.change(Math.max(this.level, this.first));
  }

  /** So many late pictures of a group are too many. A weak card is the reason more often than anything else. */
  private get late() {
    return this.isWeak ? NOTICED : LATE;
  }

  /** Whether the graphics card is the reason for so many late pictures. */
  private isSlow(late: number, lateness: number) {
    // A card that tells its time speaks for itself.
    if (this.work < Infinity) return late >= NOTICED && this.work > (late < LATE ? this.good : this.good / 2);
    // Every second turn from the start: a phone that saves its battery shows 30 pictures a second, whatever is drawn.
    const isHalf = !this.isWeak && late === GROUP && lateness < 2.2 && !this.began;
    return late >= this.late && !isHalf;
  }

  private get good() {
    return (GOOD * this.rhythm) / BEAT;
  }

  private change(level: number) {
    this.level = level;
    this.group = [];
    this.work = Infinity;
    this.inTime = 0;
    this.skip = SETTLE;
    this.missed = [];
  }

  private get patience() {
    return PATIENCE * 2 ** Math.min(this.failures, 5);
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
    this.change(Math.max(0, this.quickest - 2));
  }

  private quicken() {
    this.every--;
    this.change(this.quickest);
  }

  private slower(lateness: number) {
    if (this.isTrying) this.failures++;
    this.isTrying = false;
    if (this.isWeak) {
      if (this.level < this.quickest) this.change(this.level + 1);
      return;
    }
    this.began ??= { level: this.level, lateness };
    const { began } = this;
    // Three steps without a gain: something else is slow than the painting of pixels.
    if (this.level >= Math.min(this.quickest, began.level + 3) && lateness > began.lateness * 0.93) {
      this.change(began.level);
      this.began = null;
      this.failures += 2;
      this.skip = this.patience;
    } else this.change(Math.min(this.quickest, this.level + 1));
  }

  private steady() {
    this.began = null;
    this.inTime += GROUP;
    if (this.inTime > PATIENCE / 2) this.isTrying = false;
    const isKnown = this.work < Infinity;
    // The rhythm comes first.
    if (this.every > this.least || this.level <= (isKnown || this.isWeak ? 0 : this.first)) return;
    // Who knows the time of the card does not have to guess, only to be careful after a failure.
    if (isKnown && this.work * STEP > this.good * 0.8) return;
    if (this.inTime < (isKnown && !this.failures ? GROUP * 2 : this.patience)) return;
    this.change(this.level - 1);
    this.isTrying = true;
  }
}
