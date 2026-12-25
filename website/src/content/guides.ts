// The guides: pages that answer one question each, in the order in which they are listed. Their texts stand in
// guides/<language>/<name>.md, and the name is also the address: /guides/wifi-stone-house/. A new guide needs its three
// files and a line in this list.
import type { Service } from './business.ts';

interface Entry {
  /** The page of this service leads to it. */
  service: Service;
  /** Where a reader may want to go on, best first. Without this its neighbours in the list are offered. */
  related?: readonly string[];
}

export const GUIDES = {
  'how-many-solar-panels': { service: 'solar' },
  'solar-or-generator': { service: 'solar' },
  'hybrid-inverter': { service: 'solar' },
  'lithium-or-lead-acid': { service: 'solar' },
  'choose-solar-installer': { service: 'solar' },
  'solar-roof-rules-lebanon': { service: 'solar' },
  'sun-snow-salt-north-lebanon': { service: 'solar' },
  'how-many-amps': { service: 'electrical' },
  'breaker-keeps-tripping': { service: 'electrical' },
  'water-pump-three-phase-solar': { service: 'electrical' },
  'wifi-stone-house': { service: 'networks' },
  'shop-software-lebanon': { service: 'software' },
} satisfies Record<string, Entry>;

export type Guide = keyof typeof GUIDES;

const entries = (Object.entries(GUIDES) as [Guide, Entry][]).map(([name, entry]) => ({ name, ...entry }));

/** The guides about a service, or all of them. */
export const guidesOf = (service?: Service) =>
  entries.filter((entry) => !service || entry.service === service).map(({ name }) => name);

/** The address of a guide without its language, as in path(). */
export const guidePage = (guide: Guide) => `guides/${guide}` as const;

/** The guide that stands on a page, if there is one. */
export const guideOn = (page: string) => guidesOf().find((name) => guidePage(name) === page);

/** What the end of a guide offers, at most this many. */
const OFFERED = 3;

/** First the chosen ones, then those about the same service that come after this one, then all others. */
export function relatedTo(guide: Guide, list = entries): Guide[] {
  const at = list.findIndex(({ name }) => name === guide);
  const { service, related = [] } = list[at];
  const after = [...list.slice(at + 1), ...list.slice(0, at)];
  const chosen = related.flatMap((name) => after.filter((entry) => entry.name === name));
  const near = after.filter((entry) => entry.service === service);
  return [...new Set([...chosen, ...near, ...after].map(({ name }) => name))].slice(0, OFFERED);
}
