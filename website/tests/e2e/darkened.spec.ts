// Some browsers darken every light page by themselves, above all the one of Samsung phones when the phone is dark. Chrome
// can do the same. Nothing may be black on black then.
import sharp from 'sharp';
import type { Locator } from '@playwright/test';
import { PHONE } from './contract.ts';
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
