// Fills every window with whole pictures. Tall works stand side by side, wide ones lie above each other, and each group
// of neighbours is as wide and as high as the window. So a laptop shows a film from a phone beside a photo from the air,
// and a phone shows two wide photos at once, each of them whole. Nothing here knows the page, so tests can ask for any
// window.

/** A part of the window, in shares of its width and height. `x` counts from where the reading begins. */
export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Neighbours that fill the window together, from the first to the last of them, with a place for each. */
export interface Group {
  first: number;
  places: Place[];
}

/** More pictures than this in one window would all be small. */
const MOST = 4;
/** What one more picture in the same window costs. A tenth of the pictures cut off costs 1. */
const COMPANY = 0.5;
/** Nobody enjoys a picture that has less than this share of the window. */
const SMALL = 0.3;
/** Up to this shape a window is a phone or a tablet that somebody holds upright. */
const UPRIGHT = 1.4;

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

/**
 * How the pictures share a row or a column. In a row that is too long for the window all of them lose a little at their
 * sides. Words would lose their beginning there, so works with words keep their whole width, and the others give way.
 */
function divide(lengths: number[], window: number, words: boolean[], isRow: boolean) {
  const whole = sum(lengths);
  const others = sum(lengths.filter((_, i) => !words[i]));
  const rest = 1 - (whole - others) / window;
  if (!isRow || whole <= window || !others || rest <= 0) return lengths.map((length) => length / whole);
  return lengths.map((length, i) => (words[i] ? length / window : (rest * length) / others));
}

/**
 * The best way to put works together in a window, and what it costs.
 * @param shapes for every work its shapes, as width divided by height. Of several the most fitting is taken.
 * @param window the shape of the window
 * @param words which of the works have words to read
 */
function arrange(shapes: number[][], window: number, words: boolean[]) {
  let best = { cost: Infinity, places: [] as Place[] };
  const choices = shapes.reduce<number[][]>(
    (all, own) => all.flatMap((chosen) => own.map((shape) => [...chosen, shape])),
    [[]],
  );
  for (const chosen of choices)
    for (const isRow of shapes.length > 1 ? [true, false] : [true]) {
      // In a row all have the same height, so each is as wide as its shape says. In a column it is the other way round.
      const lengths = isRow ? chosen : chosen.map((shape) => 1 / shape);
      const shares = divide(lengths, window, words, isRow);
      const lost = shares.map((share, i) => {
        const place = isRow ? window * share : window / share;
        return 1 - Math.min(chosen[i] / place, place / chosen[i]);
      });
      const cost =
        sum(lost.map((part) => (10 * part) ** 2)) +
        COMPANY * (shapes.length - 1) +
        sum(shares.map((share) => 10 * Math.max(0, SMALL - share)));
      if (cost >= best.cost) continue;
      let start = 0;
      const places = shares.map((share) => {
        const place = isRow ? { x: start, y: 0, width: share, height: 1 } : { x: 0, y: start, width: 1, height: share };
        start += share;
        return place;
      });
      best = { cost, places };
    }
  return best;
}

/**
 * Puts all works into windows, in their order.
 * @param words which of them have words to read. In an upright window these are only large enough in its whole width.
 */
export function compose(shapes: number[][], window: number, words: boolean[] = []): Group[] {
  /** For the first works, one more each time: the cheapest way and its groups. */
  const ways: { cost: number; groups: Group[] }[] = [{ cost: 0, groups: [] }];
  for (let end = 1; end <= shapes.length; end++) {
    let best = { cost: Infinity, groups: [] as Group[] };
    for (let first = Math.max(0, end - MOST); first < end; first++) {
      const own = words.slice(first, end);
      if (window < UPRIGHT && end - first > 1 && own.some(Boolean)) continue;
      const { cost, places } = arrange(shapes.slice(first, end), window, own);
      const whole = ways[first].cost + cost;
      if (whole < best.cost) best = { cost: whole, groups: [...ways[first].groups, { first, places }] };
    }
    ways.push(best);
  }
  return ways[shapes.length].groups;
}
