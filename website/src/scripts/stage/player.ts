// Plays the day by moving the page, and gives way to everybody who moves it themselves: their hand is the jog dial.
import { EVENING } from '../../story/evening.ts';
import { Attention } from './attention.ts';
import { Awake } from './awake.ts';
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import type { Control } from './control.ts';
import { isNear } from './day.ts';
import { Hand, Tape } from './tape.ts';

/** A hand has let go when the page has stood still for so long, in seconds. The swing of a phone is over by then. */
const QUIET = 0.15;
/** Seconds between the film of the opening and the rest of the day. */
const BREATH = 1;
/** Closer to the beginning than this, somebody still sees the film. */
const TOP = 0.02;
/** So close to the end, Play begins once more. */
const LAST = 0.1;
/** When the day has waited for so many seconds, the screen of a phone may go dark. */
const PATIENCE = 10;
/** These keys move the page, unless something else needs them. */
const KEYS = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/;

const root = document.documentElement;
const now = () => performance.now() / 1000;

/** Tells whether a key is going to move the page. */
function isScrolling({ key, target }: KeyboardEvent) {
  const isTaken = (by: string) => target instanceof Element && !!target.closest(by);
  return KEYS.test(key) && !isTaken('input, select, textarea') && !(key === ' ' && isTaken('button, summary'));
}

export class Player {
  private readonly chapters: Chapters;
  private readonly control: Control;
  private readonly movement: Movement;
  private readonly attention: Attention;
  private readonly awake: Awake;
  private readonly tape = new Tape();
  private readonly hand = new Hand();
  /** The visitor moves the page themselves. The last sign of it came at this second. */
  private isHeld = false;
  private turned = 0;
  /** The day has last moved at this second. */
  private moved = 0;
  /** What happens when the day has come to the chapter somebody has asked for. */
  private arrive: (() => void) | null = null;

  constructor(chapters: Chapters, control: Control, movement: Movement, signal: AbortSignal) {
    this.chapters = chapters;
    this.control = control;
    this.movement = movement;
    this.attention = new Attention(chapters, control.element, signal);
    this.awake = new Awake(signal);
    const options = { passive: true, signal };
    window.addEventListener('wheel', ({ deltaY, ctrlKey }) => deltaY && !ctrlKey && this.take(), options);
    window.addEventListener('touchstart', ({ target }) => !control.has(target as Node) && this.take(), options);
    // A press on the scroll bar arrives as a press on the page itself.
    window.addEventListener('pointerdown', ({ target }) => target === root && this.take(), options);
    window.addEventListener('keydown', (event) => isScrolling(event) && this.take(), options);
    document.addEventListener('click', (event) => this.follow(event), { signal });
    control.onseek = (chapter) => this.go(chapter, isNear(chapters.moment, chapters.readable(chapter)));
    const notice = () => this.notice();
    chapters.onmove.add(notice);
    signal.addEventListener('abort', () => chapters.onmove.delete(notice));
  }

  /** The page moves by itself, so it needs every picture. */
  get isMoving() {
    return !this.isHeld && this.tape.speed !== 0 && (this.control.state === 'playing' || this.tape.isWinding);
  }

  /** The scene can be seen for the first time. */
  begin() {
    const { chapters, control, movement, tape } = this;
    if (!control.isPaused) control.state = 'playing';
    if (!control.isPaused && chapters.moment < TOP) return movement.begin();
    // Somebody came to a chapter through a link, or has scrolled already.
    this.light();
    tape.rest(chapters.moment);
  }

  /** Somebody has pressed Pause, or Play: the day goes on from here, and at its end it begins once more. */
  press() {
    const { attention, chapters, control, movement, tape } = this;
    this.isHeld = false;
    this.leave();
    attention.release();
    tape.letGo(chapters.moment);
    if (control.isPaused || chapters.moment < chapters.sections.length - LAST) return;
    tape.rest(0, 0);
    chapters.go(0);
    movement.begin();
  }

  /** Nobody looks. Afterwards the day gets going softly. */
  sleep() {
    this.tape.soften();
    this.awake.want(false);
  }

  /** Moves the page by so many seconds of the day, or leaves it alone. */
  advance(seconds: number) {
    const { attention, awake, chapters, control, movement, tape } = this;
    const time = now();
    awake.want(control.state === 'playing' && time - this.moved < PATIENCE);
    if (this.isHeld) {
      if (attention.isPressed || time - this.turned < QUIET) return;
      this.isHeld = false;
      tape.letGo(chapters.moment, this.hand.speed(time));
    }
    const isFilm = movement.intro < EVENING.end + BREATH;
    if (isFilm || tape.speed) this.moved = time;
    if (!isFilm) this.light();
    const wasWinding = tape.isWinding;
    if (control.state !== 'playing' && !wasWinding) return;
    movement.stir();
    tape.step(seconds, !attention.holds(time) && !(isFilm && chapters.moment < TOP));
    if (tape.speed || wasWinding) chapters.go(tape.moment);
    if (wasWinding && !tape.isWinding) {
      this.arrive?.();
      this.leave();
    }
    if (tape.isOver) this.end();
  }

  /** From now on the lit house is the right picture for the opening, also while the scene loads again. */
  private light() {
    if (!('lit' in root.dataset)) root.dataset.lit = '';
  }

  private end() {
    if (this.control.state === 'playing') this.control.state = 'ended';
  }

  /** A hand on the page. */
  private take() {
    const { attention, chapters, hand, tape } = this;
    this.turned = now();
    attention.release();
    if (this.isHeld) return;
    this.isHeld = true;
    hand.take(this.turned, chapters.moment);
    tape.rest(chapters.moment);
    this.leave();
  }

  /** The way to a chapter ends, wherever it has come. */
  private leave() {
    this.arrive = null;
    this.control.goal = null;
  }

  /** The page has moved. */
  private notice() {
    const { attention, chapters, hand, tape } = this;
    if (chapters.moment >= chapters.sections.length && !tape.isWinding) this.end();
    if (chapters.isOwn) return;
    if (this.isHeld) {
      this.turned = now();
      hand.turn(this.turned, chapters.moment);
      return;
    }
    // Nobody's hand: a link, the way back, the search of the browser or a screen reader.
    attention.isSearching = !document.hasFocus();
    this.leave();
    tape.rest(chapters.moment);
  }

  /** Links to a chapter. The control always winds there, everything else only when it is not far. */
  private follow(event: MouseEvent) {
    const { attention, chapters, control } = this;
    const { target, defaultPrevented, detail, ctrlKey, metaKey, shiftKey, altKey } = event;
    const link = (target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || !chapters.live || defaultPrevented || ctrlKey || metaKey || shiftKey || altKey) return;
    attention.release();
    // A link is not a swing.
    this.isHeld = false;
    const { hash } = link;
    const chapter = chapters.sections.findIndex(({ id }) => hash === `#${id}`);
    // What comes after the day is an ordinary page, and the browser scrolls there softly when it is near.
    const { top = Infinity } = document.getElementById(hash.slice(1))?.getBoundingClientRect() ?? {};
    root.style.scrollBehavior = chapter < 0 && top < 2 * innerHeight ? '' : 'auto';
    if (chapter < 0) return;
    if (control.has(link)) {
      event.preventDefault();
      this.go(chapter, true);
      return;
    }
    // `detail` is 0 for a key and for a screen reader: links in the text arrive at once.
    if (control.isPaused || !detail || !isNear(chapters.moment, chapters.readable(chapter))) return;
    event.preventDefault();
    // The browser writes the address, and its reading goes on there.
    this.windTo(chapter, () => (location.hash = hash));
  }

  /** Goes to a chapter for somebody who has pressed the control. The focus stays there, so they can press again. */
  private go(chapter: number, isSoft: boolean) {
    const { chapters, control, tape } = this;
    const arrive = () => {
      const { pathname, search } = location;
      const address = chapter ? `#${chapters.sections[chapter].id}` : pathname + search;
      history.replaceState(history.state, '', address);
      control.announce(chapter);
    };
    if (isSoft && !control.isPaused) return this.windTo(chapter, arrive);
    this.isHeld = false;
    this.leave();
    chapters.go(chapters.readable(chapter));
    tape.rest(chapters.moment);
    arrive();
  }

  private windTo(chapter: number, arrive: () => void) {
    const { chapters, control, tape } = this;
    // The day takes its swing along. A hand on the page has none: it wants to go somewhere else.
    if (!tape.isWinding) tape.letGo(chapters.moment, this.isMoving ? tape.speed : 0);
    this.isHeld = false;
    tape.windTo(chapters.readable(chapter));
    this.arrive = arrive;
    control.goal = chapter;
  }
}
