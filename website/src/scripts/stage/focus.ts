// Browsers show a link that gets the focus at the very edge of its chapter. This goes on to where it can be read.
import type { Chapters } from './chapters.ts';

/** So far from its best moment, in chapters, the text of a chapter comes or goes. */
const ASIDE = 0.35;

export function followFocus(chapters: Chapters, signal: AbortSignal) {
  window.addEventListener(
    'keyup',
    ({ key }) => {
      if (key !== 'Tab' || !chapters.live) return;
      const { moment, sections } = chapters;
      const chapter = sections.findIndex((section) => section.contains(document.activeElement));
      if (chapter < 0) return;
      // The text of the last chapter stays until the page goes on.
      const isLast = chapter === sections.length - 1;
      const isShown = isLast ? moment >= chapter : Math.abs(moment - chapters.readable(chapter)) <= ASIDE;
      if (!isShown) chapters.land(chapter);
    },
    { signal },
  );
}
