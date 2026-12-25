// The guides: a text that reads in the direction of its language, tables that fit on every phone, and sources that one
// finds. That all of it can be read, in both themes and without scripts, is the matter of layout.spec.ts.
import type { Page } from '@playwright/test';
import { direction, LANGUAGES, messages } from '../../src/i18n/index.ts';
import { LAPTOP, PHONE, SIZES } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { PAGES } from './site.ts';

const [SMALLEST] = SIZES;
const GUIDES = PAGES.filter(({ page }) => page === 'guides/wifi-stone-house');

/** Everything in a guide that a reader should find on one line and does not, and every table that is wider than the text. */
const broken = (page: Page) =>
  page.evaluate(() => {
    // Not made from what the page itself holds together: the numbers as somebody sees them.
    const number = String.raw`\d[\d.,\u202F]*(?:\u00A0[\p{L}²³°/%]+)*`;
    const numbers = new RegExp(
      `${number} (?:to|à|إلى|[×÷+−]) ?\\d|${number} (?:to|à|إلى|[×÷+−])[ \u00A0]${number}`,
      'gu',
    );
    const faults: string[] = [];
    const blocks = document.querySelectorAll<HTMLElement>('main :is(p, li, th, td, caption, figcaption)');
    for (const block of blocks) {
      const texts: Text[] = [];
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) texts.push(walker.currentNode as Text);
      const all = texts.map(({ data }) => data).join('');
      /** Where a letter of the block stands: its text, and the place in it. */
      const at = (index: number): [Text, number] => {
        for (const text of texts) {
          if (index < text.length) return [text, index];
          index -= text.length;
        }
        throw new Error('behind the end');
      };
      for (const { 0: found, index } of all.matchAll(numbers)) {
        const range = document.createRange();
        range.setStart(...at(index));
        const [last, place] = at(index + found.length - 1);
        range.setEnd(last, place + 1);
        const boxes = [...range.getClientRects()].filter(({ width }) => width);
        const [top, bottom] = [Math.max(...boxes.map((box) => box.top)), Math.min(...boxes.map((box) => box.bottom))];
        if (boxes.length && top >= bottom) faults.push(found);
      }
    }
    // Safari lets them run out of an Arabic page if they are not isolated. Chrome does not, so only the style can tell.
    for (const piece of document.querySelectorAll('main :is(.whole, .amount)')) {
      const { unicodeBidi, whiteSpace } = getComputedStyle(piece);
      if (whiteSpace === 'nowrap' && unicodeBidi !== 'isolate') faults.push(`not isolated: ${piece.textContent}`);
    }
    for (const table of document.querySelectorAll('main table')) {
      const over = table.getBoundingClientRect().width - table.parentElement!.getBoundingClientRect().width;
      if (over > 0.5)
        faults.push(`a table is ${Math.round(over)} px too wide: ${table.textContent.trim().slice(0, 30)}`);
    }
    return faults;
  });

for (const language of LANGUAGES)
  test.describe(`every guide in ${language}`, () => {
    test.use({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
    const pages = PAGES.filter((one) => one.language === language && one.page.startsWith('guides'));

    test('keeps ranges, sums and tables in one piece on every screen', async ({ page }) => {
      const faults: string[] = [];
      for (const { path } of pages) {
        await page.goto(path);
        for (const width of [320, 360, 390, 430, 600, 640, 768, 970, 1024, 1100, 1280, 1440]) {
          await page.setViewportSize({ width, height: 800 });
          faults.push(...(await broken(page)).map((fault) => `${path} at ${width} px: ${fault}`));
        }
      }
      expect(faults).toEqual([]);
    });

    test('shows the beginning of the answer on a low phone at once', async ({ page }) => {
      for (const { path } of pages.filter((one) => one.page !== 'guides')) {
        await page.goto(path);
        const lines = await page.locator('#answer + p').evaluate((answer) => {
          const { top } = answer.getBoundingClientRect();
          const bars = [...document.querySelectorAll('body *')]
            .filter((one) => getComputedStyle(one).position === 'fixed')
            .map((one) => one.getBoundingClientRect().top)
            .filter((edge) => edge > top);
          return (Math.min(innerHeight, ...bars) - top) / parseFloat(getComputedStyle(answer).lineHeight);
        });
        expect(lines, path).toBeGreaterThan(3);
      }
    });
  });

for (const { path, language } of GUIDES) {
  const { guides } = messages(language);

  test.describe(path, () => {
    test.describe('on a laptop', () => {
      test.use({ viewport: LAPTOP });

      test('the headings stand where the reading begins, and the text beside them', async ({ page }) => {
        await page.goto(path);
        const places = await page.locator('article section').evaluateAll((sections) =>
          sections.map((section) => {
            const [heading, text] = [...section.children].map((child) => child.getBoundingClientRect());
            return heading.left < text.left ? 'left' : 'right';
          }),
        );
        expect(places.length).toBeGreaterThan(3);
        expect(new Set(places)).toEqual(new Set([direction(language) === 'rtl' ? 'right' : 'left']));
      });

      test('the first column of a table is the first one that is read', async ({ page }) => {
        await page.goto(path);
        const row = page.locator('article tbody tr').first();
        const [first, last] = [row.locator('th'), row.locator('td').last()];
        const [a, b] = [(await first.boundingBox())!, (await last.boundingBox())!];
        expect(a.x < b.x).toBe(direction(language) === 'ltr');
        expect(a.y).toBeCloseTo(b.y, 0);
      });

      test('a number in the text leads to its source', async ({ page }) => {
        await page.goto(path);
        await page
          .getByRole('link', { name: guides.source('3'), exact: true })
          .first()
          .click();
        await expect(page).toHaveURL(/#source-3$/);
        const source = page.locator('#source-3');
        await expect(source).toBeInViewport({ ratio: 1 });
        await expect(source.getByRole('link')).toHaveAttribute('href', /^https:/);
        // The bar at the top does not lie on it.
        const bar = (await page.locator('body > header').boundingBox())!;
        expect((await source.boundingBox())!.y).toBeGreaterThan(bar.y + bar.height);
      });
    });

    test.describe('on a common phone', () => {
      test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

      test('a table with short values stays a table', async ({ page }) => {
        await page.goto(path);
        const names = await page.getByRole('table').first().getByRole('columnheader').all();
        expect(names.length).toBeGreaterThan(2);
        for (const name of names) expect((await name.boundingBox())!.width).toBeGreaterThan(40);
      });
    });

    test.describe('on the smallest phone', () => {
      test.use({ viewport: SMALLEST, isMobile: true, hasTouch: true });

      test('every value of a wide table has the name of its column', async ({ page }) => {
        await page.goto(path);
        const table = page.getByRole('table').first();
        const names = await table.getByRole('columnheader').allTextContents();
        expect(names.length).toBeGreaterThan(2);
        const rows = await table.locator('tbody tr').evaluateAll((all) =>
          all.map((row) =>
            [...row.querySelectorAll('td')].map((cell) => {
              const { content, display } = getComputedStyle(cell, '::before');
              return display === 'none' ? '' : content.replace(/^"|"$/g, '');
            }),
          ),
        );
        for (const row of rows) expect(row).toEqual(names.slice(1));
        // A screen reader still finds a table there, with all its rows and cells.
        await expect(table.getByRole('row')).toHaveCount(rows.length + 1);
        await expect(table.getByRole('rowheader')).toHaveCount(rows.length);
        await expect(table.getByRole('cell')).toHaveCount(rows.length * (names.length - 1));
      });

      test('the answer comes before everything else', async ({ page }) => {
        await page.goto(path);
        const answer = page.locator('article p').first();
        await expect(page.locator('#answer')).toHaveText(guides.short);
        // Its first words stand on the first screen, below the question.
        await expect(answer).toBeInViewport({ ratio: 0.05 });
      });
    });
  });
}
