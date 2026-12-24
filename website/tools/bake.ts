// Calculates the light of the scene again. Needed after every change of its shapes: node tools/bake.ts [samples]
// 256 samples take under a minute and are enough to try something; the site uses 2048.
import { join } from 'node:path';
import { openPage } from './lib/browser.ts';
import { ROOT, serve } from './lib/server.ts';
import { storeLight } from './light.ts';

const samples = process.argv[2] ?? '2048';
const server = await serve();
const { page, close } = await openPage(`${server.origin}/tools/bake/index.html?samples=${samples}`, {
  width: 400,
  height: 300,
});
await page.waitForFunction(() => document.title.startsWith('done'), null, { timeout: 0 });
const rows = Number((await page.title()).split(' ')[1]);
await close();
server.close();
storeLight(join(ROOT, 'tools/output/light.pgm'), rows);
