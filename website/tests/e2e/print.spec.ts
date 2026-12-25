// What comes out of a printer, or what a phone keeps as a PDF. See src/styles/print.css.
import { expect, test } from './fixtures.ts';
import { HOMES } from './site.ts';

const MARGIN = '1cm';

for (const { path } of HOMES)
  for (const [name, reducedMotion] of [
    ['with its day', 'no-preference'],
    ['with still pictures', 'reduce'],
  ] as const)
    test(`${path} ${name} takes four sheets of paper`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto(path);
      const margin = { top: MARGIN, right: MARGIN, bottom: MARGIN, left: MARGIN };
      const file = await page.pdf({ format: 'A4', margin });
      expect(file.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(4);
    });
