// The chapters of the page: where they stand, which moment of the day the page shows, and the mark in the navigation.
import { SHEET, WORDS } from '../../story/leaving.ts';
import { momentAfter, secondOf } from '../../story/pace.ts';
import { EARLIER, READABLE } from '../../story/readable.ts';
import { heightOf, momentAt, split } from './day.ts';

export type Name = keyof typeof READABLE | 'contact';

const root = document.documentElement;

/** Browsers round the position of a page, and not all of them in the same way. */
const ROUNDING = 1.5;
/** So many pictures later a browser may still tell an old place. */
const LATE = 3;
/** For so many milliseconds after a jump Safari may tell once more that the page is still where it came from. */
const ECHO = 1000;
/** The day needs this way to come to a stop, as a part of the stage, also on a slow device. */
const BRAKE = 0.12;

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

const panelOf = (section: HTMLElement) => section.querySelector<HTMLElement>(':scope > [data-panel]');

export class Chapters {
  readonly stage: HTMLElement;
  readonly sections: HTMLElement[];
  readonly names: Name[];
  /** Upper edge of every chapter on the page, and the end of the day: what follows is about to come into the window. */
  tops: number[] = [];
  /** Lower edge of the last chapter on the page. What follows hides the stage. */
  bottom = 0;
  windows = { small: 0, large: 0 };
  /** 2.4 is a little before the middle of the third chapter. */
  moment = 0;
  /** The chapter whose text covers more of its place than the others do. */
  present = 0;
  /** True while the page has long chapters with a stage behind them. Otherwise every chapter is a picture with its text. */
  live = false;
  /** Called after every change of the moment, and after every change of the layout. */
  readonly onmove = new Set<() => void>();
  readonly onlayout = new Set<() => void>();
  private readonly links = [...document.querySelectorAll<HTMLElement>('[data-to]')];
  private marked = '';
  /** The chapter somebody is on the way to. */
  private aim: number | null = null;
  /** The heights on the page at which the texts have come half of their way, and the end of the day. */
  private arrivals: number[] = [];
  /** The heights on the page at which the texts begin to go. */
  private departures: number[] = [];
  /** How far below the upper edge of the window a chapter begins to be the present one: at the edge of the stage. */
  private line = 0;
  /** The last places where this script has put the page, and the exact moment it meant. Some browsers tell them late. */
  private put: { places: number[]; moment: number } = { places: [], moment: 0 };
  /** Where the page stood before its last jumps, and until when Safari may still tell those places. */
  private left: { places: number[]; until: number } = { places: [], until: 0 };
  /** Width of the page when the chapters were found. */
  private width = 0;
  /** Height of the bar at the top. */
  private bar = 0;
  /**
   * What follows the day has come into the window. Its upper edge is so far below the bar: as a part of the window,
   * and in pixels when it has gone behind the bar. That is less than 0.
   */
  private past: number | null = null;

  constructor(stage: HTMLElement, sections: HTMLElement[]) {
    this.stage = stage;
    this.sections = sections;
    this.names = sections.map((section) => section.dataset.chapter as Name);
    this.locate();
    this.arrive();
    this.read();
    const boxes = new ResizeObserver(() => this.refit());
    for (const box of [document.body, stage, ...sections.flatMap((section) => [...section.children])])
      boxes.observe(box);
    // The observer comes later than this, but still before the browser paints.
    addEventListener('resize', () => this.refit());
    addEventListener('scroll', () => this.read(), { passive: true });
  }

  /** Height on the page of the line that a chapter has to reach. */
  get y() {
    return scrollY + this.line;
  }

  /** The navigation and the control name this chapter. On the way to another one the names already belong to that one. */
  get named() {
    return this.aim ?? this.present;
  }

  set goal(chapter: number | null) {
    this.aim = chapter;
    this.mark();
  }

  /** Everything of the stage lies under what follows the chapters. */
  get isOver() {
    return this.y >= this.bottom;
  }

  /** The page stands where this script has put it. Nobody else has moved it since. */
  get isOwn() {
    const { left, put } = this;
    const isAt = (place: number) => Math.abs(scrollY - place) < ROUNDING;
    return put.places.some(isAt) || (performance.now() < left.until && left.places.some(isAt));
  }

  /** The best moment of a chapter: its word can be read. The last one is best at the end of the day. */
  readable(chapter: number) {
    const name = this.names[chapter];
    return chapter + (name === 'contact' ? 1 : READABLE[name]);
  }

  /** Where the day comes to a chapter while it plays: the word is about to be written. */
  landing(chapter: number) {
    return Math.max(chapter, momentAfter(secondOf(this.readable(chapter)) - EARLIER));
  }

  /** The first chapter whose text reaches below the middle of the window, or -1. Over it the next text may lie already. */
  get middle() {
    return this.sections.findIndex((section) => {
      const { bottom = 0 } = panelOf(section)?.getBoundingClientRect() ?? {};
      return bottom > innerHeight / 2;
    });
  }

  /** What follows the day has come into the window. */
  get isPast() {
    return this.past !== null;
  }

  /** The text is about to go. Whoever stops the day now still sees it standing. The last one stays. */
  get isLeaving() {
    const { chapter } = split(this.moment, this.names.length);
    const way = this.departures[chapter] - this.y;
    return chapter < this.names.length - 1 && way <= this.stage.clientHeight * BRAKE;
  }

  /** Where a link to what follows the day leads, as a height on the page. */
  get after() {
    return this.bottom - this.bar;
  }

  /** Moves the page to a moment at once. */
  go(moment: number) {
    this.move(heightOf(moment, this.tops) - this.line, moment);
  }

  /** Moves the page to a height at once. Below the day the picture shows its end. */
  move(top: number, moment = this.sections.length) {
    if (Math.abs(top - scrollY) > innerHeight / 10) {
      const places = [scrollY, ...this.put.places, ...this.left.places].slice(0, 6 * LATE);
      this.left = { places, until: performance.now() + ECHO };
    }
    scrollTo({ top, behavior: 'instant' });
    // Where it was sent, and where it is: at the end of the page that can be less.
    this.put = { places: [top, scrollY, ...this.put.places.slice(0, 2 * LATE)], moment };
    this.read();
  }

  /** Moves the page to a chapter at once, as a link does. */
  land(chapter: number) {
    this.sections[chapter].scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  /** Finds the chapters again, and the moment that the page shows. */
  measure() {
    this.locate();
    this.read();
  }

  /** Tells whether the chapters have moved. Until the page has followed them, where it stands means nothing. */
  private locate() {
    this.width = root.clientWidth;
    this.live = root.dataset.mode === 'live' && this.stage.clientHeight > 0;
    this.line = this.live ? this.stage.offsetTop : innerHeight * 0.4;
    this.windows = windowHeights();
    this.bar = parseFloat(getComputedStyle(root).scrollPaddingBlockStart) || 0;
    // Not measured from the window: while a browser looks for a quoted sentence, every look moves the page a little.
    const { offsetTop, offsetHeight } = this.sections[this.sections.length - 1];
    this.bottom = offsetTop + offsetHeight;
    const tops = [...this.sections.map((section) => section.offsetTop), this.live ? this.end() : this.bottom];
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
    this.arrivals = tops.map((top, i) => top - (this.live ? this.early(this.sections[i]) : 0));
    this.departures = this.sections.map((section, i) => tops[i + 1] - this.late(section, tops[i + 1] - tops[i]));
    return moved;
  }

  /**
   * So far before its chapter a text covers half of its place. Then the one before it covers less: a column pushes it
   * up, and a sheet has gone. A column stands at the upper edge of the stage, and a sheet near that of the window below.
   */
  private early(section?: HTMLElement) {
    const panel = section && panelOf(section);
    if (!panel) return 0;
    const { top, bottom } = getComputedStyle(panel);
    const half = panel.offsetHeight / 2;
    return top === 'auto' ? Math.max(0, this.windows.small - parseFloat(bottom) - half - this.line) : half;
  }

  /**
   * So far before the end of its chapter a text begins to go: the words of the opening fade, a sheet goes down by itself,
   * and a column is pushed up by the next one.
   */
  private late(section: HTMLElement, length: number) {
    const room = this.stage.clientHeight;
    if (section.dataset.chapter === 'open') return length - WORDS[0] * (length - room);
    const panel = panelOf(section);
    return room + (panel && getComputedStyle(panel).top === 'auto' ? SHEET * this.windows.small : 0);
  }

  /** The last moment at which nothing of what follows has come into the window. */
  private end() {
    const { small, large } = this.windows;
    return Math.min(this.bottom - small, root.scrollHeight - large) + this.line;
  }

  /** After a change of the window the page shows what it showed before. */
  private refit() {
    const { live, moment, past } = this;
    const moved = this.locate();
    // What follows the day has no moments. There the page goes along with the end of the day.
    if (moved && past !== null) {
      const { bar, bottom } = this;
      scrollTo({ top: bottom - bar - past * (past > 0 ? innerHeight - bar : 1), behavior: 'instant' });
    } else if (this.live !== live) this.land(split(moment, this.names.length).chapter);
    else if (live && moved) this.go(moment);
    this.read();
    for (const tell of this.onlayout) tell();
  }

  /** The browser went to the chapter in the address before this script told it how far. */
  private arrive() {
    const chapter = this.sections.findIndex(({ id }) => id && location.hash === `#${id}`);
    if (this.live && chapter > 0 && Math.abs(this.tops[chapter] - this.y) < 2) this.land(chapter);
  }

  private read() {
    // A phone has been turned. Safari moves the page before it tells the new size, and the chapters stand elsewhere now.
    if (root.clientWidth !== this.width) return;
    if (!this.isOwn) this.put.places = this.left.places = [];
    this.moment = this.isOwn ? this.put.moment : momentAt(this.y, this.tops);
    this.present = split(momentAt(this.y, this.arrivals), this.names.length).chapter;
    const below = this.bottom - scrollY - this.bar;
    const isPast = this.y > this.tops[this.names.length] + ROUNDING;
    this.past = isPast ? below / (below > 0 ? innerHeight - this.bar : 1) : null;
    this.mark();
    for (const tell of this.onmove) tell();
  }

  /** Shows in the navigation which chapter this is, and tells styles/change.css what is in the window. */
  private mark() {
    const { isPast, links, named, names, present, sections, stage } = this;
    const now = `${named} ${present} ${isPast}`;
    if (now === this.marked) return;
    this.marked = now;
    for (const link of links)
      if (link.dataset.to === names[named]) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    // What follows the day goes over the stage and over the last text.
    for (const part of [stage, ...sections])
      part.toggleAttribute('data-present', !isPast && (part === stage || part === sections[present]));
  }
}
