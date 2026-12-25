// The scene as the page uses it: built in two workers, then handed to the graphics card.
import { getBuilder, getHelper } from './hire.ts';
import type { Base, Language, Rest } from './parts.ts';
import type { BlockShape } from './render/block.ts';
import type { Frame } from './render/frame.ts';
import { breathe } from './render/gl.ts';
import { Renderer } from './render/renderer.ts';

export { breathe, settled } from './render/gl.ts';
export type { Renderer };

/** What the scene depends on. How many windows the apartment block has depends on the screen. */
export interface Order {
  language: Language;
  block: Frame['block'];
}

/** What one worker is asked for. */
export interface Task extends Order {
  half: 'base' | 'rest';
}

/** The larger half: the shapes and pictures of the scene, and the light that falls on them. */
export interface Built {
  parts: Base;
  light: Uint8Array<ArrayBuffer>[];
  block?: BlockShape;
}

const ask = <Half>(worker: Worker, task: Task) =>
  new Promise<Half>((resolve, reject) => {
    // Instead of its half, the worker can send the reason why there is none.
    worker.onmessage = ({ data }: MessageEvent<Half | string>) =>
      typeof data === 'string' ? reject(new Error(data)) : resolve(data);
    worker.onerror = () => reject(new Error('the builder of the scene did not start'));
    worker.postMessage(task);
  });

/** Two workers save time. The scene stands without the second one too. */
async function build(order: Order, signal: AbortSignal) {
  const builder = getBuilder();
  const helper = getHelper();
  const base = ask<Built>(builder, { ...order, half: 'base' });
  const makeRest = (worker: Worker) => ask<Rest>(worker, { ...order, half: 'rest' });
  // After its own half the first worker begins with the other one. The quicker answer counts, so a helper that is slow,
  // broken or silent never costs any time.
  const rest = [base.then(() => makeRest(builder))];
  if (helper) rest.push(makeRest(helper).finally(() => helper.terminate()));
  const stopped = new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  try {
    const [built, more] = await Promise.race([Promise.all([base, Promise.any(rest)]), stopped]);
    return { ...built, parts: { ...built.parts, ...more } };
  } finally {
    builder.terminate();
    helper?.terminate();
  }
}

/** Rejects when anything is missing: WebGL2, a readable canvas, or one of the files. */
export async function openWorld(canvas: HTMLCanvasElement, order: Order, signal: AbortSignal) {
  let built: ReturnType<typeof build> | undefined;
  await breathe();
  signal.throwIfAborted();
  // A computer is asked with the scene itself, later. On a phone the wrong programs would cost seconds.
  const mayAsk = matchMedia('(pointer: coarse)').matches;
  const make = () => {
    built = build(order, signal);
    const parts = built.then(({ parts }) => parts);
    // The renderer can fail before it looks at the parts. Then nobody is interested in them any more.
    parts.catch(() => undefined);
    return parts;
  };
  const renderer = await Renderer.create(canvas, make, { mayAsk });
  if (!renderer || !built) throw new Error('there is no graphics card for WebGL2');
  const { light, block } = await built;
  renderer.setLight(light);
  await breathe();
  if (order.block && block) renderer.putBlock(order.block, block);
  return renderer;
}
