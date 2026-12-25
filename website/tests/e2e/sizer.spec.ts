// The calculator for panels and batteries in its guide: with a thumb, with the keyboard, for a screen reader, and what is
// left of it without scripts. Whether its numbers are right is the matter of tests/unit/sizer.test.ts.
import type { Page } from '@playwright/test';
import { whatsapp } from '../../src/content/business.ts';
import { messages } from '../../src/i18n/index.ts';
import { report, wordsOf } from '../../src/sizer/say.ts';
import type { Home } from '../../src/sizer/size.ts';
import { example, KINDS } from '../../src/sizer/starts.ts';
import { HOOKS, LAPTOP, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { PAGES } from './site.ts';

const PLACES = PAGES.filter(({ page }) => page === 'guides/how-many-solar-panels');
const LARGE = ['panels', 'stored', 'carried'] as const;

for (const { path, language } of PLACES) {
  const { sizer } = messages(language);
  const words = wordsOf(sizer);
  const say = (home: Home) => report(home, words, language);

  /** The page says what belongs to this home, and the link takes the same along. */
  async function expectResult(page: Page, home: Home) {
    const said = say(home);
    for (const name of LARGE) await expect(page.locator(`dl [data-say="${name}"]`).first()).toHaveText(said[name]);
    await expect(page.locator('[data-say="aboutPanels"]')).toHaveText(said.aboutPanels);
    await expect(page.locator(HOOKS.sizerAsk)).toHaveAttribute('href', whatsapp(said.message));
  }

  test.describe(path, () => {
    test.describe('on a phone', () => {
      test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

      test('a tap on a kind of home gives its result', async ({ page }) => {
        await page.goto(path);
        for (const kind of KINDS) {
          await page.getByRole('radio', { name: sizer.kinds[kind], exact: true }).tap();
          await expectResult(page, example(kind));
          const { panels } = say(example(kind));
          const drawn = await page.locator('[data-part="panels"]:not([data-shown=""])').count();
          expect(panels, 'the drawing has the panels of the result').toContain(String(2 * drawn));
        }
      });

      test('the buttons count, but not below nothing', async ({ page }) => {
        await page.goto(path);
        const home = example('house');
        await page.locator('summary', { hasText: sizer.uses }).tap();
        const { fridges, air } = sizer.things;
        await page.getByRole('button', { name: sizer.more.replace('{a}', air), exact: true }).tap();
        await expectResult(page, { ...home, air: 2 });
        const less = page.getByRole('button', { name: sizer.less.replace('{a}', fridges), exact: true });
        for (let i = 0; i < 3; i++) await less.tap();
        await expect(page.getByRole('textbox', { name: fridges, exact: true })).toHaveValue('0');
        await expectResult(page, { ...home, air: 2, fridges: 0 });
      });

      test('the three numbers stay in sight while the list is open', async ({ page }) => {
        await page.goto(path);
        await page.locator('summary', { hasText: sizer.uses }).tap();
        const heater = page.getByRole('checkbox', { name: sizer.things.heater });
        await heater.scrollIntoViewIfNeeded();
        await heater.tap();
        const { battery } = say({ ...example('house'), heater: true });
        await expect(page.locator('[data-say="battery"]')).toHaveText(battery);
        await expect(page.locator('[data-say="battery"]')).toBeInViewport({ ratio: 1 });
      });
    });

    test.describe('on a laptop', () => {
      test.use({ viewport: LAPTOP });

      test('the keyboard is enough', async ({ page }) => {
        await page.goto(path);
        await page.getByRole('radio', { name: sizer.kinds.house, exact: true }).focus();
        await page.keyboard.press('ArrowDown');
        await expectResult(page, example('large'));
        await page.keyboard.press('Tab');
        await expect(page.getByRole('combobox', { name: sizer.where })).toBeFocused();
        await page.getByRole('textbox', { name: sizer.hours.state }).focus();
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('ArrowUp');
        await expectResult(page, { ...example('large'), state: 6 });
      });

      test('a number may have Arabic digits and is never more than possible', async ({ page }) => {
        await page.goto(path);
        const state = page.getByRole('textbox', { name: sizer.hours.state });
        await state.fill('١٢');
        await expectResult(page, { ...example('house'), state: 12 });
        await state.fill('99');
        await state.blur();
        await expect(state).toHaveValue('24');
        await page.locator('summary', { hasText: sizer.uses }).click();
        await page.getByRole('textbox', { name: sizer.bill }).fill('450');
        await expectResult(page, { ...example('house'), state: 24, bill: 450 });
      });

      test('what the Tab key reaches does not lie behind the numbers at the bottom', async ({ page }) => {
        await page.goto(path);
        await page.locator('summary', { hasText: sizer.uses }).focus();
        await page.keyboard.press('Enter');
        for (let i = 0; i < 24; i++) {
          await page.keyboard.press('Tab');
          const covered = await page.evaluate(() => {
            const it = document.activeElement!;
            const [{ top, bottom }, strip] = [it, document.querySelector('.short')!].map(
              (element) => element.getBoundingClientRect(),
            );
            const isBehind = it.closest('details') && bottom > strip.top && top < strip.bottom;
            return isBehind ? it.getAttribute('aria-label') || it.id : '';
          });
          expect(covered).toBe('');
        }
      });

      test('a town in the mountains, and nothing leaves the page', async ({ page }) => {
        await page.goto(path, { waitUntil: 'networkidle' });
        const sent: string[] = [];
        page.on('request', (request) => sent.push(request.url()));
        await page.getByRole('combobox', { name: sizer.where }).selectOption('bsharri');
        await expectResult(page, { ...example('house'), town: 'bsharri' });
        await expect(page.locator('[data-say="aboutGenerator"]')).toContainText(sizer.generator.snow);
        expect(sent).toEqual([]);
      });

      test('a screen reader hears the result once somebody has finished', async ({ page }) => {
        await page.goto(path);
        const status = page.locator(`${HOOKS.sizer} [role="status"]`);
        await expect(status).toBeEmpty();
        await page.getByRole('radio', { name: sizer.kinds.shop, exact: true }).check();
        await expect(status).toHaveText(say(example('shop')).short);
      });
    });

    test.describe('without scripts', () => {
      test.use({ javaScriptEnabled: false });

      test('the examples come first, and nothing pretends to work', async ({ page }) => {
        await page.goto(path);
        const examples = page.getByRole('table').last();
        for (const kind of KINDS) {
          const row = examples.getByRole('row').filter({ hasText: sizer.kinds[kind] });
          const { panels, stored, carried } = say(example(kind));
          for (const value of [panels, stored, carried])
            await expect(row.getByRole('cell', { name: value, exact: true })).toBeVisible();
        }
        await expect(page.locator(`${HOOKS.sizer} form`)).toBeHidden();
        const [table, basis] = [examples, page.getByRole('heading', { name: sizer.basis.title })];
        expect((await table.boundingBox())!.y).toBeLessThan((await basis.boundingBox())!.y);
      });
    });
  });
}
