import type { Service } from '../content/business.ts';

export type Theme = 'system' | 'light' | 'dark';

export interface ServiceMessages {
  /** Short name, as in the navigation. */
  name: string;
  /** What we do, in one sentence. */
  sentence: string;
  /** What people need, each named in a few words, without a full stop. They stand under the line "We can help with". */
  needs: [string, string, string];
  /** The button that opens WhatsApp, with the word WhatsApp in it, and the message it starts with. */
  ask: string;
  message: string;
  /** The link to the page about this service. */
  more: string;
  /** Describes the picture of the chapter to somebody who cannot see it. */
  picture: string;
}

/**
 * Everything written on the home page and around every page. Each language fills in all of it:
 * a missing or an extra line stops the build. Longer pages live in src/content.
 */
export interface Messages {
  meta: { title: string; description: string };
  skip: string;
  header: { home: string; services: string; theme: string; themes: Record<Theme, string>; language: string };
  actions: {
    whatsapp: string;
    call: string;
    /** Goes from a service to its photos. */
    photos: string;
    /** Goes to the next chapter. */
    next: (name: string) => string;
  };
  /** The control of the moving scene. */
  player: {
    /** What it is, for a screen reader. */
    label: string;
    /** The word that is seen, and the whole name. */
    back: string;
    backTo: (name: string) => string;
    /** Stops and starts everything that moves by itself. */
    pause: string;
    play: string;
    /** Stands in the opening, where nothing lies behind. On a phone it has room for two or three short lines. */
    hint: { mouse: string; touch: string };
    /** Name of the opening. */
    start: string;
  };
  /** The first message on WhatsApp when no service was chosen. */
  message: string;
  open: { title: string; text: string; scroll: string; swipe: string; picture: string };
  /** Stands above the three needs of a service. */
  needs: string;
  services: Record<Service, ServiceMessages>;
  films: {
    play: string;
    pause: string;
    /** Starts a film that has reached its end. */
    again: string;
    failed: string;
  };
  naming: { label: string; clear: string };
  /** `name` is the word after "Next". `phone` and `email` stand only in llms.txt. */
  contact: { name: string; title: string; text: string[]; photo: string; phone: string; email: string };
  jobs: {
    title: string;
    /** The word between the numbers of "3 of 8". */
    of: string;
    previous: string;
    next: string;
    /** Leaves the large view of a photo. */
    close: string;
    /**
     * One for every name in content/jobs.ts, which tests/unit/jobs.test.ts makes sure of. The caption names the work in
     * two to five words, and `detail` says in one short line what was installed. `alt` describes the whole photo or film
     * to somebody who does not see it, and `still` the picture that stands there without the film.
     */
    items: Partial<Record<string, { caption: string; detail: string; alt: string; still?: string }>>;
  };
  footer: { privacy: string; rights: (year: number) => string };
  missing: { title: string; text: string; home: string };
}
