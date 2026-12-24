// The films in a real browser, on a small site that holds nothing else (tests/e2e/film/).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { FILMS } from '../../src/content/films.ts';
import { messages } from '../../src/i18n/index.ts';
import { host } from '../../tools/lib/host.ts';

const ROOT = join(import.meta.dirname, '../..');
const TEXT = messages('en').films;
/** The films that are on this computer. */
const HERE = Object.entries(FILMS).filter(([, shapes]) => {
  const folders = Object.values(shapes).map(({ folder }) => join(ROOT, 'media', folder));
  return folders.length > 0 && folders.every((folder) => existsSync(folder));
});
const [NAME, SHAPES] = HERE[0] ?? [];
const FILM = SHAPES?.wide ?? SHAPES?.tall;
const [TURNED] = HERE.find(([, shapes]) => shapes.wide && shapes.tall) ?? [];

const test = base.extend<{ allowed: RegExp | undefined; quiet: undefined }>({
  /** Complaints that a test expects. */
  allowed: [undefined, { option: true }],
  /** Errors, and everything the security policy blocks, end up in the console. There must be none. */
  quiet: [
    async ({ page, allowed }, use) => {
      const complaints: string[] = [];
      page.on('pageerror', ({ message }) => complaints.push(message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) complaints.push(message.text());
      });
      await use(undefined);
      expect(complaints.filter((text) => !allowed?.test(text))).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({ channel: 'chrome', viewport: { width: 1280, height: 800 } });
// All tests share one site, so one worker builds it.
test.describe.configure({ mode: 'default' });
test.skip(HERE.length < 2, 'The films are not on this computer. To make them, run: node tools/films.ts');

let site: Awaited<ReturnType<typeof host>>;
test.beforeAll(async () => {
  test.setTimeout(180_000);
  const options = ['exec', 'astro', 'build', '--config', 'tests/e2e/film/astro.config.ts'];
  execFileSync('pnpm', options, { cwd: ROOT, stdio: 'pipe' });
  site = await host({ folder: join(ROOT, 'node_modules/.cache/film-site/dist') });
});
test.afterAll(() => site.close());

const visit = (page: Page, name = NAME) => page.goto(`${site.origin}/${name}/`);
const film = (page: Page) => page.locator('[data-film]');
const button = (one: Locator) => one.getByRole('button');
const video = (one: Locator) => one.locator('video');
/** The sharp picture for the end. It is in the page as soon as the film no longer needs the line. */
const last = (one: Locator) => one.locator('.last');
const time = (one: Locator) => video(one).evaluate((element: HTMLVideoElement) => element.currentTime);
const shape = (one: Locator) =>
  video(one).evaluate((element: HTMLVideoElement) => element.videoWidth / element.videoHeight);
const is = (one: Locator, state: string) => expect(one).toHaveAttribute('data-state', state);

/** Places the film: 0.5 is in the middle of the screen, 1.4 is just below it. */
const bring = (page: Page, place = 0.5) =>
  film(page).evaluate((element, share) => {
    const { top, height } = element.getBoundingClientRect();
    scrollBy({ top: top + height / 2 - innerHeight * share, behavior: 'instant' });
  }, place);

async function moves(one: Locator) {
  await is(one, 'playing');
  const before = await time(one);
  await expect.poll(() => time(one)).not.toBe(before);
}

/** Jumps to the last moments of a film and waits for its end. */
async function finish(one: Locator) {
  await video(one).evaluate((element: HTMLVideoElement) => (element.currentTime = element.duration - 0.3));
  await is(one, 'ended');
}

/** Longer than any film waits before it starts by itself. */
const patience = (page: Page) => page.waitForTimeout(1200);

async function slowDown(page: Page) {
  const client = await page.context().newCDPSession(page);
  const line = { offline: false, latency: 100, downloadThroughput: 60_000, uploadThroughput: 60_000 };
  await client.send('Network.emulateNetworkConditions', line);
}

/**
 * Measures in milliseconds, inside the page: from the decision to play until the first picture, and the longest time
 * without a new picture until the end of the film.
 */
async function watch(page: Page) {
  const notes = await film(page).evaluateHandle((element) => {
    const found = { start: 0, gap: 0 };
    const clip = element.querySelector('video')!;
    let wish = 0;
    let last = 0;
    new MutationObserver(() => {
      const { state } = element.dataset;
      if (state === 'loading') wish ||= performance.now();
      if (state === 'playing') found.start ||= Math.round(performance.now() - wish);
    }).observe(element, { attributeFilter: ['data-state'] });
    const next = (now: number) => {
      if (last) found.gap = Math.max(found.gap, Math.round(now - last));
      last = now;
      clip.requestVideoFrameCallback(next);
    };
    clip.requestVideoFrameCallback(next);
    return found;
  });
  return () => notes.jsonValue();
}

/** Collects the files a page asks for. */
function listen(page: Page) {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  return {
    media: () => asked.filter((path) => path.startsWith('/media/')),
    library: () => asked.filter((path) => /hls/.test(path)),
    last: () => asked.filter((path) => path.includes('-last.')),
  };
}

/** Browsers without a player of their own for HLS: Firefox, and Chrome from before the end of 2025. */
const withoutPlayer = (page: Page) =>
  page.addInitScript(() => {
    HTMLMediaElement.prototype.canPlayType = () => '';
  });

for (const [player, prepare] of [
  ['the player of the browser', async () => {}],
  ['the library', withoutPlayer],
] as const)
  test.describe(`with ${player}`, () => {
    test.beforeEach(async ({ page }) => {
      await prepare(page);
      await visit(page);
    });

    test('a film plays once, when it has come to rest on the screen', async ({ page }) => {
      const one = film(page);
      await bring(page);
      await moves(one);
      await expect(video(one)).toHaveCSS('opacity', '1');

      await finish(one);
      await expect(button(one)).toHaveAccessibleName(TEXT.again);
      await patience(page);
      await is(one, 'ended');
      // It rests on a sharp picture, also for somebody who comes back.
      await expect(last(one)).toHaveCSS('opacity', '1');
      await expect(last(one)).toHaveJSProperty('complete', true);
      expect(await last(one).boundingBox()).toEqual(await video(one).boundingBox());
      await bring(page, 3);
      await bring(page);
      await patience(page);
      await is(one, 'ended');

      await button(one).click();
      await moves(one);
      expect(await time(one)).toBeLessThan(3);
      await expect(last(one)).toHaveCSS('opacity', '0');
    });

    test('it stops when it leaves the screen, and goes on when it comes back', async ({ page }) => {
      const one = film(page);
      await bring(page);
      await moves(one);
      await bring(page, 3);
      await is(one, 'paused');
      const stopped = await time(one);
      await bring(page);
      await moves(one);
      expect(await time(one)).toBeGreaterThanOrEqual(stopped);
    });

    test('the button stops the film for good and starts it again', async ({ page }) => {
      const one = film(page);
      await bring(page);
      await moves(one);
      await expect(button(one)).toHaveAccessibleName(TEXT.pause);
      expect((await button(one).boundingBox())!.height).toBeGreaterThanOrEqual(44);

      await button(one).click();
      await is(one, 'paused');
      await expect(button(one)).toHaveAccessibleName(TEXT.play);
      await bring(page, 3);
      await bring(page);
      await patience(page);
      await is(one, 'paused');

      await button(one).press('Enter');
      await moves(one);
      // The picture itself does the same as the button.
      await one.click({ position: { x: 100, y: 100 } });
      await is(one, 'paused');
    });

    test('a line of 60 kB a second is enough', async ({ page }) => {
      await slowDown(page);
      const notes = await watch(page);
      const asked = listen(page);
      /** Parts of the film that were still on their way when the page asked for the sharp picture. */
      const late: string[] = [];
      page.on('requestfinished', (request) => {
        if (asked.last().length && request.url().includes('/media/')) late.push(request.url());
      });
      await bring(page);
      await expect(film(page)).toHaveAttribute('data-state', 'ended', { timeout: 25_000 });
      const { start, gap } = await notes();
      test
        .info()
        .annotations.push({ type: 'measured', description: `starts after ${start} ms, never waits ${gap} ms` });
      expect(start).toBeLessThan(prepare === withoutPlayer ? 6000 : 2500);
      expect(gap).toBeLessThan(500);
      expect(asked.last()).toHaveLength(1);
      expect(late).toEqual([]);
    });
  });

test('nothing is loaded for somebody who passes by, and then only what is needed', async ({ page }) => {
  const asked = listen(page);
  await visit(page);
  await patience(page);
  // As a finger does it: the film crosses the whole screen, but never stands still.
  await page.evaluate(async () => {
    const end = document.documentElement.scrollHeight - innerHeight;
    while (scrollY < end - 1) {
      scrollBy({ top: 40, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
    }
  });
  await patience(page);
  expect([...asked.media(), ...asked.library(), ...asked.last()]).toEqual([]);

  await bring(page);
  await moves(film(page));
  const { folder, qualities } = FILM!;
  expect(asked.media().slice(0, 3).sort()).toEqual(
    ['1.m4s', 'head.mp4', 'list.m3u8'].map((file) => `/media/${folder}/${qualities[0].name}/${file}`),
  );
  expect(asked.library()).toEqual([]);
});

test('films in a row take turns, and a press on a button decides', async ({ page }) => {
  const asked = listen(page);
  await visit(page, 'row');
  const [first, second] = [film(page).nth(0), film(page).nth(1)];
  // Which one starts depends on which one is closer to the middle.
  await expect(page.locator('[data-state="playing"]')).toHaveCount(1);
  const [one, other] = (await first.getAttribute('data-state')) === 'playing' ? [first, second] : [second, first];
  await moves(one);
  // The other one loads nothing yet, so that they never share a slow line.
  await is(other, 'poster');
  expect(new Set(asked.media().map((path) => path.split('/')[2])).size).toBe(1);
  await finish(one);
  await moves(other);
  await is(one, 'ended');

  await button(one).click();
  await moves(one);
  await is(other, 'paused');
  await button(one).click();
  await patience(page);
  await is(one, 'paused');
  await is(other, 'paused');
});

test('a film of which only the edge can be seen comes into view when it is pressed', async ({ page }) => {
  await visit(page, 'row');
  const [one, other] = [film(page).nth(0), film(page).nth(1)];
  const [left, right] = [(await other.boundingBox())!, (await one.boundingBox())!];
  await page.setViewportSize({ width: Math.round(right.x + right.width - left.x - left.width / 2), height: 400 });
  await moves(one);
  expect((await other.boundingBox())!.x).toBeLessThan(0);
  await page.mouse.click(20, left.y + 40);
  await moves(other);
  await is(one, 'paused');
  await expect(other).toBeInViewport({ ratio: 0.99 });
});

test('nothing moves behind another window or tab', async ({ page }) => {
  await visit(page);
  await bring(page);
  await moves(film(page));
  const hide = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await is(film(page), 'paused');
  await patience(page);
  await is(film(page), 'paused');
  await hide(false);
  await moves(film(page));
});

test('who presses twice does not stop a film that is still on its way', async ({ page }) => {
  let open = () => {};
  const gate = new Promise<void>((resolve) => (open = resolve));
  await page.route('**/media/**', async (route) => {
    await gate;
    await route.continue();
  });
  await visit(page);
  await bring(page);
  await button(film(page)).dblclick();
  await is(film(page), 'loading');
  open();
  await moves(film(page));
});

for (const [what, instead] of [
  ['does not start', ''],
  // A manifest for DASH, which no browser plays by itself.
  ['fails', `/media/${FILM?.folder}/manifest.mpd`],
])
  test(`a player of the browser that ${what} is replaced by the library`, async ({ page }) => {
    await page.addInitScript((address) => {
      const { set } = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src')!;
      Object.defineProperty(HTMLMediaElement.prototype, 'src', {
        set(value: string) {
          if (!value.endsWith('.m3u8')) set!.call(this, value);
          else if (address) set!.call(this, address);
        },
      });
    }, instead);
    const asked = listen(page);
    await visit(page);
    await bring(page);
    await moves(film(page));
    expect(asked.library()).toHaveLength(1);
  });

test('a phone that leaves the start to a finger gets no message about an error', async ({ page }) => {
  // An iPhone does this to save its battery.
  await page.addInitScript(() => {
    const { play } = HTMLMediaElement.prototype;
    let pressed = false;
    addEventListener('click', () => (pressed = true), true);
    HTMLMediaElement.prototype.play = function () {
      return pressed ? play.call(this) : Promise.reject(new DOMException('No finger', 'NotAllowedError'));
    };
  });
  const asked = listen(page);
  await visit(page);
  await bring(page);
  await expect.poll(() => asked.media().length).toBeGreaterThan(0);
  await patience(page);
  await is(film(page), 'poster');
  await expect(film(page).getByText(TEXT.failed)).toHaveCount(0);
  await button(film(page)).click();
  await moves(film(page));
});

test.describe('without the files', () => {
  test.use({ allowed: /Failed to load resource/ });

  test('the picture stays, a text says so, and the button tries again', async ({ page }) => {
    await page.route('**/media/**', (route) => route.fulfill({ status: 404 }));
    await visit(page);
    await bring(page);
    const one = film(page);
    await is(one, 'failed');
    await expect(one.getByText(TEXT.failed)).toBeVisible();
    await expect(one.getByRole('img', { name: NAME })).toBeVisible();
    await expect(video(one)).toHaveCSS('opacity', '0');

    await page.unroute('**/media/**');
    await button(one).click();
    await moves(one);
    await expect(one.getByText(TEXT.failed)).toHaveCount(0);
  });

  test('a film whose sharp last picture is missing rests on its own', async ({ page }) => {
    await page.route('**/*-last.*', (route) => route.fulfill({ status: 404 }));
    await visit(page);
    await bring(page);
    const one = film(page);
    await moves(one);
    await finish(one);
    await expect(last(one)).toHaveJSProperty('naturalWidth', 0);
    await expect(video(one)).toHaveCSS('opacity', '1');
    await expect(one.getByText(TEXT.failed)).toHaveCount(0);
    await button(one).click();
    await moves(one);
  });
});

test.describe('for visitors who want calm', () => {
  test.use({ reducedMotion: 'reduce' });

  test('nothing is loaded or moves until they ask for it', async ({ page }) => {
    const asked = listen(page);
    await visit(page);
    await bring(page);
    await patience(page);
    await is(film(page), 'poster');
    expect(asked.media()).toEqual([]);

    await button(film(page)).click();
    await moves(film(page));
    await bring(page, 3);
    await is(film(page), 'paused');
    await bring(page);
    await patience(page);
    await is(film(page), 'paused');
  });
});

test('visitors who save data start the film themselves', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  const asked = listen(page);
  await visit(page);
  await bring(page);
  await patience(page);
  expect(asked.media()).toEqual([]);
  await button(film(page)).click();
  await moves(film(page));
});

test('the film fills its place, and nothing moves when it arrives', async ({ page }) => {
  await page.route(/\.(avif|webp)$|\/media\//, () => {});
  await visit(page);
  await bring(page);
  const place = await page.locator('.place').boundingBox();
  expect(await film(page).boundingBox()).toEqual(place);

  await page.unrouteAll();
  await visit(page);
  await bring(page);
  await moves(film(page));
  for (const part of [film(page), video(film(page))]) expect(await part.boundingBox()).toEqual(place);
});

test('a place with only a height gets the width of the film, before anything has loaded', async ({ page }) => {
  await page.route(/\.(avif|webp)$|\/media\//, () => {});
  await visit(page, 'row');
  await expect(film(page)).toHaveCount(HERE.length);
  for (const [name, { wide, tall }] of HERE) {
    const { width, height } = (wide ?? tall)!.qualities.at(-1)!;
    const one = page.locator(`[data-film="${name}"]`);
    const place = (await page.locator('li', { has: one }).boundingBox())!;
    expect(place.height).toBe(320);
    expect(place.width / place.height, name).toBeCloseTo(width / height, 2);
    expect(await one.boundingBox()).toEqual(place);
  }
});

test('on a phone that is turned, the film gets the other shape', async ({ page }) => {
  test.skip(!TURNED, 'No film exists in both shapes.');
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, TURNED);
  await bring(page);
  await moves(film(page));
  expect(await shape(film(page))).toBeLessThan(1);

  await page.setViewportSize({ width: 844, height: 390 });
  await bring(page);
  await expect.poll(() => shape(film(page))).toBeGreaterThan(1);
  await moves(film(page));
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('there is a picture with its text, and no button that does nothing', async ({ page }) => {
    const asked = listen(page);
    await visit(page);
    await film(page).scrollIntoViewIfNeeded();
    await expect(film(page).getByRole('img', { name: NAME })).toBeVisible();
    await expect(button(film(page))).toHaveCount(0);
    expect(asked.last()).toEqual([]);
  });
});
