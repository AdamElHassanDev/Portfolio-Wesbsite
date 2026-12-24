// Calculates the light of the scene again. Needed after every change of its shapes: node tools/bake.ts [samples]
// 256 samples take under a minute and are enough to try something; the site uses 2048 or more.
import { join } from 'node:path';
import { createScene } from '../src/world/scene/index.ts';
import { mark } from './bake/mark.ts';
import { openPage } from './lib/browser.ts';
import { ROOT, serve } from './lib/server.ts';
import { storeLight } from './light.ts';

const samples = Number(process.argv[2] ?? 2048);
const facts = { shapes: mark(createScene().solid), samples };
const server = await serve();
const { page, close } = await openPage(`${server.origin}/tools/bake/index.html?samples=${samples}`, {
  width: 400,
  height: 300,
});
await page.waitForFunction(() => /^(done|failed)/.test(document.title), null, { timeout: 0 });
const [result, rows] = (await page.title()).split(' ');
await close();
server.close();
if (result === 'done') storeLight(join(ROOT, 'tools/output/light.pgm'), Number(rows), facts);
else process.exitCode = 1;
