// The day plays by itself like a short film. Whoever scrolls, holds a side of the picture or pulls the line changes how
// fast it goes and where to, and one control leads through it.
import type { Locator, Page } from '@playwright/test';
import { SERVICES } from '../../src/content/business.ts';
import { messages } from '../../src/i18n/index.ts';
import { LENGTH, momentAfter, secondOf } from '../../src/story/pace.ts';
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
/** The button offers Pause while the day goes on, and Play while it stands still for whatever reason. */
const expectOffer = (page: Page, offer: 'Pause' | 'Play', timeout?: number) =>
  expect(page.locator(HOOKS.move)).toHaveAttribute('data-move', offer === 'Pause' ? 'on' : 'off', { timeout });
const boxOf = async (part: Locator) => (await part.boundingBox())!;

/** Comes through a link and does not wait until the rest there is over. */
async function play(page: Page, path: string) {
  await open(page, path);
  await expectOffer(page, 'Play');
  await page.locator(HOOKS.move).click();
  await expectPlaying(page);
}

/** A person needs about so many milliseconds for a tap. */
const TAP = 120;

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
          return [...control.querySelectorAll('p, a > span:not(.unseen), [data-when]')]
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
        await expect(page.getByText(player.hint[size.touch ? 'touch' : 'mouse'])).toBeVisible();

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
        await expect(next).toHaveAccessibleName(actions.next(actions.photos));
        await expectState(page, 'ended');
        await next.click();
        const work = page.locator(HOOKS.work);
        await expect(page).toHaveURL(`${path}#${await work.getAttribute('id')}`);
        await expect(work.getByRole('heading', { name: jobs.title })).toBeInViewport({ ratio: 1 });
      });

    test('the button says what happens: after Next the day rests, and then it goes on', async ({ page }) => {
      await open(page, '/');
      await expectOffer(page, 'Pause');
      await page.locator(HOOKS.ahead).click();
      await expectMoment(page, 1 + READABLE.solar);
      await expectOffer(page, 'Play');
      await expect(page.locator(HOOKS.move)).toHaveAttribute('data-rests');
      await expectState(page, 'playing');
      await expectOffer(page, 'Pause', 10_000);
      await expectPlaying(page);
      // Whoever does not want to wait presses Play.
      await page.locator(HOOKS.back).click();
      await page.locator(HOOKS.ahead).click();
      await expectMoment(page, 1 + READABLE.solar);
      await expectOffer(page, 'Play');
      await page.locator(HOOKS.move).click();
      await expectOffer(page, 'Pause', 500);
      await expectPlaying(page);
    });

    test('a press on the line goes there, and the handle can be pulled', async ({ page }) => {
      await open(page, '/');
      await page.locator(HOOKS.move).click();
      for (const { path, language } of HOMES) {
        await open(page, path);
        const [line, handle] = [page.locator(HOOKS.line), page.locator(HOOKS.handle)];
        const { x, y, width } = await boxOf(line);
        const at = (share: number) => x + width * (language === 'ar' ? 1 - share : share);
        const share = async () => {
          const { x: left, width: own } = await boxOf(handle);
          const way = (left - x) / (width - own);
          return language === 'ar' ? 1 - way : way;
        };
        await page.mouse.click(at(0.6), y - 6);
        await expectMoment(page, momentAfter(0.6 * LENGTH));
        await expect.poll(share, path).toBeCloseTo(0.6, 2);
        await expectState(page, 'paused');

        await page.mouse.move(at(0.6), y + 2);
        await page.mouse.down();
        for (let i = 1; i <= 10; i++) await page.mouse.move(at(0.6 - 0.03 * i), y + 40);
        expect(await share(), 'it stays under the finger').toBeCloseTo(0.3, 2);
        await expectMoment(page, momentAfter(0.3 * LENGTH));
        await page.mouse.up();
        await expectRest(page, 1);
        await expectMoment(page, momentAfter(0.3 * LENGTH));
      }
    });

    test('after a press on the line the day plays on from there', async ({ page }) => {
      await open(page, '/#solar');
      const { x, y, width } = await boxOf(page.locator(HOOKS.line));
      await page.mouse.click(x + width * 0.5, y);
      await expect.poll(() => moment(page)).toBeGreaterThan(momentAfter(0.5 * LENGTH) - 0.02);
      await expectOffer(page, 'Pause');
      await expectPlaying(page);
      expect(await moment(page)).toBeLessThan(momentAfter(0.5 * LENGTH + 8));
    });

    for (const [i, service] of SERVICES.entries())
      test(`whoever comes from a search to a sentence about ${service} reads it in peace`, async ({ page }) => {
        const sentence = messages('en').services[service].needs.at(-1)!;
        await open(page, `/#:~:text=${encodeURIComponent(sentence)}`);
        await expectMoment(page, i + 1 + READABLE[service]);
        // On a slow phone Chrome goes to the sentence once more, and again stops anywhere in the chapter.
        await page.evaluate(() => scrollBy({ top: 0.5 * innerHeight, behavior: 'instant' }));
        await expectMoment(page, i + 1 + READABLE[service]);
        await expectRest(page, 4);
        await expectState(page, 'paused');
        const isFree = await page.getByText(sentence).evaluate((words) => {
          const { x, y, width, height } = words.getBoundingClientRect();
          return words.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        });
        expect(isFree, 'nothing covers it').toBe(true);
      });

    test('whoever looks at the photos keeps them', async ({ page }) => {
      const keeps = async (when: string) => {
        await expect(page.locator(HOOKS.work), when).toBeInViewport({ ratio: 0.3 });
        await expectRest(page, 7, when);
      };
      await page.goto('/#work');
      await keeps('after a link');
      // Above them a part of the stage still shows, so the scene comes back.
      await page.evaluate(() => scrollBy({ top: -0.3 * innerHeight, behavior: 'instant' }));
      await page.reload();
      await keeps('after loading the page again');
      await page.setViewportSize({ width: size.height, height: size.width });
      await keeps('after turning the screen');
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
      await expectOffer(page, 'Play');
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

  test('a click beside the words of the opening stops the day, and one on the words does not', async ({ page }) => {
    await open(page, '/');
    await expectOffer(page, 'Pause');
    const words = await boxOf(page.locator(`[data-chapter="open"] p`));
    await page.mouse.click(words.x + 20, words.y + 10, { delay: TAP });
    await page.waitForTimeout(500);
    await expectState(page, 'playing');
    const panel = await boxOf(page.locator(`[data-chapter="open"] ${HOOKS.panel}`));
    await page.mouse.click(panel.x + panel.width - 4, words.y + 10, { delay: TAP });
    await expectState(page, 'paused');
    await expectOffer(page, 'Play');
  });

  test('it waits while the mouse is over a button, and goes on when it leaves', async ({ page }) => {
    await play(page, '/#networks');
    await page.locator(`#networks ${HOOKS.whatsapp}`).hover();
    await expectOffer(page, 'Play');
    await page.waitForTimeout(500);
    await expectRest(page, 5);
    await expectState(page, 'playing');
    await page.mouse.move(1000, 500);
    await expectPlaying(page);
    await expectOffer(page, 'Pause');
  });

  test('a click on the picture stops the day, and the next one lets it go on', async ({ page }) => {
    await play(page, '/#solar');
    for (const [state, sign] of [
      ['paused', 'pause'],
      ['playing', 'play'],
    ]) {
      await page.mouse.move(1000, 400);
      await page.mouse.down();
      await page.waitForTimeout(TAP);
      await page.mouse.up();
      await expect(page.locator(HOOKS.answer)).toHaveAttribute('data-answer', sign);
      await expectState(page, state);
      await expectOffer(page, state === 'paused' ? 'Play' : 'Pause');
      await expect(page.locator(HOOKS.answer)).toBeHidden();
    }
    await expectPlaying(page);
    // The texts are for reading: there a click means nothing.
    await page.locator('#solar h2').click();
    await expectState(page, 'playing');
  });

  test('it waits while somebody writes, and goes on after Enter', async ({ page }) => {
    await open(page, '/#software');
    const input = page.locator(HOOKS.naming);
    await input.click();
    await page.mouse.move(1000, 500);
    await input.pressSequentially('Hotel');
    await page.waitForTimeout(6500);
    await expectRest(page, 1);
    await input.press('Enter');
    await expect(input).not.toBeFocused();
    await expectPlaying(page);
  });

  test('it waits while the choice of the theme is open', async ({ page }) => {
    await open(page, '/#networks');
    await page.locator(`${HOOKS.themes} summary`).click();
    await page.mouse.move(1000, 500);
    await page.waitForTimeout(6500);
    await expectRest(page, 1);
    await page.keyboard.press('Escape');
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expectPlaying(page);
  });

  test('it waits while text is selected', async ({ page }) => {
    await open(page, '/#networks');
    await page.locator('#networks h2').dblclick();
    await page.mouse.move(1000, 500);
    await page.waitForTimeout(6500);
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
    return (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number, x = 200) =>
      finger.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] });
  }

  test('pushing the page back goes back, and after a rest the day goes on again', async ({ page }) => {
    await open(page, '/#electrical');
    const from = await page.evaluate(() => scrollY);
    const touch = await takeFinger(page);
    await touch('touchStart', 150);
    for (let y = 150; y <= 420; y += 15) await touch('touchMove', y);
    await touch('touchEnd');
    const way = await watch(page, 7);
    const least = Math.min(...way);
    expect(least).toBeLessThan(from - 200);
    expect(way.filter((y) => isNear(y, least)).length).toBeGreaterThan(40);
    expect(way.at(-1)).toBeGreaterThan(least + 20);
  });

  test('a tap on the picture or on a text stops the day, and the next one lets it go on', async ({ page }) => {
    await play(page, '/#solar');
    const touch = await takeFinger(page);
    const text = await boxOf(page.locator('#solar h2'));
    for (const y of [200, text.y + text.height / 2])
      for (const [state, sign] of [
        ['paused', 'pause'],
        ['playing', 'play'],
      ]) {
        await touch('touchStart', y);
        await page.waitForTimeout(TAP);
        await touch('touchEnd');
        await expect(page.locator(HOOKS.answer)).toHaveAttribute('data-answer', sign);
        await expectState(page, state);
        await expect(page.locator(HOOKS.answer)).toBeHidden();
      }
    await expectPlaying(page);
  });

  for (const { path, language } of HOMES)
    test(`whoever holds the side of Next runs ahead, and on the other side back, on ${path}`, async ({ page }) => {
      await play(page, `${path}#electrical`);
      const touch = await takeFinger(page);
      const [before, after] = language === 'ar' ? [PHONE.width - 40, 40] : [40, PHONE.width - 40];
      /** Seconds of the day for every second while a finger holds a place. */
      const speedAt = async (x: number) => {
        await touch('touchStart', 200, x);
        await page.waitForTimeout(700);
        await expect(page.locator(HOOKS.answer)).toHaveAttribute('data-answer', 'run');
        await expectOffer(page, 'Pause');
        const from = secondOf(await moment(page));
        const start = Date.now();
        await page.waitForTimeout(1000);
        // The finger may slip. The page stays where the day wants it.
        await touch('touchMove', 230, x);
        const speed = (secondOf(await moment(page)) - from) / ((Date.now() - start) / 1000);
        await touch('touchEnd');
        await expect(page.locator(HOOKS.answer)).toBeHidden();
        return speed;
      };
      expect(await speedAt(after)).toBeGreaterThan(2);
      await expectPlaying(page, 'and then the day plays on');
      expect(await speedAt(before)).toBeLessThan(-2);
      await expectPlaying(page, 'and then the day plays on');
    });

  test('it plays in an app that never gives the page the focus, also when the bars move', async ({ page }) => {
    await page.addInitScript(() => (document.hasFocus = () => false));
    await open(page, '/');
    await page.waitForTimeout(500);
    await page.setViewportSize({ width: PHONE.width, height: PHONE.height - 80 });
    await expect.poll(() => moment(page), { timeout: 20_000 }).toBeGreaterThan(0.1);
    await expectPlaying(page);
  });

  test('it waits for somebody who searches in the bar of the browser, until they touch the page', async ({ page }) => {
    await play(page, '/#solar');
    await page.evaluate(() => {
      dispatchEvent(new Event('blur'));
      // The browser has found a word further down.
      scrollBy({ top: 0.6 * innerHeight, behavior: 'instant' });
    });
    await page.waitForTimeout(7000);
    await expectRest(page, 1);
    await expectOffer(page, 'Play');
    const touch = await takeFinger(page);
    await touch('touchStart', 200);
    for (let y = 200; y >= 150; y -= 10) await touch('touchMove', y);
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
    await page.waitForTimeout(6500);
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
  await play(page, '/#solar');
  await page.locator(HOOKS.move).click();
  await expectState(page, 'paused');
  // It stops softly.
  await page.waitForTimeout(600);
  await expectRest(page, 5);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => moment(page)).toBeGreaterThan(1.5);
  await page.goto('/ar/#networks');
  await expectState(page, 'paused');
  await expectMoment(page, 3 + READABLE.networks);
  await expectRest(page, 5);
  // The control still leads through the day.
  await page.locator(HOOKS.ahead).click();
  await expectMoment(page, 4 + READABLE.software);
  await expectState(page, 'paused');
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
