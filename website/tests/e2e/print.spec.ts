// What comes out of a printer, or what a phone keeps as a PDF. See src/styles/print.css.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { HOMES, PAGES } from './site.ts';

const MARGIN = '1cm';
/** What the margins leave of A4, in pixels. */
const SHEET = { width: 718, height: 1047 };

for (const { path } of HOMES)
  for (const [name, reducedMotion] of [
    ['with its day', 'no-preference'],
    ['with still pictures', 'reduce'],
  ] as const)
    test(`${path} ${name} takes four sheets of paper`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(path);
      const pictures = await page.locator('[data-chapter] > [data-still], #work li').count();
      const margin = { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN };
      const file = (await page.pdf({ format: 'A4', margin, landscape: true })).toString('latin1');
      expect(file.match(/\/Type\s*\/Page\b/g)).toHaveLength(4);
      expect(file.match(/\/Subtype\s*\/Image\b/g)?.length, 'with all pictures').toBeGreaterThanOrEqual(pictures);
    });

/** How everything stands on the sheet, what has a ground there and which words stick out of it. */
const look = (page: Page) =>
  page.evaluate((width) => {
    // As in Safari: the page is as wide as the sheet, but the rules ask the window.
    document.body.style.inlineSize = `${width}px`;
    const shown = [...document.querySelectorAll<HTMLElement>('body *')].filter(
      (one) => one.checkVisibility() && one.getBoundingClientRect().height,
    );
    return {
      shapes: shown.map((one) => {
        const { display, position, flexDirection, gridTemplateColumns } = getComputedStyle(one);
        const columns = gridTemplateColumns.split(' ').length;
        return `${one.tagName}.${one.className} ${display} ${position} ${flexDirection} ${columns}`;
      }),
      grounds: shown
        .filter((one) => one.matches('section, [data-panel]'))
        .map((one) => getComputedStyle(one).backgroundColor),
      outside: shown
        .filter((one) => one.matches('h1, h2, h3, p, li, a') && one.scrollWidth > one.clientWidth + 1)
        .map((one) => one.textContent),
    };
  }, SHEET.width);

for (const path of ['/', '/ar/', '/solar/', '/area/batroun/', '/guides/wifi-stone-house/', '/privacy/'])
  test(`the window of Safari does not change the sheets of ${path}`, async ({ page }) => {
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize(SHEET);
    await page.goto(path);
    const sheet = await look(page);
    // Paper is white, and the words are ink. Some print the grounds as well.
    for (const ground of sheet.grounds) expect(ground).toMatch(/^rgba?\((255, 255, 255|0, 0, 0, 0)\)$/);
    for (const size of [
      { width: 1366, height: 768 },
      { width: 2560, height: 1300 },
      { width: 844, height: 390 },
      { width: 390, height: 664 },
    ]) {
      await page.setViewportSize(size);
      const { shapes, outside } = await look(page);
      expect(shapes, `${size.width}`).toEqual(sheet.shapes);
      expect(outside, `${size.width}`).toEqual([]);
    }
  });

/** The lines, the areas and the words of the drawings that one can see. */
const drawn = (page: Page) =>
  page
    .locator('article [role="img"] :is(p, text, line, rect, path)')
    .evaluateAll((all) => all.filter((one) => one.checkVisibility()).length);

test('the drawings of the guides are complete on paper', async ({ page }) => {
  await page.setViewportSize(SHEET);
  const guides = PAGES.filter(({ page: name, language }) => language === 'en' && name.startsWith('guides/'));
  let drawings = 0;
  for (const { path } of guides) {
    await page.emulateMedia({ media: 'screen' });
    await page.goto(path);
    const parts = await drawn(page);
    if (parts) drawings += 1;
    await page.emulateMedia({ media: 'print' });
    expect(await drawn(page), path).toBe(parts);
  }
  expect(drawings).toBeGreaterThan(0);
});
