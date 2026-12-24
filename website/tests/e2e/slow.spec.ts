// A poor phone line: 80 kB a second, and 300 ms before every answer. The words and the WhatsApp button come first.
import { host } from '../../tools/lib/host.ts';
import { HOOKS, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { FOLDER, PAGES } from './site.ts';

const LINE = { rate: 80, delay: 300 };
const LIMIT = 2500;

test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

for (const { path, page: name } of PAGES)
  test(`${path} can be read and used within ${LIMIT} ms`, { tag: name === '' ? [] : ['@full'] }, async ({ page }) => {
    const slow = await host({ folder: FOLDER, ...LINE });
    try {
      // The browser reports when marked words are painted for the first time. The marks must be there before that.
      await page.addInitScript((links) => {
        const painted: Record<string, number> = {};
        const mark = () => {
          for (const [name, where] of Object.entries({ title: 'h1', whatsapp: links }))
            for (const element of document.querySelectorAll(`:is(${where}), :is(${where}) *`))
              element.setAttribute('elementtiming', name);
        };
        new MutationObserver(mark).observe(document, { childList: true, subtree: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { identifier: string; renderTime: number })[])
            painted[entry.identifier] ??= entry.renderTime;
        }).observe({ type: 'element', buffered: true });
        let moved = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[]) moved += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
        Object.assign(window, { slowLine: () => ({ ...painted, moved }) });
      }, HOOKS.whatsapp);
      const report = () =>
        page.evaluate(() => (window as unknown as { slowLine: () => Record<string, number> }).slowLine());

      await page.goto(slow.origin + path, { waitUntil: 'commit' });
      await expect
        .poll(async () => Object.keys(await report()), { timeout: 15_000 })
        .toEqual(expect.arrayContaining(['title', 'whatsapp']));
      const { title, whatsapp } = await report();
      test.info().annotations.push({
        type: 'painted',
        description: `title ${Math.round(title)} ms, WhatsApp ${Math.round(whatsapp)} ms`,
      });
      expect(title).toBeLessThan(LIMIT);
      expect(whatsapp).toBeLessThan(LIMIT);

      await page.waitForLoadState('load');
      await page.waitForTimeout(500);
      expect((await report()).moved, 'nothing jumps while the page arrives').toBeLessThan(0.02);
    } finally {
      slow.close();
    }
  });
