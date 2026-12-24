// The chapters of the page: where they stand, which moment of the day the page shows, and the mark in the navigation.
import { READABLE } from '../../story/readable.ts';
import { heightOf, momentAt, split } from './day.ts';

export type Name = keyof typeof READABLE | 'contact';

const root = document.documentElement;

/** Height of the window while the bars of the browser are shown, and while they are hidden. */
function windowHeights() {
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  document.body.append(probe);
  const [small, large] = ['100svh', '100lvh'].map((height) => {
    probe.style.blockSize = height;
    return probe.offsetHeight;
  });
  probe.remove();
  return { small, large };
}

export class Chapters {
  readonly stage: HTMLElement;
  readonly sections: HTMLElement[];
  readonly names: Name[];
  /** Upper edge of every chapter on the page, and the end of the last one, which is reached with the end of the page. */
  tops: number[] = [];
  windows = { small: 0, large: 0 };
  /** 2.4 is a little before the middle of the third chapter. */
  moment = 0;
  /** True while the page has long chapters with a stage behind them. Otherwise every chapter is a picture with its text. */
  live = false;
  /** After every change of the moment, and after every change of the layout. */
  onmove: (() => void) | null = null;
  onlayout: (() => void) | null = null;
  private readonly links = [...document.querySelectorAll<HTMLElement>('[data-to]')];
  private marked = -1;
  /** How far below the upper edge of the window a chapter begins to be the present one: at the edge of the stage. */
  private line = 0;
  /** Lower edge of the last chapter. What follows on the page hides the stage. */
  private bottom = 0;

  constructor(stage: HTMLElement, sections: HTMLElement[], signal: AbortSignal) {
    this.stage = stage;
    this.sections = sections;
    this.names = sections.map((section) => section.dataset.chapter as Name);
    this.measure();
    this.arrive();
    const boxes = new ResizeObserver(() => this.refit());
    for (const box of [document.body, stage, ...sections.flatMap((section) => [...section.children])])
      boxes.observe(box);
    signal.addEventListener('abort', () => boxes.disconnect());
    // The observer comes later than this, but still before the browser paints.
    addEventListener('resize', () => this.refit(), { signal });
    addEventListener('scroll', () => this.read(), { passive: true, signal });
  }

  /** Height on the page of the line that a chapter has to reach. */
  get y() {
    return scrollY + this.line;
  }

  /** Everything of the stage lies under what follows the chapters. */
  get isOver() {
    return this.y >= this.bottom;
  }

  /** The moment at which the word of a chapter can be read. */
  readable(chapter: number) {
    const name = this.names[chapter];
    return chapter + (name === 'contact' ? 0 : READABLE[name]);
  }

  /** Moves the page to a moment at once. */
  go(moment: number) {
    scrollTo({ top: heightOf(moment, this.tops) - this.line, behavior: 'instant' });
  }

  /** Moves the page to a chapter at once, as a link does. */
  land(chapter: number) {
    this.sections[chapter].scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  /** Finds the chapters again. Tells whether they have moved. */
  measure() {
    this.live = root.dataset.mode === 'live' && this.stage.clientHeight > 0;
    this.line = this.live ? this.stage.offsetTop : innerHeight * 0.4;
    this.windows = windowHeights();
    const boxes = this.sections.map((section) => section.getBoundingClientRect());
    this.bottom = boxes[boxes.length - 1].bottom + scrollY;
    const end = Math.min(this.bottom, root.scrollHeight - this.windows.large + this.line);
    const tops = [...boxes.map(({ top }) => top + scrollY), end];
    const moved = tops.some((top, i) => !(Math.abs(top - this.tops[i]) < 0.5));
    if (moved) {
      this.tops = tops;
      // Every link to a chapter arrives where its word can be read, also from other pages and without a click.
      this.sections.forEach((section, i) => {
        const inside = this.live ? tops[i] - heightOf(this.readable(i), tops) : 0;
        section.style.scrollMarginBlockStart = inside ? `${inside}px` : '';
      });
      // Long chapters have a fixed height, so only this script moves the page: nothing to soften, nothing to correct.
      root.style.scrollBehavior = this.live ? 'auto' : '';
      root.style.overflowAnchor = this.live ? 'none' : '';
    }
    this.read();
    return moved;
  }

  /** After a change of the window the page shows what it showed before. */
  private refit() {
    const { live, moment } = this;
    const moved = this.measure();
    if (this.live !== live) this.land(split(moment, this.names.length).chapter);
    else if (live && moved) this.go(moment);
    this.read();
    this.onlayout?.();
  }

  /** The browser went to the chapter in the address before this script told it how far. */
  private arrive() {
    const chapter = this.sections.findIndex(({ id }) => id && location.hash === `#${id}`);
    if (this.live && chapter > 0 && Math.abs(this.tops[chapter] - this.y) < 2) this.land(chapter);
  }

  private read() {
    this.moment = momentAt(this.y, this.tops);
    this.mark();
    this.onmove?.();
  }

  /** Shows in the navigation which chapter this is and how far it has come. */
  private mark() {
    const { chapter, t } = split(this.moment, this.names.length);
    for (const link of this.links) {
      const here = link.dataset.to === this.names[chapter];
      if (here) link.style.setProperty('--progress', t.toFixed(3));
      if (chapter === this.marked) continue;
      if (here) link.setAttribute('aria-current', 'true');
      else {
        link.removeAttribute('aria-current');
        link.style.removeProperty('--progress');
      }
    }
    this.marked = chapter;
  }
}
