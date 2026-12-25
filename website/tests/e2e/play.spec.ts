// The day plays by itself like a short film, and only Pause stops it. Whoever scrolls, holds a side of the picture or
// pulls the line changes how fast it goes and where to, and one control leads through it.
import type { Locator, Page } from '@playwright/test';
import { SERVICES } from '../../src/content/business.ts';
import { messages } from '../../src/i18n/index.ts';
import { LENGTH, momentAfter, secondOf } from '../../src/story/pace.ts';
import { EARLIER, READABLE } from '../../src/story/readable.ts';
import { HOOKS, LAPTOP, MODE, PHONE, PLAY, READY } from './contract.ts';
import { expectMoment, expectPlaying, expectRest, moment, scrollToMoment, watch } from './day.ts';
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

/** Comes through a link. The day plays from there. */
async function play(page: Page, path: string) {
  await open(page, path);
  await expectPlaying(page);
}

/** The day has come to a chapter, before its word can be read, and plays on there. */
async function expectArrival(page: Page, chapter: number, readable: number) {
  await expect.poll(async () => Math.floor(await moment(page)), { timeout: 10_000 }).toBe(chapter);
  const now = secondOf(await moment(page));
  expect(now, 'the word is still being written').toBeLessThan(secondOf(chapter + readable));
  await expect.poll(async () => secondOf(await moment(page))).toBeGreaterThan(secondOf(chapter + readable) - EARLIER);
  await expectPlaying(page);
}

/** The film of the opening plays from its beginning, and then the day goes on. */
async function expectFilm(page: Page) {
  await expectMoment(page, 0);
  await expectRest(page, 2, 'the film is seen in peace');
  await expectOffer(page, 'Pause');
  await expect.poll(() => moment(page), { timeout: 20_000 }).toBeGreaterThan(0.05);
}

/** The day comes to a stop, although nobody has pressed Pause. */
async function expectWaiting(page: Page) {
  await expect.poll(async () => new Set(await watch(page, 0.5)).size, { timeout: 10_000 }).toBe(1);
  await expectRest(page, 3);
}

/** What the button offers from now on, every offer once. */
async function noteOffers(page: Page) {
  const offers = await page.locator(HOOKS.move).evaluateHandle((button) => {
    const seen = new Set([button.dataset.move]);
    new MutationObserver(() => seen.add(button.dataset.move)).observe(button, { attributes: true });
    return seen;
  });
  return () => offers.evaluate((seen) => [...seen]);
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

/** What a finger in the middle of everything here would meet, if it is something else. */
const covered = (parts: Locator) =>
  parts.evaluateAll((all) =>
    all
      .filter((part) => {
        const { x, y, width, height } = part.getBoundingClientRect();
        const met = document.elementFromPoint(x + width / 2, y + height / 2);
        return !part.contains(met);
      })
      .map((part) => part.textContent!.trim()),
  );

test.describe('the names on the line', () => {
  for (const { path, language } of HOMES)
    for (const width of [320, 390, 768, 1024, 1440])
      test(`${path} ${width} px wide`, async ({ page }) => {
        await page.setViewportSize({ width, height: width < 760 ? 700 : 800 });
        await openLiving(page, `${path}#electrical`);
        const { player, services } = messages(language);
        const isPhone = width < 760;
        const names = page.locator(isPhone ? `.bar ${HOOKS.tab}` : `${HOOKS.line} .name`).filter({ visible: true });
        const all = await names.allInnerTexts();
        expect(all).toEqual(expect.arrayContaining(SERVICES.map((service) => services[service].name)));
        // Every name stands at its part of the line and leaves room for the next one.
        const parts = await page.locator(`${HOOKS.line} .part`).evaluateAll((parts) =>
          parts.map((part) => {
            const { left, right } = part.getBoundingClientRect();
            return { left, right };
          }),
        );
        const boxes = await names.evaluateAll((names) =>
          names.map((name) => {
            const range = document.createRange();
            range.selectNodeContents(name.querySelector('span') ?? name);
            const { left, right } = range.getBoundingClientRect();
            return { left, right, middle: (left + right) / 2 };
          }),
        );
        for (const service of SERVICES) {
          const { left, right, middle } = boxes[all.indexOf(services[service].name)];
          const part = parts[1 + SERVICES.indexOf(service)];
          expect(middle, service).toBeGreaterThan(part.left - 1);
          expect(middle, service).toBeLessThan(part.right + 1);
          expect(Math.max(part.left - left, right - part.right), `${service} stays with its part`).toBeLessThan(4);
        }
        const inOrder = boxes.sort((a, b) => a.left - b.left);
        for (const [i, { left }] of inOrder.slice(1).entries())
          expect(left - inOrder[i].right, 'between two names').toBeGreaterThan(4);
        // The one that the page shows is the strong one.
        const strong = names.filter({ hasText: services.electrical.name });
        await expect(strong.locator('span').or(strong).last()).toHaveCSS('font-weight', '600');
        // Nothing lies on the buttons, and Pause says so in a word.
        const buttons = page.locator(
          `${HOOKS.player} > :is(a, button), ${HOOKS.whatsapp}:visible, ${HOOKS.tab}:visible`,
        );
        expect(await covered(page.locator('.bar a, [data-player] > :is(a, button)').filter({ visible: true }))).toEqual(
          [],
        );
        expect(await buttons.count()).toBeGreaterThan(8);
        await expect(page.locator(HOOKS.move)).toHaveText(new RegExp(player.pause));
      });

  test('at once the strong one is where somebody wants to go', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openLiving(page, '/#solar', { plays: true });
    const strong = page.locator(`.bar ${HOOKS.tab}[aria-current]`);
    await expect(strong).toHaveText('Solar', { timeout: 100 });
    // The day comes from a little before it. That is still on the way.
    await expect(page.locator(HOOKS.back)).toHaveAttribute('href', '#top', { timeout: 100 });
    await page.locator(`.bar ${HOOKS.tab}`, { hasText: 'Software' }).click();
    await expect(strong).toHaveText('Software', { timeout: 100 });
    await expect.poll(async () => Math.floor(await moment(page))).toBe(4);
    await expect(strong).toHaveText('Software');
  });

  test('after the day they come down to the bar, and go up again with it', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openLiving(page, '/#contact');
    await expectMoment(page, 6);
    const [tab, line] = [page.locator(`.bar ${HOOKS.tab}`).first(), page.locator(HOOKS.line)];
    const bar = await boxOf(page.locator('.bar'));
    expect((await boxOf(tab)).y).toBeLessThan(bar.y);
    expect((await boxOf(tab)).y).toBeGreaterThan((await boxOf(line)).y);
    // Nothing of the photos has come yet.
    expect(await covered(page.locator(`${HOOKS.player} > :is(a, button)`))).toEqual([]);
    await page.evaluate(() => scrollBy({ top: 40, behavior: 'instant' }));
    await expect.poll(async () => (await boxOf(tab)).y).toBeGreaterThanOrEqual(bar.y);
    await expect(page.locator(HOOKS.move)).toBeHidden();
    expect(await covered(page.locator('.bar a'))).toEqual([]);
    await page.evaluate(() => scrollBy({ top: -80, behavior: 'instant' }));
    await expect.poll(async () => (await boxOf(tab)).y).toBeLessThan(bar.y);
    await expect(page.locator(HOOKS.move)).toBeVisible();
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

    test('whoever comes to a chapter sees its word being written', async ({ page }) => {
      await open(page, '/#electrical');
      await expectArrival(page, 2, READABLE.electrical);
      await expectOffer(page, 'Pause');
    });

    for (const { path, language } of HOMES)
      test(`Next and Back lead through the day on ${path}`, async ({ page }) => {
        const { actions, player, services, contact, jobs } = messages(language);
        await open(page, path);
        const [back, next] = [page.locator(HOOKS.back), page.locator(HOOKS.ahead)];
        await expect(back, 'in the opening nothing lies behind').not.toHaveAttribute('href');

        await next.click();
        expect(new Set(await watch(page, 0.6)).size, 'the day passes by on the way').toBeGreaterThan(10);
        await expectArrival(page, 1, READABLE.solar);
        await expect(next).toHaveAccessibleName(actions.next(services.electrical.name));
        await expect(back).toHaveAccessibleName(player.backTo(player.start));
        await expect(page).toHaveURL(`${path}#solar`);

        // Whoever presses again on the way goes one chapter further.
        await next.click();
        await next.click();
        await expect(next).toHaveAccessibleName(actions.next(services.software.name));
        await expectArrival(page, 3, READABLE.networks);
        await back.click();
        await expectArrival(page, 2, READABLE.electrical);

        for (let i = 0; i < 2; i++) await next.click();
        await expect(next).toHaveAccessibleName(actions.next(contact.name));
        // It plays on to the very end, where the phone number stands in the windows.
        await next.click();
        await expectMoment(page, 6);
        await expect(back).toHaveAccessibleName(player.backTo(services.software.name));
        await expect(next).toHaveAccessibleName(actions.next(actions.photos));
        await expectOffer(page, 'Pause');
        await next.click();
        const work = page.locator(HOOKS.work);
        await expect(page).toHaveURL(`${path}#${await work.getAttribute('id')}`);
        await expect(work.getByRole('heading', { name: jobs.title })).toBeInViewport({ ratio: 1 });
      });

    test('no way through the day stops it: Next, Back, a far chapter and a press on the line', async ({ page }) => {
      await open(page, '/');
      const offers = await noteOffers(page);
      const { x, y, width } = await boxOf(page.locator(HOOKS.line));
      for (const [way, go] of [
        ['Next', () => page.locator(HOOKS.ahead).click()],
        ['Next once more', () => page.locator(HOOKS.ahead).click()],
        ['Back', () => page.locator(HOOKS.back).click()],
        ['a far chapter', () => page.locator('[data-to="software"]:visible').click()],
        ['the line', () => page.mouse.click(x + width * 0.4, y)],
      ] as const) {
        await go();
        await page.waitForTimeout(2500);
        const seen = await watch(page, 1);
        expect(new Set(seen.map(Math.round)).size, `after ${way} it moves on`).toBeGreaterThan(20);
      }
      expect(await offers(), 'the button never says Play by itself').toEqual(['on']);
      await page.locator(HOOKS.move).click();
      await expectOffer(page, 'Play');
    });

    test('from the first chapter Back leads to the film of the opening', async ({ page }) => {
      await play(page, '/#solar');
      await page.locator(HOOKS.back).click();
      await expectFilm(page);
    });

    test('a press on the opening on the line leads to its beginning, also after Pause', async ({ page }) => {
      await play(page, '/#networks');
      const { x, y, width, height } = await boxOf(page.locator(`${HOOKS.line} .part`).first());
      const press = () => page.mouse.click(x + width / 2, y + height / 2);
      await press();
      await expectFilm(page);
      await page.locator(HOOKS.move).click();
      await page.locator(HOOKS.ahead).click();
      await expectMoment(page, 1 + READABLE.solar);
      await press();
      await expectMoment(page, 0);
      await expectState(page, 'paused');
    });

    test('a press on the line goes there, and the handle can be pulled', async ({ page }) => {
      for (const { path, language } of HOMES) {
        await open(page, path);
        await page.locator(HOOKS.move).click();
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
        // It takes the last bit of the way softly.
        await page.waitForTimeout(500);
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
        const { sentence: first, needs } = messages('en').services[service];
        // Phones leave out the list.
        const sentence = size.touch ? first : needs.at(-1)!;
        await open(page, `/#:~:text=${encodeURIComponent(sentence).replaceAll('-', '%2D')}`);
        await expectMoment(page, i + 1 + READABLE[service]);
        // On a slow phone Chrome goes to the sentence once more, and again stops anywhere in the chapter.
        await page.evaluate(() => scrollBy({ top: 0.5 * innerHeight, behavior: 'instant' }));
        await expectMoment(page, i + 1 + READABLE[service]);
        await expectRest(page, 4);
        await expectState(page, 'playing');
        const isFree = await page.getByText(sentence).evaluate((words) => {
          const { x, y, width, height } = words.getBoundingClientRect();
          return words.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        });
        expect(isFree, 'nothing covers it').toBe(true);
      });

    test('a browser that does not tell the sentence leads there too', async ({ page }) => {
      // Firefox and Safari hide the quoted words from every script.
      await page.addInitScript(() => {
        const [visit] = performance.getEntriesByType('navigation');
        Object.defineProperty(visit, 'name', { value: location.href });
      });
      const { sentence } = messages('en').services.electrical;
      await open(page, `/#:~:text=${encodeURIComponent(sentence).replaceAll('-', '%2D')}`);
      await expectMoment(page, 2 + READABLE.electrical);
      await expectRest(page, 4);
    });

    test('whoever was quicker than the scene is not held up', async ({ page }) => {
      let arrive = () => {};
      const arrived = new Promise<void>((done) => (arrive = done));
      await page.route(/\/show\./, async (route) => {
        await arrived;
        await route.continue();
      });
      await page.goto('/');
      await page.mouse.move(size.width / 2, size.height / 2);
      await page.mouse.wheel(0, 2.5 * size.height);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(size.height);
      arrive();
      await expect(page.locator('html')).toHaveAttribute(READY, /.*/, { timeout: 30_000 });
      await expectPlaying(page);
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
      await keeps('below the end of the day');
      await page.setViewportSize({ width: size.height, height: size.width });
      await keeps('after turning the screen');
    });

    test('Next leads to the photos also while the day still plays', async ({ page }) => {
      await play(page, '/#contact');
      await page.locator(HOOKS.ahead).click();
      await expect(page.locator(HOOKS.work)).toBeInViewport({ ratio: 0.3 });
      await expectWaiting(page);
    });

    test('whoever has come for the phone number keeps it, and Play begins the day', async ({ page }) => {
      await page.clock.install();
      await open(page, '/#contact');
      await expectMoment(page, 6);
      await expectState(page, 'ended');
      await expectOffer(page, 'Play');
      await page.clock.fastForward(30_000);
      await expectRest(page, 2);
      await expectMoment(page, 6);
      await page.locator(HOOKS.move).click();
      await expectMoment(page, 0);
      await expectState(page, 'playing');
    });

    /** The day comes to its end by itself. */
    async function expectEnd(page: Page, chapter = 'software', t = 0.98) {
      await scrollToMoment(page, chapter, t);
      await expectState(page, 'playing');
      await expectMoment(page, 6, 20_000);
      await expect.poll(async () => new Set(await watch(page, 0.5)).size).toBe(1);
      await expectOffer(page, 'Pause');
    }

    /** The phone number has stood there long enough, however late a busy computer has brought it. */
    const expectLeaving = (page: Page) =>
      expect
        .poll(async () => {
          await page.clock.fastForward(10_000);
          return page.evaluate(() => document.documentElement.hasAttribute('data-past'));
        })
        .toBe(true);

    test('after the day the phone number stands for a while, and then the photos come', async ({ page }) => {
      await page.clock.install();
      await open(page, '/#software');
      for (const time of ['the first time', 'after going back']) {
        await expectEnd(page);
        await page.clock.fastForward(7000);
        await expectRest(page, 1, time);
        await expectOffer(page, 'Pause');
        await expectLeaving(page);
        const way = await watch(page, 1);
        const steps = way.map((y, i) => y - (way[i - 1] ?? y));
        expect(Math.min(...steps), 'always forwards').toBeGreaterThanOrEqual(0);
        expect(Math.max(...steps), 'as softly as the day itself').toBeLessThan(0.05 * size.height);
        await expectState(page, 'ended');
        const place = await page.evaluate(() => scrollY);
        await page.locator(HOOKS.work).evaluate((work) => work.scrollIntoView({ behavior: 'instant' }));
        expect(isNear(place, await page.evaluate(() => scrollY)), 'where a link leads').toBe(true);
        await page.clock.fastForward(30_000);
        await expectRest(page, 1, 'nothing takes it further or back');
      }
    });

    test('whoever does anything while the phone number stands there keeps it', async ({ page }) => {
      await page.clock.install();
      await open(page, '/#software');
      const { x, y } = await boxOf(page.locator('[data-stage]'));
      const deeds: [string, () => Promise<void>][] = [
        ['a key', () => page.keyboard.press('Shift')],
        ['a focus', () => page.locator(HOOKS.ahead).focus()],
        ['another window', () => page.evaluate(() => void dispatchEvent(new Event('blur')))],
        size.touch
          ? ['a touch', () => page.touchscreen.tap(x + 40, y + 40)]
          : ['the mouse', () => page.mouse.move(x + 40, y + 40, { steps: 3 })],
      ];
      await expectEnd(page);
      for (const [name, act] of deeds) {
        await act();
        await expectState(page, 'ended');
        await page.clock.fastForward(30_000);
        await expectRest(page, 1, name);
        await expectMoment(page, 6);
        await page.evaluate(() => {
          (document.activeElement as HTMLElement).blur();
          dispatchEvent(new Event('focus'));
        });
        // Whoever goes back from there sees the day play again, and what comes after it.
        await expectEnd(page, 'contact', 0.1);
      }
    });

    test('a hand stops the page on its way to the photos', async ({ page }) => {
      await page.clock.install();
      await open(page, '/#software');
      await expectEnd(page);
      await expectLeaving(page);
      await (size.touch ? page.touchscreen.tap(200, 200) : page.mouse.click(700, 200));
      await expectState(page, 'ended');
      await expectRest(page, 1);
      const top = await page.locator(HOOKS.work).evaluate((work) => work.getBoundingClientRect().top);
      expect(top, 'the photos are only half there').toBeGreaterThan(0.2 * size.height);
    });

    test('Pause keeps the phone number too', async ({ page }) => {
      await page.clock.install();
      await open(page, '/#software');
      await expectEnd(page);
      await page.locator(HOOKS.move).dispatchEvent('click');
      await expectState(page, 'paused');
      await page.clock.fastForward(30_000);
      await expectRest(page, 1);
      await expectMoment(page, 6);
    });

    test('the control never covers a word of the page', async ({ page }) => {
      await openLiving(page, '/#solar');
      const [control, button] = await Promise.all([
        page.locator(HOOKS.player).boundingBox(),
        page.locator(`#solar ${HOOKS.whatsapp}`).boundingBox(),
      ]);
      expect(control!.y + control!.height, 'flush with the window').toBeCloseTo(size.height, 0);
      const isApart = button!.y + button!.height <= control!.y || button!.x + button!.width <= control!.x;
      expect(isApart).toBe(true);
    });
  });

test.describe('with a mouse', () => {
  test.use(DEVICES[1].use);

  test('turning the wheel back goes back, and from there the day goes on', async ({ page }) => {
    await play(page, '/#electrical');
    await page.mouse.move(1000, 500);
    const from = await page.evaluate(() => scrollY);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -100);
    const way = await watch(page, 3);
    const least = Math.min(...way);
    const turn = way.indexOf(least);
    expect(least).toBeLessThan(from - 200);
    expect(
      way.slice(0, turn).every((y, i) => !i || y <= way[i - 1] + 1),
      'all the way back',
    ).toBe(true);
    expect(way.filter((y) => isNear(y, least)).length, 'it turns round without a stop').toBeLessThan(40);
    expect(way.at(-1)).toBeGreaterThan(least + 100);
    await expectOffer(page, 'Pause');
  });

  test('whoever comes back to the beginning with the wheel or the handle sees its film again', async ({ page }) => {
    await play(page, '/#solar');
    await page.mouse.move(1000, 500);
    for (let i = 0; i < 30; i++) await page.mouse.wheel(0, -120);
    await expectFilm(page);
    const { x, y, width } = await boxOf(page.locator(HOOKS.line));
    await page.mouse.move(x + 0.4 * width, y);
    await page.mouse.down();
    // Nobody hits it exactly.
    await page.mouse.move(x + 5, y, { steps: 5 });
    await page.mouse.up();
    await expectFilm(page);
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

  test('while the scene opens again the wheel moves the page as everywhere', async ({ page }) => {
    await play(page, '/#electrical');
    await page.mouse.move(1000, 500);
    const canvas = page.locator('[data-stage] canvas').first();
    await canvas.evaluate((one: HTMLCanvasElement) =>
      one.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
    );
    await expect(page.locator('html')).not.toHaveAttribute(READY);
    await expectRest(page, 0.2);
    const first = page.evaluate(
      () =>
        new Promise<string>((done) => {
          addEventListener('scroll', () => done('the page moves'), { once: true });
          const see = () => 'ready' in document.documentElement.dataset && done('the scene is there');
          new MutationObserver(see).observe(document.documentElement, { attributes: true });
        }),
    );
    await page.mouse.wheel(0, 200);
    expect(await first).toBe('the page moves');
  });

  test('the page waits for a script before it moves with the wheel only while the day plays', async ({ page }) => {
    await play(page, '/#solar');
    /** Chrome says with the first turn after a rest whether the page waits for an answer. */
    const waits = async () => {
      await page.mouse.move(1000, 500);
      await page.waitForTimeout(1000);
      const answer = page.evaluate(
        () =>
          new Promise<boolean>((done) =>
            addEventListener('wheel', ({ cancelable }) => done(cancelable), { passive: true, once: true }),
          ),
      );
      // When this one is back, the page listens.
      await page.evaluate(() => undefined);
      await page.mouse.wheel(0, 40);
      return answer;
    };
    expect(await waits(), 'while it plays').toBe(true);
    await page.locator(HOOKS.move).click();
    await expectState(page, 'paused');
    expect(await waits(), 'while it is stopped').toBe(false);
    await page.locator(HOOKS.move).click();
    await expectState(page, 'playing');
    expect(await waits(), 'when it plays again').toBe(true);
    await page.locator(HOOKS.work).evaluate((work) => work.scrollIntoView({ behavior: 'instant' }));
    await expectState(page, 'ended');
    expect(await waits(), 'below the day').toBe(false);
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

  test('a button under the mouse does not stop the day, but it does not run away either', async ({ page }) => {
    await open(page, '/#networks');
    await expect.poll(() => moment(page), { timeout: 10_000 }).toBeGreaterThan(3 + READABLE.networks);
    const button = page.locator(`#networks ${HOOKS.whatsapp}`);
    await button.hover();
    const place = await boxOf(button);
    await expectPlaying(page);
    await expectOffer(page, 'Pause');
    // The next text would push it away. The day waits for the mouse.
    await expect.poll(async () => new Set(await watch(page, 0.5)).size, { timeout: 20_000 }).toBe(1);
    expect(await boxOf(button)).toEqual(place);
    await page.mouse.move(1000, 500);
    await expectPlaying(page);
    await expectOffer(page, 'Pause');
  });

  for (const { chapter, path, size } of [
    { chapter: 'open', path: '/', size: LAPTOP },
    { chapter: 'solar', path: '/#solar', size: { width: 820, height: 1180 } },
  ])
    test(`a text that goes by itself does not go from under the mouse either: ${chapter}`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, path);
      const text = page.locator(`[data-chapter="${chapter}"] ${HOOKS.panel}`);
      const button = text.locator(HOOKS.whatsapp);
      await button.hover();
      const place = await boxOf(button);
      // The film of the opening plays first.
      const from = await page.evaluate(() => scrollY);
      await expect.poll(() => page.evaluate(() => scrollY), { timeout: 20_000 }).toBeGreaterThan(from + 100);
      await expect.poll(async () => new Set(await watch(page, 0.5)).size, { timeout: 20_000 }).toBe(1);
      await expect(text).toHaveCSS('opacity', '1');
      expect(await boxOf(button)).toEqual(place);
      await page.mouse.move(size.width - 60, 300);
      await expectPlaying(page);
      await expectOffer(page, 'Pause');
    });

  test('a click on the picture stops the day, and the next one lets it go on', async ({ page }) => {
    // Here nothing answers a click itself: see tricks.spec.ts.
    await play(page, '/#electrical');
    for (const [state, sign] of [
      ['paused', 'pause'],
      ['playing', 'play'],
    ]) {
      await page.mouse.move(1000, 500);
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
    await page.locator('#electrical h2').click();
    await expectState(page, 'playing');
  });

  /** Writes a name in the windows after the lights have written that of the service. The day waits. */
  async function writeName(page: Page) {
    await open(page, '/#software');
    await expect.poll(() => moment(page)).toBeGreaterThan(4 + READABLE.software);
    const input = page.locator(HOOKS.naming);
    await input.click();
    await page.mouse.move(1000, 500);
    await input.pressSequentially('Hotel');
    await expectWaiting(page);
    return input;
  }

  test('it waits while somebody writes, and after Enter the lights write the name once more', async ({ page }) => {
    const input = await writeName(page);
    await input.press('Enter');
    await expect(input).not.toBeFocused();
    await expect.poll(() => moment(page)).toBeLessThan(4 + READABLE.software);
    await expectArrival(page, 4, READABLE.software);
  });

  for (const way of ['Next', 'the line'])
    test(`whoever leaves a name with ${way} does not have to see it once more`, async ({ page }) => {
      await writeName(page);
      const from = await page.evaluate(() => scrollY);
      const { x, y, width, height } = await boxOf(page.locator(way === 'Next' ? HOOKS.ahead : HOOKS.line));
      const place = way === 'Next' ? 0.5 : secondOf(5.2) / LENGTH;
      await page.mouse.move(x + width * place, y + height / 2);
      const seen = watch(page, 1);
      await page.mouse.down();
      await page.waitForTimeout(TAP);
      await page.mouse.up();
      expect(Math.min(...(await seen))).toBeGreaterThanOrEqual(from - 1);
      await expect.poll(() => moment(page)).toBeGreaterThan(5);
    });

  test('it waits while the choice of the theme is open', async ({ page }) => {
    await open(page, '/#networks');
    await page.locator(`${HOOKS.themes} summary`).click();
    await page.mouse.move(1000, 500);
    await expectWaiting(page);
    await page.keyboard.press('Escape');
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expectPlaying(page);
  });

  test('it waits while text is selected', async ({ page }) => {
    await open(page, '/#networks');
    await page.locator('#networks h2').dblclick();
    await page.mouse.move(1000, 500);
    await expectWaiting(page);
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

  test('pushing the page back goes back, and from there the day goes on', async ({ page }) => {
    await play(page, '/#electrical');
    const from = await page.evaluate(() => scrollY);
    const touch = await takeFinger(page);
    await touch('touchStart', 150);
    for (let y = 150; y <= 420; y += 15) await touch('touchMove', y);
    await touch('touchEnd');
    const way = await watch(page, 3);
    const least = Math.min(...way);
    expect(least).toBeLessThan(from - 150);
    expect(way.filter((y) => isNear(y, least)).length, 'it turns round without a stop').toBeLessThan(40);
    expect(way.at(-1)).toBeGreaterThan(least + 100);
    await expectOffer(page, 'Pause');
  });

  test('whoever pushes the page back to the beginning sees its film again', async ({ page }) => {
    await play(page, '/#solar');
    const touch = await takeFinger(page);
    for (let push = 0; push < 6; push++) {
      await touch('touchStart', 120);
      for (let y = 120; y <= 620; y += 25) await touch('touchMove', y);
      await touch('touchEnd');
    }
    await expectFilm(page);
  });

  test('the day goes on after a touch that begins while one picture turns into another', async ({ page }) => {
    await play(page, '/#solar');
    const touch = await takeFinger(page);
    // The words of the opening stand on the picture itself, so the ground of the ones before fades over it.
    await page.locator(HOOKS.back).click();
    await expect(page.locator('[data-stage] canvas')).toHaveCount(2);
    await touch('touchStart', 150);
    for (let y = 150; y <= 420; y += 15) await touch('touchMove', y);
    await expect(page.locator('[data-stage] canvas')).toHaveCount(1);
    await touch('touchEnd');
    await expectPlaying(page);
  });

  test('a tap on the picture or on a text stops the day, and the next one lets it go on', async ({ page }) => {
    await play(page, '/#electrical');
    const touch = await takeFinger(page);
    const text = await boxOf(page.locator('#electrical h2'));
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
    await page.waitForTimeout(1000);
    await expectRest(page, 3);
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
    await page.waitForTimeout(1000);
    await expectRest(page, 3);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expectPlaying(page);
  });

  test('Next can be pressed again and again, and says where it has come', async ({ page }) => {
    await open(page, '/');
    const next = page.locator(HOOKS.ahead);
    await next.focus();
    await page.keyboard.press('Enter');
    await expectArrival(page, 1, READABLE.solar);
    await expect(next).toBeFocused();
    await expect(page.locator(HOOKS.player).getByRole('status')).toHaveText(messages('en').services.solar.name);
    await page.keyboard.press('Enter');
    await expectArrival(page, 2, READABLE.electrical);
    await expect(next).toBeFocused();
    // Back disappears in the opening. The focus must not get lost.
    await page.locator(HOOKS.back).focus();
    await page.keyboard.press('Enter');
    await expectArrival(page, 1, READABLE.solar);
    await page.keyboard.press('Enter');
    await expectMoment(page, 0);
    await expect(next).toBeFocused();
  });
});

test('Back and Forward of the browser lead to the chapter in the address', async ({ page }) => {
  await play(page, '/');
  await page.locator(HOOKS.move).click();
  await expectState(page, 'paused');
  await page.locator('[data-to="electrical"]:visible').click();
  await expectMoment(page, 2 + READABLE.electrical);
  await page.locator('[data-to="software"]:visible').click();
  await expectMoment(page, 4 + READABLE.software);
  await expect(page).toHaveURL(/#software$/);
  await page.goBack();
  await expectMoment(page, 2 + READABLE.electrical);
  await expect(page).toHaveURL(/#electrical$/);
  await page.goForward();
  await expectMoment(page, 4 + READABLE.software);
  await page.goBack();
  await page.goBack();
  await expectMoment(page, 0);
  await expect(page).not.toHaveURL(/#/);
});

test.describe('on a phone', () => {
  test.use(DEVICES[0].use);

  test('late words of the browser about the old place do not take the day back', async ({ page }) => {
    // Safari has moved the page by then, and now and then it still tells where it was.
    await play(page, '/');
    const told = page.evaluate(
      () =>
        new Promise((done) => {
          const { get } = Object.getOwnPropertyDescriptor(window, 'scrollY')!;
          /** Where the page was in the last pictures before the jump. */
          let before: number[] = [];
          const look = () => {
            if (location.hash) return;
            before = [scrollY, ...before].slice(0, 3);
            requestAnimationFrame(look);
          };
          look();
          const tell = () => {
            const place = before.shift();
            if (place === undefined) return done(undefined);
            Object.defineProperty(window, 'scrollY', { get: () => place, configurable: true });
            dispatchEvent(new Event('scroll'));
            Object.defineProperty(window, 'scrollY', { get, configurable: true });
            requestAnimationFrame(tell);
          };
          addEventListener('hashchange', tell, { once: true });
        }),
    );
    await page.locator('[data-to="software"]:visible').tap();
    await told;
    await expectArrival(page, 4, READABLE.software);
  });

  test('one that is turned keeps its chapter, also when the browser moves the page first', async ({ page }) => {
    // Safari does: it goes to some other place, and only then tells the new size.
    await page.addInitScript(() =>
      addEventListener('resize', () => {
        scrollTo({ top: 600, behavior: 'instant' });
        dispatchEvent(new Event('scroll'));
      }),
    );
    await play(page, '/');
    await page.locator(HOOKS.move).tap();
    await expectState(page, 'paused');
    await page.locator('[data-to="electrical"]:visible').tap();
    await expectMoment(page, 2 + READABLE.electrical);
    const { width, height } = PHONE;
    await page.setViewportSize({ width: height, height: width });
    await expectMoment(page, 2 + READABLE.electrical);
    await page.setViewportSize({ width, height });
    await expectMoment(page, 2 + READABLE.electrical);
  });
});

test('Pause stops the day in every language until somebody presses Play', async ({ page }) => {
  await play(page, '/#solar');
  await page.locator(HOOKS.move).click();
  await expectState(page, 'paused');
  // It stops softly.
  await page.waitForTimeout(600);
  await expectRest(page, 5);
  const before = await moment(page);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => moment(page)).toBeGreaterThan(before + 0.05);
  await page.locator('[hreflang="ar"]:visible').click();
  await expect(page).toHaveURL(/\/ar\//);
  await expectState(page, 'paused');
  await page.locator('[data-to="networks"]:visible').click();
  await expectMoment(page, 3 + READABLE.networks);
  await expectRest(page, 5);
  // The control still leads through the day.
  await page.locator(HOOKS.ahead).click();
  await expectMoment(page, 4 + READABLE.software);
  // The address says so as soon as it is there.
  await expect(page).toHaveURL(/#software$/);
  await expectState(page, 'paused');
  await page.locator(HOOKS.move).click();
  await expectState(page, 'playing');
  await expectPlaying(page);
  // A pause is over when somebody loads the page again, and the day begins anew.
  await page.locator(HOOKS.move).click();
  await expectState(page, 'paused');
  await page.reload();
  await expectState(page, 'playing');
  expect(await moment(page)).toBeLessThan(1);
  await expectPlaying(page);
});

test('below the day nothing plays, and it goes on when somebody comes back', async ({ page }) => {
  await open(page, '/#networks');
  await page.locator(HOOKS.work).evaluate((work) => work.scrollIntoView({ behavior: 'instant' }));
  await expectState(page, 'ended');
  await expectRest(page, 4);
  await expect(page.locator(HOOKS.player)).toBeHidden();
  await page.locator('[data-to="solar"]:visible').click();
  await expectArrival(page, 1, READABLE.solar);
  await expect(page.locator(HOOKS.player)).toBeVisible();
  await expectOffer(page, 'Pause');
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

test('the whole day, from the first picture to the photos', { tag: '@full' }, async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, '/');
  const way = await watch(page, 105);
  expect(
    way.every((y, i) => !i || y >= way[i - 1]),
    'always forwards',
  ).toBe(true);
  await expect(page.locator(HOOKS.work)).toBeInViewport({ ratio: 0.3 });
  await expectState(page, 'ended');
});
