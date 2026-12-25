import type { Service } from '../../../src/content/business.ts';
import { electrical } from './electrical.ts';
import { networks } from './networks.ts';
import type { Plate } from './plate.ts';
import { solar } from './solar.ts';

/** The drawings that explain a service. Software explains itself: see components/Shop.astro. */
export const PLATES: Record<Exclude<Service, 'software'>, () => Plate> = { solar, electrical, networks };
