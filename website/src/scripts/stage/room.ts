// Where the text stands on the stage. Measured after every change of the layout, and never while the page scrolls.
import { SHEET } from '../../story/leaving.ts';
import { LEAVES } from '../../story/opening.ts';
import type { Area } from '../../story/place.ts';
import { clamp } from '../../world/math.ts';
import type { Chapters } from './chapters.ts';
import { atLeast, beside, covers, freeAt, freeOf, toArea, type Box, type Gap, type Texts } from './place.ts';

/** Part of the page, from one height to another, in which a panel hides everything of the stage except `seen`. */
interface Quiet {
  from: number;
  to: number;
  seen: Box;
}

/** How far a quick finger moves the page before the next picture is there, in windows. */
const FLICK = 0.3;
/**
 * The words of the opening go late, and on a tablet the next sheet follows them soon. With less than this part of the
 * chapter in between, the picture opens only as far as there is time for it. Otherwise it would swing up and down.
 */
const CALM = 0.18;

/** The box of a panel while it stands still in a window of this height, seen from the corner of the stage. */
function standing(panel: HTMLElement, stage: DOMRect, height: number): Box {
  const style = getComputedStyle(panel);
  const { left, right } = panel.getBoundingClientRect();
  const from = style.top === 'auto' ? height - parseFloat(style.bottom) - panel.offsetHeight : parseFloat(style.top);
  const top = from - stage.top;
  return { left: left - stage.left, top, right: right - stage.left, bottom: top + panel.offsetHeight };
}

export const panelOf = (section: HTMLElement) => section.querySelector<HTMLElement>(':scope > [data-panel]')!;

/** The colour behind a text. Without one the picture shines through, and only the words take space. */
export const groundOf = (panel: HTMLElement) => getComputedStyle(panel).backgroundColor;
export const isClear = (ground: string) => ground === 'rgba(0, 0, 0, 0)';

function wordsOf(panel: HTMLElement, { left, top }: Box): Box {
  const outer = panel.getBoundingClientRect();
  const words = panel.firstElementChild?.getBoundingClientRect() ?? outer;
  const [x, y] = [left - outer.left, top - outer.top];
  return { left: words.left + x, top: words.top + y, right: words.right + x, bottom: words.bottom + y };
}

export class Room {
  /** Place of the stage in the window, and its size, in pixels of the page. */
  left = 0;
  top = 0;
  width = 1;
  height = 1;
  private readonly chapters: Chapters;
  private readonly control: HTMLElement;
  private texts: Texts = { free: [], open: [-1, -1, 1, 1], turns: [], gaps: [] };
  private quiet: Quiet[] = [];

  constructor(chapters: Chapters, control: HTMLElement) {
    this.chapters = chapters;
    this.control = control;
  }

  measure() {
    const { stage, sections, tops, bottom, windows } = this.chapters;
    const { small, large } = windows;
    const box = stage.getBoundingClientRect();
    const whole: Box = { left: 0, top: 0, right: box.width, bottom: box.height };
    // The control stands at the lower edge while the bars of the browser are shown. No word may be behind it.
    const shown = { ...whole, bottom: standing(this.control, box, small).top };
    const panels = sections.map((section) => section.querySelector<HTMLElement>(':scope > [data-panel]'));

    [this.left, this.top, this.width, this.height] = [box.left, box.top, box.width, box.height];
    const free = panels.map((panel) => {
      if (!panel) return toArea(shown, whole);
      const text = standing(panel, box, small);
      return toArea(atLeast(freeOf(shown, isClear(groundOf(panel)) ? wordsOf(panel, text) : text), shown), whole);
    });
    free.push(free[free.length - 1]);
    // The end of a chapter enters the stage from below at this progress.
    const ends = [...tops.slice(1, -1), bottom];
    const lengths = ends.map((_, i) => Math.max(1, tops[i + 1] - tops[i]));
    const turns = ends.map((end, i) => clamp((end - shown.bottom - tops[i]) / lengths[i], 0, 0.99));

    // The lowest place a panel can have hides the least, so nothing is missing when the bars of the browser slide away.
    const seen = panels.map(
      (panel) => panel && !isClear(groundOf(panel)) && beside(whole, standing(panel, box, large)),
    );
    const isColumn = (part: Box | false | null | undefined) => !!part && part.bottom - part.top > box.height - 2;
    const gaps = turns.map((turn, i): Gap | null => {
      const [own, next] = [seen[i], seen[i + 1]];
      if (own === null || !next || isColumn(own) || isColumn(next)) return null;
      const from = own ? turn - (SHEET * small) / lengths[i] : LEAVES;
      const most = own ? 1 : clamp((turn - from) / CALM);
      return from < turn ? [from, turn + (shown.bottom - next.bottom) / lengths[i], most] : null;
    });
    this.texts = { free, open: toArea(shown, whole), turns, gaps };
    // Columns of the same width follow each other without a gap.
    const goesOn = (i: number) => {
      const [a, b] = [seen[i], seen[i + 1]];
      return a && b && isColumn(a) && covers(a, b) && covers(b, a);
    };
    this.quiet = seen.flatMap((part, i) => {
      if (!part) return [];
      const from = isColumn(part) && !goesOn(i - 1) ? FLICK * large : 0;
      const to = goesOn(i) ? 0 : shown.bottom + (SHEET + FLICK) * large;
      // After the last chapter the end of the page takes the place of its panel.
      return [{ from: tops[i] + from, to: i === seen.length - 1 ? Infinity : tops[i + 1] - to, seen: part }];
    });
  }

  /** The part without text at a moment. */
  freeAt(moment: number): Area {
    return freeAt(this.texts, moment);
  }

  /** The part of the stage that no panel hides at a height of the page, as far as that is certain. */
  seenAt(y: number): Box {
    const quiet = this.quiet.find(({ from, to }) => y >= from && y < to);
    return quiet?.seen ?? { left: 0, top: 0, right: this.width, bottom: this.height };
  }
}
