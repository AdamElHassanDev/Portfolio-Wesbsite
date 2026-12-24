// Many apps on Android open links in a window of their own. There the letters have the size that is set for the device,
// and everything else keeps its size, also what is measured in "rem". Chrome alone cannot do that, so this test does it.
import type { Page } from '@playwright/test';
import { HOOKS, PHONE, SIZES } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, PAGES } from './site.ts';
import { visit } from './visit.ts';

/** Opens a page and enlarges all letters and nothing else. */
async function openEnlarged(page: Page, path: string, share: number) {
  // The first script chooses between the living and the still page, long before the letters can be changed here.
  await page.addInitScript((share) => {
    const real = window.getComputedStyle;
    window.getComputedStyle = (...asked) =>
      document.body ? real(...asked) : ({ fontSize: `${16 * share}px` } as CSSStyleDeclaration);
  }, share);
  await page.goto(path);
  await page.evaluate((share) => {
    // Styles see it in the height of a line.
    document.documentElement.style.lineHeight = String(share);
    const all = [...document.querySelectorAll<HTMLElement | SVGElement>('body, body *')];
    const sizes = all.map((element) => parseFloat(getComputedStyle(element).fontSize) * share);
    all.forEach((element, i) => element.style.setProperty('font-size', `${sizes[i]}px`, 'important'));
  }, share);
}

const SMALL = SIZES[0];

for (const size of [PHONE, SMALL])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: true, hasTouch: true });
    for (const share of size === SMALL ? [1.15, 1.3, 1.5] : [1.15, 1.3, 1.5, 2])
      test.describe(`letters of ${Math.round(share * 100)} %`, () => {
        for (const { path, page: name } of PAGES)
          test(path, { tag: name === '' && size === PHONE && share !== 1.15 ? [] : ['@full'] }, async ({ page }) => {
            await openEnlarged(page, path, share);
            expect(await visit(page)).toEqual([]);
          });
      });
  });

test.describe('twice as large on the smallest phone', () => {
  test.use({ viewport: SMALL, isMobile: true, hasTouch: true });
  for (const { path } of HOMES)
    test(`the button for WhatsApp stays whole on ${path}`, async ({ page }) => {
      await openEnlarged(page, path, 2);
      await expect(page.locator('.bar').locator(HOOKS.whatsapp)).toBeInViewport({ ratio: 1 });
    });
});
