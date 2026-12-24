// Files may get lost on a bad line. The page must stay complete, whichever they are.
import type { Request } from '@playwright/test';
import { messages } from '../../src/i18n/index.ts';
import { HOOKS, MODE, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, SCENE, isFilm, isLight, isScene, site } from './site.ts';
import { visit } from './visit.ts';

test.use({ viewport: PHONE, isMobile: true, hasTouch: true, allowed: /ERR_FAILED|Failed to fetch|status of 500/ });

const LOST: Record<string, { lost: (request: Request) => boolean; still?: boolean }> = {
  'no script': { lost: (request) => request.resourceType() === 'script' },
  'no 3D scene': { lost: (request) => isScene(request.url()), still: true },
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

test('the server has a bad day', async ({ page }) => {
  await page.route('**/*', (route) =>
    route.request().isNavigationRequest() || route.request().resourceType() === 'stylesheet'
      ? route.continue()
      : route.fulfill({ status: 500, body: 'no' }),
  );
  await page.goto('/');
  expect(await visit(page)).toEqual([]);
});

for (const { path, language } of HOMES)
  test(`a film that does not arrive says so on ${path}`, async ({ page }) => {
    await page.route('**/*', (route) => (isFilm(route.request().url()) ? route.abort('failed') : route.continue()));
    await page.goto(path);
    const films = page.locator(HOOKS.film);
    test.skip(!(await films.count()) || ![...site.files.keys()].some((name) => name.startsWith('/media/')), 'no films');
    for (const film of await films.all()) {
      await film.scrollIntoViewIfNeeded();
      await film.getByRole('button').first().click();
      await expect(film).toHaveAttribute('data-state', 'failed', { timeout: 20_000 });
      await expect(film.getByText(messages(language).films.failed)).toBeVisible();
    }
  });
