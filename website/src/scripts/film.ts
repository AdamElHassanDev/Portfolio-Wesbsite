// The films of a page. Each one plays once by itself, as soon as it lies still in front of the visitor. Never do two of
// them move at a time, and a press on a button counts more than all of this.
import { film, type Film } from './film/control.ts';

/** So much of a film has to be in view before it starts by itself. */
const MOST = 0.6;
/** With less than this in view, a film is on its way out. */
const HALF = 0.5;
/**
 * After so many milliseconds without any movement the beginning is loaded, and then the film starts. Whoever passes by
 * loads nothing.
 */
const [LOAD, START] = [250, 500];

const films = new Map<Element, Film>();
/** How much of each film is in view. */
const shares = new Map<Film, number>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Less movement, or less data. Then every film waits for a press on its button. */
function wantsCalm() {
  const { connection } = navigator as { connection?: { saveData?: boolean; effectiveType?: string } };
  return (
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    connection?.saveData === true ||
    /2g/.test(connection?.effectiveType ?? '')
  );
}

/** From the middle of a film to the middle of the window. */
function distance({ element }: Film) {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return Math.hypot(left + right - innerWidth, top + bottom - innerHeight);
}

/** The film that may start now. Of several in view, the one in the middle comes first and the others after it. */
function next() {
  const all = [...films.values()];
  if (document.hidden || wantsCalm() || all.some(({ isMoving }) => isMoving)) return undefined;
  const ready = all.filter((one) => one.isFree && shares.get(one)! >= MOST);
  return ready.sort((a, b) => distance(a) - distance(b))[0];
}

function wait() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    next()?.prepare();
    timer = setTimeout(() => next()?.play(), START - LOAD);
  }, LOAD);
}

/** Whoever presses a button decides alone about the films in view. */
function giveWayTo(pressed: Film) {
  for (const [one, share] of shares) {
    if (share > 0) one.hold();
    if (one !== pressed) one.pause();
  }
  // Perhaps only the edge of it can be seen, in a row that goes off the screen.
  if (!pressed.isMoving) {
    const behavior = wantsCalm() ? 'instant' : 'smooth';
    pressed.element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior });
  }
}

const sight = new IntersectionObserver(
  (entries) => {
    for (const { target, intersectionRatio, intersectionRect } of entries) {
      const one = films.get(target)!;
      // A film that is larger than the window is in view when it fills the window.
      const filled = (intersectionRect.width * intersectionRect.height) / (innerWidth * innerHeight);
      const share = Math.max(intersectionRatio, filled);
      const isLeaving = share < shares.get(one)!;
      shares.set(one, share);
      if (isLeaving && share < HALF) one.pause();
    }
    wait();
  },
  { threshold: Array.from({ length: 11 }, (_, i) => i / 10) },
);

for (const element of document.querySelectorAll<HTMLElement>('[data-film]')) {
  const video = element.querySelector('video');
  const button = element.querySelector('button');
  // On a computer without the films there is only their first picture.
  if (!video || !button) continue;
  const one: Film = film(element, video, button, { onPress: () => giveWayTo(one), onStop: wait });
  films.set(element, one);
  shares.set(one, 0);
  sight.observe(element);
}

// Hears the page and everything inside it that a finger can move.
addEventListener('scroll', wait, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) for (const one of films.values()) one.pause();
  else wait();
});
