// Every page on every screen, in both themes: all text can be read, everything can be pressed, and the WhatsApp button
// is there at every moment on the way down.
import type { Page } from '@playwright/test';
import { LAPTOP, PHONE, SIZES } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, PAGES, SCENE, type Address } from './site.ts';
import { isQuickScene, openLiving, visit } from './visit.ts';

const QUICK_SIZES = [PHONE, LAPTOP];
const isHome = ({ page }: Address) => page === '';
const isHomeOrSolar = ({ page }: Address) => ['', 'solar'].includes(page);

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
      each(PAGES, isHomeOrSolar, async (page, path) => {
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
