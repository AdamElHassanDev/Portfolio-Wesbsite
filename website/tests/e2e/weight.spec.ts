// tools/budget.ts works out what a phone loads first. Here a real browser says whether that is true.
import { openWeights } from '../../tools/budget/weight.ts';
import { HOOKS, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, isScene, site } from './site.ts';

const { weigh, firstView } = openWeights(site);

test.use({ viewport: PHONE, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

for (const { path } of HOMES)
  test(`the first view of ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() =>
      performance.getEntriesByType('resource').map(({ name }) => new URL(name).pathname),
    );
    const guess = firstView(site.pages.find((one) => one.path === path)!);
    const pictures = await page
      .locator(`${HOOKS.still} img:visible`)
      .evaluateAll((all: HTMLImageElement[]) =>
        all
          .filter(({ loading, fetchPriority }) => loading !== 'lazy' || fetchPriority === 'high')
          .map((image) => new URL(image.currentSrc).pathname),
      );
    expect(pictures.length).toBeGreaterThan(0);
    expect(guess.pictures).toEqual(expect.arrayContaining(pictures));

    const of = (pattern: RegExp) => loaded.filter((name) => pattern.test(name) && !isScene(`https://site${name}`));
    const first = [path, ...pictures, ...of(/\.(css|js|woff2)$/)];
    test.info().annotations.push({ type: 'weight', description: `${Math.round(weigh(first) / 1000)} kB` });
    expect(weigh(first)).toBeLessThan(400_000);
    expect(guess.fonts).toEqual(expect.arrayContaining(of(/\.woff2$/)));
    expect(new Set(loaded).size, 'nothing is loaded twice').toBe(loaded.length);
  });
