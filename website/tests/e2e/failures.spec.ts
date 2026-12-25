// Files may get lost on a bad line. The page must stay complete, whichever they are.
import type { Page, Request } from '@playwright/test';
import { MODE, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { SCENE, isFilm, isLight, isScene } from './site.ts';
import { visit } from './visit.ts';

test.use({ viewport: PHONE, isMobile: true, hasTouch: true, allowed: /ERR_FAILED|Failed to fetch|status of 500/ });

const LOST: Record<string, { lost: (request: Request) => boolean; still?: boolean }> = {
  'no script': { lost: (request) => request.resourceType() === 'script' },
  'no 3D scene': { lost: (request) => isScene(request.url()), still: true },
  'no builder of the scene': { lost: (request) => /\.worker/.test(request.url()), still: true },
  'no light for the scene': { lost: (request) => isLight(request.url()), still: true },
  'no film': { lost: (request) => isFilm(request.url()) },
  'no picture': { lost: (request) => request.resourceType() === 'image' },
  'no font': { lost: (request) => request.resourceType() === 'font' },
};

for (const [what, { lost, still = false }] of Object.entries(LOST))
  test.describe(`${what} arrives`, () => {
    test.use({ living: still });
    test.skip(still && !SCENE.length, 'this build has no 3D scene');

    test('the page is complete', async ({ page }) => {
      // Everything else is left to the rules that were there before.
      await page.route('**/*', (route) => (lost(route.request()) ? route.abort('failed') : route.fallback()));
      await page.goto('/');
      if (still) await expect(page.locator('html')).toHaveAttribute(MODE, 'still', { timeout: 15_000 });
      expect(await visit(page)).toEqual([]);
    });
  });

test.describe('without the living scene', () => {
  test.use({ living: true });
  test.skip(!SCENE.length, 'this build has no 3D scene');
  const opening = (page: Page, name: 'night' | 'nearer') => page.locator(`[data-${name}]`);
  const lose = async (page: Page, files: RegExp) => {
    await page.route(files, (route) => route.abort('failed'));
    await page.goto('/');
    await expect(opening(page, 'nearer')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute(MODE, 'still', { timeout: 15_000 });
  };

  test('the opening turns to night, and the page stays at its top', async ({ page }) => {
    await lose(page, /\.worker/);
    await expect(opening(page, 'night')).toBeVisible();
    await expect(opening(page, 'nearer')).toBeHidden();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('the sunset stays when the picture of the night gets lost too', async ({ page }) => {
    const lost = page.waitForEvent('requestfailed', (request) => request.url().includes('/open-'));
    await lose(page, /\.worker|\/open-/);
    await lost;
    await page.waitForTimeout(200);
    await expect(opening(page, 'nearer')).toBeVisible();
    await expect(opening(page, 'night')).toBeHidden();
  });
});

test.describe('two workers build the scene, and it stands all the same', () => {
  test.use({ living: true });
  test.skip(!SCENE.length, 'this build has no 3D scene');

  const isReady = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-ready', '', { timeout: 30_000 });
  const setCores = (page: Page, cores: number) =>
    page.addInitScript((cores) => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => cores });
    }, cores);

  /** The second worker is called helper. The first one has no name. */
  const ACCIDENTS = {
    'when every helper breaks': { name: 'helper', early: false, tells: true, times: 9 },
    'when every helper dies without a word': { name: 'helper', early: false, tells: false, times: 9 },
    'when the first one breaks once': { name: undefined, early: false, tells: true, times: 1 },
    'when the first one breaks once before it gets its order': { name: undefined, early: true, tells: true, times: 1 },
  };
  for (const [when, accident] of Object.entries(ACCIDENTS))
    test(when, async ({ page }) => {
      await setCores(page, 8);
      await page.addInitScript(({ name, early, tells, times }) => {
        const counts = Object.assign(window, { accidents: 0 });
        window.Worker = class extends Worker {
          private readonly isMeant: boolean;
          constructor(url: string | URL, options?: WorkerOptions) {
            super(url, options);
            this.isMeant = options?.name === name;
            if (early) this.end();
          }
          override postMessage(task: unknown) {
            super.postMessage(task);
            if (!early) this.end();
          }
          /** In the middle of its work. */
          private end() {
            if (!this.isMeant || counts.accidents === times) return;
            counts.accidents++;
            setTimeout(() => {
              this.terminate();
              if (tells) this.dispatchEvent(new Event('error'));
            }, 20);
          }
        };
      }, accident);
      await page.goto('/');
      await isReady(page);
      expect(await page.evaluate(() => (window as unknown as { accidents: number }).accidents)).toBeGreaterThan(0);
      await expect.poll(() => page.workers().length).toBe(0);
    });

  for (const [cores, workers] of [
    [8, 2],
    [2, 1],
  ])
    test(`with ${cores} cores there are ${workers}, and none afterwards`, async ({ page }) => {
      let started = 0;
      page.on('worker', () => started++);
      await setCores(page, cores);
      await page.goto('/');
      await isReady(page);
      expect(started).toBe(workers);
      await expect.poll(() => page.workers().length).toBe(0);
    });
});

test('the server has a bad day', async ({ page }) => {
  await page.route('**/*', (route) =>
    route.request().isNavigationRequest() || route.request().resourceType() === 'stylesheet'
      ? route.continue()
      : route.fulfill({ status: 500, body: 'no' }),
  );
  await page.goto('/');
  expect(await visit(page)).toEqual([]);
});
