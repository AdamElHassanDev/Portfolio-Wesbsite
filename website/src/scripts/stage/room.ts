// Where the text stands on the stage. Measured after every change of the layout, and never while the page scrolls.
import type { Area } from '../../story/place.ts';
import { mix, smooth } from '../../world/math.ts';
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

/** Height of the window while the bars of the browser are shown, and while they are hidden. */
function windowHeights() {
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  document.body.append(probe);
  const heights = ['100svh', '100lvh'].map((height) => {
    probe.style.blockSize = height;
    return probe.offsetHeight;
  });
  probe.remove();
  return heights;
}

/** The box of a panel while it stands still in a window of this height, seen from the corner of the stage. */
function standing(panel: HTMLElement, stage: DOMRect, height: number): Box {
  const style = getComputedStyle(panel);
  const { left, right } = panel.getBoundingClientRect();
  const from = style.top === 'auto' ? height - parseFloat(style.bottom) - panel.offsetHeight : parseFloat(style.top);
  const top = from - stage.top;
  return { left: left - stage.left, top, right: right - stage.left, bottom: top + panel.offsetHeight };
}

/** A panel without a colour lets the picture through. There only the words take space. */
const isClear = (panel: HTMLElement) => getComputedStyle(panel).backgroundColor === 'rgba(0, 0, 0, 0)';

function wordsOf(panel: HTMLElement, { left, top }: Box): Box {
  const outer = panel.getBoundingClientRect();
  const words = panel.firstElementChild?.getBoundingClientRect() ?? outer;
  const [x, y] = [left - outer.left, top - outer.top];
  return { left: words.left + x, top: words.top + y, right: words.right + x, bottom: words.bottom + y };
}

export class Room {
  /** Size of the stage in pixels of the page. */
  width = 1;
  height = 1;
  private readonly chapters: Chapters;
  private free: Area[] = [];
  private turns: number[] = [];
  private quiet: Quiet[] = [];

  constructor(chapters: Chapters) {
    this.chapters = chapters;
  }

  measure() {
    const { stage, sections, tops } = this.chapters;
    const box = stage.getBoundingClientRect();
    const [small, large] = windowHeights();
    const whole: Box = { left: 0, top: 0, right: box.width, bottom: box.height };
    const shown = { ...whole, bottom: box.height - (large - small) };
    const panels = sections.map((section) => section.querySelector<HTMLElement>(':scope > [data-panel]'));

    [this.width, this.height] = [box.width, box.height];
    this.free = panels.map((panel) => {
      if (!panel) return toArea(shown, whole);
      const text = standing(panel, box, small);
      return toArea(atLeast(freeOf(shown, isClear(panel) ? wordsOf(panel, text) : text), shown), whole);
    });
    // The end of a chapter enters the stage from below at this progress.
    this.turns = sections.map((_, i) => Math.max(0, 1 - shown.bottom / Math.max(1, tops[i + 1] - tops[i])));

    // The lowest place a panel can have hides the least, so nothing is missing when the bars of the browser slide away.
    const seen = panels.map((panel) => panel && !isClear(panel) && beside(whole, standing(panel, box, large)));
    const isColumn = (part: Box | null | undefined) => !!part && part.bottom - part.top > box.height - 2;
    // Columns of the same width follow each other without a gap.
    const goesOn = (i: number) => {
      const [a, b] = [seen[i], seen[i + 1]];
      return a && b && isColumn(a) && covers(a, b) && covers(b, a);
    };
    this.quiet = seen.flatMap((part, i) => {
      if (!part) return [];
      const from = isColumn(part) && !goesOn(i - 1) ? FLICK * large : 0;
      // After the last chapter the end of the page takes the place of its panel.
      const to = i === seen.length - 1 || goesOn(i) ? 0 : shown.bottom + (LEAVING + FLICK) * large;
      return [{ from: tops[i] + from, to: tops[i + 1] - to, seen: part }];
    });
  }

  /** The part without text at a moment. While a chapter leaves, it turns into that of the next one. */
  freeAt(moment: number): Area {
    const { chapter, t } = split(moment, this.free.length);
    const next = this.free[Math.min(chapter + 1, this.free.length - 1)];
    const k = smooth(this.turns[chapter], 1, t);
    const [left, bottom, right, top] = this.free[chapter].map((edge, i) => mix(edge, next[i], k));
    return [left, bottom, right, top];
  }

  /** The part of the stage that no panel hides at a height of the page, as far as that is certain. */
  seenAt(y: number): Box {
    const quiet = this.quiet.find(({ from, to }) => y >= from && y < to);
    return quiet?.seen ?? { left: 0, top: 0, right: this.width, bottom: this.height };
  }
}
