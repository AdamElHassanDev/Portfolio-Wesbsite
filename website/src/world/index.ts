// The scene as the page uses it: built in a worker, then handed to the graphics card.
import type { Language, Parts } from './parts.ts';
import { Renderer } from './render/renderer.ts';

export { settled } from './render/gl.ts';
export type { Renderer };

/** What the worker makes: the shapes and pictures of the scene, and the light that falls on them. */
export interface Built {
  parts: Parts;
  light: Uint8Array<ArrayBuffer>[];
}

function build(language: Language, signal: AbortSignal) {
  const worker = new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module' });
  return new Promise<Built>((resolve, reject) => {
    worker.addEventListener('message', ({ data }: MessageEvent<Built>) => resolve(data));
    worker.addEventListener('error', () => reject(new Error('the scene was not built')));
    signal.addEventListener('abort', () => reject(signal.reason));
    worker.postMessage(language);
  }).finally(() => worker.terminate());
}

/** Rejects when anything is missing: WebGL2, a readable canvas, or one of the files. */
export async function openWorld(canvas: HTMLCanvasElement, language: Language, signal: AbortSignal) {
  const built = build(language, signal);
  const renderer = await Renderer.create(
    canvas,
    built.then(({ parts }) => parts),
  );
  if (!renderer) throw new Error('WebGL2 is missing');
  renderer.setLight((await built).light);
  return renderer;
}
