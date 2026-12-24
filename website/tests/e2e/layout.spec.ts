// Every page on every screen, in both themes: all text can be read, everything can be pressed, and the WhatsApp button
// is there at every moment on the way down.
import { LAPTOP, PHONE, SIZES } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { PAGES, SCENE } from './site.ts';
import { openLiving, visit } from './visit.ts';

const HOME = [''];
/** The quick tests see the home page and one other page on a phone and on a laptop. */
const QUICK_PAGES = ['', 'solar'];
const QUICK_SIZES = [PHONE, LAPTOP];

for (const size of SIZES) {
  const { width, height, touch = false } = size;
  const each = (check: (path: string) => Parameters<typeof test>[2], only?: string[]) => {
    for (const { path, page } of PAGES.filter((one) => !only || only.includes(one.page))) {
      const isQuick = QUICK_SIZES.includes(size) && QUICK_PAGES.includes(page);
      test(path, { tag: isQuick ? [] : ['@full'] }, check(path));
    }
  };

  test.describe(`${width} x ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test.describe('as it arrives', () =>
      each((path) => async ({ page }) => {
        await page.goto(path);
        expect(await visit(page)).toEqual([]);
      }));

    test.describe('without scripts', () => {
      test.use({ javaScriptEnabled: false });
      each((path) => async ({ page }) => {
        await page.goto(path);
        expect(await visit(page, { scripts: false })).toEqual([]);
      });
    });

    test.describe('with still pictures', () => {
      test.use({ reducedMotion: 'reduce' });
      each(
        (path) =>
          async ({ page }) => {
            await page.goto(path);
            expect(await visit(page)).toEqual([]);
          },
        HOME,
      );
    });

    test.describe('with the living scene', () => {
      test.use({ living: true });
      test.skip(!SCENE.length, 'this build has no 3D scene');
      if (!QUICK_SIZES.includes(size)) return;
      each(
        (path) =>
          async ({ page }) => {
            test.slow();
            await openLiving(page, path);
            expect(await visit(page)).toEqual([]);
          },
        HOME,
      );
    });
  });
}
