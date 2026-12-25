// How large the solar system of a home has to be. A first estimate, made the way an installer makes it: the sun of the
// darkest months, the hardest night, and everything that runs together.
import { PLACES, type Town } from './sun.ts';
import { AIR, AMPERES, COOKER, FRIDGE, HEATER, INVERTER, PUMP, SHOWCASE, SMALL, WASHER } from './use.ts';
import type { Kind, Use } from './use.ts';

export interface Home {
  kind: Kind;
  town: Town;
  /** Hours of state power on a usual day. */
  state: number;
  fridges: number;
  showcases: number;
  washer: boolean;
  pump: boolean;
  heater: boolean;
  cooker: boolean;
  /** Air conditioners, and the hours that each of them runs: on a hot day, in a hot night, and on a cold day to heat. */
  air: number;
  byDay: number;
  byNight: number;
  heating: number;
  /** kWh in a month without air conditioning, from the bills. 0 when nobody knows them. */
  bill: number;
}

export interface Size {
  /** kWh a day: when no air conditioner runs, in the heat, and in the cold. */
  energy: { mild: number; hot: number; cold: number };
  /** kWh of the hardest night. */
  night: number;
  /** kW of everything that runs together. */
  power: number;
  /** So many panels carry the hardest season: with the usual hours of state power, and without any. */
  panels: [least: number, most: number];
  /** Which season that is: the dark one, or the hot one with its air conditioners. */
  season: 'dark' | 'hot';
  /** So many are enough for the mean of the year. */
  mean: number;
  /** kWh. */
  battery: number;
  /** kW. */
  inverter: number;
  /** What runs together would do with a smaller one, but not the panels. */
  larger: boolean;
  /** m² for the most panels: on one raised frame, and in rows of which none shades the next. */
  roof: [frame: number, rows: number];
  /** Days of a year on which it is not enough: with the least panels and the state power, and with the most and none. */
  dark: [helped: number, alone: number];
  /** More than a home or a small shop has, or less than a home uses. For these the rules of thumb say nothing. */
  beyond: 'more' | 'less' | '';
}

/** A common one: kW, and m². */
export const PANEL = { power: 0.6, area: 2.382 * 1.134 };
/** kW of one ampere at 220 V. */
export const AMPERE = 0.22;
/** The part of a battery that may be used, and what is left on the way into it and again on the way out. */
const USABLE = 0.9;
export const KEPT = 0.95;
/** kW. A home needs no larger one. */
const INVERTERS = [3.6, 5, 6, 8, 10, 12, 16];
/** The panels may have so much more than the inverter. */
const OVERSIZED = 1.6;
/** kWh. */
export const BATTERY = 5;
/** An inverter does not start with less than four panels in a row. */
const FEWEST = 4;
/** What the largest homes and small shops have: panels, and kWh of battery. */
export const LARGEST = { panels: 24, battery: 40 };
/** kWh. With less in a month something is missing in the bills. */
export const LEAST_BILL = 50;
/** For a third of a panel, a tenth of a battery or a twentieth of an inverter nobody takes the next larger one. */
const LEFT_OUT = { panel: 0.3, battery: 0.1, inverter: 0.05 };
/** Rows with a tilt of 30° need so much more room, if there is to be sun on all of them from nine to three in December. */
const ROWS = 2;

const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const YEAR = [...DAYS.keys()];
const [DARKEST, COLD, HOT] = [
  [11, 0],
  [11, 0, 1],
  [5, 6, 7, 8],
];
/**
 * On how many days of the typical year do panels give less than 0, 0.2, 0.4 … times as much as on an average day in
 * December and January? The mean of the 14 towns below the snow. In a single town it is up to 16 days more or less.
 */
const DARK = [0, 13, 25, 35, 46, 60, 76, 96, 126, 170, 232, 327, 363, 365];

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** kWh that 1 kW of panels gives on a day in these months. */
const yieldOf = (town: Town, months: readonly number[]) =>
  sum(months.map((month) => PLACES[town].months[month])) / sum(months.map((month) => DAYS[month]));

export const sunOf = (town: Town) => ({
  dark: yieldOf(town, DARKEST),
  hot: yieldOf(town, HOT),
  year: yieldOf(town, YEAR),
});

/** Days on which the panels do not give this share of an average day in December and January. */
export function darkDays(share: number) {
  const at = Math.min(Math.max(share * 5, 0), DARK.length - 1);
  const [below, above] = [DARK[Math.floor(at)], DARK[Math.ceil(at)]];
  return below + (above - below) * (at % 1);
}

/** The smallest inverter with this power. */
const inverterFor = (kilowatts: number) => INVERTERS.find((it) => it >= kilowatts) ?? Infinity;

/** The next larger number of panels that can be had in pairs. */
const inPairs = (kilowatts: number) => Math.max(FEWEST, 2 * Math.ceil((kilowatts / PANEL.power - LEFT_OUT.panel) / 2));

interface Day {
  all: number;
  /** What the battery has to give of it. */
  night: number;
}

/** kWh that the panels have to give for a day. What goes through the battery loses a part on both ways. */
const needOf = ({ all, night }: Day) => all - night + night / KEPT ** 2;

/** What runs in a home: on a mild, a hot and a cold day, and how much of it at once. */
function useOf(home: Home) {
  const steady = [
    SMALL[home.kind],
    ...Array<Use>(home.fridges).fill(FRIDGE),
    ...Array<Use>(home.showcases).fill(SHOWCASE),
  ];
  const strong = (
    [
      [home.washer, WASHER],
      [home.pump, PUMP],
      [home.heater, HEATER],
      [home.cooker, COOKER],
    ] as const
  ).flatMap(([runs, use]) => (runs ? use : []));

  const listed = sum([...steady, ...strong].map(({ energy }) => energy));
  /** The bills know how much it is, and the list at what time of the day. */
  const factor = home.bill ? home.bill / 30 / listed : 1;
  const mild: Day = {
    all: listed * factor + INVERTER.energy,
    night: sum(steady.map(({ energy, night }) => energy * night)) * factor + INVERTER.energy * INVERTER.night,
  };
  const withAir = (byDay: number, byNight: number): Day => ({
    all: mild.all + home.air * (byDay + byNight) * AIR.energy,
    night: mild.night + home.air * byNight * AIR.energy,
  });
  /** Of the strong things two run at a time. */
  const two = strong
    .map(({ power }) => power)
    .sort((a, b) => b - a)
    .slice(0, 2);
  return {
    mild,
    hot: withAir(home.byDay, home.byNight),
    // One heats in the evening.
    cold: withAir(0, home.heating),
    power: sum([...steady.map(({ power }) => power), home.air * AIR.power, ...two]),
  };
}

export function size(home: Home): Size {
  const { mild, hot, cold, power } = useOf(home);
  const sun = sunOf(home.town);
  const seasons = { dark: needOf(cold) / sun.dark, hot: needOf(hot) / sun.hot };
  const season = seasons.dark >= seasons.hot ? 'dark' : 'hot';
  const daily = YEAR.map((month) => needOf(COLD.includes(month) ? cold : HOT.includes(month) ? hot : mild));
  const mean = sum(daily.map((need, month) => need * DAYS[month])) / sum(DAYS) / sun.year;

  /** While there is state power, the home runs on it. */
  const rest = 1 - home.state / 24;
  const [least, most] = [seasons[season] * rest, seasons[season]].map(inPairs);
  const bought = home.state * AMPERES[home.kind] * AMPERE * KEPT;

  const night = Math.max(hot.night, cold.night);
  const stored = night / USABLE / KEPT;
  const carries = inverterFor(power * (1 - LEFT_OUT.inverter));
  const charges = inverterFor((most * PANEL.power) / OVERSIZED);
  const inverter = Math.max(carries, charges);
  const battery = BATTERY * Math.ceil((stored * (1 - LEFT_OUT.battery)) / BATTERY);
  const isMore = most > LARGEST.panels || battery > LARGEST.battery || inverter === Infinity;

  const area = Math.round(most * PANEL.area);
  const winter = (panels: number) => panels * PANEL.power * sun.dark;
  const alone = darkDays(needOf(cold) / winter(most));
  return {
    energy: { mild: mild.all, hot: hot.all, cold: cold.all },
    night,
    power,
    panels: [least, most],
    season,
    mean: inPairs(mean * rest),
    battery,
    inverter,
    larger: charges > carries,
    roof: [area, area * ROWS],
    // A little state power saves two panels that would have given more than it does. Still, nobody needs the generator
    // more often because of it.
    dark: [Math.min(darkDays((needOf(cold) - bought) / winter(least)), alone), alone],
    beyond: home.bill && home.bill < LEAST_BILL ? 'less' : isMore ? 'more' : '',
  };
}
