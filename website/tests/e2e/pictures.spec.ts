// Words that stand on a picture must stand out from it, on the still pictures and on the living scene, day and night.
import { HOOKS, LAPTOP, MODE, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { readPictures } from './photos.ts';
import { HOMES, PAGES, SCENE } from './site.ts';
import { isQuickScene, openLiving } from './visit.ts';

for (const size of [PHONE, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    test.describe('on still pictures', () => {
      test.use({ reducedMotion: 'reduce' });
      for (const { path, page: name } of PAGES)
        test(path, { tag: name === '' ? [] : ['@full'] }, async ({ page }) => {
          await page.goto(path);
          expect((await readPictures(page)).faults).toEqual([]);
        });
    });

    // The scene does not arrive in this test. Its first moment looks like this picture, with the sun still over the sea.
    test.describe('until the living scene is there', () => {
      for (const { path } of HOMES)
        test(path, async ({ page }) => {
          await page.goto(path);
          await expect(page.locator('html')).toHaveAttribute(MODE, 'live');
          const { faults, seen } = await readPictures(page, ['light'], async (_, look) => look('the first screen'));
          expect(faults).toEqual([]);
          expect(seen, 'the opening words stand on the sunset').toBeGreaterThan(0);
        });
    });

    test.describe('on the living scene', () => {
      test.use({ living: true });
      test.skip(!SCENE.length, 'this build has no 3D scene');
      for (const home of HOMES)
        test(home.path, { tag: isQuickScene(size, home) ? [] : ['@full'] }, async ({ page }) => {
          await openLiving(page, home.path);
          await page.locator(HOOKS.move).click();
          // The scene looks the same in both themes.
          const { faults, seen } = await readPictures(page, ['light']);
          expect(faults).toEqual([]);
          expect(seen, 'the opening words stand on the scene').toBeGreaterThan(0);
        });
    });
  });
