// The button for the sounds, and how a visitor learns of it.
import { expect, test } from './fixtures.ts';

test.use({ living: true, invited: false });

const isWide = () => 'inviting' in document.documentElement.dataset;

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
  await page.waitForFunction(() => 'ready' in document.documentElement.dataset);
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
