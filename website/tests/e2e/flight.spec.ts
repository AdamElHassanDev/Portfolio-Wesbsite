// The camera flies to every place of the day that is not close by. The clock of the page goes by hand here, so a busy
// computer draws the same pictures as a quick one.
import type { Page } from '@playwright/test';
import { READABLE } from '../../src/story/readable.ts';
import { HOOKS, LAPTOP, PHONE, type Size } from './contract.ts';
import { expectMoment } from './day.ts';
import { expect, test } from './fixtures.ts';
import { SCENE } from './site.ts';
import { openLiving } from './visit.ts';

/** A part of the picture that no text covers. */
const partOf = ({ touch }: Size) =>
  touch ? { x: 95, y: 150, width: 200, height: 160 } : { x: 800, y: 250, width: 400, height: 300 };

/** Lets the clock go on, and returns what the page shows after every tenth of a second. */
async function look(page: Page, size: Size, seconds: number) {
  const seen: string[] = [];
  for (let i = 0; i < seconds * 10; i++) {
    await page.clock.runFor(100);
    seen.push((await page.screenshot({ clip: partOf(size) })).toString('base64'));
    expect(await page.locator(HOOKS.canvas).count(), 'no picture lies over another one').toBe(1);
  }
  return seen;
}

const press = (page: Page, chapter: string) => page.locator(`[data-to="${chapter}"]:visible`).click();

test.use({ living: true });
test.skip(!SCENE.length, 'this build has no 3D scene');

for (const size of [PHONE, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    test('it leaves at once, and turns round on the way when somebody presses again', async ({ page }) => {
      await page.clock.install();
      await openLiving(page, '/#solar');
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
      // A page that draws slowly does not fly. It forgets how busy this computer was.
      await page.clock.runFor(1000);
      const [before] = await look(page, size, 0.1);
      await press(page, 'software');
      const out = await look(page, size, 0.7);
      await press(page, 'electrical');
      const back = await look(page, size, 2.2);
      const way = [before, ...out, ...back.slice(0, 11)];
      expect(new Set(way).size, 'it never stands still').toBe(way.length);
      expect(back.at(-1), 'and then it has landed').toBe(back.at(-2));
      await expectMoment(page, 2 + READABLE.electrical);
      await expect(page).toHaveURL('/#electrical');
    });

    test('it leaves the photos below the day as softly', async ({ page }) => {
      await openLiving(page, '/#contact');
      const photos = page.locator('#contact + *');
      await photos.evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));
      await expect(page.locator('html')).toHaveAttribute('data-past');
      const seen = await photos.evaluate((element) => {
        const { top } = element.getBoundingClientRect();
        const press = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
        document.querySelector('[data-to="electrical"]')!.dispatchEvent(press);
        const fades = element.getAnimations().map(({ effect }) => (effect as KeyframeEffect).getKeyframes());
        return {
          way: Math.round(element.getBoundingClientRect().top - top),
          fades: fades.map((frames) => frames.map(({ opacity }) => opacity)),
        };
      });
      expect(seen, 'they stay where they are, and fade').toEqual({ way: 0, fades: [['1', '0']] });
      await expectMoment(page, 2 + READABLE.electrical);
      await expect(photos).not.toBeInViewport();
    });
  });
