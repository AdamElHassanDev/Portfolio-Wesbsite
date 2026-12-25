// Takes the moving day away. The page becomes short, and the text somebody is reading stays where it is on the screen.
import type { Chapters } from './chapters.ts';

const root = document.documentElement;

/** The line of text nearest to the middle of the window. */
function beingRead({ sections }: Chapters) {
  const lines = sections.flatMap((section) => [...section.querySelectorAll('[data-panel] :is(h1, h2, p, li, a)')]);
  const away = (line: Element) => {
    const { top, bottom } = line.getBoundingClientRect();
    return bottom > top ? Math.abs(top + bottom - innerHeight) : Infinity;
  };
  return lines.reduce((nearest, line) => (away(line) < away(nearest) ? line : nearest));
}

/** The sunset stays until the picture of the night has arrived. On a broken line that is never. */
function turnToNight() {
  const night = document.querySelector<HTMLImageElement>('[data-night] picture:last-child img')!;
  if (night.getClientRects().length) return;
  root.dataset.dusk = '';
  night.loading = 'eager';
  night.decode().then(
    () => delete root.dataset.dusk,
    () => {},
  );
}

export function goStill(chapters: Chapters) {
  const line = beingRead(chapters);
  const { top } = line.getBoundingClientRect();
  const isAtTop = scrollY < 1;
  turnToNight();
  delete root.dataset.ready;
  delete root.dataset.play;
  root.dataset.mode = 'still';
  // At the top the page stays where it is, or the header would lie on the sign.
  if (!isAtTop) scrollBy({ top: line.getBoundingClientRect().top - top, behavior: 'instant' });
  chapters.measure();
}
