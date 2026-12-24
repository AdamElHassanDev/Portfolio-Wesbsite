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
/** With fewer pixels than this, a still picture looks better. */
const LEAST = 0.6e6;

/** All levels for a screen, from the finest to the quickest, in even steps of about a quarter of the pixels. */
export function levels(width: number, height: number, density: number): Quality[] {
  const area = width * height;
  const most = Math.min(area * Math.min(density, 2) ** 2, MOST);
  const least = Math.min(most, Math.max(Math.min(area, LEAST), most / 6));
  const steps = Math.ceil(Math.log(most / least) / Math.log(4 / 3));
  const list = Array.from({ length: steps + 1 }, (_, i) => ({
    ratio: Math.sqrt((most * (least / most) ** (i / Math.max(1, steps))) / area),
    shadow: i < 2 ? 2048 : 1024,
    leaves: 1,
  }));
  return [...list, { ...list[steps], shadow: 1024, leaves: 0.6 }];
}

/** Milliseconds a picture may take, so the browser keeps enough of its 16 for the page itself. */
const GOOD = 13;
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
/** Pictures in time before a finer level is tried: about ten seconds of scrolling. */
const PATIENCE = 600;

/**
 * Watches the time between pictures while the page moves. Late pictures lead to a quicker level, a long time without
 * them back to a finer one, but never above the first. Whatever does not help is taken back, so nothing flickers.
 */
export class Pace {
  level: number;
  private readonly finest: number;
  private readonly quickest: number;
  private group: number[] = [];
  private skip = SETTLE;
  private inTime = 0;
  private patience = PATIENCE;
  /** A finer level is being tried. */
  private trying = false;
  /** Where the present steps towards quicker levels began, and how late the pictures were there. */
  private began: { level: number; lateness: number } | null = null;

  constructor(finest: number, quickest: number) {
    this.finest = this.level = finest;
    this.quickest = quickest;
  }

  /** Milliseconds between two pictures that followed each other directly. */
  note(interval: number) {
    if (this.skip-- > 0) return;
    this.group.push(Math.min(interval / WANTED, 4));
    if (this.group.length < GROUP) return;
    const lateness = this.group.reduce((sum, x) => sum + x, 0) / GROUP;
    this.group = [];
    if (lateness > 1.3) this.slower(lateness);
    else this.steady();
  }

  private change(level: number) {
    this.level = Math.min(this.quickest, Math.max(this.finest, level));
    this.inTime = 0;
    this.skip = SETTLE;
  }

  private slower(lateness: number) {
    if (this.trying) this.patience = Math.min(this.patience * 2, PATIENCE * 32);
    this.trying = false;
    this.began ??= { level: this.level, lateness };
    // Two steps without a gain: the graphics card is not the reason. A phone that saves its battery does this.
    if (this.level >= Math.min(this.quickest, this.began.level + 2) && lateness > this.began.lateness * 0.93) {
      this.change(this.began.level);
      this.began = null;
      this.skip = this.patience;
    } else this.change(this.level + 1);
  }

  private steady() {
    this.began = null;
    this.inTime += GROUP;
    if (this.inTime > PATIENCE / 2) this.trying = false;
    if (this.level === this.finest || this.inTime < this.patience) return;
    this.change(this.level - 1);
    this.trying = true;
  }
}
