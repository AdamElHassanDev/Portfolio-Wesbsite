// Goes down a page as a visitor does, and collects everything that is wrong with it on the way.
import { expect, type JSHandle, type Page } from '@playwright/test';
import { HOOKS, PHONE, READY, WHATSAPP } from './contract.ts';
import { startColours } from './page/colours.ts';
import { openEyes } from './page/eyes.ts';
import { startPressing } from './page/pressing.ts';
import { startReading } from './page/reading.ts';
import type { Address } from './site.ts';

interface Options {
  /** With scripts switched off, a page can only be asked, not waited for. */
  scripts?: boolean;
  /** Every page has the button at every moment. Only the small pages of checks.spec.ts have none. */
  whatsapp?: boolean;
}

/** A check that can bring what it has not seen yet onto the screen. */
type Search = JSHandle<{ bring: (number: number) => boolean; missed: () => string[] }>;

/** Part of a screen between two looks. Less than what the bars leave free on the lowest screen. */
const STEP = 0.4;

/** The visitor has pressed Pause on another page of this site. While they do not press Play, only they move the page. */
export const pause = (page: Page) =>
  page.addInitScript(() => {
    sessionStorage.setItem('play', 'paused');
    Object.defineProperty(document, 'referrer', { get: () => `${location.origin}/privacy/` });
  });

/** Opens the home page and waits for its 3D scene, which stands still. The test needs `living: true`, see fixtures.ts. */
export async function openLiving(page: Page, path: string, { plays = false } = {}) {
  if (!plays) await pause(page);
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute(READY, /.*/, { timeout: 30_000 });
}

/** The living scene takes its time and is the same in every language: one language on each screen is enough for quick tests. */
export const isQuickScene = (size: object, { language }: Address) => language === (size === PHONE ? 'ar' : 'fr');

/** Waits until the page has drawn itself again. */
export const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/** Waits until the page stands still after it moved to something. */
export const still = (page: Page) =>
  page.evaluate(async () => {
    for (let same = 0, before = -1; same < 4;) {
      await new Promise(requestAnimationFrame);
      same = scrollY === before ? same + 1 : 0;
      before = scrollY;
    }
  });

/**
 * Waits until everything has come up that comes softly: the words of a chapter after a jump, or the names in the bar
 * after the day. Nobody waits for the handle on the line, which goes its way meanwhile, or for what a finger holds.
 */
export const arrive = (page: Page) =>
  page.evaluate(async (line) => {
    const isWaited = ({ effect, playState, timeline }: Animation) =>
      playState === 'running' &&
      timeline === document.timeline &&
      Number(effect?.getComputedTiming().endTime) < 2000 &&
      !(effect as KeyframeEffect).target?.matches(line);
    await Promise.allSettled(document.getAnimations().flatMap((one) => (isWaited(one) ? one.finished : [])));
  }, HOOKS.line);

/** The same with scripts switched off, where nothing in the page can wait: a photo, however small, needs a new drawing. */
const settleWithoutScripts = (page: Page) => page.screenshot({ clip: { x: 0, y: 0, width: 1, height: 1 } });

/** Goes down a page step by step. `look` hears at every stop how far down it is. */
export async function down(page: Page, look: (place: string) => Promise<void>, scripts = true) {
  for (let share = 0, isEnd = false; !isEnd; share += STEP) {
    await page.evaluate((part) => scrollTo({ top: part * innerHeight, behavior: 'instant' }), share);
    await (scripts ? settle(page).then(() => arrive(page)) : settleWithoutScripts(page));
    const { place, rest } = await page.evaluate(() => ({
      place: Math.round(scrollY),
      rest: document.documentElement.scrollHeight - innerHeight - scrollY,
    }));
    await look(`${place} px down`);
    isEnd = rest <= 1;
  }
}

/** Nothing may be wider than the screen. */
function sideways() {
  const [x, y] = [scrollX, scrollY];
  const scrolls = [-300, 300].some((left) => {
    scrollTo({ left: x + left, top: y, behavior: 'instant' });
    return Math.abs(scrollX - x) >= 1;
  });
  scrollTo({ left: x, top: y, behavior: 'instant' });
  // A phone does not scroll such a page. It shows it smaller, or shifts it under the finger.
  const { scrollWidth, clientWidth } = document.documentElement;
  if (!scrolls && scrollWidth <= clientWidth + 1 && (visualViewport?.scale ?? 1) >= 1) return [];
  const wide = [...document.querySelectorAll('body *')].filter((element) => {
    const { left, right, width } = element.getBoundingClientRect();
    return width > 0 && (left < -1 || right > clientWidth + 1);
  });
  return [`the page moves sideways, perhaps because of <${wide.at(-1)?.localName}> .${wide.at(-1)?.className}`];
}

/** Returns a list of faults, which is empty for a good page. */
export async function visit(page: Page, { scripts = true, whatsapp = true }: Options = {}) {
  const eyes = await openEyes(page);
  const checks = {
    reading: await page.evaluateHandle(startReading, eyes),
    pressing: await page.evaluateHandle(startPressing, eyes),
    colours: await page.evaluateHandle(startColours, eyes),
    sideways: await page.evaluateHandle(`(${sideways})`),
    button: whatsapp && { links: HOOKS.whatsapp, name: WHATSAPP },
  };
  const faults = new Map<string, string>();
  let theme: 'light' | 'dark' = 'light';

  async function look(place: string) {
    const found = await page.evaluate(
      ({ reading, pressing, colours, sideways: move, button, first }) => [
        // Only the colours differ between the themes.
        ...(first ? [...(move as () => string[])(), ...reading.look(), ...pressing.look()] : []),
        ...(button ? pressing.whatsapp(button) : []),
        ...colours.look(),
      ],
      { ...checks, first: theme === 'light' },
    );
    for (const fault of found) if (!faults.has(fault)) faults.set(fault, `${fault} (${theme}, ${place})`);
  }

  /** A second chance for what stood between two steps, or in a list that moves sideways. */
  async function lookAgain(search: Search) {
    const missed = () => search.evaluate((check) => check.missed());
    for (let skip = 0, before = await missed(); skip < 10 && before.length;) {
      if (!(await search.evaluate((check, number) => check.bring(number), skip))) break;
      if (scripts) await page.waitForTimeout(300);
      await look('in the middle of the screen');
      const now = await missed();
      if (now.length >= before.length) skip++;
      before = now;
    }
    for (const fault of await missed()) faults.set(fault, fault);
  }

  for (theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await down(page, look, scripts);
    if (theme === 'dark') continue;
    await lookAgain(checks.reading);
    await lookAgain(checks.pressing);
  }
  return [...faults.values()];
}
