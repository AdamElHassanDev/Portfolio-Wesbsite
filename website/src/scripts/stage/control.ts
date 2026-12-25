// The control of the day: Back, Pause or Play, Next, and the line with its handle.
import { LENGTHS, momentAfter, secondOf } from '../../story/pace.ts';
import type { Chapters } from './chapters.ts';
import { Line } from './line.ts';

export type State = 'playing' | 'paused' | 'ended';

/** When the day leaves something out, the handle goes its way for so many milliseconds: about as long as the camera flies. */
const FLIGHT = 1200;

const root = document.documentElement;

/** A pause lasts while somebody walks through the site, also in the other languages: boot.js reads it on every page. */
function remember(isPaused: boolean) {
  try {
    if (isPaused) sessionStorage.setItem('play', 'paused');
    else sessionStorage.removeItem('play');
  } catch {
    // Without storage it lasts until the next page.
  }
}

export class Control {
  readonly element: HTMLElement;
  readonly line: Line;
  /** Called when somebody has pressed Pause or Play. */
  onpress: (() => void) | null = null;
  /** Called when the day begins to play or stops, for whatever reason. */
  onstate: (() => void) | null = null;
  private readonly chapters: Chapters;
  private readonly back: HTMLAnchorElement;
  private readonly next: HTMLAnchorElement;
  private readonly button: HTMLElement;
  private readonly status: HTMLElement;
  private readonly words: HTMLElement[];
  /** The page after the day: the photos. */
  private readonly after: string;
  private named = -1;

  constructor(element: HTMLElement, chapters: Chapters, signal: AbortSignal) {
    const find = <T extends HTMLElement>(hook: string) => element.querySelector<T>(`[data-${hook}]`)!;
    this.element = element;
    this.chapters = chapters;
    this.back = find('back');
    this.next = find('ahead');
    this.button = find('move');
    this.status = find('status');
    this.words = [...element.querySelectorAll<HTMLElement>('[data-from]')];
    this.after = chapters.sections[chapters.sections.length - 1].nextElementSibling?.id ?? '';
    this.line = new Line(find('line'), { lengths: LENGTHS, jump: FLIGHT }, signal);
    this.line.onpull = (second) => chapters.go(momentAfter(second));
    // A pause from an earlier visit is over.
    remember(this.isPaused);
    if (this.isPaused) this.show(false);
    // Until here nobody has seen the buttons, because nothing would have happened.
    element.dataset.works = '';
    this.button.addEventListener('click', () => this.toggle(), { signal });
    // "Back" of the browser may show this page as it was left, but the visitor has pressed Pause or Play since then.
    const remind = ({ persisted }: PageTransitionEvent) => persisted && this.recall();
    window.addEventListener('pageshow', remind, { signal });
    const update = () => this.update();
    chapters.onmove.add(update);
    signal.addEventListener('abort', () => chapters.onmove.delete(update));
    this.update();
  }

  /** What the day does. Nobody knows until the scene is there. */
  get state() {
    return root.dataset.play as State | undefined;
  }

  set state(state: State | undefined) {
    if (state) root.dataset.play = state;
    else delete root.dataset.play;
    this.onstate?.();
    this.show(state !== 'paused' && state !== 'ended');
  }

  get isPaused() {
    return this.state === 'paused';
  }

  /** The chapter somebody is on the way to. */
  set goal(chapter: number | null) {
    this.chapters.goal = chapter;
    this.update();
  }

  /** The button always says what somebody sees: while the day goes on it offers Pause, and otherwise Play. */
  show(isGoing: boolean) {
    const [{ dataset }, move] = [this.button, isGoing ? 'on' : 'off'];
    if (dataset.move !== move) dataset.move = move;
  }

  /** Pause or Play, whatever the button offers. */
  toggle() {
    this.state = this.button.dataset.move === 'on' ? 'paused' : 'playing';
    remember(this.isPaused);
    this.onpress?.();
  }

  has(element: Node) {
    return this.element.contains(element);
  }

  /** Tells whether this is the button for Pause and Play. */
  isButton(element: Node) {
    return this.button.contains(element);
  }

  /** Tells a screen reader where somebody has come by a press on this control. The focus stays on it. */
  announce(chapter: number) {
    this.status.textContent = this.chapters.sections[chapter].querySelector('h1, h2')?.textContent ?? '';
  }

  private recall() {
    try {
      const isPaused = sessionStorage.getItem('play') === 'paused';
      if (isPaused !== this.isPaused && this.state !== 'ended') {
        this.state = isPaused ? 'paused' : 'playing';
        this.onpress?.();
      }
    } catch {
      // Without storage the page is as it was left.
    }
  }

  private update() {
    const { moment, named, isOver, isPast } = this.chapters;
    if (named !== this.named) this.name(named);
    // On phones the names of the navigation come down from the line to where they are on every other page.
    root.toggleAttribute('data-past', isPast);
    // The page after the day lies on top of the control.
    if (this.element.inert !== isOver) this.element.inert = isOver;
    this.line.show(secondOf(moment));
  }

  /** The words and the ways of a chapter. */
  private name(chapter: number) {
    const { sections, names } = this.chapters;
    this.named = chapter;
    for (const word of this.words) word.toggleAttribute('data-now', word.dataset.from === names[chapter]);
    // Written as in the page. A changed `hash` would make a whole address of it, and nobody would know it as a chapter.
    this.next.setAttribute('href', `#${sections[chapter + 1]?.id ?? this.after}`);
    if (chapter) return this.back.setAttribute('href', `#${sections[chapter - 1].id}`);
    // In the opening nothing lies behind.
    if (document.activeElement === this.back) this.next.focus();
    this.back.removeAttribute('href');
  }
}
