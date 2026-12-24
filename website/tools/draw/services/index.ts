import type { Service } from '../../../src/content/business.ts';
import { electrical } from './electrical.ts';
import { networks } from './networks.ts';
import type { Plate } from './plate.ts';
import { software } from './software.ts';
import { solar } from './solar.ts';

/** One drawing for each service. */
export const PLATES: Record<Service, () => Plate> = { solar, electrical, networks, software };
