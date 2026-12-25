// How long one picture of this screen lasts. Not every screen shows 60 a second.

/** So many turns are looked at. */
const TURNS = 12;

/** Milliseconds from one turn of the screen to the next. The page may be busy meanwhile: it can miss turns, but never gain any. */
export async function beatOf(signal: AbortSignal) {
  const gaps: number[] = [];
  const turn = () => new Promise<number>((done) => requestAnimationFrame(done));
  let last = await turn();
  while (gaps.length < TURNS && !signal.aborted) {
    const now = await turn();
    gaps.push(now - last);
    last = now;
  }
  // Some clocks are not exact, so a single short one means nothing.
  return gaps.sort((a, b) => a - b)[2];
}
