// Plays the day by moving the page. Whoever turns the wheel, holds a side of the picture or pulls the line changes how
// fast it goes and where to, and it goes on from there. Whoever moves the page with a finger has it in their hand.
// Only Pause stops it. It waits for somebody who writes, chooses, or reads with the keyboard. At its end the page goes on.
import { EVENING } from '../../story/evening.ts';
import { USUAL } from '../../story/journey.ts';
import { momentAfter, secondOf } from '../../story/pace.ts';
import type { Answer } from './answer.ts';
import { Attention, CONTROLS } from './attention.ts';
import { Awake } from './awake.ts';
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import type { Control } from './control.ts';
import { vanish } from './cut.ts';
import { heightOf, isNear, momentAt } from './day.ts';
import { Epilogue } from './epilogue.ts';
import { Press, type Place, type Side } from './press.ts';
import { indexOfQuote, isBrought, QUOTE } from './quote.ts';
import { groundOf, isClear, type Room } from './room.ts';
import { Hand, RUN, Tape } from './tape.ts';
import type { Touch } from './touch.ts';

/** The day sets off so many seconds before the film of the opening is over, and takes its swing along. */
const EARLY = 1;
/** Closer to the beginning than this, somebody still sees the film. */
const TOP = 0.02;
/** Further than this the words of the opening are about to go. Whoever comes back from there sees the film again. */
const AWAY = 0.2;
/** So close to the end, Play begins once more. */
const LAST = 0.1;
/** Further than this, in seconds of the day, a press on the line leaves out what lies between. Nearer is the handle itself. */
const FAR = 4;
/** A finger that slides by more than this on the line, in seconds of the day, pulls the handle. */
const SLIDE = 1.5;
/** Less than this, in windows, is no journey: the browser has moved the page a little by itself. */
const NUDGE = 0.12;
/** The steps in which the browser itself moves the page may be so many seconds apart on a busy device. */
const CARRIED = 0.6;
/** Seconds in which the browser may look for a quoted sentence once more. Chrome does so until 3 seconds after loading. */
const SEARCH = 3.5;
/** So many seconds the day leaves somebody alone with the sentence they have come for. */
const READING = 10;
/** What holds the day for less than so many seconds, such as a press on a link, does not change the button. */
const BLINK = 0.3;
/** When the day has stood for so many seconds, the screen of a phone may go dark. */
const PATIENCE = 5;
/** The place is alive for so many seconds more, also at the end of the day. Then the device can rest. */
const ALIVE = 45;
/** Marks the entries in the history of the browser that lead to a chapter. */
const SIGN = { isOfTheDay: true };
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
  /** The day leaves something out. The camera has to fly there. */
  hasCut = false;
  private readonly parts: Parts;
  private readonly attention: Attention;
  private readonly awake: Awake;
  private readonly press: Press;
  private readonly tape = new Tape();
  private readonly hand = new Hand();
  private readonly epilogue: Epilogue;
  /** The visitor moves the page themselves. The last sign of it came at this second. */
  private isHeld = false;
  private turned = 0;
  /** It is the browser that moves the page. It sets off slowly, and that is not the end of a swing. */
  private isCarried = false;
  /** The day has last moved at this second, and nothing has held it at that one. */
  private moved = 0;
  private free = 0;
  /** Until this second a movement that nobody has made is the browser on its way to a quoted sentence. */
  private searched = 0;
  /** Somebody has written a name while the day waited for them. */
  private isNamed = false;
  /** Somebody was brought straight to the last chapter. They have come for the phone number, not for the day. */
  private isSent = true;
  /** The day has left the beginning behind. */
  private isAway = false;
  /** What happens when the day has come to the chapter somebody has asked for. */
  private arrive: (() => void) | null = null;
  /** Somebody holds the handle on the line. The finger came down at the first of these seconds of the day, and is at the second one. */
  private isPulled = false;
  private grip = [0, 0];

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
    this.epilogue = new Epilogue(chapters, control, () => this.isBusy, signal);
    const options = { passive: true, signal };
    this.listen(signal);
    // A press on the scroll bar arrives as a press on the page itself.
    window.addEventListener('pointerdown', ({ target }) => target === root && this.take(), options);
    window.addEventListener('keydown', (event) => isScrolling(event) && this.take(), options);
    document.addEventListener('click', (event) => this.open(event), { signal });
    const naming = document.querySelector('[data-naming]');
    naming?.addEventListener('change', () => (this.isNamed = !this.isMoving && !this.isPulled), { signal });
    control.line.onpull = (second, isOver) => this.pull(second, isOver);
    const notice = () => this.notice();
    chapters.onmove.add(notice);
    signal.addEventListener('abort', () => chapters.onmove.delete(notice));
    if (this.chapterInAddress >= 0) this.sign();
    window.addEventListener('popstate', ({ state }) => this.travel(state), { signal });
  }

  /** The page moves by itself, so it needs every picture. */
  get isMoving() {
    return !this.isHeld && (this.tape.speed !== 0 || this.tape.isWinding || !!this.press.side);
  }

  /** The day runs to another moment, so nobody looks for the details of this one. */
  get isRunning() {
    return Math.abs(this.tape.speed) > RUN / 2;
  }

  /** Somebody pulls the handle and wants to see what is there, not how one gets there. */
  get isPulling() {
    return this.isPulled && Math.abs(this.grip[1] - this.grip[0]) > SLIDE;
  }

  /** The scene can be seen for the first time. */
  begin() {
    const { chapters, control, movement } = this.parts;
    this.moved = now();
    if (!control.isPaused) control.state = 'playing';
    if (QUOTE) this.searched = now() + SEARCH;
    const isAtStart = chapters.moment < TOP;
    if (!control.isPaused && isAtStart) return movement.begin();
    // Somebody came to a chapter through a link, or has scrolled already.
    this.light();
    if (!isAtStart && isBrought()) this.searched = now() + SEARCH;
    if (this.searched) return this.quote();
    const { moment, present } = chapters;
    const isLink = Math.abs(moment - chapters.readable(present)) < TOP && !chapters.isPast;
    if (isLink && !control.isPaused) {
      this.cut(() => this.land(chapters.landing(present)));
      control.goal = present;
      return;
    }
    this.follow();
  }

  /** The day goes on from where the page is. Below the day it is over, and nothing is drawn that would notice it. */
  private follow() {
    this.tape.start(this.parts.chapters.moment);
    if (this.tape.isOver) this.end();
  }

  /**
   * Goes to where a quoted sentence can be read, and leaves the reader some time. The browser stops somewhere in its
   * chapter, often where the next text covers it. If it does not tell the sentence: it has put it in the middle.
   */
  private quote() {
    const { chapters } = this.parts;
    const texts = chapters.sections.map(({ textContent }) => textContent);
    const chapter = QUOTE ? indexOfQuote(QUOTE, texts) : chapters.middle;
    if (chapter >= 0) chapters.go(chapters.readable(chapter));
    this.tape.start(chapters.moment, READING);
  }

  /** Somebody has stopped the day, or lets it go on: from here, and at its end once more from the beginning. */
  change() {
    const { attention, parts, tape } = this;
    const { chapters, control } = parts;
    this.leave();
    tape.release();
    attention.wave();
    if (this.isHeld) tape.letGo(chapters.moment);
    this.isHeld = false;
    if (!control.isPaused && this.isAtEnd) this.restart();
  }

  /** From the beginning, with its film. */
  private restart() {
    this.isAway = false;
    this.cut(() => this.tape.start(0));
    this.parts.movement.begin();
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
    // Whoever has gone back from the end lets the day play again.
    if (control.state === 'ended' && !this.isAtEnd) control.state = 'playing';
    const isPlaying = control.state === 'playing';
    awake.want(isPlaying && time - this.moved < PATIENCE);
    if (this.isHeld) {
      const isOnItsWay = this.isCarried && time - this.turned < CARRIED;
      if (attention.isPressed || isOnItsWay || !hand.isOver(time, isPlaying && !this.isCarried)) return;
      this.isHeld = false;
      tape.letGo(chapters.moment, isPlaying ? hand.speed(time) : 0);
    }
    const isFilm = movement.intro < EVENING.end - EARLY;
    if (movement.intro >= EVENING.end) this.light();
    // A finger on the picture may still be a tap. The day waits for all others. While the mouse aims at something in a
    // text the day goes on, but not to the next text.
    const isAiming = attention.isAiming && chapters.isLeaving;
    const isBusy = attention.holds(time) || isAiming || (attention.isPressed && !press.isOn);
    const plays = isPlaying && !isBusy && !(isFilm && tape.moment < TOP);
    // The keyboard of a phone has hidden the building. So the lights write the name once more, from its first letter. A
    // mouse may just be pressing something that leads elsewhere.
    if (plays && this.isNamed && movement.writing.text && !document.querySelector(':active'))
      this.windTo(chapters.names.indexOf('software'), () => {});
    const [wasMoving, wasWinding] = [this.isMoving, tape.isWinding];
    tape.step(seconds, press.side ? press.side * RUN : plays ? 1 : 0);
    if (tape.moment > AWAY) this.isAway = true;
    else if (this.isAway && isPlaying && !this.isPulled && !press.side && tape.moment < TOP) this.restart();
    if (wasMoving || tape.speed || this.hasCut) this.go();
    if (chapters.moment < chapters.sections.length - 1) this.isSent = false;
    else if (this.hasCut) this.isSent = true;
    if ((wasWinding || this.hasCut) && !tape.isWinding) {
      this.arrive?.();
      this.leave();
    }
    if (isFilm || tape.speed) this.moved = time;
    if (tape.speed) movement.writing.byHand = false;
    if (!isBusy) this.free = time;
    // The day may just have come to its end.
    if (control.state === 'playing') control.show(this.isMoving || this.isPulled || time - this.free < BLINK);
    if (this.isMoving || time - this.moved < ALIVE) movement.stir();
    if (tape.isOver) this.end();
  }

  /** The page goes where the tape is. */
  private go() {
    const { chapters } = this.parts;
    const [isLeaving, from] = [this.hasCut && chapters.isPast, scrollY];
    chapters.go(this.tape.moment);
    if (isLeaving) vanish(scrollY - from);
  }

  /** From now on the lit house is the right picture for the opening, also while the scene loads again. */
  private light() {
    if (!('lit' in root.dataset)) root.dataset.lit = '';
  }

  /** The day is over. For whoever has seen it nothing stops here: after a while the page goes on to the photos. */
  private end() {
    const { attention, epilogue, parts } = this;
    const { chapters, control } = parts;
    if (control.state !== 'playing' || epilogue.isOn) return;
    if (this.isSent || chapters.isPast) control.state = 'ended';
    else if (!attention.isPressed) epilogue.begin();
  }

  /** Somebody would lose what they are busy with if the page went on now. */
  private get isBusy() {
    const { attention, parts } = this;
    return !parts.chapters.live || attention.isAiming || attention.look() || !!document.querySelector(':focus-visible');
  }

  private get isAtEnd() {
    const { moment, sections } = this.parts.chapters;
    return moment >= sections.length - LAST;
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
    // There the next press begins once more. That is for the button.
    if (control.state === 'ended') return;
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
    answer.run(control.state === 'ended' ? 0 : root.dir === 'rtl' ? (-side as Side) : side);
    wake();
  }

  // --- A hand on the page ---

  /** Only while the day plays the page waits for this script before it moves with the wheel. */
  private listen(signal: AbortSignal) {
    const { control } = this.parts;
    const turn = (event: WheelEvent) => this.turn(event);
    control.onstate = () => {
      window.removeEventListener('wheel', turn);
      window.addEventListener('wheel', turn, { passive: control.state !== 'playing', signal });
    };
    control.onstate();
  }

  /** The wheel gives the day a push. Where nothing plays it moves the page, as always. */
  private turn(event: WheelEvent) {
    const { attention, hand, parts, tape } = this;
    const { chapters, control, wake } = parts;
    const { deltaY, ctrlKey, cancelable } = event;
    if (!deltaY || ctrlKey) return;
    const isLarge = (visualViewport?.scale ?? 1) > 1.01;
    // While the scene opens again after a long pause, nobody would answer the wheel.
    const plays = control.state === 'playing' && 'ready' in root.dataset;
    if (!plays || !chapters.live || !cancelable || isLarge) return this.take();
    event.preventDefault();
    attention.release();
    if (this.isHeld) tape.letGo(chapters.moment, hand.speed(now()));
    this.isHeld = false;
    this.leave();
    const { moment, tops, y } = chapters;
    tape.push(secondOf(momentAt(y + deltaY, tops)) - secondOf(moment));
    wake();
  }

  private take(isCarried = false) {
    const { attention, hand, parts, tape } = this;
    const { moment } = parts.chapters;
    this.turned = now();
    this.searched = 0;
    attention.release();
    this.isCarried = isCarried;
    if (this.isHeld) return;
    this.isHeld = true;
    hand.take(this.turned, moment);
    tape.start(moment);
    this.leave();
  }

  /** The page has moved. */
  private notice() {
    const { attention, hand, parts, press, tape } = this;
    const { chapters } = parts;
    if (chapters.isPast && !tape.isWinding) this.end();
    if (chapters.isOwn) return;
    if (this.isHeld) {
      this.turned = now();
      hand.turn(this.turned, chapters.moment);
      return;
    }
    if (now() < this.searched) return this.quote();
    // The end of a swing, or the browser itself, for example because its bars come and go.
    const way = chapters.y - heightOf(tape.moment, chapters.tops);
    if (Math.abs(way) < NUDGE * innerHeight) return tape.shift(chapters.moment);
    // Nobody's hand: a link, the way back, the search of the browser or a screen reader.
    if (!press.isOn) attention.found();
    this.leave();
    this.follow();
  }

  // --- Ways to a chapter, to any place on the line, or out of the day ---

  /**
   * The browser is about to go to a place below the day, for a link or for `scrollIntoView()`. When that is near, it
   * scrolls there softly, and until the page rests the day leaves it alone: a step of its own would end that way.
   */
  private giveWay(place: Element) {
    const isNear = place.getBoundingClientRect().top < 2 * innerHeight;
    root.style.scrollBehavior = isNear ? '' : 'auto';
    if (isNear) this.take(true);
  }

  /** The way to a chapter ends, wherever it has come. */
  private leave() {
    this.isNamed = false;
    this.arrive = null;
    this.parts.control.goal = null;
    this.epilogue.stop();
  }

  /** Somebody pulls the line, or has let go of it. The day comes along, and goes on from there. */
  private pull(second: number, isOver: boolean) {
    const { parts, tape } = this;
    const { chapters, control, wake } = parts;
    // On the line the opening is so short that a press lands in the middle of it. It means the beginning, as Back does. So
    // does a handle that is let go while the words of the opening still stand.
    if (isOver && momentAfter(second) < (this.isPulling ? AWAY : 1)) {
      this.isPulled = false;
      return this.windTo(0, () => {});
    }
    if (!this.isPulled) {
      this.leave();
      if (!this.isMoving) tape.start(chapters.moment);
      this.isHeld = false;
      if (control.state === 'ended') control.state = 'playing';
      if (Math.abs(second - secondOf(chapters.moment)) > FAR) this.cut(() => tape.start(momentAfter(second)));
      this.grip = [second, second];
    }
    this.grip[1] = second;
    this.isPulled = !isOver;
    tape.pullTo(second, !isOver);
    wake();
  }

  /** Links to a chapter. */
  private open(event: MouseEvent) {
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
    if (chapter < 0) {
      const place = document.getElementById(hash.slice(1));
      if (place) this.giveWay(place);
      return;
    }
    root.style.scrollBehavior = 'auto';
    // The focus stays on the control, so it can be pressed again. It says where the day has come.
    const isControl = control.has(link);
    // `detail` is 0 for a key and for a screen reader: links in the text arrive at once.
    if (!isControl && !detail) return;
    event.preventDefault();
    this.windTo(chapter, () => {
      const { pathname, search } = location;
      if (isControl) {
        history.replaceState(history.state, '', chapter ? hash : pathname + search);
        return control.announce(chapter);
      }
      // The browser writes the address, and its reading goes on there. It also moves the page to where the word can be
      // read, but the day is on its way.
      location.hash = hash;
      this.sign();
      chapters.go(this.tape.moment);
    });
  }

  /** The chapter that the address names. Without a name it is the opening, and -1 stands for any other place. */
  private get chapterInAddress() {
    const { hash } = location;
    return hash ? this.parts.chapters.sections.findIndex(({ id }) => hash === `#${id}`) : 0;
  }

  /** Signs an entry in the history of the browser, so that `travel` knows it again. */
  private sign() {
    history.replaceState(SIGN, '');
  }

  /**
   * Back and Forward of the browser lead to the chapter in the address, as the link to it did. The browser also tells of
   * a link that has just been followed, but that entry is not signed yet.
   */
  private travel(state: unknown) {
    const { chapterInAddress: chapter, parts, tape } = this;
    if (chapter < 0 || (state as typeof SIGN | null)?.isOfTheDay !== true) return;
    root.style.scrollBehavior = 'auto';
    this.isHeld = false;
    this.searched = 0;
    this.windTo(chapter, () => parts.chapters.go(tape.moment));
  }

  /**
   * Forwards to a near chapter the day passes by. Everywhere else it leaves out what lies between. While the day plays
   * it lands where the word of the chapter is about to be written, otherwise where it can be read.
   */
  private windTo(chapter: number, arrive: () => void) {
    const { parts, tape } = this;
    const { chapters, control, wake } = parts;
    const { moment } = chapters;
    this.leave();
    wake();
    if (control.state === 'ended') control.state = 'playing';
    if (!chapter && !control.isPaused) {
      this.restart();
      return arrive();
    }
    const goal = control.isPaused ? chapters.readable(chapter) : chapters.landing(chapter);
    if (!this.isMoving) tape.start(moment);
    if (goal >= moment && isNear(moment, goal)) tape.windTo(goal);
    else this.cut(() => this.land(goal));
    this.arrive = arrive;
    control.goal = chapter;
  }

  /** Where the day will be when a camera that leaves now has landed. */
  get landing() {
    return momentAfter(secondOf(this.parts.chapters.moment) + USUAL * this.tape.speed);
  }

  /** Puts the tape so far before a moment that it has come there when the camera lands. Stopped it is there at once. */
  private land(goal: number) {
    const { parts, tape } = this;
    if (parts.control.isPaused) return tape.start(goal);
    // The text of the chapter is there from the beginning, so the day never comes from the chapter before.
    tape.letGo(Math.max(Math.floor(goal), momentAfter(secondOf(goal) - USUAL)), 1);
  }

  /** The day leaves something out. `turn` puts the tape somewhere else. */
  private cut(turn: () => void) {
    const { chapters } = this.parts;
    this.hasCut = true;
    turn();
    // Behind the photos below the day nothing is drawn. Everywhere else the page moves with the next picture:
    // before it, Firefox would show the new text for a moment, and only then let it come up.
    if (chapters.isOver) this.go();
  }
}
