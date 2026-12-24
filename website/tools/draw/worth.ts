// How much a line says. A sketch has room for a few hundred of them.
import { lengthOf, type Stroke } from './join.ts';
import type { Picture } from './paper.ts';
import type { Sheet } from './view.ts';

/** Whether a tree or bush of this size is drawn. */
export const isWorth = (size: number, least: number) => size * 0.75 > least;

/** Shapes up to this size, in pixels, are drawn completely or not at all. */
const SMALL = 70;

/** Long lines say a lot, a short rest of a long line that is hidden elsewhere says nothing. */
function worth(stroke: Stroke, pixel: number) {
  const long = Math.max(lengthOf(stroke), stroke.whole);
  const alone = long * Math.min(1, long / stroke.size) ** 0.3;
  const says = stroke.size < SMALL * pixel ? Math.max(alone, stroke.size * 0.6) : alone;
  return says * (stroke.weight === 'outline' ? 1.4 : 1) * 2 ** stroke.rank;
}

/** Leaves out whatever says less than `least`. A set counts by its average. */
export function without({ levels, crowns }: Picture, least: number, { pixel }: Sheet): Picture {
  const sets = new Map<string, number[]>();
  for (const s of levels.flat()) if (s.set) sets.set(s.set, [...(sets.get(s.set) ?? []), worth(s, pixel)]);
  const says = (s: Stroke) => {
    const all = (s.set && sets.get(s.set)) || [worth(s, pixel)];
    return all.reduce((sum, w) => sum + w, 0) / all.length;
  };
  const standing = crowns.filter((c) => isWorth(c.size, least));
  // A trunk without its leaves looks like a post.
  const bare = new Set(crowns.filter((c) => !standing.includes(c)).map((c) => c.set));
  return {
    levels: levels.map((strokes) => strokes.filter((s) => says(s) > least && !(s.set && bare.has(s.set)))),
    crowns: standing,
  };
}
