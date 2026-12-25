// The guides: pages that answer one question each, in the order in which they are listed. Their texts stand in
// guides/<language>/<name>.md, and the name is also the address: /guides/wifi-stone-house/. A new guide needs its three
// files and a line in this list.
import type { Service } from './business.ts';

interface Entry {
  /** The page of this service leads to it. */
  service: Service;
  /** Where a reader may want to go on, best first. Without this its neighbours in the list are offered. */
  related?: readonly string[];
  /** It names the prices of other companies. */
  othersPrices?: true;
}

export const GUIDES = {
  'how-many-solar-panels': {
    service: 'solar',
    related: ['solar-cost-lebanon', 'air-conditioner-on-solar', 'inverter-price-lebanon'],
  },
  'solar-cost-lebanon': {
    service: 'solar',
    related: ['solar-panel-price-lebanon', 'inverter-price-lebanon', 'lithium-battery-price-lebanon'],
    othersPrices: true,
  },
  'solar-or-generator': {
    service: 'solar',
    related: ['how-many-solar-panels', 'electricity-bill-lebanon', 'solar-cost-lebanon'],
  },
  'air-conditioner-on-solar': {
    service: 'solar',
    related: ['how-many-solar-panels', 'lithium-battery-price-lebanon', 'how-many-amps'],
  },
  'solar-for-business-lebanon': {
    service: 'solar',
    related: ['water-pump-three-phase-solar', 'solar-cost-lebanon', 'three-phase-electricity-lebanon'],
    othersPrices: true,
  },
  'solar-panel-price-lebanon': {
    service: 'solar',
    related: ['solar-cost-lebanon', 'how-many-solar-panels', 'choose-solar-installer'],
    othersPrices: true,
  },
  'hybrid-inverter': {
    service: 'solar',
    related: ['inverter-price-lebanon', 'inverter-not-working', 'lithium-or-lead-acid'],
  },
  'inverter-price-lebanon': {
    service: 'solar',
    related: ['how-many-solar-panels', 'hybrid-inverter', 'lithium-battery-price-lebanon'],
    othersPrices: true,
  },
  'lithium-or-lead-acid': {
    service: 'solar',
    related: ['lithium-battery-price-lebanon', 'hybrid-inverter', 'air-conditioner-on-solar'],
  },
  'lithium-battery-price-lebanon': {
    service: 'solar',
    related: ['how-many-solar-panels', 'lithium-or-lead-acid', 'choose-solar-installer'],
    othersPrices: true,
  },
  'choose-solar-installer': {
    service: 'solar',
    related: ['solar-cost-lebanon', 'solar-panel-price-lebanon', 'solar-roof-rules-lebanon'],
  },
  'solar-roof-rules-lebanon': {
    service: 'solar',
    related: ['choose-solar-installer', 'net-metering-lebanon', 'sun-snow-salt-north-lebanon'],
  },
  'net-metering-lebanon': {
    service: 'solar',
    related: ['solar-or-generator', 'how-many-solar-panels', 'electricity-bill-lebanon'],
  },
  'sun-snow-salt-north-lebanon': {
    service: 'solar',
    related: ['how-many-solar-panels', 'solar-roof-rules-lebanon', 'choose-solar-installer'],
  },
  'inverter-not-working': {
    service: 'solar',
    related: ['breaker-keeps-tripping', 'hybrid-inverter', 'inverter-price-lebanon'],
  },
  'how-many-amps': {
    service: 'electrical',
    related: ['electricity-bill-lebanon', 'three-phase-electricity-lebanon', 'breaker-keeps-tripping'],
  },
  'electricity-bill-lebanon': {
    service: 'electrical',
    related: ['solar-or-generator', 'how-many-amps', 'net-metering-lebanon'],
  },
  'breaker-keeps-tripping': {
    service: 'electrical',
    related: ['how-many-amps', 'earthing-voltage-protection', 'inverter-not-working'],
  },
  'earthing-voltage-protection': {
    service: 'electrical',
    related: ['breaker-keeps-tripping', 'electrical-wiring-cost-lebanon', 'hybrid-inverter'],
  },
  'electrical-wiring-cost-lebanon': {
    service: 'electrical',
    related: ['earthing-voltage-protection', 'how-many-amps', 'three-phase-electricity-lebanon'],
    othersPrices: true,
  },
  'three-phase-electricity-lebanon': {
    service: 'electrical',
    related: ['how-many-amps', 'water-pump-three-phase-solar', 'electric-car-charging-lebanon'],
  },
  'water-pump-three-phase-solar': {
    service: 'electrical',
    related: ['three-phase-electricity-lebanon', 'solar-for-business-lebanon', 'how-many-solar-panels'],
  },
  'electric-car-charging-lebanon': {
    service: 'electrical',
    related: ['how-many-amps', 'earthing-voltage-protection', 'solar-or-generator'],
    othersPrices: true,
  },
  'wifi-stone-house': {
    service: 'networks',
    related: ['best-wifi-router-lebanon', 'fiber-internet-lebanon', 'hybrid-inverter'],
  },
  'best-wifi-router-lebanon': {
    service: 'networks',
    related: ['wifi-stone-house', 'fiber-internet-lebanon', 'starlink-lebanon'],
    othersPrices: true,
  },
  'fiber-internet-lebanon': {
    service: 'networks',
    related: ['best-wifi-router-lebanon', 'starlink-lebanon', 'wifi-stone-house'],
    othersPrices: true,
  },
  'starlink-lebanon': {
    service: 'networks',
    related: ['fiber-internet-lebanon', 'wifi-stone-house', 'best-wifi-router-lebanon'],
    othersPrices: true,
  },
  'shop-software-lebanon': {
    service: 'software',
    related: ['online-shop-lebanon', 'custom-software-cost-lebanon', 'website-cost-lebanon'],
  },
  'custom-software-cost-lebanon': {
    service: 'software',
    related: ['shop-software-lebanon', 'website-cost-lebanon', 'online-shop-lebanon'],
    othersPrices: true,
  },
  'website-cost-lebanon': {
    service: 'software',
    related: ['online-shop-lebanon', 'custom-software-cost-lebanon', 'shop-software-lebanon'],
    othersPrices: true,
  },
  'online-shop-lebanon': {
    service: 'software',
    related: ['website-cost-lebanon', 'shop-software-lebanon', 'custom-software-cost-lebanon'],
    othersPrices: true,
  },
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

/**
 * The service that a guide leads to in the structured data. It is none where the guide names the prices of other
 * companies: beside our own service a program could take them for ours.
 */
export function subjectOf(guide: Guide): Service | undefined {
  const { service, othersPrices } = entries.find(({ name }) => name === guide)!;
  return othersPrices ? undefined : service;
}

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
