// One page turns softly into the next one, above all the home page into that of a service. See src/styles/change.css.
import type { Page } from '@playwright/test';
import { host } from '../../tools/lib/host.ts';
import { HOOKS, LAPTOP, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { FOLDER, SCENE } from './site.ts';
import { openLiving } from './visit.ts';

/** What the next page does while it comes. That is over before a test could ask, so the page keeps it. */
const look = (page: Page) =>
  page.addInitScript((whatsapp) => {
    addEventListener('pagereveal', ({ viewTransition }: Event & { viewTransition?: ViewTransition }) => {
      const seen = { isSoft: !!viewTransition, parts: [] as string[], isAsked: false };
      const keep = () => sessionStorage.setItem('change', JSON.stringify(seen));
      keep();
      void viewTransition?.ready.then(() => {
        for (const { effect } of document.getAnimations())
          if (effect instanceof KeyframeEffect && effect.pseudoElement) seen.parts.push(effect.pseudoElement);
        const link = [...document.querySelectorAll(`body > :is(header, .bar) ${whatsapp}`)].find((one) =>
          one.checkVisibility(),
        )!;
        link.addEventListener('click', (event) => {
          event.preventDefault();
          seen.isAsked = true;
        });
        // Somebody presses it at this very moment. The browser tells only the page itself.
        const { x, y, width, height } = link.getBoundingClientRect();
        const place = { clientX: x + width / 2, clientY: y + height / 2 };
        document.documentElement.dispatchEvent(new MouseEvent('click', { bubbles: true, ...place }));
        keep();
      });
    });
  }, HOOKS.whatsapp);

const seen = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('change')!));

/** Goes from a service on the home page to its own page. */
async function go(page: Page) {
  await page.locator('#solar a[href="/solar/"]').click();
  await page.waitForURL('/solar/');
  // Nothing of it stays behind.
  await expect(page.locator('html')).not.toHaveAttribute('data-change');
}

// Without the scene the tests hold files back, and then the browser keeps none. It needs the styles of the next page at
// once, or it opens that page as always.
test.use({ living: true });
test.skip(!SCENE.length, 'this build has no 3D scene');

for (const size of [PHONE, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    test('picture turns into picture and text into text, and WhatsApp answers all the while', async ({ page }) => {
      await look(page);
      await openLiving(page, '/#solar');
      await go(page);
      const { parts, ...rest } = await seen(page);
      expect(rest).toEqual({ isSoft: true, isAsked: true });
      for (const part of ['picture', 'column'])
        expect(parts).toEqual(
          expect.arrayContaining([`::view-transition-old(${part})`, `::view-transition-new(${part})`]),
        );
    });
  });

// The end of a page comes last: on a slow line the browser would show the next one without its bar, which has WhatsApp,
// and at its beginning instead of the chapter.
for (const { name, size, column } of [
  { name: 'phone', size: PHONE, column: 'column' },
  { name: 'laptop', size: LAPTOP, column: 'column-right' },
])
  test.describe(name, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    test('the other language comes whole and at the same chapter', async ({ page }) => {
      const slow = await host({ folder: FOLDER, rate: 120 });
      try {
        await look(page);
        await page.goto(`${slow.origin}/#solar`, { waitUntil: 'commit' });
        await expect(page.locator('#solar')).toHaveAttribute('data-present');
        await page.locator('body > header a[data-language="ar"]').click();
        await page.waitForURL('**/ar/#solar');
        await expect(page.locator('html')).not.toHaveAttribute('data-change');
        const { parts, ...rest } = await seen(page);
        expect(rest).toEqual({ isSoft: true, isAsked: true });
        const names = ['old(column)', `new(${column})`, 'old(top)', 'new(top)', 'new(picture)'];
        if (size === PHONE) names.push('old(write)', 'new(write)');
        expect(parts).toEqual(expect.arrayContaining(names.map((one) => `::view-transition-${one}`)));
        expect(parts).not.toContain('::view-transition-new(opening)');
      } finally {
        // Files are still on their way, and nobody may miss them.
        await page.goto('about:blank');
        slow.close();
      }
    });
  });

test('nothing moves for somebody who wants less movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await look(page);
  await page.goto('/#solar');
  await go(page);
  expect(await seen(page)).toEqual({ isSoft: false, parts: [], isAsked: false });
});

// Safari ends the change with which a page was left only when the page is back: in the middle of the next change.
test('the late end of an old change leaves the next one alone', async ({ page }) => {
  await page.goto('/privacy/');
  const isMarked = await page.evaluate(async () => {
    const begin = (name: 'pageswap' | 'pagereveal') => {
      let end = () => {};
      const over = new Promise<void>((done) => (end = done));
      const viewTransition = { ready: over, finished: over, skipTransition: end };
      dispatchEvent(Object.assign(new Event(name), { viewTransition }));
      return async () => {
        end();
        await over;
        return 'change' in document.documentElement.dataset;
      };
    };
    const [endOld, endNew] = [begin('pageswap'), begin('pagereveal')];
    return [await endOld(), await endNew()];
  });
  expect(isMarked).toEqual([true, false]);
});
