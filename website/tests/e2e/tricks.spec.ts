// Things in the scene that answer a finger or the mouse themselves. The day goes on meanwhile, and a tap beside them
// still stops it.
import sharp from 'sharp';
import type { Page } from '@playwright/test';
import type { Language } from '../../src/i18n/index.ts';
import { freeOf, toArea, type Box } from '../../src/scripts/stage/place.ts';
import type { CHAPTERS } from '../../src/story/index.ts';
import { lerp, type Vec } from '../../src/world/math.ts';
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

interface Device {
  name: string;
  size: typeof PHONE | typeof LAPTOP;
  hand: (page: Page) => Hand;
  /** When the box on the wall is pressed. On a phone the text still stands: without it the story uses more of the picture. */
  box: number;
  /** A place in the picture where nothing answers for some seconds from then on. */
  wall: Spot;
}

const DEVICES: Device[] = [
  { name: 'with a finger', size: PHONE, hand: finger, box: 0.55, wall: [300, 30] },
  { name: 'with a mouse', size: LAPTOP, hand: mouse, box: 0.76, wall: [770, 710] },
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
  const inPicture = ([x, y]: Spot): Spot => [stage.left + x, stage.top + y];
  const spotOf = (at: Vec) => {
    const { x, y } = on(frame, visitor.place, at);
    return inPicture([x, y]);
  };
  return { frame, inPicture, spotOf, window: (column: number, row: number) => spotOf(windowAt(visitor, column, row)) };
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

/** Red, green and blue of one point after the other. */
const coloursOf = (picture: Buffer) => sharp(picture).removeAlpha().raw().toBuffer();

/** How many points of a photo look like something, for example like a lamp. */
async function count(picture: Buffer, is: (red: number, green: number, blue: number) => boolean) {
  const colours = await coloursOf(picture);
  let found = 0;
  for (let i = 0; i < colours.length; i += 3) if (is(colours[i], colours[i + 1], colours[i + 2])) found++;
  return found;
}

/** Whether two photos show the same. The shadows become a little finer with every picture that is drawn. */
async function isSame(before: Buffer, after: Buffer) {
  const [one, other] = await Promise.all([before, after].map(coloursOf));
  return one.every((value, i) => Math.abs(value - other[i]) < 40);
}

/** The current in the cables, but also the tiles of the roof and the lines of the page. */
const isRed = (red: number, _green: number, blue: number) => red > 150 && red - blue > 100;
const isLamp = (red: number, green: number, blue: number) => red > 200 && green > 150 && red > blue;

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

for (const { name, size, hand, box, wall } of DEVICES)
  test.describe(name, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    for (const home of HOMES.filter(({ language }) => language !== 'fr')) {
      test(`the main breaker takes the current away and brings it back on ${home.path}`, async ({ page }) => {
        const { inPicture, spotOf } = await openAt(page, home, 'electrical', box);
        const [spot, beside] = [spotOf(lerp(...BREAKERS[0].room, 0.5)), inPicture(wall)];
        const red = async () => count(await photo(page), isRed);
        const { press } = hand(page);

        // Only a mouse can ask before it presses.
        const expectHand = (cursor: string) => expect(page.locator('html')).toHaveCSS('cursor', cursor);
        if (!size.touch) {
          await page.mouse.move(...spot);
          await expectHand('pointer');
          await page.mouse.move(...beside);
        }
        await expectHand('auto');

        const [before, much] = [await photoAtRest(page), await red()];
        await press(spot);
        await expect.poll(red, { message: 'no current' }).toBeLessThan(much - 200);
        await expectState(page, 'paused');
        await expect(sign(page)).toBeHidden();
        await press(spot);
        if (!size.touch) await page.mouse.move(...beside);
        await expect.poll(async () => isSame(before, await photo(page)), { message: 'all is as it was' }).toBe(true);

        // While the day plays it does not wait for anybody.
        await page.locator(HOOKS.move).click();
        await expectState(page, 'playing');
        await press(spot);
        await expect.poll(red, { message: 'no current, and the day goes on' }).toBeLessThan(much - 200);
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
        await expect.poll(async () => isSame(before, await photo(page)), { message: 'and none again' }).toBe(true);

        // High above the word there is no other light.
        await pull(window(8, 21), window(38, 21));
        await expect.poll(lamps, { message: 'a line of light' }).toBeGreaterThan(many + 300);
        expect(await page.evaluate(() => scrollY), 'the page stays where it is').toBe(y);
        await expectState(page, 'paused');
        await expect(sign(page)).toBeHidden();
      });
    }
  });
