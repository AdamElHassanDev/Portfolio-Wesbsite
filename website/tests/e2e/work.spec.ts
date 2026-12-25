// Our work: photos and films fill the window, and one of them has the light. It goes on by itself, everybody can take it
// over, and only Pause stops it. Who does not want movement or has a poor line gets a list of whole pictures.
import type { Locator, Page } from '@playwright/test';
import { SERVICES, whatsapp } from '../../src/content/business.ts';
import { filmOf, jobsOf, jobText, photoOf, type Job } from '../../src/content/jobs.ts';
import { messages } from '../../src/i18n/index.ts';
import { LAPTOP, PHONE, SIZES, type Size } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, hasFilms, isFilm } from './site.ts';
import { arrive } from './visit.ts';

const WORKS = jobsOf();
/** No turn is longer than this, with the time that a film needs to arrive. In milliseconds. */
const TURN = 20_000;

const use = ({ width, height, touch = false }: Size) => ({
  viewport: { width, height },
  isMobile: touch,
  hasTouch: touch,
});
const work = (page: Page) => page.locator('#work');
const row = (page: Page) => page.locator('#work [data-row]');
const itemOf = (page: Page, job: Job) => page.locator(`#work-${job}`);
const words = (page: Page) => page.locator('#work [data-word][data-lit]');
const part = (page: Page, name: 'back' | 'move' | 'ahead' | 'ask' | 'line' | 'status') =>
  page.locator(`#work [data-control] [data-${name}]`);

/** Opens a page with our work in the window, and waits until the show is there. */
async function open(page: Page, path = '/#work') {
  await page.goto(path);
  await expect(work(page)).toHaveAttribute('data-works');
  await expect(row(page)).toBeInViewport({ ratio: 0.95 });
}

/** The same, and it stands still, so the test has time to look. */
async function openPaused(page: Page, path?: string) {
  await open(page, path);
  await part(page, 'move').click();
  await expect(part(page, 'move')).toHaveAttribute('data-move', 'off');
}

const expectLit = (page: Page, job: Job, timeout = 10_000) =>
  expect(page.locator('#work [data-job][data-lit]')).toHaveAttribute('id', `work-${job}`, { timeout });

const litNow = (page: Page) => page.locator('#work [data-job][data-lit]').getAttribute('id');

/** It has gone on to another work by itself. */
async function expectGoingOn(page: Page, why?: string) {
  await expect(part(page, 'move'), why).toHaveAttribute('data-move', 'on');
  const before = await litNow(page);
  await expect(page.locator('#work [data-job][data-lit]'), why).not.toHaveAttribute('id', before!, { timeout: TURN });
}

/** Goes to the first photo that is larger than its place in this window, in one of these directions. */
async function bringLarge(page: Page, directions: ('--wide' | '--high')[]) {
  const large = await row(page).evaluate(
    (element, names) =>
      [...element.querySelectorAll<HTMLElement>('[data-job]')]
        .filter((item) => !item.querySelector('video'))
        .filter((item) => names.some((name) => Number(item.style.getPropertyValue(name)) > 1.06))
        .map((item) => item.id.replace('work-', '')),
    directions,
  );
  expect(large.length, 'there is one in this window').toBeGreaterThan(0);
  const job = large[0] as Job;
  for (let at = 0; at < WORKS.indexOf(job); at++) await part(page, 'ahead').click();
  await expectLit(page, job);
  return job;
}

/** The pictures that are in the window, in points from the corner of the row, and what they leave empty. */
const seen = (page: Page) =>
  row(page).evaluate((element) => {
    const box = element.getBoundingClientRect();
    const all = [...element.querySelectorAll('[data-job]')].map((item) => ({
      job: item.id,
      box: item.getBoundingClientRect(),
      image: [...item.querySelectorAll('picture img')]
        .map((image) => image.getBoundingClientRect())
        .find(({ width }) => width)!,
      shade: Number(getComputedStyle(item.querySelector('figure')!, '::after').opacity),
    }));
    const here = all.filter((one) => one.box.right > box.left + 1 && one.box.left < box.right - 1);
    const filled = here.reduce((sum, one) => sum + one.box.width * one.box.height, 0);
    return {
      jobs: here.map(({ job }) => job.replace('work-', '')),
      shades: here.map(({ shade }) => shade),
      empty: 1 - filled / (box.width * box.height),
      // A picture covers its place, or a gap would show. Between two of them there is a line, which grows with the letters.
      gap: Math.max(
        ...here.flatMap(({ box: place, image }) => [
          image.left - place.left,
          place.right - image.right,
          image.top - place.top,
          place.bottom - image.bottom,
        ]),
      ),
      sticksOut: Math.max(...here.flatMap((one) => [box.left - one.box.left, one.box.right - box.right])),
    };
  });

/** Fingers on the glass. The tool counts in points of the page, and a page that is enlarged has larger ones. */
async function takeFingers(page: Page) {
  const chrome = await page.context().newCDPSession(page);
  type Point = [x: number, y: number];
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) => {
    const scale = await page.evaluate(() => visualViewport!.scale);
    const touchPoints = points.map(([x, y], id) => ({ x: x / scale, y: y / scale, id }));
    await chrome.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
  /** From one set of places to another. */
  return async (from: Point[], to: Point[], steps = 12) => {
    await touch('touchStart', from);
    for (let step = 1; step <= steps; step++) {
      const at = (start: number, end: number) => start + ((end - start) * step) / steps;
      await touch(
        'touchMove',
        from.map(([x, y], i): Point => [at(x, to[i][0]), at(y, to[i][1])]),
      );
      await page.waitForTimeout(16);
    }
    await touch('touchEnd', []);
  };
}

/** A small phone on its side. Its bar at the top goes away with the page. */
const ON_ITS_SIDE: Size = { width: 740, height: 360, touch: true };

test.describe('the pictures fill the window from bar to bar', () => {
  for (const size of [...SIZES.filter(({ height }) => height >= 320), ON_ITS_SIDE])
    test.describe(`${size.width} x ${size.height}`, () => {
      test.use(use(size));

      test('in every one of its windows', async ({ page }) => {
        await openPaused(page);
        const shown = new Set<string>();
        for (const job of WORKS) {
          await expectLit(page, job);
          await arrive(page);
          const { jobs, empty, gap, sticksOut } = await seen(page);
          expect(jobs).toContain(job);
          expect(sticksOut, `${jobs}`).toBeLessThan(1);
          expect(Math.abs(empty), `around ${jobs}`).toBeLessThan(0.01);
          expect(gap, `beside ${jobs}`).toBeLessThan(Math.max(2.6, size.width / 700));
          for (const one of jobs) shown.add(one);
          await part(page, 'ahead').click();
        }
        expect([...shown].sort()).toEqual([...WORKS].sort());
        await expectLit(page, WORKS[0]);

        const [top, left, right, foot] = await work(page).evaluate((section) => {
          const [pictures, control] = ['[data-row]', '[data-control]'].map((part) =>
            section.querySelector(part)!.getBoundingClientRect(),
          );
          const bar = document.querySelector('.bar')!.getBoundingClientRect();
          const header = document.querySelector('header')!.getBoundingClientRect();
          return [
            pictures.top - Math.max(0, header.bottom),
            pictures.left,
            document.documentElement.clientWidth - pictures.right,
            (bar.height ? bar.top : innerHeight) - control.bottom,
          ];
        });
        for (const space of [top, left, right, foot]) expect(Math.abs(space)).toBeLessThan(1);
      });
    });
});

test.describe('the words are whole', () => {
  for (const { path, language } of HOMES)
    for (const size of [
      { width: 320, height: 568, touch: true },
      { width: 360, height: 640, touch: true },
      ON_ITS_SIDE,
      { width: 1024, height: 768 },
      LAPTOP,
    ])
      test.describe(`${size.width} x ${size.height}`, () => {
        test.use(use(size));

        test(path, async ({ page }) => {
          await openPaused(page, `${path}#work`);
          for (const job of WORKS) {
            await expectLit(page, job);
            const { caption, detail } = jobText(language, job);
            await expect(words(page)).toHaveText(`${caption} ${detail}`);
            const faults = await work(page).evaluate((section) => {
              const word = section.querySelector('[data-word][data-lit]')!;
              const [frame, control, line, plate] = [
                section.querySelector('[data-frame]')!,
                section.querySelector('[data-control]')!,
                section.querySelector('[data-line]')!,
                word,
              ].map((element) => element.getBoundingClientRect());
              const isWide = matchMedia('(orientation: landscape)').matches;
              const lines = [...word.children].map((child) => {
                const range = document.createRange();
                range.selectNodeContents(child);
                return range.getBoundingClientRect();
              });
              const buttons = [...section.querySelectorAll<HTMLElement>('[data-control] > :is(a, button)')];
              const boxes = buttons.map((button) => button.getBoundingClientRect()).sort((a, b) => a.left - b.left);
              // On upright phones they stand between the line, with its handle, and the buttons.
              const [roof, floor] = isWide ? [plate.top, control.top] : [line.bottom + 5, boxes[0].top];
              return [
                ...lines.flatMap(({ left, right, top, bottom }) => [
                  left < Math.max(frame.left, plate.left) && 'cut off at the left',
                  right > Math.min(frame.right, plate.right) + 0.5 && 'cut off at the right',
                  top < roof && 'cut off at the top',
                  bottom > floor && 'the control lies on them',
                ]),
                word.children[0].getBoundingClientRect().bottom > word.children[1].getBoundingClientRect().top + 1 &&
                  'one lies on the other',
                plate.right > frame.right + 0.5 && 'their ground leaves the window',
                ...buttons.map((button) => button.scrollWidth > button.clientWidth && `cut off: ${button.innerText}`),
                ...boxes.map(({ left }, i) => i && left < boxes[i - 1].right - 0.5 && 'two buttons share a place'),
                ...boxes.map(({ width, height }) => Math.min(width, height) < 44 && 'too small for a finger'),
                boxes.at(-1)!.right > frame.right + 0.5 && 'a button leaves the window',
              ].filter(Boolean);
            });
            expect(faults, job).toEqual([]);
            if (job !== WORKS.at(-1)) await part(page, 'ahead').click();
          }
          await arrive(page);
          expect((await seen(page)).sticksOut, 'the row reaches to the end of its last window').toBeLessThan(0.5);
        });
      });
});

for (const size of [PHONE, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use(use(size));

    for (const { path, language } of HOMES)
      test(`Next leads round and Back the other way, and everything follows, on ${path}`, async ({ page }) => {
        await openPaused(page, `${path}#work`);
        const { jobs } = messages(language);
        const handle = () => part(page, 'line').evaluate((line) => Number(line.style.getPropertyValue('--at')));
        let before = -1;
        const check = async (job: Job) => {
          await expectLit(page, job);
          const { caption, detail } = jobText(language, job);
          await expect(words(page)).toHaveText(`${caption} ${detail}`);
          await expect(part(page, 'ask')).toHaveAttribute('href', whatsapp(jobs.message(caption)));
          await expect(itemOf(page, job)).toBeInViewport({ ratio: 0.99 });
        };
        for (const job of WORKS) {
          await check(job);
          await expect.poll(handle).toBeGreaterThan(before);
          before = await handle();
          await part(page, 'ahead').click();
        }
        await check(WORKS[0]);
        await expect(part(page, 'status')).toHaveText(jobText(language, WORKS[0]).caption);
        for (const job of WORKS.toReversed()) {
          await part(page, 'back').click();
          await check(job);
          await expect(part(page, 'status')).toHaveText(jobText(language, job).caption);
        }
      });

    test('it goes on by itself, and after the last work the title and the first one come again', async ({ page }) => {
      await open(page);
      await expect(work(page)).toHaveAttribute('data-titled');
      await expectLit(page, WORKS[0]);
      await expectGoingOn(page, 'from the beginning');
      await expectLit(page, WORKS[1]);
      await part(page, 'back').click();
      await part(page, 'back').click();
      await expectLit(page, WORKS.at(-1)!);
      await expect(work(page)).toHaveAttribute('data-titled', '', { timeout: TURN });
      await expect(page.locator('#work-title')).toBeInViewport({ ratio: 1 });
      await expectLit(page, WORKS[0]);
    });

    test('Pause gives every picture its light, and Play takes it back', async ({ page }) => {
      test.setTimeout(90_000);
      await open(page);
      await expectLit(page, WORKS[0]);
      // The first window in which several stand together.
      while ((await seen(page)).jobs.length < 2) await part(page, 'ahead').click();
      await expect.poll(async () => (await seen(page)).shades.filter((shade) => shade === 0)).toHaveLength(1);
      const lit = await litNow(page);
      await part(page, 'move').click();
      await expect.poll(async () => Math.max(...(await seen(page)).shades)).toBe(0);
      await page.waitForTimeout(9000);
      expect(await litNow(page), 'nothing goes on').toBe(lit);
      await part(page, 'move').click();
      await expect.poll(async () => (await seen(page)).shades.filter((shade) => shade === 0)).toHaveLength(1);
      await expectGoingOn(page, 'after Play');
    });

    test('a press on a waiting picture gives it the light, and one on the lit picture stops and goes on', async ({
      page,
    }) => {
      await open(page);
      await expectLit(page, WORKS[0]);
      while ((await seen(page)).jobs.length < 2) await part(page, 'ahead').click();
      await arrive(page);
      const second = (await seen(page)).jobs[1] as Job;
      const press = () => (size.touch ? itemOf(page, second).tap() : itemOf(page, second).click());
      const answer = page.locator('#work [data-answer]');
      await press();
      await expectLit(page, second);
      await expect(part(page, 'move')).toHaveAttribute('data-move', 'on');
      await press();
      await expect(answer).toHaveAttribute('data-answer', 'pause');
      await expect(part(page, 'move')).toHaveAttribute('data-move', 'off');
      await press();
      await expect(answer).toHaveAttribute('data-answer', 'play');
      await expectLit(page, second);
      await expectGoingOn(page, 'after the second press');
    });

    test('the handle can be pulled to any work, and it goes on from there', async ({ page }) => {
      await open(page);
      const box = (await part(page, 'line').boundingBox())!;
      const y = box.y + box.height / 2;
      const under = (share: number) =>
        part(page, 'line').evaluate((line, at) => {
          const parts = [...line.children].slice(0, -1).map((one) => one.getBoundingClientRect());
          const x = line.getBoundingClientRect().left + line.clientWidth * at;
          return parts.findIndex(({ left, right }) => x >= left && x < right);
        }, share);
      await page.mouse.move(box.x + 2, y);
      await page.mouse.down();
      for (const share of [0.3, 0.72, 0.55]) {
        await page.mouse.move(box.x + box.width * share, y, { steps: 6 });
        await expectLit(page, WORKS[await under(share)]);
      }
      await page.mouse.up();
      await expect(part(page, 'line')).not.toHaveAttribute('data-pulled');
      await expectGoingOn(page, 'after a pull');
    });

    test('a hand that loses the handle does not keep the light for ever', async ({ page }) => {
      await open(page);
      const { x, y, width, height } = (await part(page, 'line').boundingBox())!;
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.mouse.down();
      // Only with the next movement the line has the mouse for itself.
      await page.mouse.move(x + width / 2 + 2, y + height / 2);
      // The system takes the mouse away, for example with a window of its own. Nobody hears of the end then.
      await part(page, 'line').evaluate((line: HTMLElement) => {
        line.addEventListener('pointerup', (event) => event.stopImmediatePropagation(), true);
        line.releasePointerCapture(1);
      });
      await page.mouse.move(x + width / 2, 10);
      await expectGoingOn(page);
      await page.mouse.up();
    });

    test('a photo that is larger than its place shows all of itself, from its strong side', async ({ page }) => {
      await openPaused(page);
      const job = await bringLarge(page, ['--wide', '--high']);
      await arrive(page);
      const place = () =>
        itemOf(page, job).evaluate((item) => {
          const [frame, image] = ['figure', 'picture img'].map((part) =>
            item.querySelector(part)!.getBoundingClientRect(),
          );
          return [
            frame.left - image.left,
            image.right - frame.right,
            frame.top - image.top,
            image.bottom - frame.bottom,
          ].map(Math.round);
        });
      const isTurned = photoOf(job)?.begins === 'bottom right';
      const [left, right, top, bottom] = await place();
      const [start, end] = left + right > top + bottom ? [left, right] : [top, bottom];
      expect(isTurned ? end : start, 'nothing is hidden where it begins').toBeLessThanOrEqual(1);
      const hidden = start + end;
      expect(hidden).toBeGreaterThan(10);
      await part(page, 'move').click();
      const way: number[][] = [];
      for (let i = 0; i < 26; i++) {
        way.push(await place());
        await page.waitForTimeout(200);
      }
      expect(Math.min(...way.flat()), 'no gap at any moment').toBeGreaterThanOrEqual(-1);
      const other = way.map(([l, r, t, b]) => (left + right > top + bottom ? (isTurned ? l : r) : isTurned ? t : b));
      expect(Math.min(...other), 'the other side is seen, too').toBeLessThan(0.06 * hidden + 2);
    });

    test('a film plays at its turn, silent and in its place, and gives its memory back', async ({ page }) => {
      test.skip(!hasFilms, 'the films are not on this computer');
      const first = WORKS.find(filmOf)!;
      await open(page);
      for (let at = 0; at < WORKS.indexOf(first); at++) await part(page, 'ahead').click();
      const film = itemOf(page, first).locator('[data-film]');
      const video = film.locator('video');
      const picture = film.locator('picture img:visible');
      const { alt, still } = jobText('en', first);
      await expect(film).toHaveAttribute('data-state', 'moving', { timeout: TURN });
      await expect(picture, 'the film is read aloud').toHaveAttribute('alt', alt);
      await expect(video).toHaveJSProperty('muted', true);
      expect(await video.boundingBox()).toEqual(await film.boundingBox());
      const moving = () =>
        row(page).evaluate(
          (element) =>
            [...element.querySelectorAll('video')].filter((one) => one.currentTime > 0 && !one.paused).length,
        );
      expect(await moving()).toBe(1);
      await part(page, 'ahead').click();
      await expect(film).toHaveAttribute('data-state', 'still');
      await expect(picture, 'and now its last picture').toHaveAttribute('alt', still!);
      await expect(video).toHaveJSProperty('readyState', 0);
      expect(await moving()).toBeLessThanOrEqual(1);
    });
  });

test.describe('with fingers', () => {
  test.use(use(PHONE));

  for (const [path, way] of [
    ['/', -1],
    ['/ar/', 1],
  ] as const)
    test(`a swipe leads to the next window and back, on ${path}`, async ({ page }) => {
      await open(page, `${path}#work`);
      await expectLit(page, WORKS[0]);
      const fingers = await takeFingers(page);
      const swipe = (by: number) => fingers([[195 - 110 * by, 300]], [[195 + 110 * by, 305]], 8);
      const next = WORKS[(await seen(page)).jobs.length];
      await swipe(way);
      await expectLit(page, next);
      await expect.poll(async () => (await seen(page)).sticksOut).toBeLessThan(1);
      await swipe(-way);
      await expectLit(page, WORKS[0]);
      await expectGoingOn(page, 'after a swipe');
    });

  test('two of them enlarge a photo, one looks around in it, and nothing goes away meanwhile', async ({ page }) => {
    await open(page, '/solar/#work');
    const photo = 'roof';
    await part(page, 'move').click();
    while ((await litNow(page)) !== `work-${photo}`) await part(page, 'ahead').click();
    await part(page, 'move').click();
    await arrive(page);
    const { x, y, width, height } = (await itemOf(page, photo).boundingBox())!;
    const [middle, high] = [x + width / 2, y + height / 2];
    const fingers = await takeFingers(page);
    const pinch = (from: number, to: number) =>
      fingers(
        [
          [middle - from, high],
          [middle + from, high],
        ],
        [
          [middle - to, high],
          [middle + to, high],
        ],
      );
    const view = () =>
      page.evaluate(() => ({ scale: visualViewport!.scale, left: Math.round(visualViewport!.offsetLeft) }));
    const place = () => row(page).evaluate((element) => element.scrollLeft);
    const before = await place();
    await pinch(40, 130);
    await expect.poll(async () => (await view()).scale).toBeGreaterThan(1.8);
    const { left } = await view();
    await fingers([[middle + 60, high]], [[middle - 90, high]]);
    await expect.poll(async () => (await view()).left, 'the page follows the finger').toBeGreaterThan(left + 30);
    expect(await place(), 'and the row stays').toBe(before);
    await page.waitForTimeout(8000);
    await expectLit(page, photo);
    // More pixels have come for it.
    const pixels = await itemOf(page, photo)
      .locator('picture img')
      .evaluate((image: HTMLImageElement) => image.naturalWidth);
    expect(pixels).toBeGreaterThan(width * 1.8);
  });

  test('the bars of the browser come and go, and a photo that passes by does not jump', async ({ page }) => {
    await open(page);
    const photo = itemOf(page, await bringLarge(page, ['--high']));
    const hidden = () =>
      photo.evaluate((item) => {
        const [place, image] = ['figure', 'picture img'].map((part) =>
          item.querySelector(part)!.getBoundingClientRect(),
        );
        return place.top - image.top;
      });
    await expect.poll(hidden, 'it is on its way').toBeGreaterThan(20);
    await part(page, 'move').click();
    const before = await hidden();
    for (const bars of [60, 0, 60]) {
      const size = await photo.getAttribute('style');
      await page.setViewportSize({ width: PHONE.width, height: PHONE.height - bars });
      await expect.poll(() => photo.getAttribute('style')).not.toBe(size);
      expect(Math.abs((await hidden()) - before), `${bars} points less`).toBeLessThan(1);
    }
    await part(page, 'move').click();
    await expect.poll(hidden, 'it goes on').toBeGreaterThan(before + 20);
  });

  test('one that is lifted somewhere else, or never, does not keep the light for ever', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    const chrome = await page.context().newCDPSession(page);
    /** These fingers are on the glass from now on. */
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]) =>
      chrome.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const [picture, bar] = [
      { x: 200, y: 300, id: 1 },
      { x: 60, y: PHONE.height - 30, id: 2 },
    ];
    // Only the bar hears of the second finger, and the picture hears when the first one goes.
    await touch('touchStart', [picture]);
    await touch('touchStart', [picture, bar]);
    await touch('touchMove', [bar]);
    await touch('touchEnd', []);
    await expectGoingOn(page, 'the second one was not on a picture');
    // A page that goes into the background never hears of the end.
    await touch('touchStart', [picture]);
    const setHidden = (hidden: boolean) =>
      page.evaluate((hidden) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await setHidden(true);
    await setHidden(false);
    await expectGoingOn(page, 'nobody holds a page that was in the background');
  });

  test('one that rests on a photo or on the handle opens no menu of the browser', async ({ page }) => {
    await open(page);
    const opens = (place: Locator, pointerType: string) =>
      place.evaluate(
        (element, pointerType) =>
          element.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, cancelable: true, pointerType })),
        pointerType,
      );
    const photo = itemOf(page, WORKS[0]).locator('figure');
    expect(await opens(photo, 'touch')).toBe(false);
    expect(await opens(part(page, 'line'), 'touch')).toBe(false);
    // A link can be copied, and a mouse has another button for this.
    expect(await opens(part(page, 'ask'), 'touch')).toBe(true);
    expect(await opens(photo, 'mouse')).toBe(true);
  });

  test('a phone that is turned keeps the work, and a very low window shows it in the list', async ({ page }) => {
    await openPaused(page);
    for (let at = 0; at < 4; at++) await part(page, 'ahead').click();
    await expectLit(page, WORKS[4]);
    await page.setViewportSize({ width: 844, height: 390 });
    await expectLit(page, WORKS[4]);
    await expect(itemOf(page, WORKS[4])).toBeInViewport({ ratio: 0.99 });
    await expect(row(page)).toBeInViewport({ ratio: 0.95 });
    await page.setViewportSize({ width: 667, height: 300 });
    await expect(part(page, 'move')).toBeHidden();
    await expect(itemOf(page, WORKS[4]).locator('figure')).toBeInViewport({ ratio: 0.5 });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(row(page)).toBeInViewport({ ratio: 0.95 });
    await expectLit(page, WORKS[4]);
  });
});

// An iPhone does this to save its battery: a film may start when a finger has asked for it, and remembers that.
test.describe('on a phone that leaves the start of a film to a finger', () => {
  test.use(use(PHONE));

  const film = (page: Page, job: Job) => itemOf(page, job).locator('[data-film]');
  const [first, second] = WORKS.filter((job) => filmOf(job));

  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      const { load, play } = HTMLMediaElement.prototype;
      const asked = new WeakSet<HTMLMediaElement>();
      let isPressed = false;
      const press = () => {
        isPressed = true;
        setTimeout(() => (isPressed = false));
      };
      addEventListener('click', press, true);
      HTMLMediaElement.prototype.load = function () {
        if (isPressed) asked.add(this);
        load.call(this);
      };
      HTMLMediaElement.prototype.play = function () {
        if (asked.has(this)) return play.call(this);
        return Promise.reject(new DOMException('No finger', 'NotAllowedError'));
      };
    }),
  );

  test('a sign asks for one, and one press is enough for all films', async ({ page }) => {
    await open(page);
    await expect(film(page, first)).toHaveAttribute('data-state', 'refused');
    const sign = () => film(page, first).evaluate((element) => getComputedStyle(element, '::after').content);
    expect(await sign(), 'the sign is there').toBe('""');
    await itemOf(page, first).tap();
    await expect(film(page, first)).toHaveAttribute('data-state', 'moving');
    expect(await sign(), 'and gone').toBe('none');
    await expect(part(page, 'move'), 'the press did not mean Pause').toHaveAttribute('data-move', 'on');
    for (let at = WORKS.indexOf(first); at < WORKS.indexOf(second); at++) await part(page, 'ahead').tap();
    await expect(film(page, second)).toHaveAttribute('data-state', 'moving');
  });

  test('a press beside the film starts it, too', async ({ page }) => {
    await open(page);
    await expect(film(page, first)).toHaveAttribute('data-state', 'refused');
    const { x, y, width, height } = (await words(page).boundingBox())!;
    await page.touchscreen.tap(x + width / 2, y + height / 2);
    await expect(film(page, first)).toHaveAttribute('data-state', 'moving');
  });

  test('a press on the page before is enough, too', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-to="solar"]:visible').tap();
    await work(page).evaluate((section) => section.scrollIntoView({ behavior: 'instant' }));
    await expect(film(page, first)).toHaveAttribute('data-state', 'moving');
  });
});

test.describe('with the keyboard', () => {
  test.use(use(LAPTOP));

  for (const [path, key] of [
    ['/', 'ArrowRight'],
    ['/ar/', 'ArrowLeft'],
  ] as const)
    test(`the arrows bring the light, and it stays as long as the focus does, on ${path}`, async ({ page }) => {
      test.setTimeout(90_000);
      await open(page, `${path}#work`);
      await part(page, 'back').focus();
      await page.keyboard.press('Shift+Tab');
      await expect(row(page)).toBeFocused();
      const mark = () =>
        page
          .locator('#work [data-lit] figure')
          .evaluate((picture) => parseFloat(getComputedStyle(picture, '::before').outlineWidth));
      await page.keyboard.press(key);
      await expectLit(page, WORKS[1]);
      expect(await mark()).toBeGreaterThanOrEqual(2);
      await page.waitForTimeout(8000);
      await expectLit(page, WORKS[1]);
      // On the question about this work it does not run away either.
      for (let stop = 0; stop < 4; stop++) await page.keyboard.press('Tab');
      await expect(part(page, 'ask')).toBeFocused();
      await page.waitForTimeout(8000);
      await expectLit(page, WORKS[1]);
      await page.keyboard.press('Tab');
      await expectGoingOn(page, 'as soon as the focus has gone on');
    });
});

test.describe('links lead to a work', () => {
  test.use(use(LAPTOP));

  for (const { path } of HOMES)
    test(`from outside, on ${path}`, async ({ page }) => {
      await open(page, `${path}#work-electrical`);
      await expectLit(page, jobsOf('electrical')[0]);
      await open(page, `${path}#work-corner`);
      await expectLit(page, 'corner');
    });

  for (const [path, language, size] of [
    ['/', 'en', PHONE],
    ['/ar/', 'ar', LAPTOP],
    ['/fr/solar/', 'fr', PHONE],
  ] as const)
    test(`from a search engine to its words, on ${path}`, async ({ page }) => {
      await page.setViewportSize(size);
      const job = jobsOf('solar').at(-1)!;
      const { caption } = jobText(language, job);
      await page.goto(`${path}#:~:text=${encodeURIComponent(caption).replaceAll('-', '%2D')}`);
      await expectLit(page, job);
      await expect(row(page)).toBeInViewport({ ratio: 0.95 });
      await expect(words(page)).toContainText(caption);
    });

  test('from the day: the picture in the column and the word on a phone', async ({ page }) => {
    await page.goto('/');
    const door = page.locator('#electrical .door');
    await door.evaluate((link: HTMLElement) => link.click());
    await expect(work(page)).toHaveAttribute('data-works');
    await expectLit(page, 'terminals');
    await expect(row(page)).toBeInViewport({ ratio: 0.95 });
    // The same link once more, although the address does not change.
    await part(page, 'ahead').click();
    await door.evaluate((link: HTMLElement) => link.click());
    await expectLit(page, 'terminals');
    await page.setViewportSize({ width: PHONE.width, height: PHONE.height });
    await page.locator('#solar .photos').evaluate((link: HTMLElement) => link.click());
    await expectLit(page, jobsOf('solar')[0]);
  });
});

test('a busy browser says several things at once, and the show still starts', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.IntersectionObserver;
    window.IntersectionObserver = class extends Real {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        const news: IntersectionObserverEntry[] = [];
        let timer = 0;
        super((entries, observer) => {
          news.push(...entries);
          clearTimeout(timer);
          timer = window.setTimeout(() => callback(news.splice(0), observer), 1000);
        }, options);
      }
    };
  });
  await page.goto('/');
  // First our work is far away, and before anybody has heard of that it is there.
  await work(page).evaluate((section) => section.scrollIntoView({ behavior: 'instant' }));
  await expect(work(page)).toHaveAttribute('data-works');
  await expectGoingOn(page);
});

test('a page about a service shows its own work', async ({ page }) => {
  await openPaused(page, '/electrical/#work');
  await expect(page.locator('#work [data-job]')).toHaveCount(jobsOf('electrical').length);
  await expectLit(page, jobsOf('electrical')[0]);
});

test('a single work has a Pause, but nothing to go back or on to', async ({ page }) => {
  const alone = SERVICES.find((service) => jobsOf(service).length === 1);
  test.skip(!alone, 'every service has more than one');
  await openPaused(page, `/${alone}/#work`);
  await expect(part(page, 'back')).toHaveCount(0);
  await expect(part(page, 'ahead')).toHaveCount(0);
  const [button, line] = await Promise.all([part(page, 'move').boundingBox(), part(page, 'line').boundingBox()]);
  expect(button!.x, 'Pause begins where Back would have').toBeLessThanOrEqual(line!.x);
});

test('nothing of it is loaded before somebody comes near, and then only what comes next', async ({ page }) => {
  await page.setViewportSize(LAPTOP);
  const loaded = new Set<string>();
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (isFilm(response.url())) loaded.add('a film');
    // The previews of all works together are smaller than one picture.
    if (Number(response.headers()['content-length']) < 2000) return;
    for (const job of WORKS) {
      const names = photoOf(job) ? [job] : ['wide', 'tall'].map((shape) => `${filmOf(job)}-${shape}-last`);
      if (names.some((name) => pathname.startsWith(`/_astro/${name}.`))) loaded.add(job);
    }
  });
  await page.goto('/');
  await page.waitForTimeout(1500);
  // Two of them stand beside the day as doors.
  const doors = ['roof', 'terminals'];
  expect([...loaded].filter((name) => !doors.includes(name))).toEqual([]);
  await open(page);
  await part(page, 'move').click();
  const { jobs } = await seen(page);
  await expect.poll(() => jobs.filter((job) => !loaded.has(job))).toEqual([]);
  await page.waitForTimeout(1000);
  const next = WORKS.slice(jobs.length + 4);
  expect(
    next.filter((job) => loaded.has(job) && !doors.includes(job)),
    'far away',
  ).toEqual([]);
});

for (const size of [PHONE, LAPTOP])
  test(`${size.width} x ${size.height}: nothing moves while the script and the pictures arrive`, async ({ page }) => {
    await page.setViewportSize(size);
    // The script comes first, and it knows which pictures stand in the window together.
    for (const [files, time] of [
      [/\/show\.[^/]*\.js$/, 700],
      [/\.(avif|webp)$/, 1400],
    ] as const)
      await page.route(files, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, time));
        await route.continue().catch(() => undefined);
      });
    await page.addInitScript(() => {
      let moved = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[]) moved += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
      Object.assign(window, { shifts: () => moved });
    });
    await open(page, '/solar/#work');
    const image = itemOf(page, jobsOf('solar')[0]).locator('picture img:visible');
    await expect.poll(() => image.evaluate((one: HTMLImageElement) => one.complete && one.naturalWidth)).toBeTruthy();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { shifts: () => number }).shifts())).toBeLessThan(0.01);
  });

test.describe('the list', () => {
  /** Every work stands there whole, with its words and its question, and nothing looks like a control. */
  async function expectList(page: Page) {
    await expect(part(page, 'move')).toBeHidden();
    for (const job of WORKS) {
      const { caption, detail, alt, still = alt } = jobText('en', job);
      const item = itemOf(page, job);
      await expect(item.locator('figcaption')).toHaveText(`${caption} ${detail}`);
      await expect(item.locator('figcaption > *').last()).toBeVisible();
      await expect(item.getByRole('link')).toHaveAttribute('href', whatsapp(messages('en').jobs.message(caption)));
      const image = item.getByRole('img').filter({ visible: true });
      await expect(image).toHaveAccessibleName(still);
      const [shown, own] = await image.evaluate((one: HTMLImageElement) => {
        const { width, height } = one.getBoundingClientRect();
        return [width / height, Number(one.getAttribute('width')) / Number(one.getAttribute('height'))];
      });
      expect(shown, `${job} is whole`).toBeCloseTo(own, 1);
    }
    const moving = () =>
      work(page)
        .locator('video')
        .evaluateAll(
          (videos: HTMLVideoElement[]) => videos.filter((video) => !video.paused || video.currentSrc).length,
        );
    await expect.poll(moving, 'nothing moves').toBe(0);
  }

  for (const [when, options] of [
    ['without scripts', { javaScriptEnabled: false }],
    ['with less movement', { reducedMotion: 'reduce' }],
    ['in a small window', { viewport: { width: 320, height: 256 } }],
  ] as const)
    test.describe(when, () => {
      test.use(options);
      test('every work is whole', async ({ page }) => {
        await page.goto('/');
        await expectList(page);
      });
    });

  for (const [when, line] of [
    ['with the data saver', { saveData: true, effectiveType: '4g' }],
    ['on a very slow line', { saveData: false, effectiveType: '2g' }],
  ] as const)
    test(`${when} no film is asked for`, async ({ page }) => {
      const films: string[] = [];
      page.on('request', (request) => isFilm(request.url()) && films.push(request.url()));
      await page.addInitScript((says) => {
        const connection = Object.assign(new EventTarget(), says);
        Object.defineProperty(Navigator.prototype, 'connection', { get: () => connection });
      }, line);
      await page.goto('/#work');
      await expectList(page);
      expect(films).toEqual([]);
    });

  test('comes back when somebody asks the device for less movement', async ({ page }) => {
    await open(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expectList(page);
  });

  for (const [what, script, isLost] of [
    ['that starts the show gets lost', /\/Jobs\.[^/]*\.js$/, true],
    ['of the show gets lost', /\/show\.[^/]*\.js$/, true],
    ['of the show never comes', /\/show\.[^/]*\.js$/, false],
  ] as const)
    test.describe(`when the script ${what}`, () => {
      test.use({ allowed: /ERR_FAILED|Failed to fetch/ });

      test('it comes back, too', async ({ page }) => {
        await page.route(script, (route) => (isLost ? route.abort('failed') : undefined));
        await page.goto('/#work');
        await expect(page.locator('html')).toHaveAttribute('data-films', 'still');
        await expectList(page);
      });
    });
});
