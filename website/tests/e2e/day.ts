// Where the page is in its day, for the tests of the living scene.
import { expect, type Page } from '@playwright/test';

/** 2.5 is the middle of the third chapter, and 6 the end of the day: the photos are about to come up. */
export const moment = (page: Page) =>
  page.evaluate(() => {
    const line = document.querySelector<HTMLElement>('[data-stage]')!.offsetTop;
    const boxes = [...document.querySelectorAll('[data-chapter]')].map((section) => section.getBoundingClientRect());
    const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockEnd);
    const rest = document.documentElement.scrollHeight - innerHeight - scrollY;
    const tops = [...boxes.map(({ top }) => top), Math.min(boxes.at(-1)!.bottom - innerHeight + bar, rest) + line];
    const now = boxes.findLastIndex(({ top }) => top <= line + 1);
    return now + Math.min(1, (line - tops[now]) / (tops[now + 1] - tops[now]));
  });

/** Moves the page to a moment, as a visitor with a very quick finger. */
export const scrollToMoment = (page: Page, chapter: string, t: number) =>
  page.evaluate(
    ({ chapter, t }) => {
      const top = document.querySelector<HTMLElement>('[data-stage]')!.offsetTop;
      const box = document.querySelector(`[data-chapter="${chapter}"]`)!.getBoundingClientRect();
      scrollBy({ top: box.top - top + box.height * t, behavior: 'instant' });
    },
    { chapter, t },
  );

export const expectMoment = (page: Page, expected: number, timeout = 10_000) =>
  expect.poll(() => moment(page), { timeout }).toBeCloseTo(expected, 2);

/** How far down the page is, picture by picture, for some seconds. */
export const watch = (page: Page, seconds: number) =>
  page.evaluate(
    (length) =>
      new Promise<number[]>((done) => {
        const way: number[] = [];
        const start = performance.now();
        const look = (now: number) => {
          way.push(scrollY);
          if (now - start < length) requestAnimationFrame(look);
          else done(way);
        };
        requestAnimationFrame(look);
      }),
    seconds * 1000,
  );

/** Nothing has moved the page for some seconds. */
export async function expectRest(page: Page, seconds: number, why?: string) {
  const way = await watch(page, seconds);
  expect(Math.max(...way) - Math.min(...way), why).toBeLessThanOrEqual(1);
}

/** The page goes on by itself. */
export async function expectPlaying(page: Page, why?: string) {
  const from = await page.evaluate(() => scrollY);
  await expect.poll(() => page.evaluate(() => scrollY), { message: why }).toBeGreaterThan(from + 20);
}
