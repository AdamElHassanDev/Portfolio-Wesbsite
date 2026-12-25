// The second step. Once the scene stands, its surfaces, shadows and edges become clearer, like a lens that finds its
// focus. Whoever has a slow line, saves data or has a slow graphics card keeps the scene as it is.
import type { Picture } from './picture.ts';
import { PHONE } from './quality.ts';
import type { Room } from './room.ts';

/** Milliseconds until a new surface is clear. */
const FADE = 700;
/** Millions of bits in a second. For a line that it does not know yet, Chrome says 1.31 at least. */
const LINE = 1.3;
/** Smaller files than this, in bytes, tell more about the way to the server than about the line. */
const TELLING = 30_000;
/**
 * Seconds after the start in which a line of one million bits in a second stays free. A quicker one waits less. In the
 * first seconds most visitors decide where to go, and what they choose must not queue behind this.
 */
const CALM = 6;
/**
 * A graphics card that was asleep or busy at first needs some seconds to reach its finest level. After so many the tests
 * and tools do not wait for more.
 */
const PATIENCE = 10;

/** What some browsers tell about the line. */
export interface Line {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}

/**
 * How quickly the larger files of this page have come, in millions of bits in a second. Every browser can tell, also
 * those that say nothing about the line. Files that were here already tell nothing: then nothing speaks against it.
 */
export function speedOf(files: Pick<PerformanceResourceTiming, 'transferSize' | 'responseStart' | 'responseEnd'>[]) {
  const speeds = files
    .filter(({ transferSize }) => transferSize > TELLING)
    .map(({ transferSize, responseStart, responseEnd }) => transferSize / 125 / (responseEnd - responseStart));
  return speeds.length ? Math.max(...speeds) : Infinity;
}

/**
 * Which pictures of the surfaces this visit gets. `area` is the size of the stage in pixels of the page, and `speed` what
 * its files have told about the line.
 */
export function surfacesFor(area: number, line: Line = {}, speed = Infinity) {
  const { saveData = false, effectiveType = '4g', downlink = LINE } = line;
  if (saveData || effectiveType !== '4g' || Math.min(downlink, speed) < LINE) return null;
  return area < PHONE ? 'small' : 'large';
}

/** Whether a click leads away: to another page, to WhatsApp or to a large photo. */
function leaves(target: EventTarget | null) {
  const link = target instanceof Element && target.closest('a');
  return !!link && link.href.split('#')[0] !== location.href.split('#')[0];
}

/** Resolves when the graphics card does everything it is asked for already. Until then nothing is added. */
async function strong(picture: Picture, signal: AbortSignal, late: () => void) {
  for (let i = 0; !picture.isFinest; i++) {
    if (i === PATIENCE) late();
    await new Promise((done) => setTimeout(done, 1000));
    signal.throwIfAborted();
  }
}

/** Resolves when somebody looks at the page and the browser has nothing better to do. */
async function rest() {
  while (document.hidden)
    await new Promise((done) => document.addEventListener('visibilitychange', done, { once: true }));
  await new Promise<unknown>((done) => {
    if ('requestIdleCallback' in globalThis) requestIdleCallback(done, { timeout: 2000 });
    else setTimeout(done, 200);
  });
}

interface Scene {
  picture: Picture;
  room: Room;
  /** Draws soon, if anybody can see it. */
  wake: () => void;
  /** Fits the picture to the page again and draws it at once. */
  arrange: () => void;
  /** Aborted when the scene is closed. */
  signal: AbortSignal;
}

/** Afterwards `data-sharp` says how many surfaces have become clear, for the tests and tools that wait for it. */
export async function sharpen({ picture, room, wake, arrange, signal }: Scene) {
  const { dataset } = document.documentElement;
  signal.addEventListener('abort', () => delete dataset.sharp);
  const { connection } = navigator as { connection?: Line };
  const speed = speedOf(performance.getEntriesByType('resource') as PerformanceResourceTiming[]);
  const size = surfacesFor(room.width * room.height, connection, speed);
  const fades: Promise<void>[] = [];
  // Whoever goes on to something else needs the whole line for it.
  const work = new AbortController();
  signal.addEventListener('abort', () => work.abort());
  document.addEventListener('click', ({ target }) => leaves(target) && work.abort(), { signal });

  /** Goes from 0 to 1, with pictures in between even when nothing else moves. Resolves after the last one. */
  const fade = (show: (share: number) => void) =>
    new Promise<void>((done) => {
      const start = performance.now();
      const next = () => {
        const x = Math.min(1, (performance.now() - start) / FADE);
        show(x * x * (3 - 2 * x));
        wake();
        requestAnimationFrame(x < 1 && !signal.aborted ? next : () => done());
      };
      next();
    });

  try {
    if (size) await new Promise((done) => setTimeout(done, (CALM / speed) * 1000));
    work.signal.throwIfAborted();
    if (size) {
      await strong(picture, work.signal, () => (dataset.sharp = '0'));
      // The plain programs of a weak card know no surfaces.
      if (!picture.renderer.isPlain) {
        const { refine } = await import('../../world/finer.ts');
        picture.isFed = true;
        await refine(picture.renderer, { size, signal: work.signal, rest, arrived: (show) => fades.push(fade(show)) });
        await Promise.all(fades);
        await rest();
        work.signal.throwIfAborted();
      }
      await picture.enrich(work.signal);
      await rest();
      arrange();
      // The edges of the shadows follow by themselves, a little with every picture.
      await fade(() => {});
    }
  } catch (reason) {
    if (!work.signal.aborted) console.info('The scene stays as it is:', reason);
  }
  picture.isFed = false;
  if (!signal.aborted) dataset.sharp = String(fades.length);
}
