// The day plays by itself like a short film. Whoever scrolls turns it like a jog dial, and one control leads through it.
import type { Page } from '@playwright/test';
import { messages } from '../../src/i18n/index.ts';
import { READABLE } from '../../src/story/readable.ts';
import { HOOKS, LAPTOP, MODE, PHONE, PLAY } from './contract.ts';
import { expectMoment, expectPlaying, expectRest, moment, watch } from './day.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, SCENE } from './site.ts';
import { openLiving } from './visit.ts';

const DEVICES = [PHONE, LAPTOP].map((size) => ({
  name: `${size.width} x ${size.height}`,
  size,
  use: { viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch },
}));

const open = (page: Page, path: string) => openLiving(page, path, { plays: true });
const expectState = (page: Page, state: string) => expect(page.locator('html')).toHaveAttribute(PLAY, state);
const isNear = (a: number, b: number) => Math.abs(a - b) <= 1;

test.use({ living: true });
test.skip(!SCENE.length, 'this build has no 3D scene');

test.describe('in every width', () => {
  test.use({ ...DEVICES[0].use, living: false });

  for (const { path } of HOMES)
    test(`the control has room for its words on ${path}`, async ({ page }) => {
      await page.goto(path);
      for (const width of [320, 340, 352, 360, 375, 390, 430, 600, 768, 1024]) {
        await page.setViewportSize({ width, height: 700 });
        const cut = await page.locator(HOOKS.player).evaluate((control) => {
          const box = control.getBoundingClientRect();
          const range = document.createRange();
          return [...control.querySelectorAll('p, a > span:not(.unseen)')]
            .filter((words) => words.checkVisibility())
            .filter((words) => {
              range.selectNodeContents(words);
              const { left, right, top, bottom } = range.getBoundingClientRect();
              return left < box.left || right > box.right || top < box.top || bottom > box.bottom;
            })
            .map((words) => words.textContent);
        });
        expect(cut, `${width} px`).toEqual([]);
      }
    });
});

for (const { name, size, use } of DEVICES)
  test.describe(name, () => {
    test.use(use);

    test('after the film of the opening the day goes on by itself', async ({ page }) => {
      await open(page, '/');
      await expectState(page, 'playing');
      await expectRest(page, 2, 'the film is seen in peace');
      await expect.poll(() => moment(page), { timeout: 20_000 }).toBeGreaterThan(0.05);
      await expectPlaying(page);
    });

    test('whoever comes to a chapter sees its word in peace, and then the day goes on', async ({ page }) => {
      await open(page, '/#electrical');
      await expectMoment(page, 2 + READABLE.electrical);
      await expectRest(page, 1.5);
      await expectPlaying(page);
    });

    for (const { path, language } of HOMES)
      test(`Next and Back lead through the day on ${path}`, async ({ page }) => {
        const { actions, player, services, contact, jobs } = messages(language);
        await open(page, path);
        const [back, next] = [page.locator(HOOKS.back), page.locator(HOOKS.ahead)];
        await expect(back).toBeHidden();
        await expect(page.getByText(player.hint)).toBeVisible();

        await next.click();
        expect(new Set(await watch(page, 1)).size, 'the day passes by on the way').toBeGreaterThan(15);
        await expectMoment(page, 1 + READABLE.solar);
        await expect(next).toHaveAccessibleName(actions.next(services.electrical.name));
        await expect(back).toHaveAccessibleName(player.backTo(player.start));
        await expect(page).toHaveURL(`${path}#solar`);
        await expectRest(page, 1.5, 'the word can be read');

        // Whoever presses again on the way goes one chapter further.
        await next.click();
        await next.click();
        await expect(next).toHaveAccessibleName(actions.next(services.software.name));
        await expectMoment(page, 3 + READABLE.networks);
        await back.click();
        await expectMoment(page, 2 + READABLE.electrical);

        for (let i = 0; i < 2; i++) await next.click();
        await expect(next).toHaveAccessibleName(actions.next(contact.name));
        // The very end, where the phone number stands in the windows.
        await next.click();
        await expectMoment(page, 6);
        await expect(back).toHaveAccessibleName(player.backTo(services.software.name));
        await expect(next).toHaveAccessibleName(actions.next(jobs.title));
        await expectState(page, 'ended');
        await next.click();
        const work = page.locator(HOOKS.work);
        await expect(page).toHaveURL(`${path}#${await work.getAttribute('id')}`);
        await expect(work.getByRole('heading', { name: jobs.title })).toBeInViewport({ ratio: 1 });
      });

    test('a press on the line goes to the nearest mark, and the dot stands there', async ({ page }) => {
      for (const { path, language } of HOMES) {
        await open(page, path);
        const line = (await page.locator(HOOKS.line).boundingBox())!;
        const at = (share: number) => line.x + line.width * (language === 'ar' ? 1 - share : share);
        await page.mouse.click(at(0.6) + 5, line.y - 6);
        await expectMoment(page, 3 + READABLE.networks);
        const dot = await page.locator(HOOKS.dot).evaluate((way) => {
          const { left, right } = way.getBoundingClientRect();
          return getComputedStyle(way).direction === 'rtl' ? right : left;
        });
        expect(Math.abs(dot - at(0.6)), path).toBeLessThan(2);
      }
    });

    test('at the end only the visitor moves the page, and Play begins once more', async ({ page }) => {
      await open(page, '/#contact');
      await expectMoment(page, 6);
      await expectState(page, 'ended');
      await page.evaluate(() => scrollBy({ top: -500, behavior: 'instant' }));
      await expectRest(page, 5, 'the day has ended');
      await page.locator(HOOKS.move).click();
      await expectState(page, 'playing');
      await expectPlaying(page, 'from here to the end');
      await expect(page.locator('html')).toHaveAttribute(PLAY, 'ended', { timeout: 20_000 });
      await page.locator(HOOKS.move).click();
      await expectMoment(page, 0);
      await expectState(page, 'playing');
    });

    test('the control never covers a word of the page', async ({ page }) => {
      await openLiving(page, '/#solar');
      const [control, button] = await Promise.all([
        page.locator(HOOKS.player).boundingBox(),
        page.locator(`#solar ${HOOKS.whatsapp}`).boundingBox(),
      ]);
      expect(control!.y + control!.height, 'flush with the bar or the window').toBeCloseTo(
        size.height -
          (await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockEnd))),
        0,
      );
      const isApart = button!.y + button!.height <= control!.y || button!.x + button!.width <= control!.x;
      expect(isApart).toBe(true);
    });
  });

test.describe('with a mouse', () => {
  test.use(DEVICES[1].use);

  test('turning the wheel back goes back, and after a rest the day goes on again', async ({ page }) => {
    await open(page, '/#electrical');
    await page.mouse.move(1000, 500);
    const from = await page.evaluate(() => scrollY);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -100);
    const way = await watch(page, 6);
    const least = Math.min(...way);
    const turn = way.indexOf(least);
    expect(least).toBeLessThan(from - 390);
    expect(
      way.slice(0, turn).every((y, i) => !i || y <= way[i - 1] + 1),
      'all the way back',
    ).toBe(true);
    // Without any movement for a while: the visitor can see what they went back for.
    expect(way.filter((y) => isNear(y, least)).length).toBeGreaterThan(40);
    expect(way.at(-1)).toBeGreaterThan(least + 20);
  });

  test('turning the wheel makes the day quicker for a moment', async ({ page }) => {
    await open(page, '/#electrical');
    await page.mouse.move(1000, 500);
    for (let i = 0; i < 5; i++) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(300);
    const way = await watch(page, 3);
    const perSecond = way.length / 3;
    const speed = (from: number) => way[Math.round((from + 0.3) * perSecond)] - way[Math.round(from * perSecond)];
    expect(speed(0)).toBeGreaterThan(speed(2.5) * 1.3);
    expect(speed(2.5)).toBeGreaterThan(20);
  });

  test('it waits while the mouse is over a button, and goes on when it leaves', async ({ page }) => {
    await open(page, '/#networks');
    await page.locator(`#networks ${HOOKS.whatsapp}`).hover();
    await page.waitForTimeout(3500);
    await expectRest(page, 1.5);
    await expectState(page, 'playing');
    await page.mouse.move(1000, 500);
    await expectPlaying(page);
  });

  test('it waits while somebody writes, and goes on after Enter', async ({ page }) => {
    await open(page, '/#software');
    const input = page.locator(HOOKS.naming);
    await input.click();
    await page.mouse.move(1000, 500);
    await input.pressSequentially('Hotel');
    await page.waitForTimeout(3500);
    await expectRest(page, 1);
    await input.press('Enter');
    await expect(input).not.toBeFocused();
    await expectPlaying(page);
  });

  test('it waits while the choice of the theme is open', async ({ page }) => {
    await open(page, '/#networks');
    await page.locator(`${HOOKS.themes} summary`).click();
    await page.mouse.move(1000, 500);
    await page.waitForTimeout(3500);
    await expectRest(page, 1);
    await page.keyboard.press('Escape');
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expectPlaying(page);
  });

  test('it waits while text is selected', async ({ page }) => {
    await open(page, '/#networks');
    await page.locator('#networks h2').dblclick();
    await page.mouse.move(1000, 500);
    await page.waitForTimeout(3500);
    await expectRest(page, 1);
    await page.mouse.click(1000, 500);
    await expectPlaying(page);
  });
});

test.describe('with a finger', () => {
  test.use(DEVICES[0].use);

  /** Puts one finger on the screen, moves it or takes it away. */
  async function takeFinger(page: Page) {
    const finger = await page.context().newCDPSession(page);
    return (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      finger.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] });
  }

  test('pushing the page back goes back, and after a rest the day goes on again', async ({ page }) => {
    await open(page, '/#electrical');
    const from = await page.evaluate(() => scrollY);
    const touch = await takeFinger(page);
    await touch('touchStart', 150);
    for (let y = 150; y <= 420; y += 15) await touch('touchMove', y);
    await touch('touchEnd');
    const way = await watch(page, 6);
    const least = Math.min(...way);
    expect(least).toBeLessThan(from - 200);
    expect(way.filter((y) => isNear(y, least)).length).toBeGreaterThan(40);
    expect(way.at(-1)).toBeGreaterThan(least + 20);
  });

  test('it waits while the finger is down', async ({ page }) => {
    await open(page, '/#networks');
    const touch = await takeFinger(page);
    await touch('touchStart', 200);
    await page.waitForTimeout(4000);
    await expectRest(page, 1);
    await touch('touchEnd');
    await expectPlaying(page);
  });

  test('a touch wakes the day in an app that never gives the page the focus', async ({ page }) => {
    await page.addInitScript(() => (document.hasFocus = () => false));
    await open(page, '/#solar');
    // As if the browser had found a word further down. Then the day waits for whoever searches.
    await page.evaluate(() => scrollBy({ top: 300, behavior: 'instant' }));
    await page.waitForTimeout(4000);
    await expectRest(page, 1);
    const touch = await takeFinger(page);
    await touch('touchStart', 200);
    await touch('touchEnd');
    await expectPlaying(page);
  });
});

test.describe('with the keyboard', () => {
  test.use(DEVICES[1].use);

  test('it waits while a link in the text has the focus', async ({ page }) => {
    await open(page, '/#networks');
    await page.keyboard.press('Tab');
    await page.locator('#networks a').first().focus();
    await page.waitForTimeout(3500);
    await expectRest(page, 1);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expectPlaying(page);
  });

  test('Next can be pressed again and again, and says where it has come', async ({ page }) => {
    await open(page, '/');
    const next = page.locator(HOOKS.ahead);
    await next.focus();
    await page.keyboard.press('Enter');
    await expectMoment(page, 1 + READABLE.solar);
    await expect(next).toBeFocused();
    await expect(page.locator(HOOKS.player).getByRole('status')).toHaveText(messages('en').services.solar.name);
    await page.keyboard.press('Enter');
    await expectMoment(page, 2 + READABLE.electrical);
    await expect(next).toBeFocused();
    // Back disappears in the opening. The focus must not get lost.
    await page.locator(HOOKS.back).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expectMoment(page, 0);
    await expect(next).toBeFocused();
  });
});

test('Pause stops the day in every language until somebody presses Play', async ({ page }) => {
  await open(page, '/#solar');
  await page.locator(HOOKS.move).click();
  await expectState(page, 'paused');
  await expectRest(page, 5);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => moment(page)).toBeGreaterThan(1.5);
  await page.goto('/ar/#networks');
  await expectState(page, 'paused');
  await expectMoment(page, 3 + READABLE.networks);
  await expectRest(page, 5);
  // The control still leads through the day, only without a way.
  await page.locator(HOOKS.ahead).click();
  await expectMoment(page, 4 + READABLE.software, 1000);
  await page.locator(HOOKS.move).click();
  await expectState(page, 'playing');
  await expectPlaying(page);
  await page.reload();
  await expectState(page, 'playing');
});

test('below the day nothing plays, also after coming back', async ({ page }) => {
  await open(page, '/#networks');
  await page.locator(HOOKS.work).evaluate((work) => work.scrollIntoView({ behavior: 'instant' }));
  await expectState(page, 'ended');
  await expectRest(page, 4);
  await expect(page.locator(HOOKS.player)).toBeHidden();
  await page.locator('[data-to="solar"]:visible').click();
  await expectMoment(page, 1 + READABLE.solar);
  await expect(page.locator(HOOKS.player)).toBeVisible();
  await expectRest(page, 4);
});

test.describe('for somebody who does not want movement', () => {
  test.use({ reducedMotion: 'reduce' });

  test('nothing plays, there is no control, and every chapter leads to the next one', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute(MODE, 'still');
    await expect(page.locator('html')).not.toHaveAttribute(PLAY);
    await expect(page.locator(HOOKS.player)).toBeHidden();
    await expect(page.locator(HOOKS.next).first()).toBeVisible();
    await expectRest(page, 3);
  });
});

test('the whole day, from the first picture to the phone number', { tag: '@full' }, async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, '/');
  const way = await watch(page, 105);
  expect(
    way.every((y, i) => !i || y >= way[i - 1]),
    'always forwards',
  ).toBe(true);
  await expectMoment(page, 6);
  await expectState(page, 'ended');
});
