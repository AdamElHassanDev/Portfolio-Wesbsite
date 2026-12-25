// Our work in one row of windows, each of them filled by a group of pictures: see compose.ts. A finger moves the row as
// it moves everything else in a browser. For the buttons, the line and the show one window slides out and another in.
import { compose, type Group, type Place } from './compose.ts';

/** How long a window slides, in milliseconds. It sets off softly and takes its time to arrive. */
const SLIDE = 900;
const EASING = 'cubic-bezier(0.6, 0, 0.12, 1)';
/** The bars of a browser come and go and make the window higher or lower, by less than this. Then no picture moves. */
const ALIKE = 0.3;

/** 1 leads to what comes next, -1 back, and 0 goes there without any way. */
export type Way = -1 | 0 | 1;

/** The real picture of a work, not the tiny one that stands there first. A film may have two. */
const picturesOf = (item: HTMLElement) => [...item.querySelectorAll<HTMLImageElement>('picture img')];

/** Width divided by height. */
const shapeOf = (image: HTMLImageElement) => Number(image.getAttribute('width')) / Number(image.getAttribute('height'));

/** How different two shapes are: 0 for the same one, and equal for twice as wide and twice as high. */
const distance = (one: number, other: number) => Math.abs(Math.log(one / other));

export class Row {
  /** Called when a finger has brought another window into sight, with the first work in it. */
  onturn: (at: number) => void = () => {};
  /** Called when all works have their places, and again when the window has changed. */
  onarrange: () => void = () => {};
  private readonly element: HTMLElement;
  private readonly items: HTMLElement[];
  private readonly shapes: number[][];
  /** Which of them have words to read. */
  private readonly words: boolean[];
  /** What slides along with the first window. */
  private readonly title: HTMLElement;
  private groups: Group[] = [];
  /** The shape of the window for which they were put together. */
  private shape = 0;
  /** Its width in pixels now. */
  private width = 0;
  /** The window that is in sight, or on its way. */
  private present = 0;
  private slides: Animation[] = [];
  /** Arabic runs from right to left, and there browsers count to the left with negative numbers. */
  private readonly side = document.dir === 'rtl' ? -1 : 1;

  constructor(element: HTMLElement, items: HTMLElement[], signal: AbortSignal) {
    [this.element, this.items] = [element, items];
    this.shapes = items.map((item) => picturesOf(item).map(shapeOf));
    this.words = items.map((item) => 'text' in item.dataset);
    this.title = element.querySelector<HTMLElement>('[data-title]')!;
    element.addEventListener('scroll', () => this.turn(), { passive: true, signal });
    // A finger takes over at once.
    element.addEventListener('pointerdown', () => this.settle(), { passive: true, signal });
    const watch = new ResizeObserver(() => this.arrange());
    watch.observe(element);
    signal.addEventListener('abort', () => watch.disconnect());
  }

  /** The work in sight before they are put together. Until then every one has a window for itself. */
  get found() {
    const { scrollLeft, clientWidth } = this.element;
    return Math.round(Math.abs(scrollLeft) / (clientWidth || 1));
  }

  /** The works that share the window with this one, and it, by their numbers. */
  together(at: number) {
    const { first, places } = this.groups[this.windowOf(at)];
    return places.map((_, i) => first + i);
  }

  /** The place of a work in its window. */
  placeOf(at: number): Place {
    const { first, places } = this.groups[this.windowOf(at)];
    return places[at - first];
  }

  /** Brings a work into the window. */
  go(at: number, way: Way) {
    const { element, side, present: from } = this;
    const to = (this.present = this.windowOf(at));
    this.settle();
    element.scrollTo({ left: side * to * element.clientWidth, behavior: 'instant' });
    if (from === to || !way) return;
    // The browser is there already. Both windows start where they were, as if they were still on their way.
    this.slide(from, to - from, to - from - way);
    this.slide(to, way, 0);
  }

  /** Gives every work its place. */
  arrange() {
    const { clientWidth: width, clientHeight: height } = this.element;
    if (!width || !height) return;
    if (width !== this.width || distance(width / height, this.shape) > ALIKE) {
      this.shape = width / height;
      this.groups = compose(this.shapes, this.shape, this.words);
      this.element.style.setProperty('--windows', String(this.groups.length));
    }
    this.width = width;
    this.groups.forEach(({ first, places }, window) =>
      places.forEach((place, i) => {
        const item = this.items[first + i];
        /** How much wider than its place the picture is. */
        const more = this.fill(first + i, place) / ((place.width * width) / (place.height * height));
        const values = {
          x: window + place.x,
          y: place.y,
          width: place.width,
          height: place.height,
          // So many times its place a photo is large when it fills it.
          wide: Math.max(1, more),
          high: Math.max(1, 1 / more),
        };
        for (const [name, value] of Object.entries(values)) item.style.setProperty(`--${name}`, String(value));
        item.dataset.place = !i ? 'first' : place.x ? 'beside' : 'below';
      }),
    );
    this.onarrange();
  }

  /** Two fingers have enlarged the page so many times. The pictures in sight need more pixels, and stay in their place. */
  enlarge(scale: number) {
    const { first, places } = this.groups[this.present];
    places.forEach((place, i) => this.fill(first + i, place, scale));
    this.go(first, 0);
  }

  /** Chooses the picture for a place and tells the browser how large it will be seen. Returns its shape. */
  private fill(at: number, { width, height }: Place, scale = 1) {
    const [across, high] = [width * this.element.clientWidth, height * this.element.clientHeight];
    const [item, shapes] = [this.items[at], this.shapes[at]];
    const nearer = (best: number, one: number) =>
      distance(one, across / high) < distance(best, across / high) ? one : best;
    const shape = shapes.reduce(nearer);
    const film = item.querySelector<HTMLElement>('[data-film]');
    if (film && shapes.length > 1) film.dataset.chosen = shape > 1 ? 'wide' : 'tall';
    const sizes = `${Math.ceil(scale * Math.max(across, high * shape))}px`;
    for (const picture of item.querySelectorAll<HTMLImageElement | HTMLSourceElement>('picture > *'))
      if (picture.sizes !== sizes) picture.sizes = sizes;
    return shape;
  }

  /** A finger has moved the row. */
  private turn() {
    const { scrollLeft, clientWidth } = this.element;
    const now = Math.round(Math.abs(scrollLeft) / clientWidth);
    // A window that has just changed scrolls by itself, before anything has its new place.
    if (clientWidth !== this.width || now === this.present || !this.groups[now]) return;
    this.present = now;
    this.onturn(this.groups[now].first);
  }

  /** Moves everything in a window sideways, in widths of it. */
  private slide(window: number, start: number, end: number) {
    const { element, side } = this;
    const figures = this.together(this.groups[window].first).map((at) => this.items[at].querySelector('figure')!);
    const transform = [start, end].map((shift) => `translateX(${shift * side * element.clientWidth}px)`);
    for (const part of window ? figures : [this.title, ...figures])
      this.slides.push(part.animate({ transform }, { duration: SLIDE, easing: EASING }));
  }

  private settle() {
    for (const slide of this.slides) slide.cancel();
    this.slides = [];
  }

  private windowOf(at: number) {
    return this.groups.findLastIndex(({ first }) => first <= at);
  }
}
