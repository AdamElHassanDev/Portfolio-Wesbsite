// Draws the pictures people see when a link to the site is sent in a chat: node tools/share.ts [options]
//   node tools/share.ts --page home,solar --lang ar --out /tmp/share
// --page   home, solar, electrical, networks, software (default all)
// --lang   en, ar, fr (default all)
// --out    folder for the pictures (default src/assets/share)
// Run it again whenever the scene has changed, and look at the pictures.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { SERVICES } from '../src/content/business.ts';
import { LANGUAGES, type Language } from '../src/i18n/languages.ts';
import { openPage } from './lib/browser.ts';
import { ROOT, serve } from './lib/server.ts';
import type { Shot } from './scene/viewer.ts';
import type { Name } from './share/moments.ts';

/** The size that chats and networks ask for. The scene is drawn at twice the size, so its edges are smooth. */
const SIZE = { width: 1200, height: 630 };

/** WhatsApp fetches the picture on the phone of the sender, which may be on a slow line. */
const MOST_BYTES = 300_000;

const { values } = parseArgs({
  options: {
    page: { type: 'string', default: ['home', ...SERVICES].join() },
    lang: { type: 'string', default: LANGUAGES.join() },
    out: { type: 'string', default: join(ROOT, 'src/assets/share') },
  },
});

/** What tools/scene and tools/share/moments.ts put on the window. */
interface Scene {
  preview(name: Name, language: Language): Shot;
  draw(shot: Shot): number;
}

mkdirSync(values.out, { recursive: true });
const server = await serve();
for (const language of values.lang.split(',') as Language[]) {
  const { page, close } = await openPage(`${server.origin}/tools/scene/index.html?lang=${language}`, SIZE, 2);
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 });
  await page.addScriptTag({ url: '/tools/share/moments.ts', type: 'module' });
  await page.waitForFunction(() => 'preview' in window);
  for (const name of values.page.split(',') as Name[]) {
    const error = await page.evaluate(
      ([name, language]) => {
        const scene = window as unknown as Scene;
        return scene.draw(scene.preview(name, language));
      },
      [name, language] as const,
    );
    if (error) throw new Error(`WebGL error ${error} in ${language}-${name}`);
    const picture = await page.screenshot({ type: 'jpeg', quality: 86, scale: 'css' });
    if (picture.length > MOST_BYTES) throw new Error(`${language}-${name} has ${picture.length} bytes`);
    const file = join(values.out, `${language}-${name}.jpg`);
    writeFileSync(file, picture);
    console.log(`${file}  ${Math.round(picture.length / 1000)} kB`);
  }
  await close();
}
server.close();
