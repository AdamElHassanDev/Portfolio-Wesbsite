// A photo that is larger than its place passes by, so that everybody sees all of it. While it moves it is a layer of its
// own, which costs memory. So only the photo in the light has one. All others just stand where they are.

/** Less than this share of a photo may stay hidden. Nobody misses it. */
const HIDDEN = 0.02;

export class Pass {
  private readonly item: HTMLElement;
  private readonly image: HTMLElement;
  /** So much of the photo is outside of its place, and on which side. */
  private across = 0;
  private down = 0;
  /** 0 where it begins, 1 at its other end. */
  private at = 0;
  private moving: Animation | undefined;

  constructor(item: HTMLElement) {
    this.item = item;
    this.image = item.querySelector<HTMLElement>('picture img')!;
  }

  /** The place has another shape. The photo goes to its beginning. */
  fit() {
    const style = getComputedStyle(this.item);
    const [across, down] = ['--wide', '--high'].map((name) => 1 - 1 / Number(style.getPropertyValue(name)));
    // By itself it shows its top, and the side where the reading begins. That is the right one in Arabic.
    [this.across, this.down] = [style.direction === 'rtl' ? across : -across, -down];
    this.moving?.cancel();
    this.moving = undefined;
    this.at = 0;
    this.stand();
  }

  /** Goes to the other end in so many seconds, or goes on. */
  play(seconds: number) {
    if (Math.max(Math.abs(this.across), Math.abs(this.down)) < HIDDEN) return;
    this.moving ??= this.image.animate(
      { transform: [this.at, this.goal].map((at) => this.placeOf(at)) },
      { duration: seconds * 1000, easing: 'ease-in-out', fill: 'forwards' },
    );
    if (this.moving.playState === 'paused') this.moving.play();
  }

  pause() {
    if (this.moving?.playState === 'running') this.moving.pause();
  }

  /** Once more: from the end that it has reached, it goes back. */
  again() {
    if (this.moving?.playState === 'finished') this.leave();
  }

  /** The light goes on to another work. The photo stays where it is. */
  leave() {
    if (!this.moving) return;
    this.at += (this.goal - this.at) * (this.moving.effect!.getComputedTiming().progress ?? 0);
    this.stand();
    this.moving.cancel();
    this.moving = undefined;
  }

  private get goal() {
    return this.at < 0.5 ? 1 : 0;
  }

  /** styles/work.css puts it there. The list shows whole photos and does not ask. */
  private stand() {
    this.image.style.setProperty('--pass', this.placeOf(this.at));
  }

  private placeOf(at: number) {
    // Some photos show the work best at the bottom right, and begin there: see content/jobs.ts.
    const isThere = this.item.dataset.begins !== 'bottom right' || this.across > 0;
    const share = isThere ? at : 1 - at;
    return `translate(${100 * share * this.across}%, ${100 * share * this.down}%)`;
  }
}
