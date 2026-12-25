// The small shop to try on the page about software: an order goes from the phone to the counter, gets its invoice, and the
// shelves get emptier. What stands on the page is always what scripts/shop/stock.ts says.
import type { Page } from '@playwright/test';
import { GOODS } from '../../src/content/shop.ts';
import { LANGUAGES, messages, path as pathOf, type Language } from '../../src/i18n/index.ts';
import {
  OPENING,
  canChange,
  canSend,
  change,
  invoice,
  isFull,
  levelOf,
  refill,
  send,
  total,
  type Shop,
} from '../../src/scripts/shop/stock.ts';
import { openWeights } from '../../tools/budget/weight.ts';
import { LAPTOP, SIZES, type Size } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { site } from './site.ts';
import { visit } from './visit.ts';

/** The smallest window in which one sees the phone, the counter and the storeroom together. */
const SMALL: Size = { width: 360, height: 640, touch: true };

const use = ({ width, height, touch = false }: Size) => ({
  viewport: { width, height },
  isMobile: touch,
  hasTouch: touch,
});
const shop = (page: Page) => page.locator('[data-shop]');
const part = (page: Page, name: string) => page.locator(`[data-shop] [data-${name}]`);
const ofGood = (page: Page, name: 'fewer' | 'more', good: number) => part(page, name).nth(good);

/** Opens the page with the shop in the window, and waits until it works. */
async function open(page: Page, language: Language = 'en') {
  await page.goto(pathOf(language, 'software'));
  await part(page, 'send').scrollIntoViewIfNeeded();
  await expect(shop(page)).toHaveAttribute('data-works');
}

/** What the page says at this moment. */
const shown = (page: Page) =>
  shop(page).evaluate((section) => {
    const all = (name: string, root: Element = section) => [...root.querySelectorAll(`[data-${name}]`)];
    const isSeen = (thing: Element) => thing.checkVisibility({ visibilityProperty: true });
    const count = (thing: Element) => thing.querySelector('[data-count]')!.textContent!.trim();
    const number = (thing: Element) => Number(count(thing));
    const isReady = (button: Element) => isSeen(button) && button.getAttribute('aria-disabled') === 'false';
    const [button, paper] = [all('send')[0], all('paper')[0]];
    return {
      basket: all('ware').map(number),
      sum: count(button),
      isSent: section.hasAttribute('data-sent'),
      asked: all('asked').map((item) => (isSeen(item) ? number(item) : 0)),
      invoice: isSeen(paper) ? count(paper) : '',
      stock: all('lane').map(number),
      pieces: all('lane').map((lane) => all('piece', lane).filter((one) => !one.hasAttribute('data-gone')).length),
      signs: all('lane').map((lane) =>
        [...all('few', lane), ...all('none', lane)]
          .filter(isSeen)
          .map((sign) => sign.textContent!.trim())
          .join(' and '),
      ),
      ready: ['fewer', 'more', 'send', 'create', 'refill'].map((name) => all(name).map(isReady)),
    };
  });

/** The same from the books. */
function expected(books: Shop, language: Language): Awaited<ReturnType<typeof shown>> {
  const { price, low, out } = messages(language).shop;
  const { stock, basket, order, paid } = books;
  return {
    basket: [...basket],
    sum: price(total(basket)),
    isSent: !!order,
    asked: [...(order ?? paid ?? GOODS.map(() => 0))],
    invoice: paid ? price(total(paid)) : '',
    stock: [...stock],
    pieces: [...stock],
    signs: stock.map((left) => ({ plenty: '', low, out })[levelOf(left)]),
    ready: [
      GOODS.map((_, i) => canChange(books, i, -1)),
      GOODS.map((_, i) => canChange(books, i, 1)),
      [canSend(books)],
      [!!order],
      [!isFull(books)],
    ],
  };
}

/**
 * Somebody at the page, and the books beside it. After every press both have to say the same. Who is hasty does not wait
 * until a button looks as if it had something to do.
 */
function customer(page: Page, { language = 'en', isHasty = false }: { language?: Language; isHasty?: boolean } = {}) {
  let books = OPENING;
  const press = async (button: ReturnType<typeof part>, next: Shop) => {
    await button.click({ force: isHasty });
    books = next;
  };
  return {
    more: (good: number) => press(ofGood(page, 'more', good), change(books, good, 1)),
    fewer: (good: number) => press(ofGood(page, 'fewer', good), change(books, good, -1)),
    send: () => press(part(page, 'send'), send(books)),
    invoice: () => press(part(page, 'create'), invoice(books)),
    refill: () => press(part(page, 'refill'), refill(books)),
    books: () => books,
    agrees: (when: string) => expect.poll(() => shown(page), when).toEqual(expected(books, language)),
  };
}

const LAST = GOODS.length - 1;

for (const size of [SMALL, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use(use(size));

    for (const language of LANGUAGES)
      test(`an order goes all the way, and then a second one, in ${language}`, async ({ page }) => {
        await open(page, language);
        const { more, fewer, send, invoice, refill, agrees } = customer(page, { language });
        await agrees('in the morning');
        await more(LAST);
        await agrees('one more');
        await fewer(LAST);
        await fewer(0);
        await more(0);
        await agrees('changed several times');
        await send();
        await agrees('the first order is at the counter');
        await invoice();
        await agrees('it has its invoice');
        await more(LAST);
        await send();
        await agrees('the second order is at the counter');
        await invoice();
        await agrees('something has run out');
        await refill();
        await agrees('the shelves are full again');
      });

    test('nothing on the page changes its place', async ({ page }) => {
      await page.addInitScript(() => {
        let moved = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number })[]) moved += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
        Object.assign(window, { shifts: () => moved });
      });
      // Until the script has come, the shop is already as high as afterwards.
      await page.route(/\/open\.[^/]*\.js$/, async (route) => {
        await new Promise((done) => setTimeout(done, 700));
        await route.continue().catch(() => undefined);
      });
      const height = () => shop(page).evaluate((section) => section.getBoundingClientRect().height);
      await page.goto('/software/');
      await part(page, 'send').scrollIntoViewIfNeeded();
      const before = await height();
      await expect(shop(page)).toHaveAttribute('data-works');
      const { more, send, invoice, refill, agrees } = customer(page);
      await more(LAST);
      for (const press of [send, invoice, send, invoice, refill]) {
        await press();
        await agrees(press.name);
        expect(await height()).toBeCloseTo(before, 1);
      }
      expect(await page.evaluate(() => (window as unknown as { shifts: () => number }).shifts())).toBeLessThan(0.001);
    });
  });

test.describe('on a small phone', () => {
  test.use(use(SMALL));

  for (const language of LANGUAGES)
    test(`the phone, the counter and the storeroom are seen together in ${language}`, async ({ page }) => {
      await open(page, language);
      // Whoever comes down the page sees the button first, and nothing of the shop below it.
      await page.evaluate(() => {
        const { bottom } = document.querySelector('[data-send]')!.getBoundingClientRect();
        scrollBy({
          top: bottom - document.querySelector('.bar')!.getBoundingClientRect().top + 8,
          behavior: 'instant',
        });
      });
      const { send, invoice, agrees } = customer(page, { language });
      const expectAll = () =>
        expect
          .poll(
            () =>
              page.evaluate(() => {
                const box = (name: string) => document.querySelector(name)!.getBoundingClientRect();
                const [header, bar] = [box('body > header').bottom, box('.bar').top];
                const [phone, house] = [box('[data-shop] .phone'), box('[data-house]')];
                return Math.max(0, Math.round(header - phone.top), Math.round(house.bottom - bar));
              }),
            'so much of it is behind the bars',
          )
          .toBe(0);
      await send();
      await expectAll();
      await agrees('at the counter');
      await invoice();
      await expectAll();
      await agrees('with its invoice');
      await expectAll();
    });
});

test('whoever is faster than the dot loses nothing', async ({ page }) => {
  await open(page);
  const { more, send, invoice, refill, agrees } = customer(page, { isHasty: true });
  await more(LAST);
  await send();
  await invoice();
  await send();
  await invoice();
  await refill();
  await more(LAST);
  await send();
  await agrees('after seven presses in a second');
  await invoice();
  await agrees('and one more');
});

test('buttons that have nothing to do do nothing', async ({ page }) => {
  await open(page);
  const { fewer, send, invoice, agrees } = customer(page, { isHasty: true });
  await invoice();
  await agrees('there is no order yet');
  await fewer(LAST);
  await agrees('there is none to take away');
  await send();
  await send();
  await fewer(0);
  await agrees('the order is on its way');
});

test('with the keyboard alone, and the focus is never lost', async ({ page }) => {
  await open(page);
  const { books, agrees } = customer(page);
  const focus = async (name: string) => {
    await expect(part(page, name).last()).toBeFocused();
  };
  await agrees('in the morning');
  await ofGood(page, 'more', LAST).focus();
  await page.keyboard.press('Tab');
  await focus('send');
  await page.keyboard.press('Enter');
  const second = send(books());
  await expect.poll(() => shown(page)).toEqual(expected(second, 'en'));
  await focus('send');
  await page.keyboard.press('Tab');
  await focus('create');
  await page.keyboard.press('Space');
  await expect.poll(() => shown(page)).toEqual(expected(invoice(second), 'en'));
  await focus('create');
  await page.keyboard.press('Tab');
  await focus('refill');
  await page.keyboard.press('Enter');
  await expect.poll(() => shown(page)).toEqual(expected(refill(invoice(second)), 'en'));
  await focus('refill');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await focus('send');
});

test('the Tab key leads into the shop before it is open, and that opens it', async ({ page }) => {
  await page.setViewportSize(SMALL);
  await page.route(/\/open\.[^/]*\.js$/, async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    await route.continue().catch(() => undefined);
  });
  await page.goto('/software/');
  await shop(page).evaluate((section) => {
    const controls = [...document.querySelectorAll<HTMLElement>('main :is(a, button)')];
    const isBefore = (one: Element) => one.compareDocumentPosition(section) === Node.DOCUMENT_POSITION_FOLLOWING;
    controls.findLast((one) => one.checkVisibility() && isBefore(one))!.focus();
  });
  await page.keyboard.press('Tab');
  await expect(ofGood(page, 'fewer', 0)).toBeFocused();
  await expect(shop(page)).not.toHaveAttribute('data-works');
  await expect(shop(page)).toHaveAttribute('data-works');
  await expect(ofGood(page, 'fewer', 0)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => shown(page)).toEqual(expected(change(OPENING, 0, -1), 'en'));
});

for (const language of LANGUAGES)
  test(`a screen reader names every button and says what has happened, in ${language}`, async ({ page }) => {
    await open(page, language);
    const { goods, price, ...words } = messages(language).shop;
    const names = GOODS.map(({ name }) => goods[name]);
    const button = (name: string) => shop(page).getByRole('button', { name, exact: true });
    const says = (...texts: string[]) => expect(shop(page).getByRole('status')).toHaveText(texts.join('. '));
    /** The names of the three places are headings. */
    const [, counter, store] = await shop(page).getByRole('heading', { level: 3 }).allInnerTexts();
    for (const name of names)
      for (const label of [words.fewer(name), words.more(name)]) await expect(button(label)).toBeVisible();

    let books = change(OPENING, LAST, 1);
    await button(words.more(names[LAST])).click();
    await says(`${names[LAST]}: ${books.basket[LAST]}`, price(total(books.basket)));

    await button(`${words.send} ${price(total(books.basket))}`).click();
    books = send(books);
    const order = names.flatMap((name, i) => (books.order![i] ? `${books.order![i]} ${name}` : []));
    await says(counter, ...order, price(total(books.order!)));
    await expect(button(words.sent)).toHaveAttribute('aria-disabled', 'true');

    await button(words.create).click();
    books = invoice(books);
    const sign = { plenty: '', low: `, ${words.low}`, out: `, ${words.out}` };
    const stock = () => names.map((name, i) => `${name}: ${books.stock[i]}${sign[levelOf(books.stock[i])]}`);
    await says(`${words.invoice} ${price(total(books.paid!))}`, store, ...stock());

    await button(words.refill).click();
    books = refill(books);
    await says(store, ...stock());
  });

test.describe('with less movement', () => {
  test.use({ reducedMotion: 'reduce' });

  test('everything is there at once, and nothing moves', async ({ page }) => {
    await open(page);
    const { more, send, invoice, refill, books } = customer(page);
    await more(LAST);
    for (const press of [send, invoice, send, invoice, refill]) {
      await press();
      expect(await shown(page), press.name).toEqual(expected(books(), 'en'));
      expect(await shop(page).evaluate((section) => section.getAnimations({ subtree: true }).length)).toBe(0);
    }
  });
});

/** A picture of an order that has got its invoice, with a sentence at each of the three places. */
async function expectPicture(page: Page) {
  await expect(shop(page).getByRole('button')).toHaveCount(0);
  await expect(shop(page).locator('.picture')).toBeVisible();
  await expect(shop(page).locator('.open')).toBeHidden();
  const sentences = shop(page).locator('.tells');
  await expect(sentences).toHaveCount(3);
  for (const sentence of await sentences.all())
    expect((await sentence.boundingBox())!.height, await sentence.innerText()).toBeGreaterThan(10);
  const { basket, stock, signs, asked, invoice: sum } = expected(invoice(send(OPENING)), 'en');
  expect(await shown(page)).toMatchObject({ basket: [...OPENING.basket], stock, signs, asked, invoice: sum });
  expect(basket).toEqual(OPENING.basket);
}

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });
  for (const size of [SMALL, LAPTOP])
    test(`it is a picture with three sentences at ${size.width} x ${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/software/');
      await expectPicture(page);
    });
});

test('on paper it is a picture with three sentences', async ({ page }) => {
  await open(page);
  await page.emulateMedia({ media: 'print' });
  await expect(shop(page).getByRole('button')).toHaveCount(0);
  for (const sentence of await shop(page).locator('.tells').all())
    expect((await sentence.boundingBox())!.height).toBeGreaterThan(10);
});

test.describe('on a poor line', () => {
  test.use({ allowed: /ERR_FAILED|Failed to fetch/ });

  for (const [which, script] of [
    ['that watches for visitors', /\/Shop\.[^/]*\.js$/],
    ['of the shop', /\/open\.[^/]*\.js$/],
  ] as const)
    test(`it stays a picture when the script ${which} gets lost`, async ({ page }) => {
      await page.route(script, (route) => route.abort('failed'));
      await page.goto('/software/');
      await part(page, 'house').scrollIntoViewIfNeeded();
      await expect(shop(page)).toHaveAttribute('data-still');
      await expectPicture(page);
    });

  test('it is a picture while the script hangs, and opens when it comes after all', async ({ page }) => {
    await page.route(/\/open\.[^/]*\.js$/, async (route) => {
      await new Promise((done) => setTimeout(done, 9500));
      await route.continue().catch(() => undefined);
    });
    await page.goto('/software/');
    await part(page, 'house').scrollIntoViewIfNeeded();
    await expect(shop(page)).toHaveAttribute('data-still', '', { timeout: 9000 });
    await expectPicture(page);
    await expect(shop(page)).toHaveAttribute('data-works');
    const { send, agrees } = customer(page);
    await send();
    await agrees('at the counter');
  });
});

test('its script comes when somebody comes near, only on this page, and it is small', async ({ page }) => {
  await page.setViewportSize(SMALL);
  const loaded = new Set<string>();
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (/\.js$/.test(pathname)) loaded.add(pathname);
  });
  const visitTo = async (path: string) => {
    loaded.clear();
    await page.goto(path, { waitUntil: 'networkidle' });
    return [...loaded];
  };
  const others = await visitTo('/solar/');
  const atFirst = await visitTo('/software/');
  const isShop = (script: string) => /\/(Shop|open)\./.test(script);
  expect(others.filter(isShop)).toEqual([]);
  expect(atFirst.filter(isShop), 'far away').toHaveLength(1);
  await part(page, 'send').scrollIntoViewIfNeeded();
  await expect(shop(page)).toHaveAttribute('data-works');
  const own = [...loaded].filter((script) => !others.includes(script) && !/preload-helper/.test(script));
  expect(own.filter(isShop)).toHaveLength(2);
  expect(openWeights(site).weigh(own)).toBeLessThan(4000);
});

// layout.spec.ts looks at the page as it arrives. Here an order has been through, and something has run out.
for (const size of SIZES)
  for (const language of LANGUAGES) {
    const isQuick = (size === SIZES[0] && language === 'ar') || (size === LAPTOP && language === 'fr');
    test.describe(`after two orders at ${size.width} x ${size.height}`, () => {
      test.use(use(size));
      test(`everything can be read and pressed in ${language}`, { tag: isQuick ? [] : ['@full'] }, async ({ page }) => {
        await open(page, language);
        const { send, invoice, agrees } = customer(page, { language });
        for (const press of [send, invoice, send, invoice]) await press();
        await agrees('after two orders');
        expect(await visit(page)).toEqual([]);
      });
    });
  }
