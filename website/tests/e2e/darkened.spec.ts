// Some browsers darken every light page by themselves, and Chrome can do the same. Nothing may be black on black then.
// The browser of Samsung phones goes further when the phone is dark: see src/styles/repainted.css.
import sharp from 'sharp';
import type { Locator, Page } from '@playwright/test';
import { HOOKS, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';

test.use({
  viewport: PHONE,
  isMobile: true,
  hasTouch: true,
  launchOptions: { args: ['--enable-features=WebContentsForceDark'] },
});

/** How light every point of a photo is, from 0 to 255. */
const light = async (photo: Buffer) => [...(await sharp(photo).greyscale().raw().toBuffer())];

/** Most of a photo is its ground. */
const groundOf = (points: number[]) => points.toSorted((a, b) => a - b)[points.length >> 1];

/** Which part of a drawing is clearly lighter or darker than its ground. */
async function contrast(drawing: Locator) {
  await drawing.scrollIntoViewIfNeeded();
  const points = await light(await drawing.screenshot());
  const ground = groundOf(points);
  return points.filter((point) => Math.abs(point - ground) > 100).length / points.length;
}

for (const path of ['/solar/', '/ar/solar/'])
  test(`${path} keeps its logos and its drawing`, async ({ page }) => {
    await page.goto(path);
    expect(await contrast(page.locator('body > header a > svg:visible')), 'the logo at the top').toBeGreaterThan(0.1);
    expect(await contrast(page.locator('footer > svg')), 'the logo at the end').toBeGreaterThan(0.1);
    expect(await contrast(page.locator('svg[role="img"]')), 'the drawing').toBeGreaterThan(0.05);
  });

test('the light that somebody has chosen stays light', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  await page.goto('/privacy/');
  expect(groundOf(await light(await page.screenshot()))).toBe(255);
});

test.describe('in the browser of Samsung phones', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/31.0 Chrome/148.0.0.0 Mobile Safari/537.36',
  });

  /** That browser would dim the white of every drawing. Here the drawing itself is grey, or it never arrives. */
  const send = (page: Page, white?: string) =>
    page.route('**/white.svg', (route) =>
      white
        ? route.fulfill({
            contentType: 'image/svg+xml',
            body: `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><path fill="${white}" d="M0 0h1v1H0z"/></svg>`,
          })
        : undefined,
    );

  test('a page that is repainted wears colours that survive it, from the second page on at once', async ({ page }) => {
    const root = page.locator('html');
    await send(page, '#b3b3b3');
    await page.goto('/solar/');
    await expect(root).toHaveAttribute('data-repainted');
    await expect(page.locator(HOOKS.themes)).toBeHidden();
    const buttons = page.locator('.whatsapp:visible');
    for (const button of await buttons.all())
      await expect(button).toHaveCSS('box-shadow', /^rgb\(142, 59, 34\) .* inset$/);
    expect(await buttons.count()).toBeGreaterThan(2);

    await send(page);
    await page.goto('/privacy/', { waitUntil: 'commit' });
    await expect(root).toHaveAttribute('data-repainted');

    await send(page, '#fff');
    await page.goto('/area/');
    await expect(root).not.toHaveAttribute('data-repainted');
  });
});

test('no other browser asks for the drawing that betrays it', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.goto('/solar/', { waitUntil: 'networkidle' });
  expect(asked.filter((url) => url.endsWith('/white.svg'))).toEqual([]);
  await expect(page.locator('html')).not.toHaveAttribute('data-repainted');
});
