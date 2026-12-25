import type { Service } from '../content/business.ts';
import type { Place } from '../content/places.ts';
import type { Good } from '../content/shop.ts';
import type { Region, Town } from '../sizer/sun.ts';
import type { Kind } from '../sizer/use.ts';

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

export interface SizerMessages {
  /** The first question, and its answers. The amperes are those of the generator subscription. */
  what: string;
  kinds: Record<Kind, string>;
  where: string;
  regions: Record<Region, string>;
  towns: Record<Town, string>;
  /** Opens the list of what runs in the home. */
  uses: string;
  change: string;
  /** What every home has. */
  always: string;
  things: Record<'fridges' | 'showcases' | 'washer' | 'pump' | 'heater' | 'cooker' | 'air', string>;
  hours: Record<'byDay' | 'byNight' | 'heating' | 'state', string>;
  bill: string;
  /** The buttons beside a number, for a screen reader. */
  less: string;
  more: string;
  /** In a list: {n} of a thing, and the hours {h} of the air conditioners. */
  several: string;
  running: Record<'all' | 'byDay' | 'byNight' | 'heating', string>;
  billed: string;
  /** A name and its value, in a list. */
  pair: string;
  range: string;
  /** A number with its unit. `few` is for up to ten, which Arabic counts in another way. */
  counts: Record<'panels' | 'days', Record<'few' | 'many', string>>;
  kWh: string;
  kW: string;
  /** The three large numbers, what stands below them, and what they mean. The roof is that of {n} panels. */
  panels: Record<'name' | 'unit' | 'note', string>;
  battery: Record<'name' | 'unit' | 'note', string>;
  /**
   * `supply` is for homes where more runs at once than the {c} amperes of the subscription, and `larger` for those with
   * many panels where little runs at once.
   */
  inverter: Record<'name' | 'unit' | 'note' | 'supply' | 'larger', string>;
  /** `alone` is for homes without state power, `snow` for the mountains. */
  generator: Record<'name' | 'needed' | 'note' | 'alone' | 'never' | 'snow', string>;
  energy: { name: string; value: string; note: string };
  /** Why it is so many panels. */
  reasons: { dark: string; hot: string; range: string; mean: string };
  /** What the sun gives in the town {t}: in the dark months, in the hot ones, and on the average. */
  sun: string;
  /** An honest word about what needs most. */
  heater: string;
  cooker: string;
  first: string;
  ask: string;
  message: string;
  /** Instead of a result, for more than a home or a small shop has and for less than a home uses. */
  beyond: Record<'more' | 'less' | 'send' | 'ask' | 'message', string>;
  examples: {
    title: string;
    note: string;
    home: string;
    runs: string;
    roof: Record<'name' | 'unit' | 'value', string>;
  };
  /** What all of it is based on. The words in [brackets] lead to the source. */
  basis: {
    title: string;
    sun: string;
    mountains: string;
    losses: string;
    small: string;
    things: string;
    air: string;
    battery: string;
    inverter: string;
    panels: string;
  };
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
    /** Name of the opening. */
    start: string;
  };
  /** The first message on WhatsApp when no service was chosen. */
  message: string;
  open: { title: string; text: string; scroll: string; swipe: string; picture: string };
  /** Stands above the three needs of a service. */
  needs: string;
  services: Record<Service, ServiceMessages>;
  naming: { label: string; clear: string };
  /** The small shop to try on the page about software. */
  shop: {
    /** Stands below the title as long as there is something to press. */
    text: string;
    goods: Record<Good, string>;
    price: (dollars: number) => string;
    /** The signs + and - beside the goods, for a screen reader. */
    more: (good: string) => string;
    fewer: (good: string) => string;
    /** The button on the phone, and what stands there until the invoice is made. */
    send: string;
    sent: string;
    /** The button at the counter, and the word on the paper. */
    create: string;
    invoice: string;
    /** The button in the storeroom, and the signs on its shelves. */
    refill: string;
    low: string;
    out: string;
  };
  /** `name` is the word after "Next". `phone` and `email` stand only in llms.txt. */
  contact: { name: string; title: string; text: string[]; photo: string; phone: string; email: string };
  jobs: {
    title: string;
    /** The button that asks about a single work. `on` is only read aloud: the sign of WhatsApp stands beside it. */
    ask: string;
    on: string;
    /** Its first message. */
    message: (caption: string) => string;
    /**
     * One for every name in content/jobs.ts, which tests/unit/jobs.test.ts makes sure of. The caption names the work in
     * two to five words, and `detail` says in one short line what was installed. `alt` describes the whole photo or film
     * to somebody who does not see it, and `still` the picture that stands there without the film.
     */
    items: Partial<Record<string, { caption: string; detail: string; alt: string; still?: string }>>;
  };
  /** Pages that answer one question each. Their texts stand in src/content/guides. */
  guides: {
    /** The word in the footer, and the heading of the page that lists them. */
    name: string;
    title: string;
    /** On the page itself, where there is more room than in a search result. */
    heading: string;
    description: string;
    /** Names the way above a question, which leads back, for a screen reader. */
    way: string;
    home: string;
    /** Stands before the short answer. */
    short: string;
    sources: string;
    /** Read aloud with the small number that leads to a source. */
    source: (number: string) => string;
    reviewed: (date: string) => string;
    /** Above the other guides at the end of one. */
    more: string;
    /** Above the guides on the page of a service. */
    know: string;
    /** At the end of a guide, with the first message that it starts. */
    question: string;
    ask: string;
    message: (heading: string) => string;
  };
  /** The districts of the North. Each has a page of its own, whose text stands in src/content/places. */
  places: {
    names: Record<Place, string>;
    /** Above the districts nearby, at the end of such a page. */
    others: string;
    /** The last one in every such line. It leads to the page about the whole area. */
    all: string;
    /** The first message on WhatsApp from there. */
    message: (name: string) => string;
  };
  footer: { area: string; privacy: string; rights: (year: number) => string };
  missing: { title: string; text: string; home: string };
  /** Only in llms.txt. `never` names what we do not offer, so that no assistant promises it. It stands on no page. */
  assistants: { abroad: string; languages: string; never: string };
  /** The calculator in the guide about panels and batteries. It fills the letters in braces with its numbers. */
  sizer: SizerMessages;
}
