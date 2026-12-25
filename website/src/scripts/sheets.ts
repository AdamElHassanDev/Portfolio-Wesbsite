// In the living story each text goes before the next one comes: see the end of styles/story.css. Browsers do that alone
// if they can tie an animation to the scrolling. Safari learned it in version 26. For older ones this moves the texts.
import { SHEET, WORDS } from '../story/leaving.ts';

const chapters = [...document.querySelectorAll<HTMLElement>('[data-chapter]:not([data-chapter="contact"])')];

function moveTexts() {
  const root = document.documentElement;
  if (root.dataset.mode !== 'live') return;
  const { scrollPaddingBlockStart, scrollPaddingBlockEnd } = getComputedStyle(root);
  const top = parseFloat(scrollPaddingBlockStart) || 0;
  const room = innerHeight - top - (parseFloat(scrollPaddingBlockEnd) || 0);
  for (const chapter of chapters) {
    const box = chapter.getBoundingClientRect();
    /** While it goes past, the chapter fills the room between the bars. */
    const way = box.height - room;
    const [from, to] =
      chapter.dataset.chapter === 'open' ? WORDS.map((part) => part * way) : [way - SHEET * innerHeight, way];
    const gone = Math.min(1, Math.max(0, (top - box.top - from) / (to - from)));
    // The animation takes a second and stands still, so its delay says which moment of it is shown.
    chapter.querySelector<HTMLElement>(':scope > [data-panel]')!.style.animationDelay = `${-gone}s`;
  }
}

if (!CSS.supports('animation-timeline: view()')) {
  addEventListener('scroll', moveTexts, { passive: true });
  addEventListener('resize', moveTexts);
  moveTexts();
}
