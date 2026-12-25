// One film of our work. Its picture is always there: the last one of the film, because that shows the finished work. The
// film comes up softly over it, and at its end only the picture is left, which looks the same. So it can begin again
// without a jump. How that looks is up to components/Film.astro.
import { FILMS, type FilmName, type Shape } from '../../content/films.ts';
import { begin, type Beginning } from './beginning.ts';
import { isRefusal, open, preparePlayer } from './player.ts';

/**
 * still: only the picture. loading: still the picture, but the film is on its way. moving: the film, also while it is
 * paused. over: the picture again, after the end. refused: the picture, until a finger asks for the film. broken: the film
 * cannot be shown here, or not now.
 */
export type State = 'still' | 'loading' | 'moving' | 'over' | 'refused' | 'broken';

/** When the film has faded out, after so many milliseconds, its memory goes back to the device. */
const FADED = 900;

export class Film {
  private readonly element: HTMLElement;
  private readonly video: HTMLVideoElement;
  private readonly pictures: HTMLImageElement[];
  /** What the last picture shows, for somebody who cannot see it. While the film plays, it says what the film shows. */
  private readonly still: string;
  private now: State = 'still';
  /** The film has the shape of the picture that the styles show. */
  private shape: Shape | undefined;
  private beginning: (Beginning & { shape: Shape }) | undefined;
  private player = new AbortController();
  private timer = 0;

  constructor(element: HTMLElement, video: HTMLVideoElement) {
    this.element = element;
    this.video = video;
    this.pictures = [...element.querySelectorAll<HTMLImageElement>('picture img')];
    this.still = this.pictures[0].alt;
    video.addEventListener('ended', () => this.now === 'moving' && this.show('over'));
    video.addEventListener('error', () => {
      if (this.now === 'moving' || this.now === 'over') this.empty('broken');
    });
    this.fit();
  }

  get state() {
    return this.now;
  }

  /** In seconds. */
  get length() {
    return this.film?.seconds ?? 0;
  }

  /** Seconds since its beginning. */
  get second() {
    return this.now === 'moving' ? this.video.currentTime : 0;
  }

  /** Loads a small beginning, so that the film can start quickly. */
  prepare() {
    this.load();
  }

  /** Starts it, or lets it go on. */
  play() {
    if (['still', 'refused', 'broken'].includes(this.now)) void this.start();
    else if (this.now === 'moving' && this.video.paused) this.video.play().catch(() => {});
  }

  /** From the beginning, after its end. The picture stays until the first moment is on the screen. */
  again() {
    if (this.now !== 'over') return;
    this.show('loading');
    this.video.currentTime = 0;
    void this.follow(this.video.play());
  }

  /** Stops it where it is. */
  pause() {
    if (this.now === 'loading') this.empty('still');
    else this.video.pause();
  }

  /** It fades, and only the picture is left. What has arrived stays in the memory of the browser. */
  leave() {
    if (this.now === 'loading') this.empty('still');
    if (this.now === 'still') return;
    this.video.pause();
    this.show('still');
    this.timer = window.setTimeout(() => this.empty('still'), FADED);
  }

  /** The window has changed. A film in another shape is another film: then this is true. */
  fit() {
    const pictures = [...this.element.querySelectorAll<HTMLElement>('[data-shape]')];
    const shape = pictures.find((picture) => picture.getClientRects().length)?.dataset.shape as Shape | undefined;
    if (!shape || shape === this.shape) return false;
    this.shape = shape;
    this.beginning?.cancel();
    this.beginning = undefined;
    this.empty('still');
    return true;
  }

  private get film() {
    return this.shape && FILMS[this.element.dataset.film as FilmName][this.shape];
  }

  private show(state: State) {
    clearTimeout(this.timer);
    this.now = state;
    this.element.dataset.state = state;
    const words = state === 'moving' || state === 'over' ? this.element.dataset.label! : this.still;
    for (const picture of this.pictures) picture.alt = words;
  }

  private load() {
    const { film, shape } = this;
    if (this.beginning || !film || !shape) return this.beginning;
    preparePlayer();
    const made = { ...begin(film, this.element.getBoundingClientRect()), shape };
    // After a failure, the next attempt starts from new.
    made.ready.catch(() => {
      if (this.beginning === made) this.beginning = undefined;
    });
    return (this.beginning = made);
  }

  private async start() {
    const made = this.load();
    if (!made) return;
    // An iPhone with little battery leaves the start to a finger. If this is one, the video has to hear of it at once.
    this.empty('loading');
    this.player = new AbortController();
    const { signal } = this.player;
    await this.follow(made.list().then((list) => (signal.aborted ? undefined : open(this.video, list, signal))));
  }

  /** Shows the film as soon as it moves. */
  private async follow(starting: Promise<void>) {
    const { signal } = this.player;
    try {
      await starting;
      if (!signal.aborted) this.show('moving');
    } catch (error) {
      if (!signal.aborted) this.empty(isRefusal(error) ? 'refused' : 'broken');
    }
  }

  /** Back to the picture. */
  private empty(state: State) {
    this.player.abort();
    this.video.removeAttribute('src');
    this.video.load();
    this.show(state);
  }
}
