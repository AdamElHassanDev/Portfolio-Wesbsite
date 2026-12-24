// Our work: a row of photos and films that moves sideways, by hand, with its two buttons, and with the keys of the large
// view.
import type { Page } from '@playwright/test';
import { filmOf, jobsOf, photoOf } from '../../src/content/jobs.ts';
import { messages } from '../../src/i18n/index.ts';
import { LAPTOP, PHONE, SIZES } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { hasFilms } from './site.ts';
import { settle } from './visit.ts';

const COUNT = jobsOf().length;
/** Where the photos stand in the row. Only they open large. */
const PHOTOS = jobsOf().flatMap((job, at) => (photoOf(job) ? [at] : []));

const row = (page: Page) => page.locator('#work [data-row]');
const items = (page: Page) => row(page).locator('> li');
const button = (page: Page, by: 1 | -1) => page.locator(`#work button[data-step="${by}"]`).first();
const count = (page: Page) => page.locator('#work [data-count]');
const large = (page: Page) => page.locator('#work dialog');

async function open(page: Page, path = '/') {
  await page.goto(path);
  await page.locator('#work').evaluate((section) => {
    scrollTo({ top: scrollY + section.getBoundingClientRect().top, behavior: 'instant' });
  });
  await expect(count(page)).toHaveText('1');
  await settle(page);
}

/** How far an item stands from the middle of the window, in points. */
const fromMiddle = (page: Page, at: number) =>
  items(page)
    .nth(at)
    .evaluate((item) => {
      const { left, width } = item.getBoundingClientRect();
      return Math.abs(left + width / 2 - document.documentElement.clientWidth / 2);
    });

for (const size of [PHONE, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    for (const path of ['/', '/ar/'])
      test(`the buttons lead through the whole row and back, on ${path}`, async ({ page }) => {
        await open(page, path);
        await expect(button(page, -1)).toHaveAttribute('aria-disabled', 'true');
        for (let at = 1; at < COUNT - 1; at++) {
          await button(page, 1).click();
          await expect(count(page)).toHaveText(String(at + 1));
          await expect.poll(() => fromMiddle(page, at)).toBeLessThan(2);
        }
        await button(page, 1).click();
        await expect(count(page)).toHaveText(String(COUNT));
        await expect(button(page, 1)).toHaveAttribute('aria-disabled', 'true');
        await expect(items(page).last()).toBeInViewport({ ratio: 0.99 });
        for (let at = 1; at < COUNT; at++) await button(page, -1).click();
        await expect(count(page)).toHaveText('1');
        await expect(items(page).first()).toBeInViewport({ ratio: 0.99 });
      });

    test('a photo opens large, whole and in its own shape', async ({ page }) => {
      await open(page);
      const link = items(page).first().locator('a[data-photo]');
      await link.click();
      await expect(large(page)).toBeVisible();
      const photo = large(page).locator('[data-large]').first();
      await expect(photo).toBeInViewport({ ratio: 1 });
      const [shown, own] = await photo.evaluate((element) => {
        const image = element.querySelector<HTMLImageElement>('picture img')!;
        const { width, height } = image.getBoundingClientRect();
        return [width / height, Number(image.getAttribute('width')) / Number(image.getAttribute('height'))];
      });
      expect(shown).toBeCloseTo(own, 1);

      // The row follows, so that nobody loses the place.
      await large(page).locator('[data-step="1"]').click();
      await expect(large(page).locator('[data-large]').nth(1)).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(large(page)).toBeHidden();
      await expect(items(page).nth(PHOTOS[1]).locator('a[data-photo]')).toBeFocused();
      await expect(count(page)).toHaveText(String(PHOTOS[1] + 1));
    });

    test('every large photo comes over its preview', async ({ page }) => {
      await open(page);
      await items(page).first().locator('a[data-photo]').click();
      const photos = large(page).locator('[data-large]');
      await expect(photos).toHaveCount(PHOTOS.length);
      for (let at = 0; at < PHOTOS.length; at++) {
        if (at) await large(page).locator('[data-step="1"]').click();
        const photo = photos.nth(at);
        await expect(photo).toBeInViewport({ ratio: 1 });
        await expect
          .poll(
            () =>
              photo.evaluate((element) => {
                const { left, top, width, height } = element.getBoundingClientRect();
                const under = document.elementsFromPoint(left + width / 2, top + height / 2);
                const seen = under.find((one) => one instanceof HTMLImageElement) as HTMLImageElement;
                return seen === element.querySelector('picture img') && seen.complete && seen.naturalWidth > 0;
              }),
            `photo ${at + 1}`,
          )
          .toBe(true);
      }
    });

    test('the arrows of the large view say where they lead, and keep the focus at the end', async ({ page }) => {
      const { previous, next } = messages('en').jobs;
      await open(page);
      await items(page).first().locator('a[data-photo]').press('Enter');
      const arrow = (name: string) => large(page).getByRole('button', { name, exact: true });
      await expect(arrow(previous)).toBeHidden();
      for (let at = 1; at < PHOTOS.length; at++) {
        await arrow(next).press('Enter');
        await expect(large(page).locator('[data-large]').nth(at)).toBeInViewport({ ratio: 1 });
      }
      await expect(arrow(next)).toBeHidden();
      await expect(arrow(previous)).toBeFocused();
    });
  });

test.describe('on a laptop', () => {
  test.use({ viewport: LAPTOP });

  test('the wheel of the mouse moves the page and never the row', async ({ page }) => {
    await open(page, '/solar/');
    const before = await page.evaluate(() => scrollY);
    await row(page).hover();
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 200);
    expect(await row(page).evaluate((element) => element.scrollLeft)).toBe(0);
  });

  for (const path of ['/', '/ar/'])
    test(`a link leads to the first work of a service, on ${path}`, async ({ page }) => {
      await page.goto(`${path}#work-electrical`);
      const item = page.locator('#work-electrical');
      await expect(item).toBeInViewport({ ratio: 0.9 });
      await expect(page.locator('#work-title'), 'the title can be read too').toBeInViewport({ ratio: 1 });
      const at = await item.evaluate((element) => [...element.parentElement!.children].indexOf(element));
      await expect(count(page)).toHaveText(String(at + 1));
    });

  test('only the pictures near the middle are loaded', async ({ page }) => {
    const pictures = new Set<string>();
    page.on('response', (response) => {
      const { pathname } = new URL(response.url());
      const name = jobsOf().find((job) => {
        // Where the films cannot play, their last pictures stand in the row.
        const end = hasFilms ? '' : '-last';
        const files = photoOf(job) ? [job] : ['wide', 'tall'].map((shape) => `${filmOf(job)}-${shape}${end}`);
        return files.some((file) => pathname.startsWith(`/_astro/${file}.`));
      });
      // The previews of the whole row together are smaller than one picture.
      if (name && Number(response.headers()['content-length']) > 2000) pictures.add(name);
    });
    await page.goto('/');
    await page.waitForTimeout(1000);
    expect([...pictures], 'at the top of the page').toEqual([]);
    await open(page);
    await expect
      .poll(() =>
        jobsOf()
          .slice(0, 3)
          .filter((job) => !pictures.has(job)),
      )
      .toEqual([]);
    await page.waitForTimeout(500);
    // The browser itself may add the next one.
    expect(
      jobsOf()
        .slice(4)
        .filter((job) => pictures.has(job)),
      'far away',
    ).toEqual([]);
  });

  test('a film plays once it lies still in the middle, and stays in its place', async ({ page }) => {
    test.skip(!hasFilms, 'the films are not on this computer');
    const at = jobsOf().findIndex(filmOf);
    await open(page);
    for (let step = 0; step < at; step++) await button(page, 1).click();
    const film = items(page).nth(at).locator('[data-film]');
    await expect(film).toHaveAttribute('data-state', 'ended', { timeout: 20_000 });
    expect(await fromMiddle(page, at)).toBeLessThan(2);
    await expect(large(page)).toBeHidden();
  });
});

test.describe('without scripts', () => {
  test.use({ viewport: LAPTOP, javaScriptEnabled: false });

  test('the row is there, every photo is a link to its file, and nothing looks like a button', async ({ page }) => {
    await page.goto('/solar/');
    await expect(items(page)).toHaveCount(jobsOf('solar').length);
    await expect(button(page, 1)).toBeHidden();
    for (const link of await items(page).locator('a[data-photo]').all())
      expect((await page.request.get((await link.getAttribute('href'))!)).ok()).toBe(true);
  });
});

test.describe('one always sees that there is more', () => {
  for (const size of SIZES)
    test.describe(`${size.width} x ${size.height}`, () => {
      test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

      test('the first photo is whole, and a piece of the second one shows', async ({ page }) => {
        await open(page);
        const { rest, piece, share } = await row(page).evaluate((element) => {
          const [first, second] = [...element.children].map((item) => item.getBoundingClientRect());
          const { height } = element.querySelector('[data-photo]')!.getBoundingClientRect();
          const wide = document.documentElement.clientWidth;
          return { rest: wide - first.right, piece: wide - second.left, share: height / innerHeight };
        });
        expect(rest).toBeGreaterThan(0);
        expect(piece).toBeGreaterThan(20);
        expect(share, 'the photo fits into the window').toBeLessThan(0.72);
      });
    });
});

test('nothing moves while the photos arrive', async ({ page }) => {
  const shapes = () => items(page).evaluateAll((all) => all.map((item) => item.getBoundingClientRect().width));
  await page.route(/\.(avif|webp)$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue().catch(() => undefined);
  });
  await open(page, '/solar/');
  const before = await shapes();
  const image = items(page).first().locator('img').last();
  await expect.poll(() => image.evaluate((one: HTMLImageElement) => one.complete && one.naturalWidth)).toBeTruthy();
  // A small file has whole dots, so its shape is not quite that of the large one.
  for (const [at, width] of (await shapes()).entries()) expect(Math.abs(width - before[at])).toBeLessThan(1);
});
