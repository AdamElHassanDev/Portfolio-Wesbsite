// The films in a real browser, on a small site that holds nothing else (tests/e2e/film/). Here the test moves them. How
// our work does it is in work.spec.ts.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';
import { FILMS } from '../../src/content/films.ts';
import type { Film } from '../../src/scripts/film/control.ts';
import { host } from '../../tools/lib/host.ts';

declare global {
  interface Window {
    /** See film/scripts/driver.ts. */
    film: Film;
  }
}

const ROOT = join(import.meta.dirname, '../..');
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
test.skip(!HERE.length, 'The films are not on this computer. To make them, run: node tools/films.ts');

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
const video = (page: Page) => page.locator('[data-film] video');
/** Without scripts, or without the film, this is all there is. */
const picture = (page: Page) => film(page).getByRole('img').filter({ visible: true });
const tell = (page: Page, wish: 'prepare' | 'play' | 'pause' | 'again' | 'leave') =>
  page.evaluate((name) => window.film[name](), wish);
const time = (page: Page) => video(page).evaluate((element: HTMLVideoElement) => element.currentTime);
const shape = (page: Page) =>
  video(page).evaluate((element: HTMLVideoElement) => element.videoWidth / element.videoHeight);
const is = (page: Page, state: Film['state'], timeout = 10_000) =>
  expect(film(page)).toHaveAttribute('data-state', state, { timeout });

async function moves(page: Page) {
  await is(page, 'moving');
  const before = await time(page);
  await expect.poll(() => time(page)).not.toBe(before);
}

/** Jumps to the last moments of a film and waits for its end. */
async function finish(page: Page) {
  await video(page).evaluate((element: HTMLVideoElement) => (element.currentTime = element.duration - 0.3));
  await is(page, 'over');
}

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
      if (state === 'moving') found.start ||= Math.round(performance.now() - wish);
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

    test('a film comes up over its last picture, and at its end that is left', async ({ page }) => {
      await is(page, 'still');
      await tell(page, 'play');
      await moves(page);
      await expect(video(page)).toHaveCSS('opacity', '1');
      expect(await video(page).boundingBox()).toEqual(await film(page).boundingBox());

      await finish(page);
      await expect(video(page)).toHaveCSS('opacity', '0');
      await expect(picture(page)).toHaveJSProperty('complete', true);

      await tell(page, 'again');
      await moves(page);
      expect(await time(page)).toBeLessThan(3);
    });

    test('it stops where it is, and goes on from there', async ({ page }) => {
      await tell(page, 'play');
      await moves(page);
      await tell(page, 'pause');
      const stopped = await time(page);
      await page.waitForTimeout(500);
      expect(await time(page)).toBe(stopped);
      await tell(page, 'play');
      await moves(page);
      expect(await time(page)).toBeGreaterThanOrEqual(stopped);
    });

    test('when it leaves, its picture comes back, and then its memory is free', async ({ page }) => {
      await tell(page, 'play');
      await moves(page);
      await tell(page, 'leave');
      await is(page, 'still');
      await expect(video(page)).toHaveCSS('opacity', '0');
      await expect(video(page)).toHaveJSProperty('readyState', 0);
      await tell(page, 'play');
      await moves(page);
    });

    test('a line of 60 kB a second is enough', async ({ page }) => {
      await slowDown(page);
      const notes = await watch(page);
      await tell(page, 'play');
      await is(page, 'over', 25_000);
      const { start, gap } = await notes();
      test
        .info()
        .annotations.push({ type: 'measured', description: `starts after ${start} ms, never waits ${gap} ms` });
      expect(start).toBeLessThan(prepare === withoutPlayer ? 6000 : 2500);
      expect(gap).toBeLessThan(500);
    });
  });

test('nothing is loaded until it is wanted, and then only what is needed', async ({ page }) => {
  const asked = listen(page);
  await visit(page);
  await page.waitForTimeout(500);
  expect([...asked.media(), ...asked.library()]).toEqual([]);

  // Shortly before its turn, a small beginning.
  await tell(page, 'prepare');
  await expect.poll(() => asked.media().length).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  await is(page, 'still');
  const { folder, qualities } = FILM!;
  const beginning = ['1.m4s', 'head.mp4', 'list.m3u8'].map((file) => `/media/${folder}/${qualities[0].name}/${file}`);
  expect(asked.media().toSorted()).toEqual(beginning);
  await tell(page, 'play');
  await moves(page);
  expect(asked.library()).toEqual([]);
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
    await tell(page, 'play');
    await moves(page);
    expect(asked.library()).toHaveLength(1);
  });

test('a phone that leaves the start to a finger keeps the picture until one comes', async ({ page }) => {
  // An iPhone does this to save its battery.
  await page.addInitScript(() => {
    const { play } = HTMLMediaElement.prototype;
    let pressed = false;
    addEventListener('click', () => (pressed = true), true);
    HTMLMediaElement.prototype.play = function () {
      return pressed ? play.call(this) : Promise.reject(new DOMException('No finger', 'NotAllowedError'));
    };
  });
  await visit(page);
  await tell(page, 'play');
  await is(page, 'refused');
  await expect(picture(page)).toBeVisible();
  await page.mouse.click(10, 10);
  await tell(page, 'play');
  await moves(page);
});

test.describe('without the files', () => {
  test.use({ allowed: /Failed to load resource/ });

  test('the picture stays, and the next wish tries again', async ({ page }) => {
    await page.route('**/media/**', (route) => route.fulfill({ status: 404 }));
    await visit(page);
    await tell(page, 'play');
    await is(page, 'broken');
    await expect(picture(page)).toBeVisible();
    await expect(video(page)).toHaveCSS('opacity', '0');

    await page.unroute('**/media/**');
    await tell(page, 'play');
    await moves(page);
  });
});

test('the film fills its place, and nothing moves when it arrives', async ({ page }) => {
  await page.route(/\.(avif|webp)$|\/media\//, () => {});
  await visit(page);
  const place = await page.locator('.place').boundingBox();
  expect(await film(page).boundingBox()).toEqual(place);

  await page.unrouteAll();
  await visit(page);
  await tell(page, 'play');
  await moves(page);
  for (const part of [film(page), video(page)]) expect(await part.boundingBox()).toEqual(place);
});

test('on a phone that is turned, the film gets the other shape', async ({ page }) => {
  test.skip(!TURNED, 'No film exists in both shapes.');
  await page.setViewportSize({ width: 390, height: 844 });
  await visit(page, TURNED);
  await tell(page, 'play');
  await moves(page);
  expect(await shape(page)).toBeLessThan(1);

  await page.setViewportSize({ width: 844, height: 390 });
  expect(await page.evaluate(() => window.film.fit()), 'it is another film now').toBe(true);
  await is(page, 'still');
  await tell(page, 'play');
  await moves(page);
  expect(await shape(page)).toBeGreaterThan(1);
  expect(await page.evaluate(() => window.film.fit())).toBe(false);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('there is a picture that says what it shows', async ({ page }) => {
    const asked = listen(page);
    await visit(page);
    await expect(picture(page)).toHaveAccessibleName(`The end of ${NAME}`);
    expect(asked.media()).toEqual([]);
  });
});
