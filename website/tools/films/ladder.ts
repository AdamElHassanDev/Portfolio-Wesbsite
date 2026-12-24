// The sizes a film is made in, smallest first.

export interface Size {
  width: number;
  height: number;
  /** How much x264 may simplify. It decides in calm films, where the limit is far away: too much, and dark walls get stains. */
  crf: number;
  /** Never more than this many kilobits a second. */
  limit: number;
}

/** 240, 360, 540, 720 and 1080 lines of a wide film. An upright one gets as many dots, so it needs the same line. */
const STEPS = [
  // Plays on 25 kB a second.
  { dots: 426 * 240, crf: 26, limit: 170 },
  { dots: 640 * 360, crf: 25, limit: 400 },
  { dots: 960 * 540, crf: 23, limit: 850 },
  { dots: 1280 * 720, crf: 21, limit: 1700 },
  { dots: 1920 * 1080, crf: 20, limit: 3400 },
];

/** H.264 stores colours for blocks of two by two dots. */
const even = (length: number) => 2 * Math.round(length / 2);

/** Every step up to the size of the film itself. A film is never enlarged. */
export function ladder(width: number, height: number) {
  const own = width * height;
  return STEPS.filter((_, i) => i === 0 || STEPS[i - 1].dots < own).map(({ dots, crf, limit }): Size => {
    const across = even(width * Math.min(1, Math.sqrt(dots / own)));
    return {
      ...{ width: across, height: even((across * height) / width), crf },
      limit: Math.round(limit * Math.min(1, own / dots)),
    };
  });
}
