// Builds one half of the scene beside the page, so scrolling stays smooth while it happens. See index.ts.
import { unfold } from './light.ts';
import { random } from './math.ts';
import { SHARES, buffers, createBase, sort, type CardArrays } from './parts.ts';
import { createBlock } from './render/block.ts';
import type { Frame } from './render/frame.ts';
import type { Share, Task } from './hire.ts';
import type { Built } from './index.ts';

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

/** Made before the order comes, because only the block of flats depends on the screen. */
async function prepare() {
  const pictures = Promise.all(LIGHT.map(load));
  const parts = createBase();
  scatter(parts.leaves);
  const [soft, exact] = await pictures;
  return { parts, light: await unfold(soft, exact, parts) };
}

// The first word, for hire.ts: the script is here.
postMessage(null);
// The first canvas of a worker waits for the driver of the graphics card. That will be busy with the programs soon.
const isReadable = canRead();
const prepared = isReadable && self.name !== 'helper' ? prepare() : null;
// Nobody listens to it before the order comes.
prepared?.catch(() => undefined);

async function finish(block: Frame['block'], isWeak: boolean): Promise<Built> {
  const { parts, light } = await prepared!;
  const built = { parts: isWeak ? { ...parts, sorted: sort(parts) } : parts, light };
  return { ...built, block: block && createBlock(block.columns, block.rows, block.at) };
}

const send = (made: Built | Share) => postMessage(made, { transfer: buffers(made) });

/** The page has everything it needs. */
let isOver = false;
/** Lets a word from the page in. */
const listen = () => new Promise((done) => setTimeout(done));

async function answer(task: Task) {
  if (!isReadable) throw new Error('the canvas cannot be read');
  if (task.half === 'base') return send(await finish(task.block, task.isWeak));
  const numbers = SHARES.map((_, number) => number);
  for (const number of task.isLast ? numbers.reverse() : numbers) {
    await listen();
    if (isOver) return;
    send({ number, of: SHARES.length, made: SHARES[number](task.language) });
  }
}

addEventListener('message', ({ data }: MessageEvent<Task | null>) => {
  if (!data) isOver = true;
  else answer(data).catch((reason: unknown) => postMessage(String(reason)));
});
