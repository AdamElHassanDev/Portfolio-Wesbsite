// Every page on every screen, in both themes: all text can be read, everything can be pressed, and the WhatsApp button
// is there at every moment on the way down.
import type { Page } from '@playwright/test';
import { LAPTOP, MODE, PHONE, SIZES } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, PAGES, SCENE, type Address } from './site.ts';
import { isQuickScene, openLiving, visit } from './visit.ts';

const QUICK_SIZES = [PHONE, LAPTOP];
const isHome = ({ page }: Address) => page === '';
/** One page of every kind. */
const isExample = ({ page }: Address) =>
  ['', 'solar', 'area', 'area/batroun', 'guides/wifi-stone-house'].includes(page);

for (const size of SIZES) {
  const { width, height, touch = false } = size;
  const hasQuick = QUICK_SIZES.includes(size);
  /** One test for each page. Those that are not quick only run together with all others. */
  const each = (
    pages: Address[],
    isQuick: (one: Address) => boolean,
    look: (page: Page, path: string) => Promise<void>,
  ) => {
    for (const one of pages)
      test(one.path, { tag: hasQuick && isQuick(one) ? [] : ['@full'] }, ({ page }) => look(page, one.path));
  };

  test.describe(`${width} x ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test.describe('as it arrives', () =>
      each(PAGES, isExample, async (page, path) => {
        await page.goto(path);
        expect(await visit(page)).toEqual([]);
      }));

    test.describe('without scripts', () => {
      test.use({ javaScriptEnabled: false });
      each(PAGES, isHome, async (page, path) => {
        await page.goto(path);
        expect(await visit(page, { scripts: false })).toEqual([]);
      });
    });

    test.describe('with still pictures', () => {
      test.use({ reducedMotion: 'reduce' });
      each(HOMES, isHome, async (page, path) => {
        await page.goto(path);
        expect(await visit(page)).toEqual([]);
      });
    });

    test.describe('with the living scene', () => {
      test.use({ living: true });
      test.skip(!SCENE.length, 'this build has no 3D scene');
      if (!hasQuick) return;
      each(
        HOMES,
        (home) => isQuickScene(size, home),
        async (page, path) => {
          test.slow();
          await openLiving(page, path);
          expect(await visit(page)).toEqual([]);
        },
      );
    });
  });
}

/** What browsers leave of the usual screens of laptops, and of tablets that lie on their side. */
const WINDOWS = [
  [1920, 945],
  [1536, 730],
  [1440, 789],
  [1366, 768],
  [1366, 625],
  [1280, 720],
  [1180, 752],
];

test.describe('beside the moving pictures', () => {
  // Without the scene the still pictures would come after a while, whatever the texts need.
  test.use({ living: true });
  for (const { path } of HOMES)
    test(`every text of ${path} has room on laptops and tablets`, async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      for (const [width, height] of WINDOWS) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(150);
        // A text that needs more would bring the still pictures: see scripts/stage.ts.
        await expect(page.locator('html'), `${width} x ${height}`).toHaveAttribute(MODE, 'live');
      }
    });
});

/** As wide as WCAG 1.4.12 lets every reader set the letters. */
const WIDE = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
  p { margin-block-end: 2em !important; }`;

for (const [path, size, decision] of [
  // Words that are set large to fill their column give way, and the day goes on beside them.
  ['/', { width: 1280, height: 720 }, `[${MODE}="live"] #software > [data-tight]`],
  // Beside the moving pictures the texts have no room any more.
  ['/fr/', { width: 1024, height: 768 }, `[${MODE}="still"]`],
  ['/ar/', PHONE, `[${MODE}="live"]`],
  ['/solar/', PHONE, 'html'],
  ['/guides/wifi-stone-house/', PHONE, 'html'],
] as const)
  test(`with wide letters nothing is lost on ${path} at ${size.width} x ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto(path);
    await page.evaluate((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      document.adoptedStyleSheets.push(sheet);
    }, WIDE);
    // The page looks for texts that are too high as soon as the browser has time, and does not change its mind.
    await expect(page.locator(decision)).toBeAttached();
    expect(await visit(page)).toEqual([]);
    await expect(page.locator(decision)).toBeAttached();
  });
