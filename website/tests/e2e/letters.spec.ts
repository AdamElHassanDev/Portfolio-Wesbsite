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

test.describe('the control of the day', () => {
  test.use({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
  for (const { path } of HOMES)
    for (const share of [1, 1.15, 1.3])
      test(`keeps its three buttons on ${path} with letters of ${Math.round(share * 100)} %`, async ({ page }) => {
        await openEnlarged(page, path, share);
        // In the opening there is no way back yet.
        await page.locator(HOOKS.back).evaluate((back) => back.removeAttribute('hidden'));
        for (const width of [320, 353, 360, 390]) {
          await page.setViewportSize({ width, height: 740 });
          const [strip, ...buttons] = await page
            .locator(`${HOOKS.player}, ${HOOKS.player} :is(a, button)`)
            .evaluateAll((all) =>
              all.map((one) => {
                const { left, right, top, bottom } = one.getBoundingClientRect();
                return { left, right, top, bottom };
              }),
            );
          expect(buttons).toHaveLength(3);
          let from = strip.left;
          for (const { left, right, top, bottom } of buttons.sort((a, b) => a.left - b.left)) {
            expect(Math.min(right - left, bottom - top), `${width} px wide`).toBeGreaterThanOrEqual(44);
            expect(top, `${width} px wide`).toBeGreaterThanOrEqual(strip.top);
            expect(bottom, `${width} px wide`).toBeLessThanOrEqual(strip.bottom + 0.5);
            // Side by side, and none of them on another.
            expect(left, `${width} px wide`).toBeGreaterThanOrEqual(from - 0.5);
            from = right;
          }
          expect(from, `${width} px wide`).toBeLessThanOrEqual(strip.right + 0.5);
        }
      });
});
