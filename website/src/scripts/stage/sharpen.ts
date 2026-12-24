// The second step. Once the scene stands, its surfaces, shadows and edges become clearer, like a lens that finds its
// focus. Whoever has a slow line, saves data or has a slow graphics card keeps the scene as it is.
import type { Picture } from './picture.ts';
import { PHONE } from './quality.ts';
import type { Room } from './room.ts';

/** Milliseconds until a new surface is clear. */
const FADE = 700;
/** Millions of bits in a second. A browser that does not know the line yet says about 1.6, and then the pictures find out. */
const LINE = 1.4;
/** Seconds that a graphics card has to reach its finest level. One that was asleep or busy at first needs a few. */
const PATIENCE = 10;

/** What some browsers tell about the line. */
export interface Line {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}

/** Which pictures of the surfaces this visit gets. `area` is the size of the stage in pixels of the page. */
export function surfacesFor(area: number, line: Line = {}) {
  const { saveData = false, effectiveType = '4g', downlink = LINE } = line;
  if (saveData || effectiveType !== '4g' || downlink < LINE) return null;
  return area < PHONE ? 'small' : 'large';
}

/** Whether the graphics card does everything it is asked for already. Then nothing is added. */
async function isStrong(picture: Picture, signal: AbortSignal) {
  for (let i = 0; i < PATIENCE && !picture.isFinest; i++) {
    await new Promise((done) => setTimeout(done, 1000));
    signal.throwIfAborted();
  }
  return picture.isFinest;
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
  const size = surfacesFor(room.width * room.height, connection);
  let clear = 0;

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
    if (size && (await isStrong(picture, signal))) {
      const fades: Promise<void>[] = [];
      const { refine } = await import('../../world/finer.ts');
      await refine(picture.renderer, { size, signal, rest, arrived: (show) => fades.push(fade(show)) });
      await Promise.all(fades);
      clear = fades.length;
      await rest();
      signal.throwIfAborted();
      await picture.enrich(signal);
      await rest();
      arrange();
      // The edges of the shadows follow by themselves, a little with every picture.
      await fade(() => {});
    }
  } catch (reason) {
    if (!signal.aborted) console.info('The scene stays as it is:', reason);
  }
  if (!signal.aborted) dataset.sharp = String(clear);
}
