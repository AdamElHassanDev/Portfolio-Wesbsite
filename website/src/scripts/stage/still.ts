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

export function goStill(chapters: Chapters) {
  const line = beingRead(chapters);
  const { top } = line.getBoundingClientRect();
  delete root.dataset.ready;
  delete root.dataset.play;
  root.dataset.mode = 'still';
  scrollBy({ top: line.getBoundingClientRect().top - top, behavior: 'instant' });
  chapters.measure();
}
