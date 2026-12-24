// Builds one half of the scene beside the page, so scrolling stays smooth while it happens. See index.ts.
import { unfold } from './light.ts';
import { random } from './math.ts';
import { buffers, createBase, createRest, type CardArrays } from './parts.ts';
import { createBlock } from './render/block.ts';
import type { Built, Task } from './index.ts';

const LIGHT = [
  new URL('../assets/world/light.webp', import.meta.url),
  new URL('../assets/world/light-exact.webp', import.meta.url),
];

/** Some browsers refuse to read a canvas, or answer with noise against tracking. Letters and leaves would be wrong. */
function canRead() {
  const g = new OffscreenCanvas(2, 2).getContext('2d', { willReadFrequently: true });
  if (!g) return false;
  g.fillStyle = 'rgb(200 100 50)';
  g.fillRect(0, 0, 2, 2);
  const pixel = g.getImageData(1, 1, 1, 1).data;
  return [200, 100, 50, 255].every((value, i) => Math.abs(pixel[i] - value) < 4);
}

/** Mixes the order of the leaves, so drawing only some of them makes every tree thinner instead of losing the last trees. */
function scatter({ centre, right, up, normal, colour, light, casting, count }: CardArrays) {
  const r = random(3);
  const order = Array.from({ length: count }, (_, i) => i);
  // The grass throws no shadow and stays behind the leaves that do.
  for (const [from, to] of [
    [0, casting],
    [casting, count],
  ])
    for (let i = to - 1; i > from; i--) {
      const other = from + Math.floor(r() * (i - from + 1));
      [order[i], order[other]] = [order[other], order[i]];
    }
  for (const list of [centre, right, up, normal, colour, light]) {
    const size = list.length / count;
    const before = list.slice();
    order.forEach((from, to) => {
      for (let k = 0; k < size; k++) list[to * size + k] = before[from * size + k];
    });
  }
}

async function load(url: URL) {
  const answer = await fetch(url, { priority: 'low' });
  if (!answer.ok) throw new Error(`${answer.status} for the light`);
  return answer.blob();
}

/** Asked for at once, while the page still prepares its order. The helper from hire.ts makes nothing with light. */
const pictures = self.name !== 'helper' && canRead() && Promise.all(LIGHT.map(load));
// Nobody listens to it before the order comes.
if (pictures) pictures.catch(() => undefined);

async function build({ language, block }: Task): Promise<Built> {
  if (!pictures) throw new Error('the canvas cannot be read');
  const parts = createBase(language);
  scatter(parts.leaves);
  const [soft, exact] = await pictures;
  return {
    parts,
    light: await unfold(soft, exact, parts),
    block: block && createBlock(block.columns, block.rows, block.at),
  };
}

async function answer(task: Task) {
  const made = task.half === 'base' ? await build(task) : createRest(task.language);
  postMessage(made, { transfer: buffers(made) });
}

addEventListener('message', ({ data }: MessageEvent<Task>) => {
  answer(data).catch((reason: unknown) => postMessage(String(reason)));
});
