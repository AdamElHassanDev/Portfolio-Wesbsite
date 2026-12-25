// How finely the scene can be drawn, and what a short measurement at the start chooses. Then pace.ts watches it.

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
export const STEP = 4 / 3;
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
 * the pixels a card draws in that time, there are finer shadows, all pixels of the screen, and at least two by two for
 * every one of the page.
 * The last level saves on the leaves, which the plain programs choose themselves. These keep their shadow map: a word of
 * the story is a shadow, and a new map stops a weak card for five turns of the screen.
 */
export function levels(width: number, height: number, density: number, plenty = 0, isPlain = false): Quality[] {
  const area = width * height;
  const screen = Math.min(area * Math.min(density, 2) ** 2, MOST);
  const more = Math.min(area * Math.max(density, 2) ** 2, MOST, plenty);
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

/** Pixels of the canvas for one of the page, along one side, when a card has so many `pixels` time for: at most what the screen has. */
export const finest = (width: number, height: number, density: number, pixels: number) =>
  Math.sqrt(Math.min(density ** 2, Math.min(pixels, MOST) / (width * height)));

/**
 * The finest level with no more pixels than these, or the quickest one. `counts` has the pixels of every level. The same
 * number, multiplied in another order, is not quite the same.
 */
export function within(counts: number[], pixels: number) {
  const level = counts.findIndex((count) => count <= pixels * 1.001);
  return level < 0 ? counts.length - 1 : level;
}

/** Milliseconds a picture may take, so the browser keeps enough of its 16 for the page itself. */
export const GOOD = 11;
/** Slower than this, scrolling feels broken. */
const BEARABLE = 33;
/**
 * A weak card is asked only once before it may begin, with its quickest level. While the phone rests, the card runs at
 * half its speed, and later it can do more than it has said. But when somebody has just unlocked the phone, it has shown
 * all it can. So a picture may take no longer than the turn of the screen, and `WeakPace` soon finds what else there is
 * time for.
 */
export const WEAK = { good: 0.95, bearable: 45, isBrief: true };
/** So much of the time for its quickest level goes into the corners, which are the same in any size. */
export const CORNERS = 0.7;
/** A processor without a graphics card. Asking it again would only stop the page once more. */
const HOPELESS = 100;

/**
 * Finds the finest level this graphics card draws in time, or -1 when even the quickest takes too long. A picture costs
 * something in any size (`always`, in milliseconds, when a level has been drawn) and more for every pixel, so one small
 * level tells which one can work. Then that one has to prove it. `time` draws a level and answers with the milliseconds
 * for one picture, which may take `good` of them, or at the very most `bearable`.
 */
export async function choose(
  list: Quality[],
  area: number,
  always: () => number,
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
  const each = Math.max(0, quickest - always()) / pixels(list[last]);
  let level = list.findIndex((quality) => always() + each * pixels(quality) <= good);
  if (level < 0) return last;
  if (isBrief) return level;
  while (level < last && (await best(list[level])) > good) level++;
  return level;
}

/** Time between two pictures of most screens. */
export const BEAT = 1000 / 60;
