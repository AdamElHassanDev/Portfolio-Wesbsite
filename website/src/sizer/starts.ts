// Four usual homes. The calculator begins with one of them, and the page shows all four as worked examples.
import type { Home } from './size.ts';
import type { Kind } from './use.ts';

export const KINDS: readonly Kind[] = ['flat', 'house', 'large', 'shop'];

/** Where the examples stand, and how much state power they have. */
export const PLACE = { town: 'tripoli', state: 4 } as const satisfies Partial<Home>;

const nothing = {
  fridges: 0,
  showcases: 0,
  washer: false,
  pump: false,
  heater: false,
  cooker: false,
  air: 0,
  byDay: 4,
  byNight: 6,
  heating: 4,
  bill: 0,
};

/** What usually runs there. In 2025 more than half of the homes in Lebanon had a freezer beside the fridge. */
export const STARTS: Record<Kind, Omit<Home, 'town' | 'state' | 'kind'>> = {
  flat: { ...nothing, fridges: 1, washer: true },
  house: { ...nothing, fridges: 2, washer: true, pump: true, air: 1 },
  large: { ...nothing, fridges: 2, washer: true, pump: true, cooker: true, air: 3 },
  shop: { ...nothing, fridges: 1, showcases: 3, air: 1, byDay: 8, byNight: 0, heating: 0 },
};

export const example = (kind: Kind): Home => ({ kind, ...PLACE, ...STARTS[kind] });
