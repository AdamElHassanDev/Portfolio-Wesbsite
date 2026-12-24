// How much a line says. A sketch has room for a few hundred of them.
import { SMALL, lengthOf, type Stroke } from './join.ts';
import type { Picture } from './paper.ts';
import type { Sheet } from './view.ts';

/** Whether a tree or bush of this size is drawn. */
const isWorth = (size: number, least: number) => size > least;

/** Long lines say a lot, a short rest of a long line that is hidden elsewhere says nothing. */
function worth(stroke: Stroke, pixel: number) {
  const long = Math.max(lengthOf(stroke), stroke.whole);
  const alone = long * Math.min(1, long / stroke.size) ** 0.3;
  const says = stroke.size < SMALL * pixel ? Math.max(alone, stroke.size * 0.6) : alone;
  return says * (stroke.weight === 'outline' ? 1.4 : 1) * 2 ** stroke.rank;
}

/** Less of a trunk than this, in pixels, is only a mark below the leaves. */
const STUMP = 12;

/** So long are all lines of a thing together, in relation to its size, when nothing hides it. */
const COMPLETE = 3;

/** Leaves out whatever says less than `least`. What belongs together is judged together: a set, or a small shape. */
export function without({ levels, crowns }: Picture, least: number, { pixel }: Sheet): Picture {
  const family = (s: Stroke) => s.set ?? (s.size < SMALL * pixel ? s.solids[0] : undefined) ?? s;
  const families = new Map<ReturnType<typeof family>, Stroke[]>();
  for (const s of levels.flat()) families.set(family(s), [...(families.get(family(s)) ?? []), s]);
  /** The average of its lines, and less if one sees only a small part of it. */
  const judged = ([key, all]: [ReturnType<typeof family>, Stroke[]]) => {
    const average = all.reduce((sum, s) => sum + worth(s, pixel), 0) / all.length;
    const seen = all.reduce((sum, s) => sum + lengthOf(s), 0) / Math.max(...all.map((s) => s.size));
    return [key, typeof key === 'string' ? average * Math.min(1, seen / COMPLETE) : average] as const;
  };
  const value = new Map([...families].map(judged));
  const says = (s: Stroke) => value.get(family(s))!;
  // A trunk stands and falls with its leaves.
  const trees = new Map(crowns.flatMap(({ set, size }) => (set ? [[set, size] as const] : [])));
  const stays = (s: Stroke) => {
    const tree = trees.get(s.set ?? '');
    return isWorth(tree ?? says(s), least) && (!tree || lengthOf(s) > STUMP * pixel);
  };
  return {
    levels: levels.map((strokes) => strokes.filter(stays)),
    crowns: crowns.filter((c) => isWorth(c.size, least)),
  };
}
