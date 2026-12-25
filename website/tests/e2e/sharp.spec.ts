// The second step of the scene: once it stands, photo scans make its surfaces clearer. Nothing waits for them, and
// nothing breaks without them.
import type { Page } from '@playwright/test';
import { LAPTOP, MODE, PHONE, READY } from './contract.ts';
import { expect, test } from './fixtures.ts';

/** How many surfaces have become clear. It is there when nothing more will come. */
const SHARP = 'data-sharp';
const SURFACES = ['meadow', 'plaster', 'stone', 'earth', 'wood'];

test.use({ living: true });

/** Gives every picture a time of its own, so the tests do not depend on what else this computer is doing. */
const pretend = (page: Page, milliseconds: number) =>
  page.addInitScript((time) => {
    const { clear, getQueryParameter } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.clear = function (mask) {
      for (const start = performance.now(); performance.now() - start < time;);
      clear.call(this, mask);
    };
    // What the graphics card says about its work. The page measures four pictures at once.
    WebGL2RenderingContext.prototype.getQueryParameter = function (query, name) {
      const answer: unknown = getQueryParameter.call(this, query, name);
      return name === this.QUERY_RESULT ? time * 4e6 : answer;
    };
  }, milliseconds);
const [QUICK, SLOW] = [0.2, 13];

const isSecond = (address: string) => /\/(surface|finer)[^/]*$/.test(address);

for (const [name, { size, ending }] of Object.entries({
  laptop: { size: LAPTOP, ending: '' },
  phone: { size: PHONE, ending: '-small' },
}))
  test.describe(name, () => {
    test.use({ viewport: size, isMobile: size.touch, hasTouch: size.touch });

    test('the surfaces are asked for when the scene stands, one after the other', async ({ page }) => {
      const asked: { name: string; ready: boolean }[] = [];
      await pretend(page, QUICK);
      await page.route(
        ({ href }) => isSecond(href),
        async (route) => {
          const [name] = new URL(route.request().url()).pathname.split('/').at(-1)!.split('.');
          asked.push({
            name,
            ready: await page.evaluate((mark) => document.documentElement.hasAttribute(mark), READY),
          });
          await route.fallback();
        },
      );
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute(SHARP, String(SURFACES.length), { timeout: 30_000 });
      expect(asked).toEqual(
        ['finer', ...SURFACES.map((surface) => `surface-${surface}${ending}`)].map((name) => ({ name, ready: true })),
      );
    });
  });

test('a laptop with time left draws the finished scene with more pixels than its screen has', async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  await pretend(page, QUICK);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute(SHARP, String(SURFACES.length), { timeout: 30_000 });
  const [pixels, width] = await page
    .locator('[data-stage] canvas')
    .evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.clientWidth]);
  expect(pixels).toBe(width * 2);
});

test('a graphics card without a clock that was only busy at the start ends with the finest picture', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize(LAPTOP);
  await pretend(page, SLOW);
  await page.addInitScript((ready) => {
    // Safari does not show the clock of the card.
    const { getExtension } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
      return name === 'EXT_disjoint_timer_query_webgl2' ? null : (getExtension.call(this, name as never) as unknown);
    } as typeof getExtension;
    // While the scene is loaded, the turns are as uneven as there: after a late one comes a short gap. In the first five
    // seconds of the day every picture misses a turn of the screen, later none, whatever this computer does.
    const ask = window.requestAnimationFrame.bind(window);
    const uneven = [29, 4, 17];
    let [turn, last, begun, count] = [0, 0, Infinity, 0];
    window.requestAnimationFrame = (paint) =>
      ask((now) => {
        if (begun === Infinity && document.documentElement.hasAttribute(ready)) begun = now;
        if (now !== last) turn += now < begun ? uneven[count++ % 3] : (1000 / 60) * (now < begun + 5000 ? 2 : 1);
        last = now;
        paint(turn);
      });
  }, READY);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute(SHARP, String(SURFACES.length), { timeout: 100_000 });
  const [pixels, width] = await page
    .locator('[data-stage] canvas')
    .evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.clientWidth]);
  // More than the screen has, when this computer has time for them.
  expect(pixels).toBeGreaterThanOrEqual(width);
});

const GOOD = { saveData: false, effectiveType: '4g', downlink: 10 };
for (const [who, { line = GOOD, time = QUICK }] of Object.entries({
  'who saves data': { line: { ...GOOD, saveData: true } },
  'with a slow line': { line: { ...GOOD, downlink: 0.8 } },
  'whose graphics card has enough to do': { time: SLOW },
}))
  test(`nobody ${who} loads the surfaces`, async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await page.addInitScript((value) => Object.defineProperty(navigator, 'connection', { value }), line);
    await pretend(page, time);
    await page.goto('/');
    // Whoever saves data has the still pictures anyway.
    if (line.saveData) await expect(page.locator('html')).toHaveAttribute(MODE, 'still');
    else await expect(page.locator('html')).toHaveAttribute(SHARP, '0', { timeout: 30_000 });
    await page.waitForTimeout(1000);
    expect(asked.filter(isSecond)).toEqual([]);
  });

test('a link that leaves the page stops the loading, one that stays does not', async ({ page }) => {
  await pretend(page, QUICK);
  // Neither the first surface nor the next page ever arrives.
  await page.route(
    ({ pathname }) => pathname === '/solar/' || pathname.includes('/surface-'),
    () => undefined,
  );
  const given = { up: false };
  page.on('requestfailed', (request) => (given.up ||= request.url().includes('/surface-')));
  const press = (href: string) => page.locator(`a[href="${href}"]`).first().dispatchEvent('click');
  await Promise.all([page.waitForRequest(/\/surface-/), page.goto('/')]);
  await press('#solar');
  await page.waitForTimeout(300);
  expect(given.up).toBe(false);
  await press('/solar/');
  await expect.poll(() => given.up).toBe(true);
});

test.describe('something is missing', () => {
  test.use({ allowed: /ERR_FAILED|Failed to fetch|status of 404/ });

  for (const [what, { file, clear }] of Object.entries({
    'one picture': { file: /\/surface-plaster/, clear: 4 },
    'every picture': { file: /\/surface-/, clear: 0 },
    'the script': { file: /\/finer/, clear: 0 },
  }))
    test(`the scene goes on without ${what}`, async ({ page }) => {
      await pretend(page, QUICK);
      await page.route(file, (route) => (clear ? route.fulfill({ status: 404 }) : route.abort('failed')));
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute(SHARP, String(clear), { timeout: 30_000 });
      await expect(page.locator('html')).toHaveAttribute(READY, '');
      await expect(page.locator('html')).toHaveAttribute(MODE, 'live');
    });
});
