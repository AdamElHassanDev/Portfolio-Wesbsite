// What makes the picture clearer once it stands: photo scans of grass, plaster, stone, earth and wood for its surfaces.
// It comes as a script of its own with its own pictures, so the first picture does not wait for any of it.
import { Layers } from './render/layers.ts';
import type { Renderer } from './render/renderer.ts';
import { LAYERS } from './render/shaders/surfaces.ts';

type Surface = (typeof LAYERS)[number];

const PICTURES: Record<Surface, { large: URL; small: URL }> = {
  meadow: {
    large: new URL('../assets/surfaces/surface-meadow.webp', import.meta.url),
    small: new URL('../assets/surfaces/surface-meadow-small.webp', import.meta.url),
  },
  plaster: {
    large: new URL('../assets/surfaces/surface-plaster.webp', import.meta.url),
    small: new URL('../assets/surfaces/surface-plaster-small.webp', import.meta.url),
  },
  stone: {
    large: new URL('../assets/surfaces/surface-stone.webp', import.meta.url),
    small: new URL('../assets/surfaces/surface-stone-small.webp', import.meta.url),
  },
  earth: {
    large: new URL('../assets/surfaces/surface-earth.webp', import.meta.url),
    small: new URL('../assets/surfaces/surface-earth-small.webp', import.meta.url),
  },
  wood: {
    large: new URL('../assets/surfaces/surface-wood.webp', import.meta.url),
    small: new URL('../assets/surfaces/surface-wood-small.webp', import.meta.url),
  },
};
const PIXELS = { large: 1024, small: 512 };
/** A line that needs more milliseconds than this for one picture has better things to do. The others are not asked for. */
const PATIENCE = 1000;

export interface Wish {
  size: 'large' | 'small';
  signal: AbortSignal;
  /** Resolves when the page has nothing better to do. */
  rest: () => Promise<unknown>;
  /** Called for every surface that has arrived. It is not seen until `show` is told how much of it, from 0 to 1. */
  arrived: (show: (share: number) => void) => void;
}

async function load(url: URL, signal: AbortSignal) {
  const answer = await fetch(url, { priority: 'low', signal });
  if (!answer.ok) throw new Error(`${answer.status} for ${url.pathname}`);
  return createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
}

/** Loads one surface after the other, the largest in the picture first. One that is missing stays as it was. */
export async function refine(renderer: Renderer, { size, signal, rest, arrived }: Wish) {
  await rest();
  const layers = await Layers.create(renderer.gl, PIXELS[size], LAYERS.length);
  let longest = 0;
  for (const [i, name] of LAYERS.entries()) {
    await rest();
    signal.throwIfAborted();
    if (longest > PATIENCE) break;
    try {
      const start = performance.now();
      const image = await load(PICTURES[name][size], signal);
      longest = Math.max(longest, performance.now() - start);
      await rest();
      signal.throwIfAborted();
      await layers.put(i, image);
      image.close();
      arrived((share) => (renderer.fine[i] = share));
    } catch (reason) {
      signal.throwIfAborted();
      console.info(`The ${name} stays as it is:`, reason);
    }
  }
  layers.finish();
}
