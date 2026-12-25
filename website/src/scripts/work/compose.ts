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

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

/**
 * The best way to put works together in a window, and what it costs.
 * @param shapes for every work its shapes, as width divided by height. Of several the most fitting is taken.
 * @param window the shape of the window
 */
function arrange(shapes: number[][], window: number) {
  let best = { cost: Infinity, places: [] as Place[] };
  const choices = shapes.reduce<number[][]>(
    (all, own) => all.flatMap((chosen) => own.map((shape) => [...chosen, shape])),
    [[]],
  );
  for (const chosen of choices)
    for (const isRow of shapes.length > 1 ? [true, false] : [true]) {
      // In a row all have the same height, so each is as wide as its shape says. In a column it is the other way round.
      const lengths = isRow ? chosen : chosen.map((shape) => 1 / shape);
      const total = sum(lengths);
      const shape = isRow ? total : 1 / total;
      const lost = 1 - Math.min(shape / window, window / shape);
      const shares = lengths.map((length) => length / total);
      const cost =
        shapes.length * (10 * lost) ** 2 +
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

/** Puts all works into windows, in their order. */
export function compose(shapes: number[][], window: number): Group[] {
  /** For the first works, one more each time: the cheapest way and its groups. */
  const ways: { cost: number; groups: Group[] }[] = [{ cost: 0, groups: [] }];
  for (let end = 1; end <= shapes.length; end++) {
    let best = { cost: Infinity, groups: [] as Group[] };
    for (let first = Math.max(0, end - MOST); first < end; first++) {
      const { cost, places } = arrange(shapes.slice(first, end), window);
      const whole = ways[first].cost + cost;
      if (whole < best.cost) best = { cost: whole, groups: [...ways[first].groups, { first, places }] };
    }
    ways.push(best);
  }
  return ways[shapes.length].groups;
}
