// The button for the sounds, and how a visitor learns of it.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

test.use({ living: true, invited: false });

const isWide = () => 'inviting' in document.documentElement.dataset;
const isReady = () => 'ready' in document.documentElement.dataset;

type Watched = typeof globalThis & { contexts: AudioContext[] };

/**
 * Some browsers let the sounds go on after a refresh. Others want a press on the new page, as an iPhone does. Here the test
 * decides, and it can ask whether anything is at work that could be heard.
 */
async function visit(page: Page, isStrict: boolean) {
  await page.addInitScript((isStrict) => {
    let isAllowed = !isStrict;
    addEventListener('pointerdown', () => (isAllowed = true), true);
    const contexts: AudioContext[] = [];
    const Real = AudioContext;
    globalThis.AudioContext = class extends Real {
      constructor() {
        super();
        contexts.push(this);
      }
      override get state() {
        return isAllowed ? super.state : 'suspended';
      }
      override resume() {
        return isAllowed ? super.resume() : new Promise<void>(() => {});
      }
    };
    Object.assign(globalThis, { contexts });
  }, isStrict);
  await page.goto('/');
  await page.waitForFunction(isReady, null, { timeout: 20_000 });
  return page.locator('[data-sound]');
}

const isHeard = () => (globalThis as Watched).contexts.some(({ state }) => state === 'running');

/** What the button says and what can be heard are the same. */
async function expectOn(page: Page, isOn: boolean) {
  await expect(page.locator('[data-sound]')).toHaveAttribute('aria-pressed', String(isOn));
  await expect.poll(() => page.evaluate(isHeard)).toBe(isOn);
}

test('at the beginning of a visit it says what it is good for, and goes to its place', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('[data-sound]');
  await expect(button).toHaveAccessibleName('Best with sound', { timeout: 20_000 });
  const { width } = (await button.boundingBox())!;
  await expect(button).toHaveAccessibleName('Sound', { timeout: 15_000 });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await button.boundingBox())!.width).toBeLessThan(width);
  // It says so once.
  await page.reload();
  await page.waitForFunction(isReady);
  expect(await page.evaluate(isWide)).toBe(false);
});

test('pressed while it is large, it switches the sounds on', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('[data-sound]');
  await expect(button).toHaveAccessibleName('Best with sound', { timeout: 20_000 });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toHaveAccessibleName('Sound');
});

test('whoever does something else first is not kept waiting', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(isWide, null, { timeout: 20_000 });
  await page.keyboard.press('Tab');
  await expect.poll(() => page.evaluate(isWide)).toBe(false);
});

test('after a refresh the sounds go on where the browser lets them', async ({ page }) => {
  const button = await visit(page, false);
  await button.click();
  await expectOn(page, true);
  await page.reload();
  await page.waitForFunction(isReady);
  await expectOn(page, true);
  expect(await page.evaluate(isWide)).toBe(false);
  // Whoever switches them off does not get them back.
  await button.click();
  await expectOn(page, false);
  await page.reload();
  await page.waitForFunction(isReady);
  await expectOn(page, false);
});

test('where the browser wants a new press after a refresh, the button says off and asks for it', async ({ page }) => {
  const button = await visit(page, true);
  await button.click();
  await expectOn(page, true);
  await page.reload();
  await page.waitForFunction(isReady);
  await expect(button).toHaveAccessibleName('Best with sound');
  await expectOn(page, false);
  // One press is enough.
  await button.click();
  await expectOn(page, true);
});

test('when something takes the sounds away, the button does not stay on', async ({ page }) => {
  const button = await visit(page, false);
  await button.click();
  await expectOn(page, true);
  await page.evaluate(() => (globalThis as Watched).contexts.at(-1)?.suspend());
  await expectOn(page, false);
  await button.click();
  await expectOn(page, true);
});

test('however quickly somebody presses, the last press counts', async ({ page }) => {
  const button = await visit(page, false);
  await button.dblclick();
  await expectOn(page, false);
  await button.click({ clickCount: 3 });
  await expectOn(page, true);
});

test('on a slow line it says that the sounds are on their way', async ({ page }) => {
  let arrive = () => {};
  const held = new Promise<void>((done) => (arrive = done));
  await page.route(/instrument/, async (route) => {
    await held;
    await route.continue();
  });
  const button = await visit(page, false);
  await button.click();
  await expect(button).toHaveAttribute('data-waits');
  arrive();
  await expect(button).not.toHaveAttribute('data-waits');
  await expectOn(page, true);
});
