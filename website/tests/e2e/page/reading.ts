// Everything that is written must be readable at some point on the way down the page. What is held in place while the
// page moves behind it must be readable as a whole.
import type { Eyes, Line } from './eyes.ts';

/** Runs inside the page, so it uses nothing from outside. */
export function startReading(eyes: Eyes) {
  /** Every line met so far, by the element it stands in. False until it could be read. */
  const met = new Map<Element, Map<number, { line: Line; read: boolean; why: string }>>();
  /** Everything that is held in place, and whether all of its lines could be read at the same moment. */
  const held = new Map<Element, boolean>();

  const crossing = (a: Line, b: Line) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;

  /** Text belongs into its own block and onto the coloured surface around it. Returns the one it sticks out of. */
  function leaves(line: Line) {
    let block = false;
    // The colour of the page itself has no edges.
    for (let part = line.element; part !== document.body && part.parentElement; part = part.parentElement) {
      const { display, overflowX, overflowY } = getComputedStyle(part);
      if (/auto|scroll/.test(overflowX + overflowY)) return undefined;
      const surface = eyes.paints(part);
      if ((surface || (!block && display !== 'inline')) && !eyes.inside(line, part.getBoundingClientRect(), 2))
        return part;
      if (surface) return undefined;
      block ||= display !== 'inline';
    }
    return undefined;
  }

  /** What holds a line in place. A list that moves sideways never shows everything at once. */
  function holder({ element }: Line) {
    for (let part: Element | null = element; part; part = part.parentElement) {
      const { position, overflowX } = getComputedStyle(part);
      if (/auto|scroll/.test(overflowX)) return undefined;
      if (/sticky|fixed/.test(position)) return part;
    }
    return undefined;
  }

  /** Looks at the screen once. Returns what is wrong with the lines that can be read now. */
  const look = () =>
    eyes.openly(() => {
      const faults: string[] = [];
      const numbers = new Map<Element, number>();
      const readable: Line[] = [];
      const whole = new Map<Element, boolean>();
      for (const line of eyes.lines()) {
        const number = numbers.get(line.element) ?? 0;
        numbers.set(line.element, number + 1);
        if (!met.has(line.element)) met.set(line.element, new Map());
        const known = met.get(line.element)!;
        const box = eyes.onScreen(line) && leaves(line);
        if (box) faults.push(`"${line.text}" sticks out of ${eyes.describe(box)}`);
        const why = box ? '' : (eyes.obstacle(line) ?? '');
        if (!why || !known.get(number)?.read) known.set(number, { line, read: !why, why });
        const part = holder(line);
        if (part) whole.set(part, (whole.get(part) ?? true) && !why);
        // Fading words still must not lie on others.
        if (box || (why && why !== eyes.FADING)) continue;
        const other = readable.find((before) => crossing(before, line));
        if (other) faults.push(`"${line.text}" lies on "${other.text}"`);
        readable.push(line);
      }
      for (const [part, isWhole] of whole) held.set(part, held.get(part) || isWhole);
      return faults;
    });

  const unread = () =>
    [...met.values()]
      .flatMap((known) => [...known.values()])
      .filter(({ line, read }) => !read && line.element.isConnected && eyes.shown(line.element));

  /** Brings one unread line to the middle of the screen. False when there is none. */
  function bring(number: number) {
    const one = unread()[number];
    if (one) eyes.bring(one.line.element);
    return !!one;
  }

  const missed = () => [
    ...unread().map(({ line, why }) => `"${line.text}" cannot be read: ${why}`),
    ...[...held]
      .filter(([part, wasWhole]) => !wasWhole && part.isConnected)
      .map(([part]) => `${eyes.describe(part)} is held in place, but never shows all of its text at once`),
  ];

  return { look, bring, missed };
}
