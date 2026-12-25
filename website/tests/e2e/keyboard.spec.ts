// The whole page can be used with the keyboard alone, and one can always see where one is.
import type { Page } from '@playwright/test';
import { HOOKS, LAPTOP, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { openEyes } from './page/eyes.ts';
import { HOMES, PAGES, SCENE } from './site.ts';
import { openLiving, still } from './visit.ts';

/** Goes from the first to the last control of a page. Returns a list of faults. */
async function walk(page: Page) {
  const eyes = await openEyes(page);
  const seen = await page.evaluateHandle(() => new Set<Element>());
  const faults: string[] = [];
  for (let step = 0; step < 200; step++) {
    await page.keyboard.press('Tab');
    await still(page);
    const found = await page.evaluate(
      ({ look, before, skip, naming }) => {
        const here = document.activeElement!;
        if (here === document.body || before.has(here)) return undefined;
        const last = [...before].at(-1);
        before.add(here);
        const name = look.describe(here);
        const wrong: string[] = [];
        if (last && !(last.compareDocumentPosition(here) & Node.DOCUMENT_POSITION_FOLLOWING))
          wrong.push(`${name} comes too late`);
        // A link may go on in the next line. Then the middle of the whole lies beside its words.
        const [{ left, right, top, bottom }] = here.getClientRects();
        const front = look.openly(() => look.hides(here, (left + right) / 2, (top + bottom) / 2));
        if (front && !here.matches(skip)) wrong.push(`${name} has the focus behind ${look.describe(front)}`);
        // The row of our work marks the picture in the light, or the first one while the title is there.
        const picture = here.querySelector('[data-lit] figure') ?? here.querySelector('[data-job] figure');
        // The field for a name marks the line below it.
        const { outlineStyle, outlineWidth, boxShadow } = picture
          ? getComputedStyle(picture, '::before')
          : getComputedStyle(here.matches(naming) ? here.parentElement! : here);
        if ((outlineStyle === 'none' || parseFloat(outlineWidth) < 2) && boxShadow === 'none')
          wrong.push(`${name} does not show that it has the focus`);
        return wrong;
      },
      { look: eyes, before: seen, skip: HOOKS.skip, naming: HOOKS.naming },
    );
    if (!found) break;
    faults.push(...found);
  }
  const left = await page.evaluate(
    ({ look, reached }) =>
      [...document.querySelectorAll('a[href], button, input, select, textarea, summary')]
        // One stop is enough for a group of choices: from there the arrow keys lead to the others.
        .filter(
          (control) => look.shown(control) && !reached.has(control) && !control.matches(':not(:checked)[type="radio"]'),
        )
        .map((control) => `${look.describe(control)} is never reached`),
    { look: eyes, reached: seen },
  );
  return [...faults, ...left];
}

/** One of each kind, and the calculator, which has the most controls of all. */
const PLACES = [
  '',
  'solar',
  'software',
  'area/batroun',
  'guides/wifi-stone-house',
  'guides/how-many-solar-panels',
  '404',
];

test('whoever takes a name away with a key goes on in its field', async ({ page }) => {
  await page.goto('/');
  const field = page.locator(HOOKS.naming);
  await field.fill('My shop');
  await field.press('Tab');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
});

for (const size of [PHONE, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size });
    const some = PAGES.filter(({ page }) => PLACES.includes(page));

    test('reaching what stands in the bars does not move the page', async ({ page }) => {
      await page.goto('/solar/');
      await page.evaluate(() => scrollTo({ top: document.body.scrollHeight / 2, behavior: 'instant' }));
      const before = await page.evaluate(() => scrollY);
      for (const control of await page
        .locator(`body > header :is(a, summary), .bar a`)
        .filter({ visible: true })
        .all()) {
        await control.focus();
        await still(page);
        expect(await page.evaluate(() => scrollY), (await control.innerText()).trim()).toBe(before);
      }
    });

    test.describe('the first key leads past the bar', () => {
      for (const { path } of some)
        test(path, async ({ page }) => {
          await page.goto(path);
          await page.keyboard.press('Tab');
          const skip = page.locator(HOOKS.skip);
          await expect(skip).toBeFocused();
          await expect(skip).toBeInViewport({ ratio: 1 });
          await page.keyboard.press('Enter');
          await page.keyboard.press('Tab');
          const inside = await page.evaluate(() => !!document.activeElement?.closest('main'));
          expect(inside, 'the next key reaches the content').toBe(true);
        });
    });

    test.describe('from the first to the last link', { tag: '@full' }, () => {
      for (const { path } of some)
        test(path, async ({ page }) => {
          await page.goto(path);
          expect(await walk(page)).toEqual([]);
        });
    });

    test.describe('from the first to the last link of the living page', () => {
      test.use({ living: true });
      test.skip(!SCENE.length, 'this build has no 3D scene');
      for (const { path } of HOMES)
        test(path, async ({ page }) => {
          await openLiving(page, path);
          expect(await walk(page)).toEqual([]);
        });
    });
  });
