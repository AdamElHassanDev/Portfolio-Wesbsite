// What a test tells a page about its browser: how good the line is, and whether somebody looks at the tab. And what the
// browser says about the page.
import { expect, type Page } from '@playwright/test';
import { READY } from './contract.ts';

/** Changes what the browser knows of the line. It has to come before the page can ask, so call it before `goto`. */
export const setLine = (page: Page, line: { saveData: boolean; effectiveType: string }) =>
  page.addInitScript((line) => {
    const connection = Object.assign(new EventTarget(), line);
    Object.defineProperty(Navigator.prototype, 'connection', { get: () => connection });
  }, line);

/** Tells the page that nobody looks at its tab, or that somebody does again. */
export const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

/** Adds up from the first moment on how far things jump while nobody touches them. Call it before `goto`. */
export async function countShifts(page: Page) {
  await page.addInitScript(() => {
    let moved = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[]) moved += entry.value;
    }).observe({ type: 'layout-shift', buffered: true });
    Object.assign(window, { shifts: () => moved });
  });
  return () => page.evaluate(() => (window as unknown as { shifts: () => number }).shifts());
}

/** The 3D scene of the home page stands. The test needs `living: true`, see fixtures.ts. */
export const isReady = (page: Page) => expect(page.locator('html')).toHaveAttribute(READY, '', { timeout: 30_000 });
