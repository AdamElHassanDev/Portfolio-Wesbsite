// The moving day behind the page. The page is complete without it: everything here is an extra that starts late,
// and takes itself away when anything is missing.
import { Chapters } from './stage/chapters.ts';
import { guide } from './stage/links.ts';
import { goStill } from './stage/still.ts';

const end = new AbortController();

/** Takes away everything this script has added to the page. */
export const stop = () => end.abort();

/** Resolves when the page is complete and the browser has nothing better to do. */
async function usable() {
  if (document.readyState !== 'complete') await new Promise((done) => addEventListener('load', done, { once: true }));
  await new Promise<unknown>((done) => {
    if ('requestIdleCallback' in globalThis) requestIdleCallback(done, { timeout: 2000 });
    else setTimeout(done, 200);
  });
}

function begin(stage: HTMLElement, sections: HTMLElement[]) {
  const chapters = new Chapters(stage, sections, end.signal);
  // The name somebody writes on the windows stays in this browser.
  document
    .querySelector('[data-naming]')
    ?.addEventListener('submit', (event) => event.preventDefault(), { signal: end.signal });
  if (document.documentElement.dataset.mode !== 'live') return;

  const life = new AbortController();
  const { signal } = life;
  end.signal.addEventListener('abort', () => life.abort());
  const fail = (reason: unknown) => {
    if (signal.aborted) return;
    life.abort();
    goStill(chapters);
    console.info('The still pictures stay:', reason);
  };

  const button = document.querySelector<HTMLElement>('[data-move]');
  const runs = () => button?.dataset.move !== 'off';
  button?.addEventListener('click', () => (button.dataset.move = runs() ? 'off' : 'on'), { signal });
  guide(chapters, runs, signal);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  calm.addEventListener('change', () => calm.matches && fail('less movement is wanted'), { signal });

  if (!('OffscreenCanvas' in globalThis)) return fail('the scene cannot be built beside the page');
  /** Resolves when the window has room for a stage. A phone on its side asks for nothing. */
  const roomy = () =>
    new Promise<void>((done) => {
      chapters.onlayout = () => chapters.live && done();
      chapters.onlayout();
    });
  usable()
    .then(roomy)
    .then(() => (signal.aborted ? undefined : import('./stage/show.ts')))
    .then((module) => module?.show(chapters, button, fail, signal))
    .catch(fail);
}

const stage = document.querySelector<HTMLElement>('[data-stage]');
const sections = [...document.querySelectorAll<HTMLElement>('[data-chapter]')];
if (stage && sections.length) begin(stage, sections);
