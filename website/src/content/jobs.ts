// Our work: photos of real jobs, in the order of the page.
//
// A new photo: put the file into ../Solar and add an entry here. Then run "node tools/jobs.ts" and write its words
// under jobs.items in src/i18n/en.ts, ar.ts and fr.ts.
import { messages, type Language } from '../i18n/index.ts';
import type { Service } from './business.ts';

export interface Photo {
  /** Every page that shows it. The home page shows all. */
  services: Service[];
  /** The name of the original in ../Solar. */
  file: string;
  /**
   * What the picture shows of the original, in shares of its width and height: from the left, from the top, to the right,
   * to the bottom. Without this it shows everything.
   */
  frame?: [left: number, top: number, right: number, bottom: number];
  /**
   * What phones show of a photo that is wider than high: from the left, from the top and how wide. It is always 4 wide
   * and 5 high. Without this they show the middle of the picture.
   */
  upright?: [left: number, top: number, width: number];
}

export const JOBS = {
  roof: {
    services: ['solar'],
    file: 'dji_fly_20261224_132354_773_1798111454914_photo_optimized.jpg',
    frame: [0, 0, 0.895, 0.775],
    upright: [0.15, 0, 0.35],
  },
  hallway: {
    services: ['solar', 'electrical'],
    file: '20260911_205913.jpg',
    frame: [0.05, 0.02, 0.692, 0.8],
  },
  building: {
    services: ['solar'],
    file: 'dji_fly_20261224_131652_766_1798111243732_photo_optimized.jpg',
    frame: [0.1, 0.13, 0.655, 0.765],
    upright: [0.345, 0.165, 0.27],
  },
  terminals: {
    services: ['electrical', 'solar'],
    file: '20261031_131636.jpg',
    frame: [0.085, 0.01, 0.985, 0.87],
  },
  corner: {
    services: ['solar'],
    file: '20260405_151725.jpg',
    frame: [0, 0, 1, 0.915],
    upright: [0.185, 0, 0.6],
  },
  garage: {
    services: ['solar', 'electrical'],
    file: '20260902_155439.jpg',
    frame: [0.115, 0.03, 0.88, 0.965],
  },
  // The original has a dome and a minaret at the top right. Both frames leave them out.
  house: {
    services: ['solar'],
    file: 'dji_fly_20261224_131734_768_1798111236924_photo_optimized.jpg',
    frame: [0.08, 0.13, 0.86, 1],
    upright: [0.232, 0, 0.45],
  },
  basement: {
    services: ['solar'],
    file: '20260405_115559.jpg',
    frame: [0.17, 0.06, 0.775, 0.825],
  },
} satisfies Record<string, Photo>;

export type Job = keyof typeof JOBS;

/** The jobs on a page, in their order. The home page asks without a service. */
export const jobsOf = (service?: Service) =>
  (Object.keys(JOBS) as Job[]).filter((job) => {
    const { services }: Photo = JOBS[job];
    return !service || services.includes(service);
  });

/** What is written under a photo, and what is read aloud to people who do not see it. */
export function jobText(language: Language, job: Job) {
  const text = messages(language).jobs.items[job];
  if (!text?.caption || !text.alt)
    throw new Error(`The photo "${job}" needs a caption and an alt under jobs.items in src/i18n/${language}.ts`);
  return text;
}
