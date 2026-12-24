// The whole page follows one number: 0 at the top, 1 where the second chapter begins, 2.5 in the middle of the third.
import { clamp, mix } from '../../world/math.ts';

/** Browsers round the position of a page. A chapter that is a fraction of a pixel away has begun. */
const ROUNDING = 1;

/** From a height on the page to the number. `tops` holds the upper edge of every chapter and the end of the last one. */
export function momentAt(y: number, tops: number[]) {
  let i = 0;
  while (i < tops.length - 2 && y >= tops[i + 1] - ROUNDING) i++;
  return i + clamp((y - tops[i]) / Math.max(1, tops[i + 1] - tops[i]));
}

/** And back: the height on the page where a moment happens. */
export function heightOf(moment: number, tops: number[]) {
  const { chapter, t } = split(moment, tops.length - 1);
  return mix(tops[chapter], tops[chapter + 1], t);
}

/** The chapter and the progress in it. The very end belongs to the last chapter. */
export function split(moment: number, chapters: number) {
  const chapter = clamp(Math.floor(moment), 0, chapters - 1);
  return { chapter, t: clamp(moment - chapter) };
}

/** Seconds in which most of a step of the mouse wheel is smoothed away. */
const SOFT = 0.08;
/** Less than a pixel. */
const REST = 2e-4;

/** Follows the page softly, equally fast at 30 and at 120 pictures a second, and ends exactly on the goal. */
export function follow(shown: number, goal: number, seconds: number) {
  const next = goal + (shown - goal) * Math.exp(-seconds / SOFT);
  return Math.abs(goal - next) < REST ? goal : next;
}

/** Further than a chapter there is nothing to follow: the picture fades out and comes back at the new place. */
export const isJump = (shown: number, goal: number) => Math.abs(goal - shown) > 1;

/** A short way is travelled, so the day passes by. A long one is a jump. */
export const isNear = (from: number, to: number) => Math.abs(to - from) < 1.7;

/** How long the way from one chapter to the next takes, in seconds. */
export const travelTime = (from: number, to: number) => 0.7 + 0.9 * Math.abs(to - from);

/** Where a journey is after a share of its time: it starts and ends softly. */
export function travel(from: number, to: number, share: number) {
  const k = clamp(share);
  return mix(from, to, k * k * k * (k * (k * 6 - 15) + 10));
}
