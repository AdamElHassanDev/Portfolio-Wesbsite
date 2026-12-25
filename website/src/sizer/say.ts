// Puts a result into words: for the page, for the four examples and for the first message on WhatsApp.
import type { Language } from '../i18n/languages.ts';
import type { SizerMessages } from '../i18n/messages.ts';
import { AMPERE, PANEL, size, sunOf, type Home } from './size.ts';
import { PLACES, SNOW } from './sun.ts';
import { AMPERES, HEATER } from './use.ts';

/** What the browser needs of the texts. */
const USED = [
  ...['kinds', 'towns', 'where', 'always', 'things', 'hours', 'several', 'running', 'billed', 'pair', 'range'],
  ...['counts', 'kWh', 'kW', 'panels', 'battery', 'inverter', 'generator', 'energy'],
  ...['reasons', 'sun', 'heater', 'cooker', 'first', 'ask', 'message', 'beyond'],
] as const satisfies (keyof SizerMessages)[];
export type Words = Pick<SizerMessages, (typeof USED)[number]>;
export const wordsOf = (texts: SizerMessages) =>
  Object.fromEntries(USED.map((name) => [name, texts[name]])) as unknown as Words;

/** Puts numbers and names in the place of the letters in braces. */
export const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w)\}/g, (_, letter: string) => values[letter]);

/** Where there is no result, there is no number that somebody could take for one. */
const NOTHING = {
  ...{ panels: '–', battery: '–', inverter: '–', stored: '–', carried: '–' },
  ...{ aboutPanels: '', aboutBattery: '', aboutInverter: '', aboutGenerator: '', aboutEnergy: '' },
  ...{ aboutHeater: '', aboutCooker: '' },
};

export function report(home: Home, words: Words, language: Language, result = size(home)) {
  const sun = sunOf(home.town);
  const format = new Intl.NumberFormat(language === 'fr' ? 'fr' : 'en', { maximumFractionDigits: 1 });
  /** Behind the point there is nothing worth knowing once a number is large. */
  const number = (value: number) => format.format(value < 10 ? value : Math.round(value));
  const range = ([from, to]: readonly [number, number]) =>
    from === to ? number(from) : fill(words.range, { a: number(from), b: number(to) });
  const pair = (a: string, b: string) => fill(words.pair, { a, b });
  /** With its unit. Arabic has another form of the word from eleven on. */
  const counted = (what: keyof typeof words.counts, count: number) =>
    fill(words.counts[what][count > 10 ? 'many' : 'few'], { a: number(count) });
  /** Nobody can promise a day more or less. */
  const [helped, alone] = result.dark.map((days) => Math.round(days / 5) * 5);

  const { energy, generator, reasons, running, things } = words;
  const comma = language === 'ar' ? '، ' : ', ';
  const several = (thing: keyof typeof things) => {
    const count = Number(home[thing]);
    return count > 1 ? fill(words.several, { a: things[thing], n: number(count) }) : count ? things[thing] : '';
  };
  const when = (['byDay', 'byNight', 'heating'] as const)
    .flatMap((time) => (home[time] ? fill(running[time], { a: number(home[time]) }) : []))
    .join(comma);
  /** What runs there, and in which hours the air conditioners do. */
  const list = (hours: string) =>
    [
      several('fridges'),
      home.kind === 'shop' ? several('showcases') : '',
      several('washer'),
      several('pump'),
      several('heater'),
      several('cooker'),
      home.air && hours ? fill(running.all, { a: several('air'), h: hours }) : several('air'),
      home.bill ? fill(words.billed, { a: number(home.bill) }) : '',
    ].filter(Boolean);
  /** Names in a list, of which only the first begins with a large letter. */
  const inOneLine = (names: string[]) =>
    names.map((name, i) => (i ? name[0].toLocaleLowerCase(language) + name.slice(1) : name)).join(comma);
  const runs = inOneLine([words.always, ...list(when)]);
  const same = {
    sun: fill(words.sun, { t: words.towns[home.town], a: number(sun.dark), b: number(sun.hot), c: number(sun.year) }),
    runs,
    /** Without what every home has, and without the hours. */
    things: inOneLine(list('')),
  };
  /** What somebody has chosen, for the first message. */
  const chosen = [
    words.kinds[home.kind],
    pair(words.where, words.towns[home.town]),
    runs,
    pair(words.hours.state, number(home.state)),
  ];

  if (result.beyond) {
    const { [result.beyond]: why, send, ask, message } = words.beyond;
    const first = `${why} ${send}`;
    return { ...NOTHING, ...same, why, first, ask, short: first, message: [message, '', ...chosen].join('\n') };
  }

  const [least, most] = result.panels;
  const panels = range([least, most]);
  const battery = fill(words.kWh, { a: number(result.battery) });
  const inverter = fill(words.kW, { a: number(result.inverter) });
  const together = number(Math.round(result.power * 2) / 2);
  const sentences = (...all: (string | false)[]) => all.filter(Boolean).join(' ');
  return {
    ...same,
    panels,
    battery,
    inverter,
    /** The large numbers, which stand above their units. */
    stored: number(result.battery),
    carried: number(result.inverter),
    /** Stands beside the number of panels, because everybody asks why there are so many. */
    why: reasons[result.season],
    aboutPanels: sentences(
      least < most && fill(reasons.range, { a: counted('panels', least), b: number(most) }),
      fill(words.panels.note, {
        n: counted('panels', most),
        a: number(result.roof[0]),
        b: number(result.roof[1]),
      }),
      result.mean < least && fill(reasons.mean, { a: counted('panels', result.mean) }),
    ),
    // In full, because it stands beside the size of the battery: 10.4 is too much for one of 10.
    aboutBattery: fill(words.battery.note, { a: format.format(result.night) }),
    aboutInverter: sentences(
      fill(words.inverter.note, { a: together, b: number(Math.round(result.power / AMPERE)) }),
      // Somebody with 5 A must not think that they need a larger subscription.
      result.power / AMPERE > AMPERES[home.kind] && fill(words.inverter.supply, { c: number(AMPERES[home.kind]) }),
      result.larger && fill(words.inverter.larger, { a: together }),
    ),
    aboutGenerator: sentences(
      helped > 0 && fill(generator.needed, { a: counted('days', helped) }),
      fill(helped ? (helped < alone ? generator.note : generator.alone) : generator.never, {
        b: counted('days', alone),
      }),
      PLACES[home.town].height > SNOW && generator.snow,
    ),
    aboutEnergy: sentences(
      fill(energy.value, { a: number(result.energy.mild) }),
      home.air > 0 && fill(energy.note, { b: number(result.energy.hot), c: number(result.energy.cold) }),
    ),
    aboutHeater: home.heater
      ? fill(words.heater, { a: number(Math.round(HEATER.energy / sun.dark / PANEL.power)) })
      : '',
    aboutCooker: home.cooker ? words.cooker : '',
    first: words.first,
    ask: words.ask,
    /** The three numbers in one line. */
    short: [
      pair(words.panels.name, panels),
      pair(words.battery.name, battery),
      pair(words.inverter.name, inverter),
    ].join('. '),
    message: [
      words.message,
      '',
      ...chosen,
      '',
      pair(words.panels.name, `${panels} ${words.panels.unit}`),
      pair(words.battery.name, battery),
      pair(words.inverter.name, inverter),
    ].join('\n'),
  };
}
export type Report = ReturnType<typeof report>;
