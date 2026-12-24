// One film: its states and its button. How each state looks is up to components/Film.astro.
import { FILMS, type FilmName, type Shape } from '../../content/films.ts';
import { begin, type Beginning } from './beginning.ts';
import { isRefusal, open, preparePlayer } from './player.ts';

type State = 'poster' | 'loading' | 'playing' | 'paused' | 'ended' | 'failed';

export interface Film {
  readonly element: HTMLElement;
  /** It moves, or it will as soon as enough of it has arrived. */
  readonly isMoving: boolean;
  /** It may start by itself. */
  readonly isFree: boolean;
  /** From now on only its button starts it. */
  hold(): void;
  /** Loads a small beginning, so that the film can start quickly. */
  prepare(): void;
  play(): void;
  pause(): void;
}

interface Listener {
  /** Somebody pressed the button or the picture. */
  onPress(): void;
  /** The film has come to a stop, for whatever reason. */
  onStop(): void;
}

export function film(
  element: HTMLElement,
  video: HTMLVideoElement,
  button: HTMLButtonElement,
  { onPress, onStop }: Listener,
): Film {
  const shapes = FILMS[element.dataset.film as FilmName];
  const message = element.querySelector<HTMLElement>('[role="status"]')!;
  let state: State = 'poster';
  let isMoving = false;
  let isFree = true;
  let beginning: (Beginning & { shape: Shape }) | undefined;
  let player = new AbortController();

  function show(next: State) {
    state = next;
    element.dataset.state = next;
    message.textContent = next === 'failed' ? message.dataset.failed! : '';
  }

  /** The film has the shape of the picture that the styles show at this moment. */
  const pictureNow = () =>
    [...element.querySelectorAll<HTMLElement>('[data-shape]')].find((picture) => picture.getClientRects().length);
  const shapeNow = () => pictureNow()?.dataset.shape as Shape | undefined;

  function getBeginning() {
    const shape = shapeNow();
    if (beginning || !shape) return beginning;
    preparePlayer();
    const made = { ...begin(shapes[shape]!, element.getBoundingClientRect()), shape };
    // After a failure, the next attempt starts from new.
    made.ready.catch(() => {
      if (beginning === made) beginning = undefined;
    });
    return (beginning = made);
  }

  /**
   * Browsers load nothing inside a <template>, so the sharp picture for the end is only asked for when it is taken out.
   * It waits until the whole film is here, so that they never share a slow line.
   */
  function takeOutLastPicture() {
    const { buffered, duration, ended } = video;
    const isHere = buffered.length > 0 && buffered.end(buffered.length - 1) > duration - 0.1;
    const template = isHere || ended ? pictureNow()?.querySelector('template') : undefined;
    template?.replaceWith(template.content);
  }

  /** Back to the picture. */
  function empty(next: State) {
    player.abort();
    video.removeAttribute('src');
    video.load();
    show(next);
  }

  /** After its end or an error it does not start by itself again. */
  function finish() {
    isMoving = false;
    isFree = false;
    onStop();
  }

  async function start() {
    const made = getBeginning();
    if (!made) return;
    player = new AbortController();
    const { signal } = player;
    show('loading');
    try {
      const list = await made.list();
      if (!signal.aborted) await open(video, list, signal);
      if (!signal.aborted) show('playing');
    } catch (error) {
      if (signal.aborted) return;
      finish();
      // An iPhone with little battery leaves the start to a finger. That is no failure.
      empty(isRefusal(error) ? 'poster' : 'failed');
    }
  }

  /** Brings the film in line with what is wanted. */
  function update() {
    if (state === 'loading') {
      if (!isMoving) empty('poster');
      return;
    }
    if (state === 'poster' || state === 'failed') {
      if (isMoving) void start();
      return;
    }
    // Asks the video, because its events come later than a pause that is followed by a start.
    if (!isMoving) video.pause();
    else if (video.paused) video.play().catch(() => (isMoving = !video.paused));
  }

  /** Until the film moves, every press means "play": some people press twice. */
  function press() {
    onPress();
    isFree = false;
    isMoving = state !== 'playing';
    // Inside the press, so that an iPhone counts what follows as asked for by a finger.
    if (state === 'poster' || state === 'failed') video.load();
    update();
  }

  button.addEventListener('click', press);
  element.querySelector('[data-press]')!.addEventListener('click', press);
  video.addEventListener('playing', () => {
    if (state === 'paused' || state === 'ended') show('playing');
  });
  video.addEventListener('pause', () => {
    // The end has an event of its own, and by now somebody may have started the film again.
    if (state !== 'playing' || video.ended || !video.paused) return;
    isMoving = false;
    show('paused');
  });
  video.addEventListener('timeupdate', takeOutLastPicture);
  video.addEventListener('ended', () => {
    finish();
    show('ended');
  });
  video.addEventListener('error', () => {
    if (state !== 'playing' && state !== 'paused' && state !== 'ended') return;
    finish();
    empty('failed');
  });
  // On a phone that is turned, a film may have another shape.
  new ResizeObserver(() => {
    const shape = shapeNow();
    if (!beginning || !shape || beginning.shape === shape) return;
    beginning.cancel();
    beginning = undefined;
    empty('poster');
    update();
  }).observe(element);

  show('poster');
  return {
    element,
    get isMoving() {
      return isMoving;
    },
    get isFree() {
      return isFree;
    },
    hold() {
      isFree = false;
    },
    prepare() {
      if (state === 'poster') getBeginning();
    },
    play() {
      isMoving = true;
      update();
    },
    pause() {
      if (!isMoving) return;
      isMoving = false;
      update();
      onStop();
    },
  };
}
