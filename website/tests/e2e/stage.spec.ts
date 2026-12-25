// The moving day behind the home page: it starts late, follows the page, and goes away without a trace when it must.
import { expect, test, type Page } from '@playwright/test';
import { READABLE } from '../../src/story/readable.ts';
import { HOOKS } from './contract.ts';
import { expectPlaying, moment, scrollToMoment } from './day.ts';
import { arrive, pause, settle } from './visit.ts';

const LAPTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const DEVICES = {
  laptop: { device: LAPTOP, others: ['1100x700', '2560x1300', '1440x900'] },
  phone: { device: PHONE, others: ['360x640', '768x1024', '390x844'] },
};

// The server chooses a free port. playwright.config.ts reads it from its first line.
test.use({ baseURL: `http://127.0.0.1:${process.env.SITE_PORT}`, ...LAPTOP });

const isReady = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-ready', '', { timeout: 30_000 });
const isStill = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-mode', 'still', { timeout: 30_000 });

/** Opens the page as somebody who has pressed Pause before. Then only the test moves it. */
async function open(page: Page, path = '/') {
  await pause(page);
  await page.goto(path);
  await isReady(page);
}

/** Opens the page as everybody else. The day begins to play. */
async function openPlaying(page: Page, path = '/') {
  await page.goto(path);
  await isReady(page);
}

/** Goes down to the photos. In windows of other sizes they still begin where the bar at the top ends. */
async function expectSamePhotos(page: Page, sizes: string[]) {
  const photos = page.locator('[data-chapter] + section:not([data-chapter])');
  const belowBar = () =>
    photos.evaluate((section) => {
      const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart);
      return Math.abs(section.getBoundingClientRect().top - bar);
    });
  await photos.evaluate((section) => section.scrollIntoView({ behavior: 'instant' }));
  await settle(page);
  expect(await belowBar()).toBeLessThanOrEqual(1);
  for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    await page.setViewportSize({ width, height });
    await expect.poll(belowBar, { message: size }).toBeLessThanOrEqual(1);
  }
}

/** Counts what is drawn, from the first moment on. */
async function countPictures(page: Page) {
  await page.addInitScript(() => {
    const { clear } = WebGL2RenderingContext.prototype;
    Object.assign(window, { pictures: 0 });
    WebGL2RenderingContext.prototype.clear = function (mask) {
      (window as unknown as { pictures: number }).pictures++;
      clear.call(this, mask);
    };
  });
  return async () => {
    // Its surfaces become clearer after a while, with pictures of their own.
    await expect(page.locator('html')).toHaveAttribute('data-sharp', /\d/, { timeout: 30_000 });
    return page.evaluate(() => (window as unknown as { pictures: number }).pictures);
  };
}

/** Notes for every picture, while the scene comes up, whether something is still there behind it. */
async function watchBehind(page: Page, what: string, press?: string) {
  await page.addInitScript(
    ({ what, press }) => {
      const seen: boolean[] = [];
      const look = () => {
        const stage = document.querySelector('[data-ready] [data-stage]');
        if (stage && getComputedStyle(stage).opacity < '1') {
          if (press && !seen.length) document.querySelector<HTMLElement>(press)!.click();
          seen.push(document.querySelector(what)!.checkVisibility());
        }
        requestAnimationFrame(look);
      };
      look();
      Object.assign(window, { seen });
    },
    { what, press },
  );
  return async () => {
    await expect(page.locator('html')).toHaveAttribute('data-covered', '', { timeout: 30_000 });
    const seen = await page.evaluate(() => (window as unknown as { seen: boolean[] }).seen);
    expect(seen.length).toBeGreaterThan(5);
    return seen;
  };
}

/** Tells the page that nobody looks at its tab, or that somebody does again. */
const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test('nothing of the scene is asked for before the page is complete', async ({ page }) => {
  let loaded = false;
  const early: string[] = [];
  const later: string[] = [];
  page.on('load', () => (loaded = true));
  page.on('request', (request) => (loaded ? later : early).push(new URL(request.url()).pathname));
  await open(page);
  const isScene = (name: string) => /show|worker|light/.test(name);
  expect(early.filter(isScene)).toEqual([]);
  expect(new Set(later.filter(isScene)).size).toBe(4);
  // Both builders have the same script. It must come over the line only once.
  const sent = await page.evaluate(() =>
    (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter(({ transferSize }) => transferSize > 0)
      .map(({ name }) => name),
  );
  expect(sent.filter((name) => name.includes('worker'))).toHaveLength(1);
});

test('whoever loads the page again sees the day from its beginning', async ({ page }) => {
  await open(page, '/#networks');
  await scrollToMoment(page, 'software', 0.8);
  await page.reload();
  await isReady(page);
  expect(await moment(page)).toBeLessThan(0.1);
});

test('the scene does not wait for a picture that never comes', async ({ page }) => {
  await page.route(/\/sunset-.*\.avif$/, () => undefined);
  await openPlaying(page);
});

// Firefox cannot keep for a while what is no longer displayed: a blurred picture stood there until the scene had come.
test('the still picture stays until the scene has come up over it', async ({ page }) => {
  const picture = `#solar ${HOOKS.still} picture:last-child img`;
  const seen = await watchBehind(page, picture);
  await open(page, '/#solar');
  await expect(page.locator(picture)).toBeHidden();
  expect(await seen()).not.toContain(false);
});

test('the sunset stays behind the scene that comes up, also for whoever presses Pause then', async ({ page }) => {
  const seen = await watchBehind(page, '[data-nearer]', HOOKS.move);
  await openPlaying(page);
  expect(await seen()).not.toContain(false);
  await expect(page.locator('html')).toHaveAttribute('data-play', 'paused');
});

test('the still pictures behind the scene are not loaded, and come when it goes', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  const stills = () => asked.filter((name) => /\/(electrical|networks|software)-\w+-en\.[^/]+\.avif$/.test(name));
  await open(page);
  // The one in the window stays until the scene has faded in.
  await page.waitForTimeout(1000);
  for (const chapter of ['electrical', 'networks', 'software']) {
    await scrollToMoment(page, chapter, 0.5);
    await page.waitForTimeout(300);
  }
  expect(stills()).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await isStill(page);
  await expect.poll(stills).not.toEqual([]);
});

for (const [name, { device, others }] of Object.entries(DEVICES))
  test.describe(name, () => {
    test.use(device);

    test('every chapter is reached at the moment when its word can be read', async ({ page }) => {
      await open(page);
      for (const [i, chapter] of (['solar', 'electrical', 'networks', 'software'] as const).entries()) {
        await page.locator(`[data-to="${chapter}"]:visible`).click();
        await expect(page).toHaveURL(new RegExp(`#${chapter}$`));
        await expect.poll(() => moment(page)).toBeCloseTo(i + 1 + READABLE[chapter], 2);
        await expect(page.locator('[aria-current="true"]:visible')).toHaveAttribute('data-to', chapter);
      }
      await page.locator(`${HOOKS.ahead}[href="#contact"]`).click();
      await expect.poll(() => moment(page)).toBeCloseTo(6, 2);
      await expect(page.locator('[data-to][aria-current]')).toHaveCount(0);
    });

    test('the navigation and the control name the text that covers more of its place', async ({ page }) => {
      await open(page);
      const expectNamed = async (chapter: string, after: string) => {
        await expect(page.locator('[aria-current="true"]:visible')).toHaveAttribute('data-to', chapter);
        await expect(page.locator(`${HOOKS.line} [data-now]`)).toHaveAttribute('data-from', chapter);
        await expect(page.locator(HOOKS.ahead)).toHaveAttribute('href', `#${after}`);
      };
      for (const [before, chapter, after] of [
        ['solar', 'electrical', 'networks'],
        ['networks', 'software', 'contact'],
      ]) {
        const section = page.locator(`#${chapter}`);
        const text = section.locator('> [data-panel]');
        await scrollToMoment(page, chapter, 0.3);
        const place = (await text.boundingBox())!;
        const middle = place.y + place.height / 2;
        /** The text comes up from below, and its upper edge is at this height of the window. */
        const setEdge = async (y: number) => {
          await section.evaluate((element, y) => {
            scrollBy({ top: element.getBoundingClientRect().top - y, behavior: 'instant' });
          }, y);
          expect(Math.abs((await text.boundingBox())!.y - y)).toBeLessThan(2);
        };
        await setEdge(middle - 6);
        await expectNamed(chapter, after);
        await setEdge(middle + 6);
        await expectNamed(before, chapter);
      }
    });

    test('a chapter in the address opens at that moment', async ({ page }) => {
      await pause(page);
      await page.goto('/#networks');
      await expect.poll(() => moment(page)).toBeCloseTo(3 + READABLE.networks, 2);
      await isReady(page);
      expect(await moment(page)).toBeCloseTo(3 + READABLE.networks, 2);
    });

    test('a long jump ends with a complete picture', async ({ page }) => {
      await open(page);
      await page.locator('[data-to="software"]:visible').click();
      await expect.poll(() => moment(page)).toBeCloseTo(4 + READABLE.software, 2);
      const canvas = page.locator('[data-stage] canvas');
      await expect.poll(() => canvas.evaluate((element) => element.getAnimations().length)).toBe(0);
      expect(await canvas.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
    });

    test('a window of another size shows the same moment', async ({ page }) => {
      await open(page);
      await scrollToMoment(page, 'electrical', 0.3);
      await expect(page.locator('[aria-current="true"]:visible')).toHaveAttribute('data-to', 'electrical');
      for (const size of others) {
        const [width, height] = size.split('x').map(Number);
        await page.setViewportSize({ width, height });
        await expect.poll(() => moment(page)).toBeCloseTo(2.3, 2);
        // The canvas has the shape of the stage, so nothing is stretched.
        const canvas = page.locator('[data-stage] canvas').first();
        const [picture, stage] = await canvas.evaluate((canvas: HTMLCanvasElement) => {
          return [canvas.width / canvas.height, canvas.clientWidth / canvas.clientHeight];
        });
        expect(picture).toBeCloseTo(stage, 1);
      }
      await isReady(page);
    });

    test('a day that plays goes on from there in a window of another size', async ({ page }) => {
      await openPlaying(page, '/#networks');
      await expect.poll(() => moment(page)).toBeGreaterThan(3 + READABLE.networks);
      const from = await moment(page);
      const [width, height] = others[0].split('x').map(Number);
      await page.setViewportSize({ width, height });
      await settle(page);
      await expect.poll(() => moment(page)).toBeGreaterThan(from + 0.02);
      expect(await moment(page)).toBeLessThan(from + 0.3);
    });

    test('the photos below the day stay in their place in a window of another size', async ({ page }) => {
      await open(page);
      await expectSamePhotos(page, others);
    });
  });

test.describe('a phone', () => {
  test.use(PHONE);

  test('that is turned and turned back stays in its chapter', async ({ page }) => {
    await open(page, '/#electrical');
    await page.setViewportSize({ width: 844, height: 390 });
    // There is no room for a stage. The chapter is a picture with its text.
    await expect(page.locator('[data-stage]')).toBeHidden();
    await expect(page.locator('#electrical h2')).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => moment(page)).toBeCloseTo(2 + READABLE.electrical, 2);
    await expect(page.locator('[data-stage] canvas')).toBeVisible();
  });

  test('that is turned keeps its chapter, also when the browser moves the page first', async ({ page }) => {
    // Safari does. It goes to some other place, and only then it tells the new size.
    await page.addInitScript(() => {
      let width = 0;
      addEventListener('resize', () => {
        // While it loads, a phone tells a new size, too: before that the page was as wide as on a computer.
        if (!('ready' in document.documentElement.dataset) || innerWidth === width) return;
        width = innerWidth;
        scrollTo({ top: 600, behavior: 'instant' });
        dispatchEvent(new Event('scroll'));
      });
    });
    await open(page, '/#electrical');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('#electrical h2')).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => moment(page)).toBeCloseTo(2 + READABLE.electrical, 2);
  });

  test('that is turned and turned back goes on with the day', async ({ page }) => {
    await openPlaying(page, '/#electrical');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('[data-stage]')).toBeHidden();
    // Nobody turns a phone twice before the page has drawn itself once.
    await settle(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => moment(page)).toBeCloseTo(2 + READABLE.electrical, 2);
    await expect(page.locator('html')).toHaveAttribute('data-play', 'playing');
    await expectPlaying(page);
  });

  test('that is turned to see a photo larger still shows the photos', async ({ page }) => {
    await open(page);
    await expectSamePhotos(page, ['844x390', '390x844']);
  });

  test('that is low leaves every word in the picture the quarter of the stage that it needs', async ({ page }) => {
    await pause(page);
    for (const path of ['/', '/ar/', '/fr/']) {
      await page.goto(path);
      for (const [width, height] of [
        [375, 553],
        [360, 512],
        [360, 640],
        [375, 600],
        [390, 664],
      ]) {
        await page.setViewportSize({ width, height });
        const shares = await page.evaluate(() => {
          const top = document.querySelector<HTMLElement>('[data-stage]')!.offsetTop;
          const room = document.querySelector('[data-player]')!.getBoundingClientRect().top - top;
          const sheets = document.querySelectorAll<HTMLElement>('[data-chapter] ~ [data-chapter] > [data-panel]');
          return [...sheets].map((sheet) => 1 - sheet.offsetHeight / room);
        });
        expect(shares).toHaveLength(5);
        expect(Math.min(...shares), `${path} ${width} x ${height}`).toBeGreaterThan(0.25);
      }
    }
  });
});

test('whoever moves with the Tab key sees the chapter of the link that has the focus', async ({ page }) => {
  await open(page);
  await page.locator('[data-chapter="solar"] a:visible').last().focus();
  await page.keyboard.press('Tab');
  await expect.poll(() => moment(page)).toBeCloseTo(2 + READABLE.electrical, 2);
});

for (const { device, others } of Object.values(DEVICES))
  test.describe(others[2], () => {
    test.use(device);

    test('a text goes before the next one also when its button was pressed, but not from under the keyboard', async ({
      page,
    }) => {
      await open(page);
      const text = page.locator('[data-chapter="open"] > [data-panel]');
      const isGone = () => text.evaluate((panel) => getComputedStyle(panel).clipPath !== 'none');
      const write = text.locator(HOOKS.whatsapp);
      await write.evaluate((link) => link.addEventListener('click', (event) => event.preventDefault()));
      await write.click();
      await expect(write).toBeFocused();
      await scrollToMoment(page, 'open', 0.9);
      await settle(page);
      expect(await isGone()).toBe(true);
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(write).toBeFocused();
      await scrollToMoment(page, 'open', 0.9);
      await settle(page);
      expect(await isGone()).toBe(false);
    });
  });

test('when less movement is wanted while the page is open, the text stays where it is', async ({ page }) => {
  await open(page);
  await scrollToMoment(page, 'networks', 0.4);
  await settle(page);
  await arrive(page);
  // The line in the middle of the window is probably the one that is being read.
  const line = await page.evaluateHandle(() => {
    const away = (text: Element) => {
      const { top, bottom } = text.getBoundingClientRect();
      return Math.abs(top + bottom - innerHeight);
    };
    const lines = document.querySelectorAll('[data-chapter="networks"] [data-panel] :is(h2, p, li)');
    return [...lines].sort((a, b) => away(a) - away(b))[0];
  });
  const top = () => line.evaluate((text) => text.getBoundingClientRect().top);
  const before = await top();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await isStill(page);
  await expect(page.locator('html')).not.toHaveAttribute('data-ready');
  await expect(page.locator('[data-stage]')).toBeHidden();
  await page.waitForTimeout(300);
  expect(Math.abs((await top()) - before)).toBeLessThan(2);
});

test('after the graphics card has lost the scene it is opened once more, and then the still pictures stay', async ({
  page,
}) => {
  await open(page);
  await scrollToMoment(page, 'electrical', 0.5);
  // After a jump the last picture still lies over the scene for a moment, on a canvas of its own.
  const lose = () =>
    page
      .locator('[data-stage] canvas')
      .first()
      .evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
      );
  await lose();
  await expect(page.locator('html')).not.toHaveAttribute('data-ready');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'live');
  await isReady(page);
  expect(await moment(page)).toBeCloseTo(2.5, 2);
  await lose();
  await isStill(page);
  await expect(page.locator('#electrical')).toBeInViewport();
});

test('a graphics card that refuses gets still pictures', async ({ page }) => {
  // boot.js finds WebGL2 in the browser, but nothing stands behind it.
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await isStill(page);
  await expect(page.locator('[data-stage]')).toBeHidden();
});

for (const [what, file] of Object.entries({
  'its program': /\/show\.[^/]*\.js$/,
  'its builder': /\/parts\.worker[^/]*\.js$/,
  'the light for it': /\/light[^/]*\.webp$/,
}))
  test(`without ${what} the still pictures stay, in the same chapter`, async ({ page }) => {
    await page.route(file, (route) => route.abort('failed'));
    await page.goto('/#electrical');
    await isStill(page);
    await expect(page.locator('#electrical h2')).toBeInViewport();
    await expect(page.locator('#electrical [data-still] img').last()).toBeVisible();
  });

test('a browser that answers with noise when a canvas is read gets still pictures', async ({ page, context }) => {
  // Against tracking, some browsers change the pixels a page reads. A page cannot reach into its worker from outside.
  await context.route(/\/parts\.worker[^/]*\.js$/, async (route) => {
    const answer = await route.fetch();
    const noise = `const read = OffscreenCanvasRenderingContext2D.prototype.getImageData;
      OffscreenCanvasRenderingContext2D.prototype.getImageData = function (...a) {
        const image = read.apply(this, a);
        for (let i = 0; i < image.data.length; i++) image.data[i] ^= 37;
        return image;
      };`;
    await route.fulfill({ response: answer, body: noise + (await answer.text()) });
  });
  await page.goto('/');
  await isStill(page);
});

test('after a busy start the scene soon has a picture for every turn of the screen again', async ({ page }) => {
  await countPictures(page);
  await page.addInitScript(() => {
    // The page gets every third turn, and as in Safari nothing tells it about the others.
    const ask = requestAnimationFrame.bind(window);
    let isBusy = true;
    Object.assign(window, { rest: () => (isBusy = false) });
    window.requestAnimationFrame = (call) => ask((now) => (isBusy ? ask(() => ask(call)) : call(now)));
  });
  await openPlaying(page);
  // Long enough for the scene to believe it.
  await page.waitForTimeout(2000);
  await page.evaluate(() => (window as unknown as { rest: () => void }).rest());
  /** The share of the turns that bring a new picture. */
  const share = () =>
    page.evaluate(
      () =>
        new Promise<number>((done) => {
          const drawn: number[] = [];
          const look = () => {
            drawn.push((window as unknown as { pictures: number }).pictures);
            if (drawn.length === 60) done(new Set(drawn).size / 60);
            else requestAnimationFrame(look);
          };
          look();
        }),
    );
  expect(await share(), 'the scene still goes by the busy start').toBeLessThan(0.8);
  await page.locator(HOOKS.ahead).click();
  await expect.poll(share).toBeGreaterThan(0.9);
});

test('nothing is drawn for a tab that nobody sees', async ({ page }) => {
  const pictures = await countPictures(page);
  await openPlaying(page);
  await expect.poll(pictures).toBeGreaterThan(100);
  await setHidden(page, true);
  await page.waitForTimeout(200);
  const before = await pictures();
  await page.waitForTimeout(600);
  expect(await pictures()).toBe(before);
  await setHidden(page, false);
  await expect.poll(pictures).toBeGreaterThan(before + 10);
});

test('nothing is drawn while everything stands still, but scrolling still moves the picture', async ({ page }) => {
  const pictures = await countPictures(page);
  await openPlaying(page);
  await page.locator(HOOKS.move).click();
  let before = 0;
  // It stops softly, on a busy computer a little later.
  await expect(async () => {
    before = await pictures();
    await page.waitForTimeout(600);
    expect(await pictures()).toBe(before);
  }).toPass({ timeout: 5000 });
  await page.mouse.wheel(0, 400);
  await expect.poll(pictures).toBeGreaterThan(before);
});

test.describe('a phone with a fine screen', () => {
  test.use({ ...PHONE, deviceScaleFactor: 3 });

  /** What the page counts: resized canvases that nobody has drawn on, and pictures in the memory of the card. */
  type Counts = { holes: number; textures: number };

  for (const [who, card] of Object.entries({ 'a strong': '', 'a weak': 'Adreno (TM) 610' }))
    test(`${who} card moves the day with fewer pixels than it shows at rest, and never an empty picture`, async ({
      page,
    }) => {
      // On a slow line nothing comes after the start, so a quick computer goes on with these pixels, too.
      await page.addInitScript(() =>
        Object.defineProperty(navigator, 'connection', { value: { effectiveType: '4g', downlink: 0.8 } }),
      );
      await page.addInitScript((name) => {
        const { getContext } = HTMLCanvasElement.prototype;
        const width = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')!;
        const { createTexture, deleteTexture, drawElements, getParameter } = WebGL2RenderingContext.prototype;
        const empty = new Set<HTMLCanvasElement | OffscreenCanvas>();
        const counts: Counts = { holes: 0, textures: 0 };
        Object.assign(window, { counts });
        // A canvas that gets another size is empty. A picture has to follow before the browser shows it.
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...options: [string]) {
          const context = getContext.apply(this, options);
          if (options[0] !== 'webgl2') return context;
          Object.defineProperty(this, 'width', {
            configurable: true,
            get: () => width.get!.call(this) as number,
            set: (value: number) => {
              width.set!.call(this, value);
              if (!('ready' in document.documentElement.dataset)) return;
              empty.add(this);
              queueMicrotask(() => {
                if (empty.has(this)) counts.holes++;
              });
            },
          });
          return context;
        } as typeof getContext;
        Object.assign(WebGL2RenderingContext.prototype, {
          drawElements(this: WebGL2RenderingContext, ...what: Parameters<typeof drawElements>) {
            empty.delete(this.canvas);
            drawElements.apply(this, what);
          },
          createTexture(this: WebGL2RenderingContext) {
            counts.textures++;
            return createTexture.call(this);
          },
          deleteTexture(this: WebGL2RenderingContext, texture: WebGLTexture | null) {
            if (texture) counts.textures--;
            deleteTexture.call(this, texture);
          },
          getParameter(this: WebGL2RenderingContext, what: number) {
            return name && what === this.RENDERER ? name : (getParameter.call(this, what) as unknown);
          },
        });
      }, card);
      const canvas = page.locator(HOOKS.canvas);
      const fineness = () => canvas.first().evaluate((stage: HTMLCanvasElement) => stage.width / stage.clientWidth);
      const counts = () => page.evaluate(() => (window as unknown as { counts: Counts }).counts);
      const press = () => page.locator(HOOKS.move).click();
      await openPlaying(page);
      expect(await fineness()).toBeLessThan(2.1);

      await press();
      await expect.poll(fineness).toBeCloseTo(3, 1);
      await expect(canvas, 'the soft picture has gone').toHaveCount(1);
      const { textures } = await counts();
      await press();
      await expect.poll(fineness).toBeLessThan(2.1);
      await expectPlaying(page);

      await expect(page.locator(HOOKS.move), 'two quick presses do not enlarge the page').toHaveCSS(
        'touch-action',
        'manipulation',
      );
      for (const wait of [50, 300, 900, 1100, 1300, 100, 1500]) {
        await press();
        await page.waitForTimeout(wait);
      }
      await expect.poll(fineness).toBeCloseTo(3, 1);
      await expect(canvas).toHaveCount(1);
      expect(await counts(), 'nothing stays in the memory of the card').toEqual({ holes: 0, textures });
      expect(await canvas.evaluate((stage: HTMLCanvasElement) => stage.getContext('webgl2')!.getError())).toBe(0);
    });
});

test('a name on the windows is drawn, and never leaves the browser', async ({ page }) => {
  const pictures = await countPictures(page);
  await open(page, '/#software');
  await page.waitForTimeout(400);
  const before = await pictures();
  const address = page.url();
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.locator('[data-naming] input').fill('Hotel Sannine');
  await expect.poll(pictures).toBeGreaterThan(before);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  expect(page.url()).toBe(address);
  expect(asked.filter((url) => /Sannine/.test(decodeURIComponent(url)))).toEqual([]);
});

test('the last picture lives on until the photos come', async ({ page }) => {
  const pictures = await countPictures(page);
  await openPlaying(page, '/#contact');
  await page.evaluate(() => document.querySelector('#contact')!.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await page.waitForTimeout(500);
  const before = await pictures();
  await expect.poll(pictures).toBeGreaterThan(before + 5);
  await isReady(page);
});

test(
  'a while after the end of the day nothing is drawn any more, until something moves',
  { tag: '@full' },
  async ({ page }) => {
    test.setTimeout(120_000);
    const pictures = await countPictures(page);
    await openPlaying(page, '/#contact');
    await expect(page.locator('html')).toHaveAttribute('data-play', 'ended', { timeout: 20_000 });
    await page.waitForTimeout(5000);
    const alive = await pictures();
    await expect.poll(pictures, 'the wind and the cars go on for a while').toBeGreaterThan(alive + 10);
    await page.waitForTimeout(50_000);
    const before = await pictures();
    await page.waitForTimeout(1000);
    expect(await pictures()).toBe(before);
    await page.mouse.move(1100, 500);
    await page.mouse.move(900, 400);
    await expect.poll(pictures).toBeGreaterThan(before + 10);
  },
);

test('the memory goes back when nobody has looked for a minute, and the scene comes back with the visitor', async ({
  page,
}) => {
  await open(page);
  await page.clock.install();
  await setHidden(page, true);
  await page.clock.fastForward(61_000);
  await expect(page.locator('html')).not.toHaveAttribute('data-ready');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'live');
  await setHidden(page, false);
  await page.clock.resume();
  await isReady(page);
});
