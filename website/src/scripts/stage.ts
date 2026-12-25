// The moving day behind the page. The page is complete without it: everything here is an extra that starts late,
// and takes itself away when anything is missing.
import { Chapters } from './stage/chapters.ts';
import { Control } from './stage/control.ts';
import { followFocus } from './stage/focus.ts';
import { goStill } from './stage/still.ts';
import { hireAhead } from '../world/hire.ts';

/** Milliseconds at most that the scene lets a picture go first. */
const PATIENCE = 5000;

/** Whether the picture in the window is still on its way. */
const isComing = () =>
  [...document.querySelectorAll<HTMLImageElement>('[data-still] img')].some((image) => {
    const { top, bottom } = image.getBoundingClientRect();
    return !image.complete && bottom > 0 && top < innerHeight;
  });

/** Resolves when the page is complete and the browser has nothing better to do. */
async function usable() {
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  // Lazy pictures do not count for that. The one in the window comes first all the same. Which one that is can change:
  // the browser leads whoever comes back to their place only now, and what it leaves behind is never loaded.
  for (const start = performance.now(); isComing() && performance.now() - start < PATIENCE;)
    await new Promise((done) => setTimeout(done, 100));
  await new Promise<unknown>((done) => {
    if ('requestIdleCallback' in globalThis) requestIdleCallback(done, { timeout: 2000 });
    else setTimeout(done, 200);
  });
}

/**
 * Beside the pictures a text has only the height of the window. With wider letters, as some readers set them, its last
 * lines and its button would be out of reach. What is missing up to one line is empty space below the text. Words that
 * are set large to fill a column give way first: see components/Chapter.astro.
 */
function isCrowded({ stage, sections, windows }: Chapters) {
  const line = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const room = stage.clientHeight - windows.large + windows.small;
  return sections.some((section) => {
    const panel = section.querySelector('[data-panel]')!;
    const isTooHigh = () => panel.scrollHeight > room + line;
    panel.removeAttribute('data-tight');
    return panel.toggleAttribute('data-tight', isTooHigh()) && isTooHigh();
  });
}

function begin(stage: HTMLElement, player: HTMLElement, sections: HTMLElement[]) {
  const chapters = new Chapters(stage, sections);
  // The name somebody writes on the windows stays in this browser. The keyboard of a phone goes and shows it.
  const naming = document.querySelector('[data-naming]');
  naming?.addEventListener('submit', (event) => {
    event.preventDefault();
    naming.querySelector('input')?.blur();
  });
  // Without a name there is no button that takes it away. Whoever has pressed it with a key goes on in the field.
  naming?.addEventListener('reset', () => {
    if (naming.querySelector('button:focus-visible')) naming.querySelector('input')?.focus();
  });
  if (document.documentElement.dataset.mode !== 'live') return;

  const life = new AbortController();
  const { signal } = life;
  const fail = (reason: unknown) => {
    if (signal.aborted) return;
    life.abort();
    goStill(chapters);
    console.info('The still pictures stay:', reason);
  };

  const control = new Control(player, chapters, signal);
  followFocus(chapters, signal);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  calm.addEventListener('change', () => calm.matches && fail('less movement is wanted'), { signal });

  if (!('OffscreenCanvas' in globalThis)) return fail('the scene cannot be built beside the page');
  /** Resolves when the window has room for a stage. A phone on its side asks for nothing. */
  const roomy = () =>
    new Promise<void>((done) => {
      const look = () => {
        if (!chapters.live) return;
        chapters.onlayout.delete(look);
        done();
      };
      chapters.onlayout.add(look);
      look();
    });
  /** The still page grows with its text. Asked for the first time when the fonts are there. */
  const watch = () => {
    const look = () => chapters.live && isCrowded(chapters) && fail('a text needs more room');
    chapters.onlayout.add(look);
    look();
  };
  usable()
    .then(roomy)
    .then(watch)
    .then(() => {
      if (signal.aborted) return undefined;
      // Somebody who arrives below the day may never come up to it.
      if (!chapters.isOver) hireAhead(signal);
      return import('./stage/show.ts');
    })
    .then((module) => module?.show(chapters, control, fail, signal))
    .catch(fail);
}

const stage = document.querySelector<HTMLElement>('[data-stage]');
const player = document.querySelector<HTMLElement>('[data-player]');
const sections = [...document.querySelectorAll<HTMLElement>('[data-chapter]')];
if (stage && player && sections.length) begin(stage, player, sections);
