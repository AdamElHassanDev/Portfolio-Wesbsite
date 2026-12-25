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
import { still } from './visit.ts';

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

      test('whoever comes back finds a result that belongs to what is chosen', async ({ page }) => {
        await page.goto(path);
        await page.getByRole('radio', { name: sizer.kinds.shop, exact: true }).tap();
        await page.getByRole('combobox', { name: sizer.where }).selectOption('zahle');
        await expectResult(page, { ...example('shop'), town: 'zahle' });
        // The tests run without the memory of the browser that keeps whole pages, so this one begins anew.
        await page.goto('/privacy/');
        await page.goBack();
        await expect(page.getByRole('radio', { name: sizer.kinds.house, exact: true })).toBeChecked();
        await expect(page.getByRole('combobox', { name: sizer.where })).toHaveValue('tripoli');
        await expectResult(page, example('house'));
      });

      test('before the calculator has arrived nobody can choose anything', async ({ page }) => {
        const { promise, resolve } = Promise.withResolvers();
        await page.route(/\/Sizer[^/]*\.js$/, async (route) => {
          await promise;
          await route.continue();
        });
        await page.goto(path, { waitUntil: 'commit' });
        const flat = page.locator(`${HOOKS.sizer} input[value="flat"]`);
        const label = page.locator(`${HOOKS.sizer} label[for="sizer-flat"]`);
        await expect(label).toBeVisible();
        const { x, y } = (await label.boundingBox())!;
        await page.touchscreen.tap(x + 4, y + 4);
        await expect(flat).not.toBeChecked();
        resolve(undefined);
        await expect(page.locator(`${HOOKS.sizer} form`)).not.toHaveAttribute('inert');
        await page.getByRole('radio', { name: sizer.kinds.flat, exact: true }).tap();
        await expectResult(page, example('flat'));
      });

      test('more than a home has gets no number, but the reason and what to do', async ({ page }) => {
        await page.goto(path);
        await page.locator('summary', { hasText: sizer.uses }).tap();
        const air = page.getByRole('textbox', { name: sizer.things.air, exact: true });
        await air.fill('99');
        await expectResult(page, { ...example('house'), air: 99 });
        // Where somebody looks while they change the list, and below it.
        await expect(page.locator('[data-only="beyond"]')).toHaveText(sizer.beyond.more);
        await expect(page.locator('[data-only="beyond"]')).toBeInViewport({ ratio: 1 });
        await expect(page.locator('[data-say="battery"]')).toBeHidden();
        await expect(page.locator('[data-say="first"]')).toHaveText(`${sizer.beyond.more} ${sizer.beyond.send}`);
        await expect(page.locator(HOOKS.sizerAsk)).toHaveText(sizer.beyond.ask);
        await expect(page.locator('[data-part="panels"]:not([data-shown=""])')).toHaveCount(0);
        await air.blur();
        await expect(air, 'nobody changes what somebody has written').toHaveValue('99');
        await air.fill('1');
        await expectResult(page, example('house'));
        await expect(page.locator('[data-say="battery"]')).toBeVisible();
        await expect(page.locator(HOOKS.sizerAsk)).toHaveText(sizer.ask);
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

      test('a bill counts once it is written, and a very small one is no bill of a home', async ({ page }) => {
        await page.goto(path);
        await page.locator('summary', { hasText: sizer.uses }).click();
        const bill = page.getByRole('textbox', { name: sizer.bill });
        await bill.pressSequentially('45');
        await expectResult(page, example('house'));
        await bill.pressSequentially('0');
        await expectResult(page, { ...example('house'), bill: 450 });
        await bill.fill('45');
        await bill.press('Enter');
        await expectResult(page, { ...example('house'), bill: 45 });
        await expect(page.locator('[data-say="first"]')).toHaveText(`${sizer.beyond.less} ${sizer.beyond.send}`);
        await bill.fill('');
        await expectResult(page, example('house'));
      });

      // The other two are a phone on its side, and a laptop page enlarged to 400 %.
      for (const size of [LAPTOP, { width: 640, height: 360 }, { width: 320, height: 200 }])
        test(`what the Tab key reaches can be seen whole at ${size.width} x ${size.height}`, async ({ page }) => {
          await page.setViewportSize(size);
          await page.goto(path);
          await page.locator('summary', { hasText: sizer.uses }).click();
          await page.getByRole('radio', { name: sizer.kinds.house, exact: true }).focus();
          const [first, last] = ['#sizer-town', '#sizer-bill'].map((id) => page.locator(id));
          await page.keyboard.press('Tab');
          await expect(first).toBeFocused();
          for (let i = 0; i < 40 && !(await last.evaluate((it) => it.matches(':focus'))); i++) {
            await still(page);
            const covered = await page.evaluate(() => {
              const it = document.activeElement!;
              const { left, right, top, bottom } = it.getBoundingClientRect();
              const isSeen = [top + 2, bottom - 2].every((y) =>
                it.contains(document.elementFromPoint((left + right) / 2, y)),
              );
              return isSeen ? '' : it.getAttribute('aria-label') || it.id || it.localName;
            });
            expect(covered).toBe('');
            await page.keyboard.press('Tab');
          }
          await expect(last).toBeFocused();
          await expect(last).toBeInViewport({ ratio: 1 });
        });

      test('Enter takes a number and leaves the focus where it is', async ({ page }) => {
        await page.goto(path);
        const state = page.getByRole('textbox', { name: sizer.hours.state });
        await state.fill('99');
        await state.press('Enter');
        await expect(state).toHaveValue('24');
        await expect(state).toBeFocused();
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
