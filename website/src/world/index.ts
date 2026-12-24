// The scene as the page uses it: built in a worker, then handed to the graphics card.
import type { Language, Parts } from './parts.ts';
import type { BlockShape } from './render/block.ts';
import type { Frame } from './render/frame.ts';
import { breathe } from './render/gl.ts';
import { Renderer } from './render/renderer.ts';

export { breathe, settled } from './render/gl.ts';
export type { Renderer };

/** What the worker is asked for. How many windows the apartment block has depends on the screen. */
export interface Order {
  language: Language;
  block: Frame['block'];
}

/** What the worker makes: the shapes and pictures of the scene, and the light that falls on them. */
export interface Built {
  parts: Parts;
  light: Uint8Array<ArrayBuffer>[];
  block?: BlockShape;
}

async function build(order: Order, signal: AbortSignal) {
  const worker = new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<Built>((resolve, reject) => {
      // Instead of the scene, the worker can send the reason why there is none.
      worker.addEventListener('message', ({ data }: MessageEvent<Built | string>) =>
        typeof data === 'string' ? reject(new Error(data)) : resolve(data),
      );
      worker.addEventListener('error', () => reject(new Error('the builder of the scene did not start')));
      signal.addEventListener('abort', () => reject(signal.reason));
      worker.postMessage(order);
    });
  } finally {
    worker.terminate();
  }
}

/** Rejects when anything is missing: WebGL2, a readable canvas, or one of the files. */
export async function openWorld(canvas: HTMLCanvasElement, order: Order, signal: AbortSignal) {
  let built: Promise<Built> | undefined;
  await breathe();
  signal.throwIfAborted();
  const renderer = await Renderer.create(canvas, () => {
    built = build(order, signal);
    const parts = built.then(({ parts }) => parts);
    // The renderer can fail before it looks at the parts. Then nobody is interested in them any more.
    parts.catch(() => undefined);
    return parts;
  });
  if (!renderer || !built) throw new Error('there is no graphics card for WebGL2');
  const { light, block } = await built;
  renderer.setLight(light);
  await breathe();
  if (order.block && block) renderer.putBlock(order.block, block);
  return renderer;
}
