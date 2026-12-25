// What happens in the small shop to try: how an order, its invoice and the shelves belong together. No page.
import { GOODS } from '../../content/shop.ts';

/** One number for each of the goods, in their order. */
export type Amounts = readonly number[];

export interface Shop {
  /** Pieces on the shelves. */
  stock: Amounts;
  /** What the customer has chosen on the phone. */
  basket: Amounts;
  /** Has arrived at the counter and waits for its invoice. */
  order?: Amounts;
  /** The last order that got one. */
  paid?: Amounts;
}

/** In the morning. An order is prepared, so the first press already shows everything. */
export const OPENING: Shop = {
  stock: GOODS.map(({ shelf }) => shelf),
  basket: GOODS.map(({ first }) => first),
};

/** From so many pieces on, the shelf asks for more. */
const LOW = 2;

export type Level = 'plenty' | 'low' | 'out';
export const levelOf = (left: number): Level => (left > LOW ? 'plenty' : left ? 'low' : 'out');

/** In dollars. */
export const total = (amounts: Amounts) => amounts.reduce((sum, count, i) => sum + count * GOODS[i].price, 0);

/** Whether the customer can ask for one more, or for one less. Nobody gets what is not there. */
export function canChange({ stock, basket, order }: Shop, good: number, by: 1 | -1) {
  const count = basket[good] + by;
  return !order && count >= 0 && count <= stock[good];
}

export const change = (shop: Shop, good: number, by: 1 | -1): Shop =>
  canChange(shop, good, by)
    ? { ...shop, basket: shop.basket.map((count, i) => (i === good ? count + by : count)) }
    : shop;

export const canSend = ({ basket, order }: Shop) => !order && total(basket) > 0;

export const send = (shop: Shop): Shop => (canSend(shop) ? { ...shop, order: shop.basket, paid: undefined } : shop);

/** The goods leave the shelves. The customer can ask for the same again, as far as there is enough. */
export function invoice(shop: Shop): Shop {
  const { stock, basket, order } = shop;
  if (!order) return shop;
  const left = stock.map((count, i) => count - order[i]);
  return { stock: left, basket: basket.map((count, i) => Math.min(count, left[i])), paid: order };
}

export const isFull = ({ stock }: Shop) => stock.every((count, i) => count === OPENING.stock[i]);

export const refill = (shop: Shop): Shop => (isFull(shop) ? shop : { ...shop, stock: OPENING.stock });
