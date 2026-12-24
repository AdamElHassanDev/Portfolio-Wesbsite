// The second step of the scene: once it stands, photo scans make its surfaces clearer. Nothing waits for them, and
// nothing breaks without them.
import { LAPTOP, MODE, PHONE, READY } from './contract.ts';
import { expect, test } from './fixtures.ts';

/** How many surfaces have become clear. It is there when nothing more will come. */
const SHARP = 'data-sharp';
const SURFACES = ['meadow', 'plaster', 'stone', 'earth', 'wood'];

test.use({ living: true });

for (const [name, { size, ending }] of Object.entries({
  laptop: { size: LAPTOP, ending: '' },
  phone: { size: PHONE, ending: '-small' },
}))
  test.describe(name, () => {
    test.use({ viewport: size, isMobile: size.touch, hasTouch: size.touch });

    test('the surfaces are asked for when the scene stands, one after the other', async ({ page }) => {
      const asked: { name: string; ready: boolean }[] = [];
      await page.route(/\/(surface|finer)[^/]*$/, async (route) => {
        const [name] = new URL(route.request().url()).pathname.split('/').at(-1)!.split('.');
        asked.push({ name, ready: await page.evaluate((mark) => document.documentElement.hasAttribute(mark), READY) });
        await route.fallback();
      });
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute(SHARP, String(SURFACES.length), { timeout: 30_000 });
      expect(asked).toEqual(
        ['finer', ...SURFACES.map((surface) => `surface-${surface}${ending}`)].map((name) => ({ name, ready: true })),
      );
    });
  });

test('a laptop with time left draws the finished scene with more pixels than its screen has', async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute(SHARP, /\d/, { timeout: 30_000 });
  const [pixels, width] = await page
    .locator('[data-stage] canvas')
    .evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.clientWidth]);
  expect(pixels).toBeGreaterThan(width * 1.2);
  expect(pixels).toBeLessThanOrEqual(width * 2);
});

for (const [who, line] of Object.entries({
  'who saves data': { saveData: true, effectiveType: '4g', downlink: 10 },
  'with a slow line': { saveData: false, effectiveType: '4g', downlink: 0.8 },
}))
  test(`nobody ${who} loads the surfaces`, async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await page.addInitScript((value) => Object.defineProperty(navigator, 'connection', { value }), line);
    await page.goto('/');
    // Whoever saves data has the still pictures anyway.
    if (line.saveData) await expect(page.locator('html')).toHaveAttribute(MODE, 'still');
    else await expect(page.locator('html')).toHaveAttribute(SHARP, '0', { timeout: 30_000 });
    await page.waitForTimeout(1000);
    expect(asked.filter((url) => /\/(surface|finer)[^/]*$/.test(url))).toEqual([]);
  });

test.describe('something is missing', () => {
  test.use({ allowed: /ERR_FAILED|Failed to fetch|status of 404/ });

  for (const [what, { file, clear }] of Object.entries({
    'one picture': { file: /\/surface-plaster/, clear: 4 },
    'every picture': { file: /\/surface-/, clear: 0 },
    'the script': { file: /\/finer/, clear: 0 },
  }))
    test(`the scene goes on without ${what}`, async ({ page }) => {
      await page.route(file, (route) => (clear ? route.fulfill({ status: 404 }) : route.abort('failed')));
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute(SHARP, String(clear), { timeout: 30_000 });
      await expect(page.locator('html')).toHaveAttribute(READY, '');
      await expect(page.locator('html')).toHaveAttribute(MODE, 'live');
    });
});
