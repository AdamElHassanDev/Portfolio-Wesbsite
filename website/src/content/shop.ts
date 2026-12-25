// The goods of the small shop to try on the page about software. An example: the shop does not exist.

/** In dollars: its price. In pieces: how many stand on the shelf, and how many the first order asks for. */
export const GOODS = [
  { name: 'coffee', price: 4, shelf: 4, first: 2 },
  { name: 'oil', price: 9, shelf: 5, first: 1 },
  { name: 'rice', price: 7, shelf: 4, first: 0 },
] as const;

export type Good = (typeof GOODS)[number]['name'];
