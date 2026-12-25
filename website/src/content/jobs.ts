// Our work: photos and films of real jobs, in the order in which they are shown. It begins with a film, and the evening
// comes last. Neighbours show different things, also on the pages of the services, and they fill the window together:
// two or three upright ones stand side by side on a laptop, and two wide ones lie above each other on a phone. After a
// change "pnpm test" tells whether they still do.
//
// A new photo: put the file into ../Solar and add an entry here. Then run "node tools/jobs.ts" and write its words
// under jobs.items in src/i18n/en.ts, ar.ts and fr.ts.
import { LANGUAGES, messages, type Language } from '../i18n/index.ts';
import type { Service } from './business.ts';
import { FILMS, type FilmName } from './films.ts';

export interface JobPhoto {
  /** Every page that shows it. The home page shows all. */
  services: Service[];
  /** The name of the original in ../Solar. */
  photo: string;
  /**
   * What the picture shows of the original, in shares of its width and height: from the left, from the top, to the right,
   * to the bottom. Without this it shows everything.
   */
  frame?: [left: number, top: number, right: number, bottom: number];
  /**
   * Where a photo that is larger than its place shows the work best. There it begins to pass by. Without this it begins
   * at the top, on the side where the reading begins.
   */
  begins?: 'bottom right';
}

export interface JobFilm {
  services: Service[];
  /** Its name in films.ts, or one for every language. The page leaves it out until tools/films.ts has made it. */
  film: FilmName | Record<Language, FilmName>;
  /** There are words to read in it: see scripts/work/compose.ts. */
  hasWords?: true;
}

export const JOBS = {
  house: {
    services: ['solar'],
    film: 'house',
  },
  terminals: {
    services: ['electrical', 'solar'],
    photo: '20261031_131636.jpg',
    frame: [0.085, 0.01, 0.985, 0.87],
    begins: 'bottom right',
  },
  hallway: {
    services: ['solar', 'electrical'],
    photo: '20260911_205913.jpg',
    frame: [0.05, 0.02, 0.692, 0.8],
  },
  roof: {
    services: ['solar'],
    photo: 'dji_fly_20261224_132354_773_1798111454914_photo_optimized.jpg',
    frame: [0, 0, 0.895, 0.775],
  },
  // Only on the home page. Alone in the window of a laptop three quarters of it would be cut off.
  office: {
    services: [],
    film: { en: 'office', ar: 'office-ar', fr: 'office-fr' },
    hasWords: true,
  },
  building: {
    services: ['solar'],
    photo: 'dji_fly_20261224_131652_766_1798111243732_photo_optimized.jpg',
    frame: [0.1, 0.13, 0.655, 0.765],
    begins: 'bottom right',
  },
  cupboard: {
    services: ['electrical'],
    film: 'cupboard',
  },
  battery: {
    services: ['solar', 'electrical'],
    film: 'battery',
  },
  flight: {
    services: ['solar'],
    film: 'roof',
  },
  corner: {
    services: ['solar'],
    photo: '20260405_151725.jpg',
    frame: [0, 0, 1, 0.915],
  },
  sunset: {
    services: ['solar'],
    film: 'sunset',
  },
} satisfies Record<string, JobPhoto | JobFilm>;

export type Job = keyof typeof JOBS;

export const photoOf = (job: Job) => {
  const item: JobPhoto | JobFilm = JOBS[job];
  return 'photo' in item ? item : undefined;
};

/** The film on the pages in this language. */
export const filmOf = (job: Job, language: Language = 'en') => {
  const item: JobPhoto | JobFilm = JOBS[job];
  if (!('film' in item)) return undefined;
  return typeof item.film === 'string' ? item.film : item.film[language];
};

export const hasWords = (job: Job) => {
  const item: JobPhoto | JobFilm = JOBS[job];
  return 'film' in item ? item.hasWords : undefined;
};

/** The jobs on a page, in their order. The home page asks without a service. */
export const jobsOf = (service?: Service) =>
  (Object.keys(JOBS) as Job[]).filter((job) => {
    const { services }: JobPhoto | JobFilm = JOBS[job];
    const isMade = LANGUAGES.every((language) => {
      const film = filmOf(job, language);
      return !film || Object.keys(FILMS[film]).length > 0;
    });
    return isMade && (!service || services.includes(service));
  });

/** What is written beside a photo or a film, and what is read aloud to people who do not see it. */
export function jobText(language: Language, job: Job) {
  const text = messages(language).jobs.items[job];
  if (!text?.caption || !text.detail || !text.alt)
    throw new Error(
      `"${job}" in "Our work" needs a caption, a detail and an alt under jobs.items in src/i18n/${language}.ts`,
    );
  if (filmOf(job) && !text.still) throw new Error(`The film "${job}" needs a "still" in src/i18n/${language}.ts, too`);
  return text;
}
