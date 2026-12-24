// Safari before version 26 cannot tie an animation to the scrolling. There scripts/sheets.ts moves the texts of the
// story, and nobody should see a difference.
import type { Page } from '@playwright/test';
import { LAPTOP, MODE, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { settle } from './visit.ts';

/** Where every text stands on the way down, in pixels, and how much of it can be seen, in percent. */
async function way(page: Page) {
  await expect(page.locator('html')).toHaveAttribute(MODE, 'live');
  const found: Record<string, number[]> = {};
  const end = await page.evaluate(() => document.querySelector('#contact')!.getBoundingClientRect().top + scrollY);
  for (let y = 0; y < end; y += 97) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
    await settle(page);
    found[y] = await page.evaluate(() =>
      [...document.querySelectorAll('[data-chapter] > [data-panel]')].flatMap((text) => {
        const { opacity, clipPath } = getComputedStyle(text);
        return [Math.round(text.getBoundingClientRect().top), Math.round(+opacity * 100), clipPath === 'none' ? 1 : 0];
      }),
    );
  }
  return found;
}

for (const size of [PHONE, { width: 820, height: 1180, touch: true }, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    test('each text goes at the same place in browsers that cannot do it alone', async ({ page }) => {
      await page.goto('/');
      const wanted = await way(page);
      // From now on styles and scripts ask for something that no browser knows.
      await page.route(/\.(css|js)$/, async (route) => {
        const response = await route.fetch();
        const body = (await response.text()).replaceAll('animation-timeline', 'animation-of-tomorrow');
        await route.fulfill({ response, body });
      });
      await page.goto('/');
      expect(await page.evaluate(() => document.getAnimations().map((one) => one.playState))).toContain('paused');
      const found = await way(page);
      const wrong = Object.entries(wanted).filter(([y, all]) => all.some((n, i) => Math.abs(n - found[y][i]) > 2));
      expect(wrong.map(([y, all]) => `${y} px down: ${found[y].join()} instead of ${all.join()}`)).toEqual([]);
    });
  });
