// Things in the scene that answer a finger or the mouse themselves. The day goes on meanwhile, and a tap beside them
// still stops it.
import sharp from 'sharp';
import type { Page } from '@playwright/test';
import type { Language } from '../../src/i18n/index.ts';
import { freeOf, toArea, type Box } from '../../src/scripts/stage/place.ts';
import type { CHAPTERS } from '../../src/story/index.ts';
import { lerp, type Vec } from '../../src/world/math.ts';
import { BOARD, WEST } from '../../src/world/scene/plan.ts';
import { BREAKERS } from '../../src/world/scene/switchboard.ts';
import { Visitor, lightIn, on, windowAt } from '../unit/touching.ts';
import { HOOKS, LAPTOP, PHONE, PLAY } from './contract.ts';
import { expectPlaying, scrollToMoment } from './day.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, SCENE, type Address } from './site.ts';
import { openLiving } from './visit.ts';

/** A place in the window. */
type Spot = [x: number, y: number];

/** What a visitor touches the picture with. */
interface Hand {
  press: (spot: Spot) => Promise<void>;
  pull: (from: Spot, to: Spot) => Promise<void>;
}

const STEPS = 12;
const between = (from: Spot, to: Spot) =>
  Array.from({ length: STEPS }, (_, i) => lerp(from, to, (i + 1) / STEPS) as Spot);

const mouse = (page: Page): Hand => ({
  press: ([x, y]) => page.mouse.click(x, y),
  pull: async (from, to) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    for (const spot of between(from, to)) await page.mouse.move(...spot);
    await page.mouse.up();
  },
});

const finger = (page: Page): Hand => ({
  press: ([x, y]) => page.touchscreen.tap(x, y),
  pull: async (from, to) => {
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', spots: Spot[]) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: spots.map(([x, y]) => ({ x, y })) });
    await send('touchStart', [from]);
    for (const spot of between(from, to)) await send('touchMove', [spot]);
    await send('touchEnd', []);
  },
});

const DEVICES = [
  { name: 'with a finger', size: PHONE, hand: finger },
  { name: 'with a mouse', size: LAPTOP, hand: mouse },
];

/** The scene as this page shows it, to look up where something is. */
async function sceneOf(page: Page, language: Language, chapter: keyof typeof CHAPTERS, t: number) {
  // Here the text stands still. For the whole chapter the story uses the part of the picture that text and control leave free.
  await scrollToMoment(page, chapter, 0.5);
  const boxOf = async (selector: string): Promise<Box> => {
    // After a jump of the page there are two canvases for a moment: the old picture fades away over the new one.
    const { x, y, width, height } = (await page.locator(selector).first().boundingBox())!;
    return { left: x, top: y, right: x + width, bottom: y + height };
  };
  const stage = await boxOf(HOOKS.canvas);
  const shown = { ...stage, bottom: (await boxOf(HOOKS.player)).top };
  const free = toArea(freeOf(shown, await boxOf(`[data-chapter="${chapter}"] > ${HOOKS.panel}`)), stage);
  await scrollToMoment(page, chapter, t);
  const visitor = new Visitor({ width: stage.right - stage.left, height: stage.bottom - stage.top, free, language });
  const frame = visitor.see(chapter, t);
  const spotOf = (at: Vec): Spot => {
    const { x, y } = on(frame, visitor.place, at);
    return [stage.left + x, stage.top + y];
  };
  return { frame, spotOf, window: (column: number, row: number) => spotOf(windowAt(visitor, column, row)) };
}

const photo = (page: Page) => page.locator(HOOKS.canvas).first().screenshot();

/** A photo that is taken when nothing in the picture changes any more. */
async function photoAtRest(page: Page) {
  let last = await photo(page);
  await expect(async () => {
    const before = last;
    await page.waitForTimeout(400);
    last = await photo(page);
    expect(before.equals(last)).toBe(true);
  }).toPass();
  return last;
}

/** How many points of a photo look like something, for example like a lamp. */
async function count(picture: Buffer, is: (red: number, green: number, blue: number) => boolean) {
  const { data, info } = await sharp(picture).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let found = 0;
  for (let i = 0; i < data.length; i += info.channels) if (is(data[i], data[i + 1], data[i + 2])) found++;
  return found;
}

/** The current in the cables, and the numbers in the box. */
const isCurrent = (red: number, _green: number, blue: number) => red > 150 && red - blue > 100;
const isLamp = (red: number, green: number, blue: number) => red > 200 && green > 150 && red > blue;

/** The upper left and the lower right corner of the box together with the cables that come out of it, and the wall beside it. */
const BOX: Vec[] = [
  [WEST - BOARD.depth, BOARD.y + BOARD.height + 0.2, BOARD.z - BOARD.width / 2],
  [WEST - BOARD.depth, BOARD.y, BOARD.z + BOARD.width / 2],
];
const WALL: Vec = [WEST, BOARD.y + 0.4, BOARD.z - 0.8];

/** Opens a chapter for somebody who has pressed Pause before, and waits until the scene is as clear as it will be. */
async function openAt(page: Page, { path, language }: Address, chapter: keyof typeof CHAPTERS, t: number) {
  await openLiving(page, path);
  const scene = await sceneOf(page, language, chapter, t);
  await expect(page.locator('html')).toHaveAttribute('data-sharp', /\d/, { timeout: 30_000 });
  return scene;
}

const expectState = (page: Page, state: string) => expect(page.locator('html')).toHaveAttribute(PLAY, state);
const sign = (page: Page) => page.locator(HOOKS.answer);

test.use({ living: true });
test.skip(!SCENE.length, 'this build has no 3D scene');

for (const { name, size, hand } of DEVICES)
  test.describe(name, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    for (const home of HOMES.filter(({ language }) => language !== 'fr')) {
      test(`the main breaker takes the current away and brings it back on ${home.path}`, async ({ page }) => {
        const { spotOf } = await openAt(page, home, 'electrical', 0.76);
        const [spot, beside] = [spotOf(lerp(...BREAKERS[0].room, 0.5)), spotOf(WALL)];
        // Buttons and lines of the page are red too.
        const [[left, top], [right, bottom]] = BOX.map(spotOf);
        const clip = { x: left, y: top, width: right - left, height: bottom - top };
        const current = async () => count(await page.screenshot({ clip }), isCurrent);
        const { press } = hand(page);

        // Only a mouse can ask before it presses.
        const expectHand = (cursor: string) => expect(page.locator('html')).toHaveCSS('cursor', cursor);
        if (!size.touch) {
          await page.mouse.move(...spot);
          await expectHand('pointer');
          await page.mouse.move(...beside);
        }
        await expectHand('auto');

        const [before, much] = [await photoAtRest(page), await current()];
        expect(much).toBeGreaterThan(200);
        await press(spot);
        await expect.poll(current).toBeLessThan(much / 20);
        await expectState(page, 'paused');
        await expect(sign(page)).toBeHidden();
        await press(spot);
        if (!size.touch) await page.mouse.move(...beside);
        await expect.poll(async () => before.equals(await photo(page)), { message: 'all is as it was' }).toBe(true);

        // While the day plays it does not wait for anybody.
        await page.locator(HOOKS.move).click();
        await expectState(page, 'playing');
        await press(spot);
        await expect.poll(current).toBeLessThan(much / 20);
        await expect(sign(page)).toBeHidden();
        await expectPlaying(page);
        await expectState(page, 'playing');
        await press(beside);
        await expectState(page, 'paused');
        await expect(sign(page)).toHaveAttribute('data-answer', 'pause');
      });

      test(`the windows of the block can be switched on ${home.path}`, async ({ page }) => {
        const { frame, window } = await openAt(page, home, 'software', 0.5);
        const lamps = async () => count(await photo(page), isLamp);
        const { press, pull } = hand(page);
        const y = await page.evaluate(() => scrollY);

        const light = window(...lightIn(frame));
        const [before, many] = [await photoAtRest(page), await lamps()];
        await press(light);
        await expect.poll(lamps, { message: 'a letter has a hole' }).toBeLessThan(many - 40);
        await press(light);
        if (!size.touch) await page.mouse.move(...window(24, 40));
        await expect.poll(async () => before.equals(await photo(page)), { message: 'and none again' }).toBe(true);

        // High above the word there is no other light.
        await pull(window(8, 21), window(38, 21));
        await expect.poll(lamps, { message: 'a line of light' }).toBeGreaterThan(many + 300);
        expect(await page.evaluate(() => scrollY), 'the page stays where it is').toBe(y);
        await expectState(page, 'paused');
        await expect(sign(page)).toBeHidden();
      });
    }
  });
