// The home page moves only where it can and may. Everywhere else it shows still pictures and loads nothing for 3D.
import type { Page } from '@playwright/test';
import { HOOKS, LAPTOP, MODE, PHONE, PLAY, READY } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { SCENE, isFilm, isScene } from './site.ts';
import { openLiving, pause } from './visit.ts';

const NO_SCENE = 'this build has no 3D scene';

/** What a page asks for, from the first moment on. */
function listen(page: Page) {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  return asked;
}

/** What moves by itself at this moment. A colour that changes softly disturbs nobody. */
const movements = (page: Page) =>
  page.evaluate(() => {
    const calm = /^(offset|easing|composite|computedOffset|opacity|visibility|fill|stroke|color|\w+Color)$/;
    return document
      .getAnimations()
      .filter(({ playState, timeline }) => playState === 'running' && timeline instanceof DocumentTimeline)
      .flatMap(({ effect }) => {
        const { target } = effect as KeyframeEffect;
        const changes = (effect as KeyframeEffect).getKeyframes().flatMap((frame) => Object.keys(frame));
        const moves = [...new Set(changes)].filter((name) => !calm.test(name));
        return moves.length ? [`<${target?.localName} class="${target?.getAttribute('class')}">: ${moves.join()}`] : [];
      });
  });

/** Brings every chapter to the screen and waits for its picture. */
async function expectStills(page: Page) {
  await expect(page.locator('html')).toHaveAttribute(MODE, 'still');
  await expect(page.locator(HOOKS.canvas)).toBeHidden();
  for (const still of await page.locator(`${HOOKS.still}:visible`).all()) {
    await still.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        still
          .locator('img:visible')
          .last()
          .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth),
      )
      .toBeGreaterThan(300);
  }
}

test.describe('still pictures', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

  for (const [reason, line] of [
    ['the data saver is on', { saveData: true, effectiveType: '4g' }],
    ['the line is very slow', { saveData: false, effectiveType: 'slow-2g' }],
  ] as const)
    test(`because ${reason}`, async ({ page }) => {
      const asked = listen(page);
      // The browser says so itself, so it has to be changed before the page can ask.
      await page.addInitScript((says) => {
        const connection = Object.assign(new EventTarget(), says);
        Object.defineProperty(Navigator.prototype, 'connection', { get: () => connection });
      }, line);
      await page.goto('/');
      await expectStills(page);
      expect(asked.filter((address) => isScene(address) || isFilm(address))).toEqual([]);
      // Here is no button that stops something, so it must come to rest by itself.
      await expect.poll(() => movements(page)).toEqual([]);
    });

  test('because the browser has no WebGL2. Only the films may move.', async ({ page }) => {
    const asked = listen(page);
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, 'WebGL2RenderingContext');
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto('/');
    await expectStills(page);
    expect(asked.filter(isScene)).toEqual([]);
  });

  test('because the browser cannot draw beside the page, and it says so before anything is shown', async ({ page }) => {
    const asked = listen(page);
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, 'OffscreenCanvas');
      new MutationObserver((changes) => {
        if (changes.some(({ oldValue }) => oldValue === 'live')) console.error('the layout changes while it is read');
      }).observe(document, { subtree: true, attributeFilter: ['data-mode'], attributeOldValue: true });
    });
    await page.goto('/');
    await expectStills(page);
    expect(asked.filter(isScene)).toEqual([]);
  });

  test('because Safari enlarges the letters alone, and then a text may be higher than the screen', async ({ page }) => {
    await page.addInitScript(() => {
      const real = window.getComputedStyle;
      // Its answers at 150 %.
      window.getComputedStyle = (...asked) =>
        document.body ? real(...asked) : ({ fontSize: '16px', outlineOffset: '24px' } as CSSStyleDeclaration);
    });
    await page.goto('/');
    await expectStills(page);
  });

  test.describe('although the scene arrives', () => {
    test.use({ living: true });
    test.skip(!SCENE.length, NO_SCENE);

    test('because the graphics card refuses', async ({ page }) => {
      await page.addInitScript(() => {
        const normal = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...wanted: [string, object?]) {
          return wanted[0].startsWith('webgl') ? null : normal.apply(this, wanted as Parameters<typeof normal>);
        } as typeof normal;
      });
      await page.goto('/');
      await expectStills(page);
    });
  });
});

test.describe('for somebody who does not want movement', () => {
  test.use({ reducedMotion: 'reduce' });

  test('nothing moves and nothing is loaded for it', async ({ page }) => {
    const asked = listen(page);
    await page.goto('/');
    await expectStills(page);
    expect(asked.filter((address) => isScene(address) || isFilm(address))).toEqual([]);
    expect(await movements(page)).toEqual([]);
  });
});

test.describe('in the contrast themes of a device', () => {
  test.use({ forcedColors: 'active' });

  for (const size of [PHONE, LAPTOP])
    test(`the buttons for WhatsApp have a frame, ${size.width} x ${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/');
      const buttons = page.locator(HOOKS.whatsapp).filter({ visible: true });
      await expect(buttons).not.toHaveCount(0);
      for (const button of await buttons.all()) await expect(button).toHaveCSS('border-top-width', '3px');
    });
});

test.describe('the opening loads the picture that it shows, and not the other one', () => {
  for (const [shown, when, options] of [
    ['sunset', 'until its film begins', {}],
    ['open', 'after Pause on an earlier page', { paused: true }],
    ['open', 'for somebody who does not want movement', { reducedMotion: 'reduce' }],
    ['open', 'without scripts', { javaScriptEnabled: false }],
  ] as const)
    test.describe(when, () => {
      const { paused, ...context } = { paused: false, ...options };
      test.use(context);

      test(shown === 'open' ? 'the lit sign at night' : 'the first moment, at sunset', async ({ page }) => {
        const asked = listen(page);
        // The tiny previews are WebP pictures. The large ones come as AVIF.
        const still = /\/(open|sunset)-(?:wide|tall)-en\.[^/]+\.avif$/;
        const large = () => asked.flatMap((address) => still.exec(address)?.[1] ?? []);
        if (paused) await pause(page);
        await page.goto('/');
        await expect.poll(large).toContain(shown);
        await expect(page.locator(`#top ${HOOKS.still} img:visible`).last()).toHaveJSProperty('complete', true);
        expect(large()).toEqual([shown]);
      });
    });
});

for (const size of [PHONE, LAPTOP])
  test.describe(`living scene, ${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch, living: true });
    test.skip(!SCENE.length, NO_SCENE);

    /** How many different colours the picture has. An empty canvas has one. */
    const colours = async (page: Page) => {
      const photo = (await page.locator(HOOKS.canvas).screenshot()).toString('base64');
      return page.evaluate(async (data) => {
        const image = await createImageBitmap(
          new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]),
        );
        const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
        canvas.drawImage(image, 0, 0);
        return new Set(new Uint32Array(canvas.getImageData(0, 0, image.width, image.height).data.buffer)).size;
      }, photo);
    };

    test('it is drawn, and each of its files is loaded once', async ({ page }) => {
      const asked = listen(page);
      await openLiving(page, '/');
      await expect(page.locator('html')).toHaveAttribute(MODE, 'live');
      await expect(page.locator(HOOKS.canvas)).toBeVisible();
      expect(await colours(page)).toBeGreaterThan(500);
      // Two workers run the same script. The second one gets it from the memory of the browser.
      const scene = asked.filter((address) => isScene(address) && !address.includes('worker'));
      expect(scene.length).toBeGreaterThan(2);
      expect(new Set(scene).size).toBe(scene.length);
    });

    test('its button stops everything that moves by itself', async ({ page }) => {
      await openLiving(page, '/', { plays: true });
      const button = page.locator(HOOKS.move);
      await expect(page.locator('html')).toHaveAttribute(PLAY, 'playing');
      await button.click();
      await expect(page.locator('html')).toHaveAttribute(PLAY, 'paused');
      await page.waitForTimeout(1000);
      expect(await movements(page)).toEqual([]);
      const photo = () => page.locator(HOOKS.canvas).screenshot();
      // A picture that rests gets finer for a moment, on a busy computer for a longer one.
      const isStill = async () => {
        const before = await photo();
        await page.waitForTimeout(500);
        return before.equals(await photo());
      };
      await expect.poll(isStill, { timeout: 15_000 }).toBe(true);
      await button.click();
      await expect(page.locator('html')).toHaveAttribute(PLAY, 'playing');
    });

    test('after an accident of the graphics card it is opened once more, after a second one the stills stay', async ({
      page,
    }) => {
      await openLiving(page, '/');
      const root = page.locator('html');
      const lose = () =>
        page.locator(HOOKS.canvas).evaluate((canvas: HTMLCanvasElement) => {
          canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
        });
      await lose();
      await expect(root).not.toHaveAttribute(READY);
      await expect(root).toHaveAttribute(READY, /.*/, { timeout: 30_000 });
      await lose();
      await expectStills(page);
    });
  });
