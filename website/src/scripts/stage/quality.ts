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
/** Smaller windows than this, in pixels of the page, are phones. The fine shadow map would show nothing more there. */
export const PHONE = 0.45e6;
/** With less than half as many pixels again, nobody sees that there are more than the screen has. */
const WORTH = 1.5;

/** Milliseconds for a picture that is drawn finer than the screen. Nobody may ever feel it. */
export const PLENTY = 5;

/**
 * All levels for a screen, from the finest to the quickest, in even steps of about a quarter of the pixels. With `plenty`,
 * the pixels a card draws in that time, there are finer shadows and up to two by two pixels for every one of the page.
 */
export function levels(width: number, height: number, density: number, plenty = 0): Quality[] {
  const area = width * height;
  const screen = Math.min(area * Math.min(density, 2) ** 2, MOST);
  const more = Math.min(area * 4, MOST, plenty);
  const most = more > screen * WORTH ? more : screen;
  const least = Math.min(most, Math.max(Math.min(area, LEAST), most / 6));
  const steps = Math.ceil(Math.log(most / least) / Math.log(STEP));
  const list = Array.from({ length: steps + 1 }, (_, i) => {
    const pixels = most * (least / most) ** (i / Math.max(1, steps));
    const shadow = area < PHONE ? 1024 : plenty >= screen && pixels >= screen ? 4096 : 2048;
    return { ratio: Math.sqrt(pixels / area), shadow, leaves: 1 };
  });
  return [...list, { ...list[steps], shadow: 1024, leaves: 0.6 }];
}

/** Milliseconds a picture may take, so the browser keeps enough of its 16 for the page itself. */
const GOOD = 11;
/** Slower than this, scrolling feels broken. */
const BEARABLE = 33;
/** A processor without a graphics card. Asking it again would only stop the page once more. */
const HOPELESS = 100;

/**
 * Finds the finest level this graphics card draws in time, or -1 when even the quickest takes too long. A picture costs
 * something in any size (`always`, in milliseconds) and more for every pixel, so one small level tells which one can
 * work. Then that one has to prove it. `time` draws a level and answers with the milliseconds for one picture.
 */
export async function choose(list: Quality[], area: number, always: number, time: (level: Quality) => Promise<number>) {
  // A resting graphics card needs a few pictures to wake up.
  const best = async (level: Quality) => {
    let taken = await time(level);
    for (let i = 0; i < 2 && taken > GOOD && taken < HOPELESS; i++) taken = Math.min(taken, await time(level));
    return taken;
  };
  const last = list.length - 1;
  const pixels = ({ ratio }: Quality) => ratio ** 2 * area;
  const quickest = await best(list[last]);
  if (quickest > BEARABLE) return -1;
  const each = Math.max(0, quickest - always) / pixels(list[last]);
  let level = list.findIndex((quality) => always + each * pixels(quality) <= GOOD);
  if (level < 0) return last;
  while (level < last && (await best(list[level])) > GOOD) level++;
  return level;
}

/** Time between two pictures at 60 a second. */
const WANTED = 1000 / 60;
/** So many pictures are judged together, and so many are left out after every change. */
const GROUP = 24;
const SETTLE = 4;
/** So many pictures of a group have missed their turn on the screen: more than a hiccup, and enough to feel it. */
const LATE = 8;
const NOTICED = 3;
/** Pictures in time before a finer level is tried: about ten seconds of scrolling. */
const PATIENCE = 600;

/**
 * Watches the pictures while the page moves. Late ones lead to a quicker level, a long time without them back to a finer
 * one. Whatever does not help is taken back, and what has failed is tried less and less often, so nothing flickers.
 */
export class Pace {
  level: number;
  /** The first level. A finer one is tried only with a graphics card that tells its own time. */
  private readonly first: number;
  private readonly quickest: number;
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

  constructor(first: number, quickest: number) {
    this.first = this.level = first;
    this.quickest = quickest;
  }

  /** Milliseconds between two pictures that followed each other, and for the work of the graphics card, if it is known. */
  note(interval: number, work = Infinity) {
    if (this.skip-- > 0) return;
    this.group.push(Math.min(interval / WANTED, 4));
    this.work = Math.min(this.work, work);
    if (this.group.length < GROUP) return;
    const late = this.group.filter((time) => time > 1.5).length;
    const lateness = this.group.reduce((sum, time) => sum + time, 0) / GROUP;
    const isSlow = this.isSlow(late, lateness);
    // A slow graphics card is late all the time, a busy device only for a moment.
    if (isSlow && this.wasSlow) this.slower(lateness);
    else if (!isSlow && late < LATE) this.steady();
    this.wasSlow = isSlow;
    this.group = [];
    this.work = Infinity;
  }

  /** Whether the graphics card is the reason for so many late pictures. */
  private isSlow(late: number, lateness: number) {
    // A card that tells its time speaks for itself.
    if (this.work < Infinity) return late >= NOTICED && this.work > (late < LATE ? GOOD : GOOD / 2);
    // Every second turn from the start: a phone that saves its battery shows 30 pictures a second, whatever is drawn.
    const isHalf = late === GROUP && lateness < 2.2 && !this.began;
    return late >= LATE && !isHalf;
  }

  private change(level: number) {
    this.level = level;
    this.inTime = 0;
    this.skip = SETTLE;
  }

  private get patience() {
    return PATIENCE * 2 ** Math.min(this.failures, 5);
  }

  private slower(lateness: number) {
    if (this.isTrying) this.failures++;
    this.isTrying = false;
    this.began ??= { level: this.level, lateness };
    // Three steps without a gain: something else is slow.
    if (this.level >= Math.min(this.quickest, this.began.level + 3) && lateness > this.began.lateness * 0.93) {
      this.change(this.began.level);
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
    if (this.level <= (isKnown ? 0 : this.first)) return;
    // Who knows the time of the card does not have to guess, only to be careful after a failure.
    if (isKnown && this.work * STEP > GOOD * 0.8) return;
    if (this.inTime < (isKnown && !this.failures ? GROUP * 2 : this.patience)) return;
    this.change(this.level - 1);
    this.isTrying = true;
  }
}
