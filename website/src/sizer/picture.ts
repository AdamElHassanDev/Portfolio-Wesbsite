// What of the drawing is there: the panels on the roof, the battery below them, and the things that run in the home.
import { BATTERY, type Home, type Size } from './size.ts';

/**
 * 'on' or '' for the first, second, third … of a part. Panels come in pairs. The ones that are needed only without any
 * state power are 'maybe'. Where there is no result, there are no panels and no battery either.
 */
export function shown(part: string, nth: number, home: Home, { panels: [least, most], battery, beyond }: Size) {
  if (beyond && (part === 'panels' || part === 'battery')) return '';
  const isShop = home.kind === 'shop';
  if (part === 'panels') return nth * 2 <= least ? 'on' : nth * 2 <= most ? 'maybe' : '';
  const count = {
    battery: battery / BATTERY,
    showcases: isShop ? home.showcases : 0,
    // The table with its chairs. A shop has its glass doors there.
    rest: isShop ? 0 : 1,
  }[part];
  return nth <= (count ?? Number(home[part as keyof Home])) ? 'on' : '';
}
