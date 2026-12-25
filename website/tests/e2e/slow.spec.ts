// A poor phone line: 80 kB a second, and 300 ms before every answer. The words and the WhatsApp button come first.
import { host } from '../../tools/lib/host.ts';
import { HOOKS, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { FOLDER, HOMES, PAGES } from './site.ts';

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

// Only a page of Arabic text waits for our letters, and only for visitors from elsewhere: see scripts/boot.js.
for (const { path, from, waits } of [
  { path: '/ar/networks/', waits: true },
  { path: '/ar/networks/', from: '/ar/', waits: false },
  { path: '/ar/', waits: false },
  { path: '/networks/', waits: false },
])
  test(`${path} ${from ? `after ${from} ` : ''}shows its words ${waits ? 'late' : 'at once'} when our letters never come`, async ({
    page,
    baseURL,
  }) => {
    await page.route('**/*.woff2', () => undefined);
    await page.addInitScript(() => {
      const seen: Record<string, number> = {};
      // After every picture, because the page decides in the first one.
      const look = () => {
        for (const [name, where] of Object.entries({ bar: '.bar', title: 'h1' }))
          if (document.querySelector(where)?.checkVisibility({ visibilityProperty: true }))
            seen[name] ??= performance.now();
        next();
      };
      const next = () => requestAnimationFrame(() => setTimeout(look));
      next();
      Object.assign(window, { seen });
    });
    await page.goto(path, { waitUntil: 'commit', referer: from && baseURL + from });
    const seen = () => page.evaluate(() => (window as unknown as { seen: Record<string, number> }).seen);
    await expect.poll(async () => Object.keys(await seen())).toEqual(['bar', 'title']);
    const { bar, title } = await seen();
    if (waits) expect(title).toBeGreaterThan(bar + 200);
    else expect(title).toBeLessThan(bar + 100);
    expect(title).toBeLessThan(LIMIT);
  });

// The browser finds the place long before the script of the page can help it.
test('whoever comes to the photos, or begins again from there, does not see all of it pass by', async ({ page }) => {
  await page.addInitScript(() => {
    const places: number[] = [];
    addEventListener('scroll', () => places.push(scrollY));
    Object.assign(window, { places });
  });
  await page.route(/\/(?!boot)[^/]*\.js$/, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.fallback();
  });
  const onTheWay = () =>
    page.evaluate(() =>
      (window as unknown as { places: number[] }).places.filter((y) => y > 0.1 * scrollY && y < 0.9 * scrollY),
    );
  await page.goto('/#work');
  await expect(page.locator(HOOKS.work)).toBeInViewport({ ratio: 0.3 });
  expect(await onTheWay()).toEqual([]);
  await page.reload();
  expect(await page.evaluate(() => (window as unknown as { places: number[] }).places)).toEqual([]);
});

test.describe('in larger windows', () => {
  test.use({ isMobile: false, hasTouch: false });

  for (const { path } of HOMES)
    test(`${path} keeps its heading in place when our font arrives`, async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const height = () => page.locator('h1').evaluate((title) => title.getBoundingClientRect().height);
      const setFont = (name: string) =>
        page.evaluate((font) => document.documentElement.style.setProperty('--font', font), name);
      for (const [width, high] of [
        [820, 1180],
        [1440, 900],
        [2560, 1300],
      ]) {
        await page.setViewportSize({ width, height: high });
        await setFont('');
        const ours = await height();
        // Those that stand in for ours until then.
        await setFont("'EH Sans Arial', 'EH Sans Roboto', 'EH Sans Naskh', sans-serif");
        expect(await height(), `${width} x ${high}`).toBeCloseTo(ours, 0);
      }
    });
});
