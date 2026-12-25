// Compares the words that stand on pictures with photos of what is behind them.
import type { Page } from '@playwright/test';
import { startColours } from './page/colours.ts';
import { openEyes } from './page/eyes.ts';
import { down } from './visit.ts';

/** Hides all words, and shows them again. The surfaces under them stay. */
const hideWords = (page: Page, hide: boolean) =>
  page.evaluate((now) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`
      * { color: transparent !important; transition: none !important }
      text { fill: transparent !important }
    `);
    if (now) document.adoptedStyleSheets.push(sheet);
    else document.adoptedStyleSheets.pop();
  }, hide);

/** The part of the screen with these boxes in it, in whole points. */
function around(boxes: { x: number; y: number; width: number; height: number }[]) {
  const [x, y] = [Math.min(...boxes.map((box) => box.x)), Math.min(...boxes.map((box) => box.y))].map(Math.floor);
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x, y, width: Math.ceil(right) - x, height: Math.ceil(bottom) - y };
}

/** Goes down a page. Returns the lines on pictures that are too pale, and how many lines on pictures it has seen. */
export async function readPictures(page: Page, themes: ('light' | 'dark')[] = ['light', 'dark'], walk = down) {
  const colours = await page.evaluateHandle(startColours, await openEyes(page));
  /** The least contrast every pale line had on the way down. */
  const worst = new Map<string, number>();
  let seen = 0;
  for (const theme of themes) {
    await page.emulateMedia({ colorScheme: theme });
    await walk(page, async () => {
      await page.waitForFunction(() =>
        [...document.images].every((image) => {
          const { top, bottom, left, right, width } = image.getBoundingClientRect();
          const { clientWidth } = document.documentElement;
          // The next picture of our work waits just beside the window, on a laptop below the scroll bar.
          const isHidden = !width || bottom < 1 || top > innerHeight - 1 || right < 1 || left > clientWidth - 1;
          return isHidden || image.complete;
        }),
      );
      const lines = await colours.evaluate((all) => all.onPictures());
      if (!lines.length) return;
      seen += lines.length;
      const clip = around(lines.map(({ box }) => box));
      await hideWords(page, true);
      const data = (await page.screenshot({ clip })).toString('base64');
      await hideWords(page, false);
      const pale = await colours.evaluate((all, asked) => all.compare(asked.lines, asked.photo), {
        lines,
        photo: { ...clip, data },
      });
      for (const { text, contrast } of pale) worst.set(text, Math.min(contrast, worst.get(text) ?? Infinity));
    });
  }
  const faults = [...worst].map(([text, contrast]) => `"${text}" is pale on its picture: ${contrast.toFixed(1)} to 1`);
  return { faults, seen };
}
