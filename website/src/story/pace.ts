// How the day plays by itself: which picture has come after how many seconds.
import { track } from './track.ts';

/**
 * For every chapter its progress, and the seconds since it began. Between the points the way is smooth. At its two ends
 * a chapter keeps the speed of its outer two points, so a camera that is planned in seconds passes the border without
 * a jolt. Only the last picture of the day comes to rest.
 */
export const PACE = {
  open: [
    [0, 0],
    [1, 5.5],
  ],
  solar: [
    [0, 0],
    [0.36, 4.6],
    [0.58, 7],
    [1, 14],
  ],
  electrical: [
    [0, 0],
    [0.38, 5.4],
    [0.6, 8.4],
    [1, 16],
  ],
  networks: [
    [0, 0],
    [1, 12.5],
  ],
  software: [
    [0, 0],
    [0.24, 5.4],
    [0.42, 7.8],
    [0.84, 11.2],
    [1, 12.6],
  ],
  contact: [
    [0, 0],
    [1, 5],
  ],
} satisfies Record<string, [progress: number, second: number][]>;

const chapters = Object.values(PACE).map((points, i, all) => ({
  length: points[points.length - 1][1],
  progress: track(
    points.map(([progress, second]) => [second, progress]),
    { start: true, end: i < all.length - 1 },
  ),
}));

/** Seconds of every chapter, and of the whole day. */
export const LENGTHS = chapters.map(({ length }) => length);
export const LENGTH = LENGTHS.reduce((sum, length) => sum + length, 0);

/** The moment of the day after so many seconds: 2.5 is the middle of the third chapter. */
export function momentAfter(second: number) {
  let [chapter, rest] = [0, Math.min(LENGTH, Math.max(0, second))];
  while (chapter < chapters.length - 1 && rest >= chapters[chapter].length) rest -= chapters[chapter++].length;
  return chapter + chapters[chapter].progress(rest);
}

/** And back: the second at which a moment comes. */
export function secondOf(moment: number) {
  let [early, late] = [0, LENGTH];
  while (late - early > 1e-7) {
    const middle = (early + late) / 2;
    if (momentAfter(middle) < moment) early = middle;
    else late = middle;
  }
  return late;
}
