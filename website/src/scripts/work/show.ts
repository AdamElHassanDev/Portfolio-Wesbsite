// Our work plays by itself: the light goes from one work to the next, films move, and a photo that is larger than its
// place passes by. Whoever swipes, presses Back or Next, pulls the line or presses a picture brings the light there, and
// it goes on from there. Only Pause stops it, or a press on the picture in the light. After the last work the first one
// comes again.
import { Film } from '../film/control.ts';
import { Line } from '../stage/line.ts';
import { isBrought } from '../stage/quote.ts';
import { Sign } from '../stage/sign.ts';
import { Pass } from './pass.ts';
import { Row, type Way } from './row.ts';
import { Turn } from './turn.ts';

/** Before the first work the title stands on the dark pictures for so many seconds. */
const TITLE = 1.6;
/** So many seconds before the light comes, the next film is asked for. */
const AHEAD = 3;
/** So much of the pictures must be in sight. */
const SEEN = 0.5;
/** The longest time between two pictures that counts, in seconds. After a pause nothing leaps. */
const LONGEST = 0.1;
/** On the way to another work the handle goes for so many milliseconds. */
const JUMP = 450;
/** Two fingers have enlarged the page by more than this. */
const ENLARGED = 1.05;
/** Two fingers have come to rest when nothing has changed for so many milliseconds. */
const REST = 200;

/** Only a mouse can stand on something without pressing it. */
const mouse = matchMedia('(hover: hover)');

interface Work {
  item: HTMLElement;
  film: Film | undefined;
  /** Only a photo has it. */
  pass: Pass | undefined;
  turn: Turn;
  /** Its caption, with a line about it. Everybody sees them beside the picture. */
  words: HTMLElement;
}

function workOf(item: HTMLElement, words: HTMLElement): Work {
  const element = item.querySelector<HTMLElement>('[data-film]');
  const video = element?.querySelector('video');
  const film = element && video ? new Film(element, video) : undefined;
  return { item, film, pass: film ? undefined : new Pass(item), turn: new Turn(film), words };
}

export class Show {
  private readonly section: HTMLElement;
  private readonly works: Work[];
  private readonly row: Row;
  private readonly line: Line;
  private readonly button: HTMLElement;
  private readonly ask: HTMLAnchorElement;
  private readonly status: HTMLElement;
  private readonly sign: Sign;
  private readonly signal: AbortSignal;
  /** Seconds of every work. */
  private lengths: number[];
  /** The work in the light. */
  private at: number;
  /** Seconds until the title goes and the first work gets its light. */
  private title = TITLE;
  private isPaused = false;
  private isSeen = false;
  /** Fingers on the pictures, or on the handle of the line. */
  private fingers = 0;
  /** Two fingers have enlarged the page: somebody looks closely. */
  private isEnlarged = false;
  /** The next film has been asked for. */
  private isReady = false;
  private timer = 0;
  private frame = 0;
  private last = 0;

  constructor(section: HTMLElement, signal: AbortSignal) {
    const find = <T extends HTMLElement>(hook: string) => section.querySelector<T>(`[data-${hook}]`)!;
    [this.section, this.signal] = [section, signal];
    const words = section.querySelectorAll<HTMLElement>('[data-word]');
    this.works = [...section.querySelectorAll<HTMLElement>('[data-job]')].map((item, at) => workOf(item, words[at]));
    this.lengths = this.works.map(({ turn }) => turn.length);
    // It has been here before, until the window became too small for it.
    this.at = this.works.findIndex(({ item }) => 'lit' in item.dataset);
    if (this.at < 0) this.at = 0;
    else this.title = 0;
    [this.button, this.ask, this.status] = [find('move'), find<HTMLAnchorElement>('ask'), find('status')];
    this.sign = new Sign(find('answer'));
    this.line = new Line(find('line'), { lengths: this.lengths, jump: JUMP }, signal);
    this.line.onpull = (second, isOver) => this.pull(second, isOver);

    const items = this.works.map(({ item }) => item);
    this.row = new Row(find('row'), items, signal);
    // The keyboard reaches everything that can be moved sideways. So it has to say what it is.
    find('row').setAttribute('role', 'group');
    find('row').setAttribute('aria-labelledby', 'work-title');
    this.row.onturn = (at) => this.light(at);
    this.row.onarrange = () => this.arrange();
    items.forEach((item, at) => item.addEventListener('click', () => this.press(at), { signal }));
    // A single work has neither of the two buttons.
    const steps = { back: -1, ahead: 1 } as const;
    for (const [hook, way] of Object.entries(steps))
      section.querySelector(`[data-${hook}]`)?.addEventListener('click', () => this.step(way), { signal });
    this.button.addEventListener('click', () => this.toggle(), { signal });
    this.watch(find('row'), find('frame'));

    // For a search engine the browser went to the words of a work.
    const found = isBrought() ? this.row.found : 0;
    // Until here nobody has seen the buttons, because nothing would have happened.
    find('control').dataset.works = section.dataset.works = '';
    this.row.arrange();
    if (found) this.lead(found);
    else this.follow();
    signal.addEventListener('abort', () => this.end());
  }

  private get work() {
    return this.works[this.at];
  }

  private get isGoing() {
    return !this.isPaused && this.isSeen && !document.hidden && !this.signal.aborted;
  }

  /** Somebody is busy with this work, and it must not go away: then it plays once more. */
  private get isHeld() {
    const { ask, section, fingers, isEnlarged } = this;
    const isAsking = ask.matches(':focus-visible') || (mouse.matches && ask.matches(':hover'));
    const isBusy = section.querySelector('[data-row]:focus-visible') || document.querySelector('details[open]');
    return fingers > 0 || isEnlarged || isAsking || !!isBusy;
  }

  /** Everything that happens around it. */
  private watch(row: HTMLElement, frame: HTMLElement) {
    const { signal } = this;
    // Others lie somewhere else on the glass, and nobody tells the frame when those are lifted.
    const touch = ({ touches }: TouchEvent) =>
      (this.fingers = Array.from(touches).filter(({ target }) => frame.contains(target as Node)).length);
    for (const name of ['touchstart', 'touchend', 'touchcancel'] as const)
      frame.addEventListener(name, touch, { passive: true, signal });
    // One that rests on a photo or on the handle holds it. The menu of a browser would take it away from there.
    const shut = (event: PointerEvent) => {
      if (event.pointerType === 'touch' && !(event.target as Element).closest('a')) event.preventDefault();
    };
    frame.addEventListener('contextmenu', shut, { signal });
    row.addEventListener('keydown', (event) => this.type(event), { signal });
    // A busy browser says several things at once, and the last one is true.
    const watch = new IntersectionObserver((entries) => this.see(entries.at(-1)!.intersectionRatio >= SEEN), {
      threshold: [0, SEEN],
    });
    watch.observe(row);
    signal.addEventListener('abort', () => watch.disconnect());
    // Where a page has gone away under a finger, the end of the touch may never be told.
    const away = () => {
      this.fingers = 0;
      this.update();
    };
    document.addEventListener('visibilitychange', away, { signal });
    window.addEventListener('hashchange', () => this.follow(), { signal });
    // The same link once more changes no address.
    const again = ({ target }: MouseEvent) => {
      const link = target instanceof Element && target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (link && link.hash === location.hash) this.follow();
    };
    document.addEventListener('click', again, { signal });
    // The phone may have left the start of the film to a finger. Here is one, wherever it presses.
    window.addEventListener('click', () => this.update(), { signal });
    window.visualViewport?.addEventListener('resize', () => this.enlarge(), { signal });
  }

  private enlarge() {
    const { scale } = window.visualViewport!;
    this.isEnlarged = scale > ENLARGED;
    this.section.toggleAttribute('data-enlarged', this.isEnlarged);
    this.update();
    clearTimeout(this.timer);
    if (this.isEnlarged) this.timer = window.setTimeout(() => this.row.enlarge(scale), REST);
  }

  // --- What a visitor does ---

  /** Pause or Play. Whoever stops wants to look: then all pictures have their light, see styles/work.css. */
  private toggle() {
    this.isPaused = !this.isPaused;
    this.title = 0;
    this.button.dataset.move = this.isPaused ? 'off' : 'on';
    this.show();
  }

  /**
   * A press on the picture in the light means Pause, unless the phone left the start of its film to this finger. A press
   * on another one brings the light there.
   */
  private press(at: number) {
    const isAsked = this.works[at].film?.state === 'refused';
    const isStopping = !isAsked && !this.isPaused && !this.title && at === this.at;
    if (!isStopping) this.go(at, at < this.at ? -1 : 1);
    if (!isStopping && !this.isPaused) return;
    this.toggle();
    const [frame, picture] = [this.section.querySelector('[data-frame]')!, this.work.item].map((element) =>
      element.getBoundingClientRect(),
    );
    const [x, y] = [picture.left + picture.width / 2 - frame.left, picture.top + picture.height / 2 - frame.top];
    this.sign.flash(this.isPaused ? 'pause' : 'play', x, y);
  }

  /** Back, or Next. A screen reader hears where that was. */
  private step(by: -1 | 1) {
    this.go((this.at + by + this.works.length) % this.works.length, by);
    this.status.textContent = this.work.words.querySelector('strong')!.textContent;
  }

  /** The arrows of a keyboard, on the pictures. */
  private type(event: KeyboardEvent) {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!by || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    this.step((document.dir === 'rtl' ? -by : by) as -1 | 1);
  }

  /** The handle of the line leads to a work. */
  private pull(second: number, isOver: boolean) {
    let [at, rest] = [0, second];
    while (at < this.lengths.length - 1 && rest >= this.lengths[at]) rest -= this.lengths[at++];
    this.fingers = isOver ? 0 : 1;
    if (at !== this.at || this.title) this.go(at, at < this.at ? -1 : 1);
    this.draw();
  }

  /** Links such as #work-solar lead to a work. */
  private follow() {
    const goal = document.getElementById(location.hash.slice(1));
    const at = this.works.findIndex(({ item }) => goal && item.contains(goal));
    if (at >= 0) this.lead(at);
  }

  /** Straight to a work. The page stays where the pictures fill the window. */
  private lead(at: number) {
    this.section.scrollIntoView();
    this.go(at, 0);
  }

  // --- The light ---

  private go(at: number, way: Way) {
    this.row.go(at, way);
    this.light(at);
  }

  /** The light goes to a work, and its turn begins. */
  private light(at: number, title = 0) {
    if (at !== this.at) {
      this.work.film?.leave();
      this.work.pass?.leave();
    }
    [this.at, this.title] = [at, title];
    this.begin();
    this.show();
  }

  private begin() {
    const { turn, film, pass } = this.work;
    turn.begin();
    film?.again();
    pass?.again();
    this.isReady = false;
  }

  /** Everything on the page that belongs to the work in the light. */
  private show() {
    const { section, work, works, at, title } = this;
    section.toggleAttribute('data-titled', title > 0);
    section.toggleAttribute('data-paused', this.isPaused);
    for (const { item, words } of works)
      for (const part of [item, words]) part.toggleAttribute('data-lit', !title && item === work.item);
    this.ask.href = work.item.querySelector('a')!.href;
    // Wide windows show the words on the picture itself.
    const { x, y, width, height } = this.row.placeOf(at);
    for (const [name, value] of Object.entries({ from: x, across: width, below: 1 - y - height }))
      work.words.style.setProperty(`--${name}`, String(value));
    this.load();
    this.update();
    this.draw();
  }

  /** The browser waits with everything that the row hides. Asked for here, the next pictures are there in time. */
  private load() {
    if (!this.isSeen) return;
    const now = this.row.together(this.at);
    const next = this.row.together((now[now.length - 1] + 1) % this.works.length);
    for (const at of [...now, ...next])
      for (const image of this.works[at].item.querySelectorAll('img')) {
        if (!image.offsetWidth || image.loading === 'eager') continue;
        image.loading = 'eager';
        if (!image.closest('picture')) continue;
        const { dataset } = image.closest<HTMLElement>('[data-picture]')!;
        // Without it the tiny picture stays below, and nobody sees it.
        image.decode().then(
          () => (dataset.there = ''),
          () => {},
        );
      }
  }

  private see(isSeen: boolean) {
    this.isSeen = isSeen;
    this.load();
    this.update();
  }

  /** The window has changed, and a film may be another one now. */
  private arrange() {
    for (const work of this.works) {
      if (work.film?.fit()) work.turn.begin();
      work.pass?.fit();
    }
    this.lengths = this.works.map(({ turn }) => turn.length);
    this.line.cut(this.lengths);
    this.row.go(this.at, 0);
    this.show();
  }

  /** Brings everything that moves in line with what is wanted. */
  private update() {
    const { film, pass, turn } = this.work;
    const isMoving = this.isGoing && !this.title;
    if (isMoving) film?.play();
    else film?.pause();
    // Nothing moves away from somebody who looks closely.
    if (isMoving && !this.isEnlarged) pass?.play(turn.rest);
    else pass?.pause();
    if (!this.isGoing || this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame((now) => this.next(now));
  }

  private next(now: number) {
    this.frame = 0;
    if (!this.isGoing) return;
    const seconds = Math.min(LONGEST, Math.max(0, now - this.last) / 1000);
    this.last = now;
    if (this.title) {
      this.prepare(this.at);
      this.title = Math.max(0, this.title - seconds);
      if (!this.title) this.light(this.at);
    } else if (this.work.turn.pass(seconds)) this.turn();
    else if (this.work.turn.rest < AHEAD) this.prepare(this.at + 1);
    this.draw();
    this.frame ||= requestAnimationFrame((time) => this.next(time));
  }

  /** Asks for the film that comes next. */
  private prepare(at: number) {
    if (!this.isReady) this.works[at % this.works.length].film?.prepare();
    this.isReady = true;
  }

  /** A turn is over. */
  private turn() {
    const { at, works } = this;
    if (this.isHeld) {
      this.begin();
      return this.update();
    }
    const isLast = at === works.length - 1;
    this.row.go(isLast ? 0 : at + 1, 1);
    this.light(isLast ? 0 : at + 1, isLast ? TITLE : 0);
  }

  private draw() {
    const before = this.lengths.slice(0, this.at).reduce((sum, length) => sum + length, 0);
    this.line.show(before + this.work.turn.second);
  }

  /** The window is too small for it now, or somebody has asked the device for less movement. The list comes back. */
  private end() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.work.film?.leave();
    this.work.pass?.leave();
    delete this.section.dataset.works;
  }
}
