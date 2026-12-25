// The scene as the page uses it: built in two workers, then handed to the graphics card.
import { askForBase, askForRest, getCrew, type Crew } from './hire.ts';
import type { Base } from './parts.ts';
import type { BlockShape } from './render/block.ts';
import type { Frame } from './render/frame.ts';
import { breathe } from './render/gl.ts';
import { Renderer } from './render/renderer.ts';

export { breathe, settled } from './render/gl.ts';
export type { Renderer };

/** The shapes of the scene, and the light that falls on them. */
export interface Built {
  parts: Base;
  light: Uint8Array<ArrayBuffer>[];
  block?: BlockShape;
}

/** Two workers save time. The scene stands without the second one too. */
async function build(
  { builder, shares, rest, stop }: Crew,
  block: Frame['block'],
  isWeak: boolean,
  signal: AbortSignal,
) {
  const base = askForBase(builder, block, isWeak);
  // After its own half the first worker begins with the other one, from its end. Somewhere the two meet. Alone it makes
  // everything, so a helper that is slow, broken or silent never costs any time.
  const rests = [base.then(() => askForRest(builder, shares, true))];
  if (rest) rests.push(rest);
  const stopped = new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  try {
    const [built, more] = await Promise.race([Promise.all([base, Promise.any(rests)]), stopped]);
    return { ...built, parts: { ...built.parts, ...more } };
  } finally {
    stop();
  }
}

/** Rejects when anything is missing: WebGL2, a readable canvas, or one of the files. */
export async function openWorld(canvas: HTMLCanvasElement, order: Frame['block'], signal: AbortSignal) {
  let crew: Crew | undefined;
  let built: ReturnType<typeof build> | undefined;
  await breathe();
  signal.throwIfAborted();
  // A computer is asked with the scene itself, later. On a phone the wrong programs would cost seconds.
  const mayAsk = matchMedia('(pointer: coarse)').matches;
  const make = (isWeak: boolean) => {
    crew = getCrew();
    built = build(crew, order, isWeak, signal);
    const parts = built.then(({ parts }) => parts);
    // The renderer can fail before it looks at the parts. Then nobody is interested in them any more.
    parts.catch(() => undefined);
    return parts;
  };
  try {
    const renderer = await Renderer.create(canvas, make, { mayAsk });
    if (!renderer || !built) throw new Error('there is no graphics card for WebGL2');
    const { light, block } = await built;
    renderer.setLight(light);
    await breathe();
    if (order && block) renderer.putBlock(order, block);
    return renderer;
  } finally {
    crew?.dismiss();
  }
}
