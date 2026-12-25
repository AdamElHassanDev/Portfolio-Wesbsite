// Where the text stands on the stage. Measured after every change of the layout, and never while the page scrolls.
import { LEAVES } from '../../story/opening.ts';
import type { Area } from '../../story/place.ts';
import { clamp, mix, smooth } from '../../world/math.ts';
import type { Chapters } from './chapters.ts';
import { split } from './day.ts';
import { atLeast, beside, covers, freeOf, toArea, type Box } from './place.ts';

/** Part of the page, from one height to another, in which a panel hides everything of the stage except `seen`. */
interface Quiet {
  from: number;
  to: number;
  seen: Box;
}

/** How far a quick finger moves the page before the next picture is there, in windows. */
const FLICK = 0.3;
/** A sheet starts to go down so many windows before the end of its chapter: `animation-range` in story.css. */
const LEAVING = 0.36;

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
  /** For every chapter, and for the end of the day. */
  private free: Area[] = [];
  private turns: number[] = [];
  /** The stage above the control. Before a sheet comes, all of it is picture. */
  private open: Area = [-1, -1, 1, 1];
  /** Where a text goes and a sheet comes: progress of the chapter when it begins to go, and when the next one stands. */
  private gaps: ([from: number, to: number] | null)[] = [];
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
    this.free = panels.map((panel) => {
      if (!panel) return toArea(shown, whole);
      const text = standing(panel, box, small);
      return toArea(atLeast(freeOf(shown, isClear(groundOf(panel)) ? wordsOf(panel, text) : text), shown), whole);
    });
    this.free.push(this.free[this.free.length - 1]);
    this.open = toArea(shown, whole);
    // The end of a chapter enters the stage from below at this progress.
    const ends = [...tops.slice(1, -1), bottom];
    const lengths = ends.map((_, i) => Math.max(1, tops[i + 1] - tops[i]));
    this.turns = ends.map((end, i) => clamp((end - shown.bottom - tops[i]) / lengths[i], 0, 0.99));

    // The lowest place a panel can have hides the least, so nothing is missing when the bars of the browser slide away.
    const seen = panels.map(
      (panel) => panel && !isClear(groundOf(panel)) && beside(whole, standing(panel, box, large)),
    );
    const isColumn = (part: Box | false | null | undefined) => !!part && part.bottom - part.top > box.height - 2;
    this.gaps = this.turns.map((turn, i) => {
      const [own, next] = [seen[i], seen[i + 1]];
      if (own === null || !next || isColumn(own) || isColumn(next)) return null;
      const from = own ? turn - (LEAVING * small) / lengths[i] : LEAVES;
      return from < turn ? [from, turn + (shown.bottom - next.bottom) / lengths[i]] : null;
    });
    // Columns of the same width follow each other without a gap.
    const goesOn = (i: number) => {
      const [a, b] = [seen[i], seen[i + 1]];
      return a && b && isColumn(a) && covers(a, b) && covers(b, a);
    };
    this.quiet = seen.flatMap((part, i) => {
      if (!part) return [];
      const from = isColumn(part) && !goesOn(i - 1) ? FLICK * large : 0;
      const to = goesOn(i) ? 0 : shown.bottom + (LEAVING + FLICK) * large;
      // After the last chapter the end of the page takes the place of its panel.
      return [{ from: tops[i] + from, to: i === seen.length - 1 ? Infinity : tops[i + 1] - to, seen: part }];
    });
  }

  /**
   * The part without text at a moment. While a chapter leaves, it turns into that of the next one. When a text has gone
   * and the next sheet is still to come, it is the whole stage.
   */
  freeAt(moment: number): Area {
    const { chapter, t } = split(moment, this.turns.length);
    const [turn, next, gap] = [this.turns[chapter], this.free[chapter + 1], this.gaps[chapter]];
    const k = smooth(turn, 1, t);
    const open = gap ? smooth(gap[0], turn, t) * (1 - smooth(turn, gap[1], t)) : 0;
    const [left, bottom, right, top] = this.free[chapter].map((edge, i) =>
      mix(mix(edge, next[i], k), this.open[i], open),
    );
    return [left, bottom, right, top];
  }

  /** The part of the stage that no panel hides at a height of the page, as far as that is certain. */
  seenAt(y: number): Box {
    const quiet = this.quiet.find(({ from, to }) => y >= from && y < to);
    return quiet?.seen ?? { left: 0, top: 0, right: this.width, bottom: this.height };
  }
}
