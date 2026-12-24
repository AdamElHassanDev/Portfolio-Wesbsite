// What a finger or the mouse says to the day. A tap stops it or lets it go on, as in every video. Whoever holds a side of
// the picture lets it run: ahead on the side of "Next", back on the side of "Back". A finger that moves is no press: it
// takes the page along, unless something in the picture follows it to the side.

/** A shorter press is a tap. In milliseconds. */
const LONG = 260;
/** So far a finger may slip, in pixels. Further away it moves the page. */
const SLIP = 9;
/** Some devices open the menu of a long press only when the finger has gone. Until then, in milliseconds, it stays shut. */
const AFTER = 700;

/** A place in the window, as the mouse and every finger know it. */
export type Place = Pick<PointerEvent, 'clientX' | 'clientY'>;

/** 1 is the side of "Next", -1 the side of "Back", and 0 none of them. */
export type Side = -1 | 0 | 1;

interface Day {
  /** Tells whether a press belongs to the day. Buttons, texts under a mouse and open menus have a meaning of their own. */
  takes: (event: PointerEvent) => boolean;
  /** The side that a long press holds, or 0 where it means something else. */
  sideAt: (event: PointerEvent) => Side;
  /** Gets the event with which the tap began. */
  tap: (event: PointerEvent) => void;
  /** Called when a side is held, and with 0 when it is let go. */
  hold: (side: Side) => void;
  /** The finger or the mouse is pulled to another place. At first it tells where it began, and then whether something follows. */
  stroke: (to: Place, from?: PointerEvent) => boolean;
  /** The finger has begun to move the page. */
  grab: () => void;
}

export class Press {
  side: Side = 0;
  private isStroke = false;
  private readonly day: Day;
  private pointer: { event: PointerEvent; isFinger: boolean } | null = null;
  private timer = 0;
  /** A finger has let go of a side at this time. */
  private left = -AFTER;

  /** `places` are the parts of the page where a finger that holds a side must not move the page. */
  constructor(day: Day, places: HTMLElement[], signal: AbortSignal) {
    this.day = day;
    const options = { passive: true, signal };
    const isMine = ({ pointerId }: PointerEvent) => pointerId === this.pointer?.event.pointerId;
    window.addEventListener('pointerdown', (event) => this.begin(event), options);
    window.addEventListener('pointermove', (event) => isMine(event) && this.move(event), options);
    window.addEventListener('pointerup', (event) => isMine(event) && this.end(true), options);
    // The browser has made something else of it, mostly a movement of the page.
    window.addEventListener('pointercancel', (event) => isMine(event) && this.lose(), options);
    window.addEventListener('blur', () => this.end(false), options);
    const isHeld = () => this.pointer?.isFinger || performance.now() - this.left < AFTER;
    window.addEventListener('contextmenu', (event) => isHeld() && event.preventDefault(), { signal });
    const stay = (event: TouchEvent) => {
      // The browser asks only at the first movement whether the page may go along, in some before it moves the pointer.
      if (this.pointer?.isFinger) this.move(event.touches[0]);
      if ((this.side || this.isStroke) && event.cancelable) event.preventDefault();
    };
    for (const place of places) place.addEventListener('touchmove', stay, { passive: false, signal });
  }

  /** A press on the day is going on, whatever comes of it. */
  get isOn() {
    return !!this.pointer;
  }

  private begin(event: PointerEvent) {
    // A second finger makes the page larger.
    if (this.pointer) return this.end(false);
    if (!event.isPrimary || event.button || !this.day.takes(event)) return;
    this.pointer = { event, isFinger: event.pointerType !== 'mouse' };
    this.timer = window.setTimeout(() => {
      this.side = this.day.sideAt(event);
      if (this.side) this.day.hold(this.side);
      else this.pointer = null;
    }, LONG);
  }

  private move(to: Place) {
    const { event, isFinger } = this.pointer!;
    if (this.isStroke) return void this.day.stroke(to);
    const [x, y] = [Math.abs(to.clientX - event.clientX), Math.abs(to.clientY - event.clientY)];
    if (this.side || Math.hypot(x, y) <= SLIP) return;
    // Up and down a finger always moves the page.
    this.isStroke = (!isFinger || x > y) && this.day.stroke(to, event);
    if (this.isStroke) clearTimeout(this.timer);
    else this.lose();
  }

  private lose() {
    const isMoving = this.pointer!.isFinger && !this.side;
    this.end(false);
    if (isMoving) this.day.grab();
  }

  private end(isTap: boolean) {
    const { pointer, side, isStroke } = this;
    clearTimeout(this.timer);
    this.pointer = null;
    this.side = 0;
    this.isStroke = false;
    if (side && pointer?.isFinger) this.left = performance.now();
    if (side) this.day.hold(0);
    else if (isTap && pointer && !isStroke) this.day.tap(pointer.event);
  }
}
