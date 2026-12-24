// Links to a chapter. A short way is travelled, so the day passes by. A long one is a jump, which the picture softens.
import type { Chapters } from './chapters.ts';
import { isNear, travel, travelTime } from './day.ts';

/** Whoever touches the page during a journey wants to go somewhere else. */
const INTERRUPTIONS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
/** So far from its readable moment, in chapters, the text of a chapter comes or goes. */
const ASIDE = 0.35;

/** `runs` tells whether things may move. */
export function guide(chapters: Chapters, runs: () => boolean, signal: AbortSignal) {
  let journey = 0;
  const stop = () => cancelAnimationFrame(journey);
  for (const name of INTERRUPTIONS) addEventListener(name, stop, { passive: true, signal });
  signal.addEventListener('abort', stop);

  function go(goal: number, arrive: () => void) {
    const from = chapters.moment;
    const start = performance.now();
    const step = (now: number) => {
      const share = (now - start) / 1000 / travelTime(from, goal);
      chapters.go(travel(from, goal, share));
      if (share < 1) journey = requestAnimationFrame(step);
      else arrive();
    };
    journey = requestAnimationFrame(step);
  }

  document.addEventListener(
    'click',
    (event) => {
      const { target, defaultPrevented, detail, ctrlKey, metaKey, shiftKey, altKey } = event;
      // `detail` is 0 for a key and for a screen reader: those arrive at once.
      if (defaultPrevented || !detail || ctrlKey || metaKey || shiftKey || altKey || !chapters.live || !runs()) return;
      const { hash = '' } = (target as Element).closest<HTMLAnchorElement>('a[href^="#"]') ?? {};
      const chapter = chapters.sections.findIndex(({ id }) => hash === `#${id}`);
      const goal = chapters.readable(Math.max(0, chapter));
      if (chapter < 0 || !isNear(chapters.moment, goal)) return;
      event.preventDefault();
      // The browser writes the address and tells a screen reader where the page is now.
      go(goal, () => (location.hash = hash));
    },
    { signal },
  );

  // Browsers show a link that gets the focus at the very edge of its chapter. This goes on to where it can be read.
  window.addEventListener(
    'keyup',
    ({ key }) => {
      if (key !== 'Tab' || !chapters.live) return;
      const chapter = chapters.sections.findIndex((section) => section.contains(document.activeElement));
      if (chapter < 0) return;
      const after = chapters.moment - chapters.readable(chapter);
      // The text of the last chapter stays until the page ends.
      const isLast = chapter === chapters.sections.length - 1;
      if (after < -ASIDE || (after > ASIDE && !isLast)) chapters.land(chapter);
    },
    { signal },
  );
}
