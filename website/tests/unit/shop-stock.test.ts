// The small shop to try: an order, its invoice and the shelves always fit together, whatever the shop sells.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOODS } from '../../src/content/shop.ts';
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
  type Amounts,
  type Shop,
} from '../../src/scripts/shop/stock.ts';

const sell = (shop: Shop) => invoice(send(shop));
const minus = (stock: Amounts, order: Amounts) => stock.map((count, i) => count - order[i]);
const pieces = (amounts: Amounts) => amounts.reduce((sum, count) => sum + count, 0);
const levels = ({ stock }: Shop) => stock.map(levelOf);

test('the first order is prepared, and after it something runs low', () => {
  assert.ok(canSend(OPENING));
  const once = levels(sell(OPENING));
  assert.ok(once.includes('low'));
  assert.ok(once.includes('plenty'));
  assert.ok(!once.includes('out'));
  assert.ok(levels(sell(sell(OPENING))).includes('out'), 'the same again, and something is sold out');
});

test('an amount of money is the sum of all prices', () => {
  assert.equal(total(GOODS.map(() => 0)), 0);
  for (const [good, { price }] of GOODS.entries())
    assert.equal(total(GOODS.map((_, i) => (i === good ? 3 : 0))), 3 * price);
  assert.equal(
    total(GOODS.map(() => 1)),
    GOODS.reduce((sum, { price }) => sum + price, 0),
  );
});

test('an order arrives at the counter as it was sent, and the shelves wait for the invoice', () => {
  const chosen = change(OPENING, GOODS.length - 1, 1);
  assert.equal(pieces(chosen.basket), pieces(OPENING.basket) + 1);
  const sent = send(chosen);
  assert.deepEqual(sent.order, chosen.basket);
  assert.deepEqual(sent.stock, OPENING.stock);
});

test('an order that is on its way cannot be changed or sent again', () => {
  const sent = send(OPENING);
  for (const good of GOODS.keys())
    for (const by of [1, -1] as const) {
      assert.ok(!canChange(sent, good, by));
      assert.equal(change(sent, good, by), sent);
    }
  assert.equal(send(sent), sent);
});

test('the invoice takes the goods from the shelves, once', () => {
  const sold = sell(OPENING);
  assert.deepEqual(sold.paid, OPENING.basket);
  assert.deepEqual(sold.stock, minus(OPENING.stock, OPENING.basket));
  assert.equal(sold.order, undefined);
  assert.equal(invoice(sold), sold);
  assert.equal(invoice(OPENING), OPENING);
});

test('a second order starts with the same goods, and the last invoice is put away', () => {
  const first = sell(OPENING);
  const second = send(first);
  assert.deepEqual(second.order, OPENING.basket);
  assert.equal(second.paid, undefined);
  assert.deepEqual(invoice(second).stock, minus(first.stock, OPENING.basket));
});

test('what has run out leaves the basket, and nobody can ask for it', () => {
  const later = sell(sell(OPENING));
  const good = later.stock.indexOf(0);
  assert.equal(later.basket[good], 0);
  assert.ok(!canChange(later, good, 1));
  assert.ok(canSend(later), 'the rest can still be ordered');
});

test('nobody gets more than there is, or less than nothing', () => {
  for (const [good, { shelf }] of GOODS.entries()) {
    let shop = OPENING;
    for (let i = 0; i < shelf + 3; i++) shop = change(shop, good, 1);
    assert.equal(shop.basket[good], shelf);
    for (let i = 0; i < shelf + 3; i++) shop = change(shop, good, -1);
    assert.equal(shop.basket[good], 0);
  }
});

test('nobody sends an empty order', () => {
  const nothing: Shop = { ...OPENING, basket: GOODS.map(() => 0) };
  assert.ok(!canSend(nothing));
  assert.equal(send(nothing), nothing);
});

test('refilled shelves are as full as in the morning, and the customer goes on choosing', () => {
  const sold = sell(OPENING);
  assert.ok(isFull(OPENING));
  assert.ok(!isFull(sold));
  const full = refill(sold);
  assert.ok(isFull(full));
  assert.deepEqual(full.basket, sold.basket);
  assert.equal(refill(full), full);
});

test('an order that waits stays the same while the shelves are refilled', () => {
  const waiting = send(sell(OPENING));
  assert.deepEqual(sell(refill(waiting)).stock, minus(OPENING.stock, OPENING.basket));
});

test('on a long day no piece appears or gets lost', () => {
  // The same presses in every run, in an order that nobody would think of.
  let seed = 7;
  const next = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
  let shop = OPENING;
  let [sold, brought] = [0, 0];
  for (let press = 0; press < 5000; press++) {
    const before = shop;
    const what = next(8);
    if (what < 5) shop = change(shop, next(GOODS.length), next(2) ? 1 : -1);
    else if (what === 5) shop = send(shop);
    else if (what === 6) shop = invoice(shop);
    else if (!next(6)) shop = refill(shop);
    if (what === 6 && before.order) sold += pieces(before.order);
    if (what === 7) brought += pieces(shop.stock) - pieces(before.stock);
    assert.equal(pieces(shop.stock), pieces(OPENING.stock) - sold + brought);
    for (const [good, left] of shop.stock.entries()) {
      assert.ok(left >= 0 && left <= GOODS[good].shelf);
      assert.ok(shop.basket[good] >= 0 && shop.basket[good] <= left);
    }
  }
  assert.ok(sold > 100, 'the shop had customers');
});
