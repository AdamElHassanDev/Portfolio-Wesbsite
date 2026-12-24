// Plays the day by moving the page. Whoever turns the wheel, holds a side of the picture or pulls the line changes how
// fast it goes and where to, and it goes on from there. Whoever moves the page with a finger has it in their hand.
import { EVENING } from '../../story/evening.ts';
import { momentAfter, secondOf } from '../../story/pace.ts';
import type { Answer } from './answer.ts';
import { Attention, CONTROLS } from './attention.ts';
import { Awake } from './awake.ts';
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import type { Control } from './control.ts';
import { heightOf, isNear, momentAt } from './day.ts';
import { Press, type Place, type Side } from './press.ts';
import { indexOfQuote, QUOTE } from './quote.ts';
import { groundOf, isClear, type Room } from './room.ts';
import { Hand, REST, RUN, Tape } from './tape.ts';
import type { Touch } from './touch.ts';

/** The day sets off so many seconds before the film of the opening is over, and takes its swing along. */
const EARLY = 1;
/** Closer to the beginning than this, somebody still sees the film. */
const TOP = 0.02;
/** So close to the end, Play begins once more. */
const LAST = 0.1;
/** Further than this, in seconds of the day, a press on the line leaves out what lies between. */
const FAR = 12;
/** Less than this, in windows, is no journey: the browser has moved the page a little by itself. */
const NUDGE = 0.12;
/** Seconds in which the browser may look for a quoted sentence once more. Chrome does so until 3 seconds after loading. */
const SEARCH = 3.5;
/** What holds the day for less than so many seconds, such as a press on a link, does not change the button. */
const BLINK = 0.3;
/** On the way to a chapter the day seems to stand when it is slower than this, in seconds of the day a second. */
const LANDING = 0.5;
/** When the day has stood for so many seconds, the screen of a phone may go dark. The wind still blows then. */
const PATIENCE = 5;
/** These keys move the page, unless something else needs them. */
const KEYS = /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/;

const root = document.documentElement;
const now = () => performance.now() / 1000;

/** Tells whether the picture shines through between the words of a panel here. */
export function isGap(target: Element) {
  const panel = target.closest<HTMLElement>('[data-panel]');
  const hasWords = [...target.childNodes].some((node) => node instanceof Text && node.data.trim());
  return !!panel && !hasWords && isClear(groundOf(panel));
}

/** Tells whether a key is going to move the page. */
function isScrolling({ key, target }: KeyboardEvent) {
  const isTaken = (by: string) => target instanceof Element && !!target.closest(by);
  return KEYS.test(key) && !isTaken('input, select, textarea') && !(key === ' ' && isTaken('button, summary'));
}

export interface Parts {
  chapters: Chapters;
  control: Control;
  movement: Movement;
  room: Room;
  answer: Answer;
  touch: Touch;
  /** Asks for the next picture. */
  wake: () => void;
}

export class Player {
  /** The day leaves something out. The picture before has to dissolve. */
  hasCut = false;
  private readonly parts: Parts;
  private readonly attention: Attention;
  private readonly awake: Awake;
  private readonly press: Press;
  private readonly tape = new Tape();
  private readonly hand = new Hand();
  /** The visitor moves the page themselves. The last sign of it came at this second. */
  private isHeld = false;
  private turned = 0;
  /** The day has last moved at this second, and nothing has held it at that one. */
  private moved = 0;
  private free = 0;
  /** Until this second a movement that nobody has made is the browser on its way to a quoted sentence. */
  private searched = 0;
  /** What happens when the day has come to the chapter somebody has asked for. */
  private arrive: (() => void) | null = null;
  /** Somebody pulls the handle on the line. */
  private isPulled = false;

  constructor(parts: Parts, signal: AbortSignal) {
    const { chapters, control, wake } = parts;
    this.parts = parts;
    const day = {
      takes: (event: PointerEvent) => this.takes(event),
      sideAt: (event: PointerEvent) => this.sideAt(event),
      tap: (event: PointerEvent) => this.tap(event),
      hold: (side: Side) => this.hold(side),
      stroke: (to: Place, from?: PointerEvent) =>
        (!from || this.isPicture(from.target as Element)) && parts.touch.stroke(to, from),
      grab: () => this.take(),
    };
    // It hears of every press before anything else does, so it knows what the visitor was busy with until then.
    this.press = new Press(day, [chapters.stage, ...chapters.sections], signal);
    this.attention = new Attention(chapters, control.element, wake, signal);
    this.awake = new Awake(signal);
    const options = { passive: true, signal };
    window.addEventListener('wheel', (event) => this.turn(event), { passive: false, signal });
    // A press on the scroll bar arrives as a press on the page itself.
    window.addEventListener('pointerdown', ({ target }) => target === root && this.take(), options);
    window.addEventListener('keydown', (event) => isScrolling(event) && this.take(), options);
    document.addEventListener('click', (event) => this.follow(event), { signal });
    control.line.onpull = (second, isOver) => this.pull(second, isOver);
    const notice = () => this.notice();
    chapters.onmove.add(notice);
    signal.addEventListener('abort', () => chapters.onmove.delete(notice));
  }

  /** The page moves by itself, so it needs every picture. */
  get isMoving() {
    return !this.isHeld && (this.tape.speed !== 0 || this.tape.isWinding || !!this.press.side);
  }

  /** The scene can be seen for the first time. */
  begin() {
    const { chapters, control, movement } = this.parts;
    if (!control.isPaused) control.state = 'playing';
    if (QUOTE) this.searched = now() + SEARCH;
    if (!control.isPaused && chapters.moment < TOP) return movement.begin();
    // Somebody came to a chapter through a link, or has scrolled already.
    this.light();
    if (QUOTE) this.quote(QUOTE);
    this.tape.rest(chapters.moment);
  }

  /**
   * Goes to where a quoted sentence can be read, and waits there for the reader. The browser stops somewhere in its
   * chapter, often where the next text covers it.
   */
  private quote(words: string) {
    const { chapters, control } = this.parts;
    const texts = chapters.sections.map(({ textContent }) => textContent);
    const chapter = indexOfQuote(words, texts);
    if (chapter < 0) return;
    control.state = 'paused';
    chapters.go(chapters.readable(chapter));
  }

  /** Somebody has stopped the day, or lets it go on: from here, and at its end once more from the beginning. */
  change() {
    const { attention, parts, tape } = this;
    const { chapters, control, movement } = parts;
    this.leave();
    tape.release();
    attention.wave();
    if (this.isHeld) tape.letGo(chapters.moment);
    this.isHeld = false;
    if (control.isPaused) return;
    tape.rests = 0;
    if (chapters.moment < chapters.sections.length - LAST) return;
    this.hasCut = true;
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
    const { attention, awake, hand, parts, press, tape } = this;
    const { chapters, control, movement } = parts;
    const time = now();
    const isPlaying = control.state === 'playing';
    awake.want(isPlaying && time - this.moved < PATIENCE);
    if (this.isHeld) {
      if (attention.isPressed || !hand.isOver(time, isPlaying)) return;
      this.isHeld = false;
      tape.letGo(chapters.moment, isPlaying ? hand.speed(time) : 0);
    }
    const isFilm = movement.intro < EVENING.end - EARLY;
    if (movement.intro >= EVENING.end) this.light();
    // A finger on the picture may still be a tap. The day waits for all others.
    const isBusy = attention.holds(time) || (attention.isPressed && !press.isOn);
    const isFree = isPlaying && !isBusy;
    const plays = isFree && !(isFilm && chapters.moment < TOP);
    const [wasMoving, wasWinding] = [this.isMoving, tape.isWinding];
    tape.step(seconds, press.side ? press.side * RUN : plays ? 1 : 0);
    if (wasMoving || tape.speed) chapters.go(tape.moment);
    if (wasWinding && !tape.isWinding) {
      this.arrive?.();
      this.leave();
    }
    if (isFilm || tape.speed) this.moved = time;
    if (!isBusy) this.free = time;
    const lands = tape.isWinding && Math.abs(tape.speed) < LANDING;
    const goesOn = !tape.rests && !lands && time - this.free < BLINK;
    // The day may just have come to its end.
    if (control.state === 'playing' && !this.isPulled) control.show(!!press.side || goesOn, tape.rests);
    if (isFree || this.isMoving) movement.stir();
    if (tape.isOver) this.end();
  }

  /** From now on the lit house is the right picture for the opening, also while the scene loads again. */
  private light() {
    if (!('lit' in root.dataset)) root.dataset.lit = '';
  }

  private end() {
    const { control } = this.parts;
    if (control.state === 'playing') control.state = 'ended';
  }

  /** The end of the day, where the next press begins once more. */
  private get isLast() {
    const { chapters, control } = this.parts;
    return control.state === 'ended' && chapters.moment > chapters.sections.length - LAST;
  }

  // --- A finger or the mouse on the picture ---

  private isPicture = (target: Element) => this.parts.chapters.stage.contains(target) || isGap(target);

  private takes({ target, pointerType }: PointerEvent) {
    const { chapters, control } = this.parts;
    if (!(target instanceof Element) || !control.state || !chapters.live || this.isHeld) return false;
    this.attention.back();
    // A mouse selects texts. A finger is large, so for a finger the texts belong to the picture.
    const isDay = this.isPicture(target) || (pointerType !== 'mouse' && target.closest('[data-chapter]'));
    return !!isDay && !target.closest(CONTROLS) && !this.attention.look();
  }

  private sideAt({ target, clientX }: PointerEvent): Side {
    const { chapters, control, room } = this.parts;
    // While nothing plays, a long press on a text selects its words, as everywhere.
    if (control.state !== 'playing' && !this.isPicture(target as Element)) return 0;
    const { left, right } = room.seenAt(chapters.y);
    const isRight = clientX > (left + right) / 2;
    return isRight === (root.dir !== 'rtl') ? 1 : -1;
  }

  private tap(event: PointerEvent) {
    const { answer, control, touch } = this.parts;
    if (this.isPicture(event.target as Element) && touch.tap(event)) return;
    if (this.isLast) return;
    control.toggle();
    answer.flash(control.isPaused ? 'pause' : 'play');
  }

  private hold(side: Side) {
    const { attention, parts, tape } = this;
    const { answer, control, wake } = parts;
    if (side) {
      this.leave();
      tape.release();
      attention.release();
      if (side < 0 && control.state === 'ended') control.state = 'playing';
    }
    answer.run(this.isLast ? 0 : root.dir === 'rtl' ? (-side as Side) : side);
    wake();
  }

  // --- A hand on the page ---

  /** The wheel gives the day a push. Where nothing plays it moves the page, as always. */
  private turn(event: WheelEvent) {
    const { attention, hand, parts, tape } = this;
    const { chapters, control, wake } = parts;
    const { deltaY, ctrlKey, cancelable } = event;
    if (!deltaY || ctrlKey) return;
    const isLarge = (visualViewport?.scale ?? 1) > 1.01;
    if (control.state !== 'playing' || !chapters.live || !cancelable || isLarge) return this.take();
    event.preventDefault();
    attention.release();
    if (this.isHeld) tape.letGo(chapters.moment, hand.speed(now()));
    this.isHeld = false;
    this.leave();
    const { moment, tops, y } = chapters;
    tape.push(secondOf(momentAt(y + deltaY, tops)) - secondOf(moment));
    wake();
  }

  private take() {
    const { attention, hand, parts, tape } = this;
    const { moment } = parts.chapters;
    this.turned = now();
    this.searched = 0;
    attention.release();
    if (this.isHeld) return;
    this.isHeld = true;
    hand.take(this.turned, moment);
    tape.rest(moment, 0);
    this.leave();
  }

  /** The page has moved. */
  private notice() {
    const { attention, hand, parts, press, tape } = this;
    const { chapters } = parts;
    if (chapters.moment >= chapters.sections.length && !tape.isWinding) this.end();
    if (chapters.isOwn) return;
    if (this.isHeld) {
      this.turned = now();
      hand.turn(this.turned, chapters.moment);
      return;
    }
    if (QUOTE && now() < this.searched) {
      this.quote(QUOTE);
      return tape.rest(chapters.moment);
    }
    // The end of a swing, or the browser itself, for example because its bars come and go.
    const way = chapters.y - heightOf(tape.moment, chapters.tops);
    if (Math.abs(way) < NUDGE * innerHeight) return tape.shift(chapters.moment);
    // Nobody's hand: a link, the way back, the search of the browser or a screen reader.
    if (!press.isOn) attention.found();
    this.leave();
    tape.rest(chapters.moment);
  }

  // --- Ways to a chapter, or to any place on the line ---

  /** The way to a chapter ends, wherever it has come. */
  private leave() {
    this.arrive = null;
    this.parts.control.goal = null;
  }

  /** Somebody pulls the line, or has let go of it. The day comes along, and goes on from there. */
  private pull(second: number, isOver: boolean) {
    const { parts, tape } = this;
    const { chapters, control, wake } = parts;
    if (!this.isPulled) {
      this.leave();
      if (!this.isMoving) tape.rest(chapters.moment);
      this.isHeld = false;
      if (control.state === 'ended') control.state = 'playing';
      if (Math.abs(second - secondOf(chapters.moment)) > FAR) {
        this.hasCut = true;
        tape.rest(momentAfter(second));
        chapters.go(momentAfter(second));
      }
    }
    this.isPulled = !isOver;
    // It waits under the finger. Where the day was stopped it stays exactly there.
    tape.pullTo(second, isOver ? (control.isPaused ? REST : 0) : Infinity);
    wake();
  }

  /** Links to a chapter. */
  private follow(event: MouseEvent) {
    const { attention, parts } = this;
    const { chapters, control } = parts;
    const { target, defaultPrevented, detail, ctrlKey, metaKey, shiftKey, altKey } = event;
    const link = target instanceof Element && target.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || !chapters.live || defaultPrevented || ctrlKey || metaKey || shiftKey || altKey) return;
    attention.release();
    // A link is not a swing, and not a search.
    this.isHeld = false;
    this.searched = 0;
    const { hash } = link;
    const chapter = chapters.sections.findIndex(({ id }) => hash === `#${id}`);
    // Without a picture there is nothing to fly through.
    if (!('ready' in root.dataset)) return;
    // What comes after the day is an ordinary page, and the browser scrolls there softly when it is near.
    const { top = Infinity } = document.getElementById(hash.slice(1))?.getBoundingClientRect() ?? {};
    root.style.scrollBehavior = chapter < 0 && top < 2 * innerHeight ? '' : 'auto';
    if (chapter < 0) return;
    // The focus stays on the control, so it can be pressed again. It says where the day has come.
    const isControl = control.has(link);
    // `detail` is 0 for a key and for a screen reader: links in the text arrive at once.
    if (!isControl && !detail) return;
    event.preventDefault();
    this.windTo(chapter, () => {
      const { pathname, search } = location;
      // The browser writes the address, and its reading goes on there.
      if (!isControl) return (location.hash = hash);
      history.replaceState(history.state, '', chapter ? hash : pathname + search);
      return control.announce(chapter);
    });
  }

  /** Forwards to a near chapter the day passes by. Everywhere else it leaves out what lies between. */
  private windTo(chapter: number, arrive: () => void) {
    const { parts, tape } = this;
    const { chapters, control, wake } = parts;
    const { moment } = chapters;
    const goal = chapters.readable(chapter);
    if (!this.isMoving) tape.rest(moment);
    if (goal >= moment && isNear(moment, goal)) tape.windTo(goal);
    else {
      this.hasCut = true;
      tape.cutTo(goal);
      // Behind the photos below the day nothing is drawn. Everywhere else the page moves with the next picture:
      // before it, Firefox would show the new text for a moment, and only then let it come up.
      if (chapters.isOver) chapters.go(tape.moment);
    }
    this.arrive = arrive;
    control.goal = chapter;
    wake();
  }
}
