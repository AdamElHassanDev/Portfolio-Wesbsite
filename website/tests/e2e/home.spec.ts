// What visitors do on the home page: go from chapter to chapter, choose a theme or a language, write a name.
import type { Page } from '@playwright/test';
import { SERVICES } from '../../src/content/business.ts';
import { CHAPTERS, HOOKS, LAPTOP, PHONE } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { HOMES, SCENE } from './site.ts';
import { openLiving } from './visit.ts';

/** The chapter in the middle of the screen. */
const present = (page: Page) =>
  page.evaluate((chapters) => {
    const middle = innerHeight / 2;
    const here = [...document.querySelectorAll<HTMLElement>(chapters)].find((chapter) => {
      const { top, bottom } = chapter.getBoundingClientRect();
      return top <= middle && bottom > middle;
    });
    return here?.dataset.chapter;
  }, HOOKS.chapter);

for (const { path } of HOMES)
  test(`every chapter stands in its place on ${path}`, async ({ page }) => {
    await page.goto(path);
    const names = await page.locator(HOOKS.chapter).evaluateAll((all) => all.map((one) => one.dataset.chapter));
    expect(names).toEqual(CHAPTERS);
    for (const chapter of await page.locator(HOOKS.chapter).all())
      await expect(chapter.locator(HOOKS.panel)).toHaveCount(1);
  });

// A word fills most of the width of its picture. A picture that is higher than wide would lose both ends of it.
for (const isPhone of [true, false])
  test.describe(isPhone ? 'on a small phone held sideways' : 'in a low window of a computer', () => {
    test.use({ viewport: { width: 640, height: 330 }, isMobile: isPhone, hasTouch: isPhone });
    for (const { path } of HOMES)
      test(`every still picture on ${path} shows its whole word`, async ({ page }) => {
        await page.goto(path);
        // The styles count the scroll bar of a computer as a part of the window.
        const bar = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
        for (const service of SERVICES) {
          const box = await page.locator(`[data-chapter="${service}"] ${HOOKS.still}`).boundingBox();
          expect(box!.height, service).toBeLessThanOrEqual(box!.width + bar);
        }
      });
  });

test.describe('on phones', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true, living: true });
  test.skip(!SCENE.length, 'this build has no 3D scene');

  for (const { path } of HOMES)
    test(`${path} says in one line why people want solar, and leaves the other lists to their pages`, async ({
      page,
    }) => {
      await openLiving(page, path);
      for (const width of [320, 340, 360, 390, 430]) {
        await page.setViewportSize({ width, height: 740 });
        const [solar, ...others] = SERVICES.map((service) => page.locator(`#${service} ul`));
        const { height } = (await solar.boundingBox())!;
        expect(height > 15 && height < 32, `${width} px wide, the list is ${height} px high`).toBe(true);
        for (const list of others) await expect(list).toBeHidden();
      }
    });
});

for (const size of [PHONE, LAPTOP])
  for (const isLiving of [false, true])
    test.describe(`${size.width} x ${size.height}, ${isLiving ? 'living scene' : 'still pictures'}`, () => {
      test.use({
        viewport: size,
        isMobile: !!size.touch,
        hasTouch: !!size.touch,
        living: isLiving,
        reducedMotion: isLiving ? 'no-preference' : 'reduce',
      });
      test.skip(isLiving && !SCENE.length, 'this build has no 3D scene');
      const open = (page: Page) => (isLiving ? openLiving(page, '/') : page.goto('/'));

      test('one link after the other leads through the whole page', async ({ page }) => {
        await open(page);
        for (const [i, name] of CHAPTERS.slice(0, -1).entries()) {
          const [chapter, next] = [CHAPTERS[i], CHAPTERS[i + 1]].map((one) => page.locator(`[data-chapter="${one}"]`));
          await (isLiving ? page.locator(HOOKS.ahead) : chapter.locator(HOOKS.next)).click();
          await expect.poll(() => present(page), `after ${name}`).toBe(CHAPTERS[i + 1]);
          await expect(next.getByRole('heading', { level: 2 })).toBeInViewport({ ratio: 1 });
          // The address follows at the end of the way.
          await expect(page).toHaveURL(`/#${CHAPTERS[i + 1]}`);
        }
      });

      test('the bar leads to every service and marks where one is', async ({ page }) => {
        await open(page);
        for (const service of SERVICES.toReversed()) {
          const tab = page.locator(`[data-to="${service}"]`).filter({ visible: true });
          await tab.click();
          await expect.poll(() => present(page)).toBe(service);
          await expect(tab).toHaveAttribute('aria-current', 'true');
          await expect(page.locator(`${HOOKS.tab}[aria-current]`).filter({ visible: true })).toHaveCount(1);
        }
      });
    });

for (const { path } of HOMES)
  test(`${path} begins at its beginning when it is loaded again, and "Back" leads to the place from before`, async ({
    page,
  }) => {
    const place = () => page.evaluate(() => Math.round(scrollY));
    /** The page asks the browser for it a frame after it has arrived. On a busy computer a test is quicker than that. */
    const asked = () => expect.poll(() => page.evaluate(() => history.scrollRestoration)).toBe('manual');
    for (const chapter of ['#electrical', '#work', '']) {
      await page.goto('/privacy/');
      await page.goto(path + chapter);
      await asked();
      await page.evaluate(() => scrollBy({ top: 0.5 * innerHeight, behavior: 'instant' }));
      for (const time of ['first', 'second']) {
        await page.reload();
        await page.waitForTimeout(300);
        expect(await place(), `the ${time} time, at "${chapter}"`).toBe(0);
        expect(new URL(page.url()).hash).toBe('');
      }
    }
    await page.evaluate(() => scrollTo({ top: 2.5 * innerHeight, behavior: 'instant' }));
    const before = await place();
    await page.locator('footer a[href$="/privacy/"]').evaluate((link: HTMLAnchorElement) => link.click());
    await page.waitForURL('**/privacy/');
    await page.goBack();
    await expect.poll(place).toBe(before);
    await asked();
    await page.reload();
    await page.waitForTimeout(300);
    expect(await place(), 'after "Back"').toBe(0);
  });

test('a chosen theme stays, also on the other pages, until the choice is taken back', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const root = page.locator('html');
  const choose = async (name: string) => {
    await page.locator(`${HOOKS.themes} summary`).click();
    await page.locator(`[data-choice="${name}"]`).click();
    await expect(page.locator(HOOKS.themes)).not.toHaveAttribute('open');
  };
  await choose('dark');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.goto('/solar/');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await choose('system');
  await expect(root).not.toHaveAttribute('data-theme');
  await page.reload();
  await expect(root).not.toHaveAttribute('data-theme');
});

test('Escape closes the choice of the theme and goes back to its button', async ({ page }) => {
  await page.goto('/');
  const button = page.locator(`${HOOKS.themes} summary`);
  await button.press('Enter');
  await expect(page.locator(HOOKS.choice).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator(HOOKS.choice).first()).toBeHidden();
  await expect(button).toBeFocused();
});

test('the choice of the theme closes behind the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.locator(`${HOOKS.themes} summary`).press('Enter');
  for (const choice of await page.locator(HOOKS.choice).all()) {
    await page.keyboard.press('Tab');
    await expect(choice).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(page.locator(HOOKS.themes)).not.toHaveAttribute('open');
});

for (const [locale, home] of [
  ['ar-LB', '/ar/'],
  ['fr-FR', '/fr/'],
  ['de-DE', '/'],
])
  test.describe(`a browser that speaks ${locale}`, () => {
    test.use({ locale });

    test(`starts on ${home}, and every other language is one press away`, async ({ page }) => {
      // Without storage only the referrer tells that somebody has already chosen. public/_headers must not hide it.
      await page.addInitScript(() =>
        Object.defineProperty(window, 'localStorage', {
          get: () => {
            throw new DOMException('not allowed', 'SecurityError');
          },
        }),
      );
      await page.goto('/');
      await expect(page).toHaveURL(home);
      for (const { path, language } of HOMES.filter((one) => one.path !== home)) {
        await page.locator(`[data-language="${language}"]`).filter({ visible: true }).click();
        await expect(page).toHaveURL(path);
        await page.waitForLoadState('load');
        await expect(page).toHaveURL(path);
      }
    });
  });

test('another language opens at the same chapter and is remembered', async ({ page }) => {
  await page.goto('/#networks');
  await page.locator('[data-language="fr"]').filter({ visible: true }).click();
  await expect(page).toHaveURL('/fr/#networks');
  await expect.poll(() => present(page)).toBe('networks');
  await page.goto('/');
  await expect(page).toHaveURL('/fr/');
});

test.describe('the name on the building', () => {
  test.use({ living: true });
  test.skip(!SCENE.length, 'this build has no 3D scene');

  test('stays in the browser', async ({ page }) => {
    await openLiving(page, '/#software');
    const input = page.locator(HOOKS.naming);
    await expect(input).toBeInViewport({ ratio: 1 });
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await input.fill('My shop');
    await input.press('Enter');
    await page.waitForTimeout(500);
    // The surfaces of the scene may become clearer just now. Their pictures have nothing to do with the name.
    expect(asked.filter((address) => !/\/(surface|finer)[^/]*$/.test(address))).toEqual([]);
    await expect(input).toHaveValue('My shop');
    await expect(page).toHaveURL('/#software');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

    test('"Done" takes the keyboard away, which hides the building', async ({ page }) => {
      await openLiving(page, '/#software');
      const input = page.locator(HOOKS.naming);
      await input.tap();
      await expect(input).toBeFocused();
      await input.press('Enter');
      await expect(input).not.toBeFocused();
    });
  });
});
