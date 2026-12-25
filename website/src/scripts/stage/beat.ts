// How long one picture of this screen lasts. Not every screen shows 60 a second.

/** So many turns are looked at, while the scene is loaded. */
const TURNS = 24;
/** No screen has shorter turns, in milliseconds. */
const SHORTEST = 4;

/**
 * Milliseconds of one turn of the screen, from the gaps between some that a busy page has got. Chrome tells when the
 * screen has turned: the page can miss turns, so a gap is one of them or some whole ones, and the shortest is right.
 * Safari tells when the page had its turn: a late one leaves a short gap behind it, and only the middle one is right.
 */
export function turnIn(gaps: number[]) {
  const sorted = [...gaps].sort((a, b) => a - b);
  // Some clocks are not exact, so a single short one means nothing.
  const short = sorted[2];
  // In a long gap the steps of the clock, a tenth of a millisecond, add up to more than that.
  const isWhole = (gap: number) => gap > 10 * short || Math.abs(gap / short - Math.round(gap / short)) < 0.1;
  return short > SHORTEST && sorted.every(isWhole) ? short : sorted[sorted.length >> 1];
}

/** Milliseconds from one turn of the screen to the next. */
export async function beatOf(signal: AbortSignal) {
  const gaps: number[] = [];
  const turn = () => new Promise<number>((done) => requestAnimationFrame(done));
  let last = await turn();
  while (gaps.length < TURNS && !signal.aborted) {
    const now = await turn();
    gaps.push(now - last);
    last = now;
  }
  return turnIn(gaps);
}
