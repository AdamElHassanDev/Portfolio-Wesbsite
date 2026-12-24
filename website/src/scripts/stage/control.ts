// The control of the day: Back, Pause or Play, Next, and the line on which the red dot shows how far the day has come.
import { clamp } from '../../world/math.ts';
import type { Chapters } from './chapters.ts';
import { shareOf, split } from './day.ts';

export type State = 'playing' | 'paused' | 'ended';

const root = document.documentElement;

/** A pause lasts for the whole visit, also in the other languages. public/boot.js reads it before the first paint. */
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
  /** Called when somebody presses Pause or Play. */
  onpress: (() => void) | null = null;
  /** Goes to a chapter when somebody presses the line. */
  onseek: (chapter: number) => void;
  private readonly chapters: Chapters;
  private readonly back: HTMLAnchorElement;
  private readonly next: HTMLAnchorElement;
  private readonly button: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly dot: HTMLElement;
  private readonly status: HTMLElement;
  private readonly words: HTMLElement[];
  /** The best moments of the chapters. There the dot stands on their marks. */
  private readonly stops: number[];
  /** The page after the day: the photos. */
  private readonly after: string;
  private aim: number | null = null;
  private named = -1;
  private at = -1;

  constructor(element: HTMLElement, chapters: Chapters, signal: AbortSignal) {
    const find = <T extends HTMLElement>(hook: string) => element.querySelector<T>(`[data-${hook}]`)!;
    this.element = element;
    this.chapters = chapters;
    this.onseek = (chapter) => chapters.land(chapter);
    this.back = find('back');
    this.next = find('ahead');
    this.button = find('move');
    this.hint = find('hint');
    this.dot = find('dot');
    this.status = find('status');
    this.words = [...element.querySelectorAll<HTMLElement>('[data-from]')];
    this.stops = chapters.names.map((_, i) => chapters.readable(i));
    this.after = chapters.sections[chapters.sections.length - 1].nextElementSibling?.id ?? '';
    if (this.isPaused) this.button.dataset.move = 'off';
    // Until here nobody has seen the buttons, because nothing would have happened.
    element.dataset.works = '';
    this.button.addEventListener(
      'click',
      () => {
        this.state = this.button.dataset.move === 'on' ? 'paused' : 'playing';
        remember(this.isPaused);
        this.onpress?.();
      },
      { signal },
    );
    find('line').addEventListener('click', (event) => this.onseek(this.markAt(event)), { signal });
    chapters.onmove.add(() => this.update());
    this.update();
  }

  /** What the day does. Nobody knows until the scene is there. */
  get state() {
    return root.dataset.play as State | undefined;
  }

  set state(state: State | undefined) {
    if (state) root.dataset.play = state;
    else delete root.dataset.play;
    this.button.dataset.move = state === 'paused' || state === 'ended' ? 'off' : 'on';
  }

  get isPaused() {
    return this.state === 'paused';
  }

  /** The chapter somebody is on the way to. Until they arrive the words already belong to it. */
  set goal(chapter: number | null) {
    this.aim = chapter;
    this.update();
  }

  has(element: Node) {
    return this.element.contains(element);
  }

  /** Tells a screen reader where somebody has come by a press on this control. The focus stays on it. */
  announce(chapter: number) {
    this.status.textContent = this.chapters.sections[chapter].querySelector('h1, h2')?.textContent ?? '';
  }

  /** The chapter whose mark is nearest to a press on the line. */
  private markAt({ clientX, currentTarget }: MouseEvent) {
    const line = currentTarget as HTMLElement;
    const { left, right, width } = line.getBoundingClientRect();
    const way = getComputedStyle(line).direction === 'rtl' ? right - clientX : clientX - left;
    return Math.round(clamp(way / width) * (this.stops.length - 1));
  }

  private update() {
    const { sections, moment, isOver } = this.chapters;
    const chapter = this.aim ?? split(moment, sections.length).chapter;
    if (chapter !== this.named) this.name(chapter);
    // The page after the day lies on top of the control.
    if (this.element.inert !== isOver) this.element.inert = isOver;
    // So fine that no screen shows a step.
    const at = Math.round(shareOf(moment, this.stops) * 2000) / 2000;
    if (at === this.at) return;
    this.at = at;
    this.dot.style.setProperty('--at', String(at));
  }

  /** The words and the ways of a chapter. */
  private name(chapter: number) {
    const { sections, names } = this.chapters;
    this.named = chapter;
    for (const word of this.words) word.toggleAttribute('data-now', word.dataset.from === names[chapter]);
    // Written as in the page. A changed `hash` would make a whole address of it, and nobody would know it as a chapter.
    this.next.setAttribute('href', `#${sections[chapter + 1]?.id ?? this.after}`);
    if (chapter) this.back.setAttribute('href', `#${sections[chapter - 1].id}`);
    else if (document.activeElement === this.back) this.next.focus();
    this.back.hidden = !chapter;
    this.hint.hidden = !!chapter;
  }
}
