// A sign that answers a tap on a picture, for a moment and without a word: components/Answer.astro.

/** Milliseconds in which it comes and goes. */
const FLASH = 700;

export class Sign {
  private readonly element: HTMLElement;
  private fading: Animation | null = null;

  constructor(element: HTMLElement) {
    this.element = element;
  }

  /** With one of its points on a place, in pixels from the corner where it lies by itself. 0.5 is its middle. */
  show(sign: string, x: number, y: number, anchorX: number, anchorY = anchorX) {
    this.fading?.cancel();
    this.element.dataset.answer = sign;
    this.element.style.transform = `translate(calc(${x}px - ${anchorX * 100}%), calc(${y}px - ${anchorY * 100}%))`;
  }

  /** What was played stands still now, or goes on. The place is its middle. */
  flash(sign: 'pause' | 'play', x: number, y: number) {
    this.show(sign, x, y, 0.5);
    this.fade({ opacity: [0, 1, 1, 0], offset: [0, 0.12, 0.6, 1] }, FLASH);
  }

  fade(frames: PropertyIndexedKeyframes, duration: number) {
    const { element } = this;
    if (!element.dataset.answer) return;
    const fading = (this.fading = element.animate(frames, duration));
    fading.onfinish = () => (element.dataset.answer = '');
  }
}
