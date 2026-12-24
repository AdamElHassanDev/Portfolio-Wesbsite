// Loads the beginning of a film into the browser's cache, where every player finds it, and measures the line with it.
import type { Film, Quality } from '../../content/films.ts';
import { best, type Box } from './quality.ts';

/** After this time the line is broken, in milliseconds. The smallest beginning needs 9 seconds on 5 kB a second. */
const LIMIT = 30_000;
/** A sharper beginning is here in about a second. If it needs longer, the film starts small and gets sharper later. */
const PATIENCE = 1500;

export interface Beginning {
  /** Resolves when the smallest beginning is here. This is all that is loaded before somebody wants to see the film. */
  ready: Promise<void>;
  /** The address of the list to play, as soon as its beginning is here. */
  list(): Promise<string>;
  cancel(): void;
}

export function begin(film: Film, box: Box): Beginning {
  const folder = `/media/${film.folder}`;
  const [smallest] = film.qualities;
  const choose = () => best(film.qualities, box, line, devicePixelRatio);
  let loading = new AbortController();
  /** Bytes a second, measured again with every part that arrives. */
  let line = 0;
  let list: Promise<string> | undefined;

  async function measure({ body }: Response) {
    const reader = body!.getReader();
    const start = performance.now();
    let bytes = 0;
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      bytes += part.value.length;
      line = (bytes / (performance.now() - start)) * 1000;
    }
  }

  async function load({ name }: Quality, limit: number) {
    const { signal } = (loading = new AbortController());
    const timer = setTimeout(cancel, limit);
    line = 0;
    const get = async (file: string) => {
      const answer = await fetch(`${folder}/${name}/${file}`, { signal });
      if (!answer.ok) throw new Error(`${answer.status} ${answer.url}`);
      return answer;
    };
    const rest = ['head.mp4', 'list.m3u8'].map(async (file) => (await get(file)).arrayBuffer());
    try {
      await Promise.all([get('1.m4s').then(measure), ...rest]);
    } finally {
      clearTimeout(timer);
    }
  }

  function cancel() {
    loading.abort();
  }

  async function decide() {
    await ready;
    const quality = choose();
    if (quality === smallest) return `${folder}/${smallest.name}/list.m3u8`;
    try {
      await load(quality, PATIENCE);
      return `${folder}/${quality.name}/list.m3u8`;
    } catch {
      // The line is slower than it seemed: perhaps the first file came from the cache. What did arrive tells the truth,
      // and this list goes from the smallest size only as far up as that allows.
      return `${folder}/to-${choose().name}.m3u8`;
    }
  }

  // On a line of 60 kB a second, the smallest size is here in less than a second.
  const ready = load(smallest, LIMIT);
  return { ready, list: () => (list ??= decide()), cancel };
}
