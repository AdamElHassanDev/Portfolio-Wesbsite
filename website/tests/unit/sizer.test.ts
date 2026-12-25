// The calculator for panels and batteries: its rules, the sun of the towns, and what it says.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { LANGUAGES, messages, type Language } from '../../src/i18n/index.ts';
import { numberIn } from '../../src/sizer/page.ts';
import { shown } from '../../src/sizer/picture.ts';
import { fill, report, wordsOf } from '../../src/sizer/say.ts';
import { AMPERE, BATTERY, darkDays, KEPT, LARGEST, LEAST_BILL, PANEL, size, sunOf } from '../../src/sizer/size.ts';
import type { Home, Size } from '../../src/sizer/size.ts';
import { example, KINDS, PLACE, STARTS } from '../../src/sizer/starts.ts';
import { PLACES, REGIONS, SNOW, type Town } from '../../src/sizer/sun.ts';
import { AIR, AMPERES, COOKER, FRIDGE, HEATER, INVERTER, PUMP, SHOWCASE, SMALL, WASHER } from '../../src/sizer/use.ts';

const TOWNS = Object.keys(PLACES) as Town[];
const near = (value: number, expected: number, message?: string) =>
  assert.ok(Math.abs(value - expected) < 0.05, `${message ?? ''} ${value} is not ${expected}`);

/** Homes of every kind and size, always the same ones. */
function* homes(): Generator<Home> {
  let seed = 7;
  const upTo = (most: number) => (seed = (seed * 48271) % 2147483647) % (most + 1);
  for (let i = 0; i < 3000; i++)
    yield {
      kind: KINDS[upTo(3)],
      town: TOWNS[upTo(TOWNS.length - 1)],
      state: upTo(24),
      fridges: upTo(6),
      showcases: upTo(9),
      washer: !upTo(1),
      pump: !upTo(1),
      heater: !upTo(1),
      cooker: !upTo(1),
      air: upTo(6),
      byDay: upTo(14),
      byNight: upTo(10),
      heating: upTo(12),
      bill: upTo(2) ? 0 : upTo(900),
    };
}

test('the four examples are the ones that the guide speaks of', () => {
  const [flat, house, large, shop] = KINDS.map((kind) => size(example(kind)));
  const told = ({ panels, battery, inverter }: typeof flat) => [...panels, battery, inverter];
  assert.deepEqual(told(flat), [4, 4, 5, 3.6]);
  assert.deepEqual(told(house), [8, 8, 10, 5]);
  assert.deepEqual(told(large), [12, 14, 20, 10]);
  assert.deepEqual(told(shop), [10, 12, 10, 5]);
});

test('the house with 10 A comes out as in the sum by hand', () => {
  const { energy, night, power, dark } = size(example('house'));
  // Light and small things, two fridges, a wash, the pump, four hours of heating, the inverter.
  near(energy.cold, 3.5 + 3 + 0.8 + 1 + 2.4 + 1);
  near(energy.hot, 3.5 + 3 + 0.8 + 1 + 6 + 1);
  near(night, 3.5 * 0.7 + 3 * 0.6 + 0.6 + 3.6);
  near(power, 0.6 + 0.3 + 1.1 + 2 + 1.1);
  near(sunOf('tripoli').dark, (75 + 82) / 62);
  assert.ok(Math.abs(dark[0] - 20) < 3 && Math.abs(dark[1] - 60) < 3, `on ${dark} days it is not enough`);
});

test('without the air conditioner the house needs fewer panels, with a water heater more', () => {
  assert.deepEqual(size({ ...example('house'), air: 0 }).panels, [6, 8]);
  assert.deepEqual(size({ ...example('house'), heater: true }).panels, [10, 12]);
});

test('every size can be bought and fits together', () => {
  for (const home of homes()) {
    const { panels, mean, battery, inverter, roof, night, power, dark } = size(home);
    const [least, most] = panels;
    const name = JSON.stringify(home);
    for (const number of [least, most, mean]) assert.ok(number >= 4 && number % 2 === 0, name);
    assert.ok(least <= most && mean <= most, name);
    assert.ok(battery >= 5 && battery % 5 === 0 && battery * 0.9 >= night * 0.9, name);
    assert.ok(inverter >= power * 0.95 && inverter * 1.6 >= most * PANEL.power - 1e-9, name);
    // Whoever takes 2.7 m² for each panel, and twice as much in rows, comes to the same.
    assert.deepEqual(roof, [Math.round(most * 2.7), 2 * Math.round(most * 2.7)], name);
    assert.ok(
      dark.every((days) => days >= 0 && days <= 365),
      name,
    );
  }
});

test('more to run never makes it smaller', () => {
  for (const home of homes()) {
    if (home.bill) continue;
    const before = size(home);
    const more: Partial<Home>[] = [
      { fridges: home.fridges + 1 },
      { showcases: home.showcases + 1 },
      { washer: true },
      { pump: true },
      { heater: true },
      { cooker: true },
      { air: home.air + 1 },
      { byNight: home.byNight + 1 },
      { heating: home.heating + 1 },
    ];
    for (const change of more) {
      const after = size({ ...home, ...change });
      const name = `${JSON.stringify(home)} with ${JSON.stringify(change)}`;
      for (const part of ['battery', 'inverter', 'night', 'power'] as const)
        assert.ok(after[part] >= before[part] - 1e-9, `${part}: ${name}`);
      assert.ok(after.panels[0] >= before.panels[0] && after.panels[1] >= before.panels[1], `panels: ${name}`);
    }
  }
});

test('state power saves panels, but nobody counts on it at night', () => {
  const [none, some, always] = [0, 6, 24].map((state) => size({ ...example('large'), state }));
  assert.equal(none.panels[0], none.panels[1]);
  assert.ok(some.panels[0] < none.panels[0]);
  assert.equal(always.panels[0], 4);
  for (const { panels, battery, inverter } of [some, always])
    assert.deepEqual([panels[1], battery, inverter], [none.panels[1], none.battery, none.inverter]);
});

test('the bills count more than the list', () => {
  const house = example('house');
  const listed = size(house).energy.mild - 1;
  const same = size({ ...house, bill: listed * 30 });
  near(same.night, size(house).night);
  assert.deepEqual(same.panels, size(house).panels);
  const double = size({ ...house, bill: listed * 60 });
  near(double.energy.mild, 2 * listed + 1);
  assert.ok(double.panels[0] > same.panels[0] && double.battery > same.battery);
});

test('air conditioners in every room are for the summer, not for December', () => {
  const summer = { ...example('large'), air: 5, byDay: 10, byNight: 10, heating: 0 };
  assert.equal(size(summer).season, 'hot');
  assert.equal(size({ ...summer, byDay: 0, byNight: 0 }).season, 'dark');
});

test('state power never means more days with the generator', () => {
  for (const home of homes()) {
    const [helped, alone] = size(home).dark;
    assert.ok(helped <= alone, `${helped} and ${alone}: ${JSON.stringify(home)}`);
  }
});

test('a large villa and a small market are inside the limits, and what is no home any more is outside', () => {
  const villa = { ...example('large'), town: 'jounieh', state: 6, heater: true, air: 5 } as const;
  const market = { ...example('shop'), town: 'tyre', showcases: 5, fridges: 3 } as const;
  const usual = [...KINDS.map(example), villa, market, { ...example('house'), bill: LEAST_BILL }];
  assert.deepEqual(new Set(usual.map((home) => size(home).beyond)), new Set(['']));
  const more = [{ air: 99 }, { fridges: 60 }, { showcases: 30, kind: 'shop' as const }, { bill: 2001 }, { bill: 5000 }];
  for (const much of more) assert.equal(size({ ...example('large'), ...much }).beyond, 'more', JSON.stringify(much));
  for (const bill of [1, LEAST_BILL - 1]) assert.equal(size({ ...example('house'), bill }).beyond, 'less');
  for (const home of homes()) {
    const { beyond, panels, battery, inverter } = size(home);
    if (!beyond) assert.ok(panels[1] <= LARGEST.panels && battery <= LARGEST.battery && inverter <= 16);
  }
});

test('the days without enough sun grow with the need', () => {
  assert.equal(darkDays(-1), 0);
  assert.equal(darkDays(0), 0);
  assert.equal(darkDays(99), 365);
  for (let share = 0; share < 3; share += 0.05) assert.ok(darkDays(share + 0.05) >= darkDays(share));
});

test('every town has twelve plausible months, the darkest in winter', () => {
  assert.deepEqual(
    REGIONS.flatMap(({ towns }) => towns),
    TOWNS,
  );
  for (const [town, { height, months }] of Object.entries(PLACES)) {
    assert.equal(months.length, 12, town);
    assert.ok(height >= 0 && height < 2000, town);
    assert.ok(
      months.every((sun) => sun >= 60 && sun <= 200),
      town,
    );
    const darkest = months.indexOf(Math.min(...months));
    assert.ok([11, 0, 1].includes(darkest), `${town} is darkest in month ${darkest + 1}`);
    const year = months.reduce((sum, sun) => sum + sun, 0);
    assert.ok(year > 1400 && year < 1750, `${town} has ${year} in a year`);
  }
});

test('no place in the mountains has more sun in winter than the coast', () => {
  const high = TOWNS.filter((town) => PLACES[town].height > SNOW);
  assert.ok(high.includes('ehden') && high.includes('bsharri') && high.includes('tannourine'));
  for (const town of high)
    for (const month of [10, 11, 0, 1, 2, 3])
      assert.ok(
        PLACES[town].months[month] <= PLACES.tripoli.months[month],
        `${town} has more than Tripoli in month ${month + 1}`,
      );
});

test('in every language it says a whole result', () => {
  for (const language of LANGUAGES) {
    const words = wordsOf(messages(language).sizer);
    for (const home of [...homes()].slice(0, 400)) {
      const said = report(home, words, language);
      for (const [part, text] of Object.entries(said)) {
        assert.doesNotMatch(text, /undefined|NaN|Infinity|[{}]| {2}|^ | $/, `${language} ${part}: ${text}`);
        if (language === 'ar') assert.doesNotMatch(text, /[a-z]{2}/i, `${part}: ${text}`);
        if (part.startsWith('about')) assert.doesNotMatch(text, /\d[.,،:](\s|$)/, `${language}, no unit: ${text}`);
      }
      const { beyond } = size(home);
      for (const part of beyond ? [said.runs] : [said.runs, said.panels, said.battery, said.inverter])
        assert.ok(said.message.includes(part), `${part} is missing in: ${said.message}`);
      assert.equal(Boolean(said.aboutHeater), home.heater && !beyond);
      assert.equal(Boolean(said.aboutCooker), home.cooker && !beyond);
    }
  }
});

test('for more than a home and for less it shows no number, but says what to do', () => {
  for (const language of LANGUAGES) {
    const words = wordsOf(messages(language).sizer);
    for (const [bill, why] of [
      [5000, words.beyond.more],
      [1, words.beyond.less],
    ] as const) {
      const said = report({ ...example('house'), heater: true, bill }, words, language);
      const { panels, battery, inverter, stored, carried } = said;
      assert.deepEqual(new Set([panels, battery, inverter, stored, carried]), new Set(['–']));
      for (const [part, text] of Object.entries(said)) if (part.startsWith('about')) assert.equal(text, '', part);
      assert.equal(said.why, why);
      for (const text of [said.first, said.short]) assert.equal(text, `${why} ${words.beyond.send}`);
      for (const { name } of [words.panels, words.battery, words.inverter]) assert.ok(!said.message.includes(name));
    }
  }
});

test('where the panels need a larger inverter than the home, it says so', () => {
  const { sizer } = messages('en');
  const [start] = sizer.inverter.larger.split('{');
  for (const home of homes()) {
    const { beyond, inverter, larger, power } = size(home);
    if (larger) assert.ok(inverter > power, JSON.stringify(home));
    if (!beyond) assert.equal(report(home, wordsOf(sizer), 'en').aboutInverter.includes(start), larger);
  }
  assert.deepEqual(
    KINDS.filter((kind) => size(example(kind)).larger),
    ['shop'],
  );
});

test('somebody with 5 A reads that the battery gives what runs at once, and not the subscription', () => {
  const { sizer } = messages('en');
  const said = KINDS.filter((kind) => {
    const { aboutInverter } = report(example(kind), wordsOf(sizer), 'en');
    return aboutInverter.includes(fill(sizer.inverter.supply, { c: String(AMPERES[kind]) }));
  });
  assert.deepEqual(said, ['flat', 'house', 'large']);
  // What the shop needs at once is what its subscription gives.
  assert.ok(size(example('shop')).power / AMPERE <= AMPERES.shop);
});

test('whoever lives in the mountains reads about the snow', () => {
  const { sizer } = messages('en');
  const note = (town: Town) => report({ ...example('house'), town }, wordsOf(sizer), 'en').aboutGenerator;
  assert.ok(note('bsharri').endsWith(sizer.generator.snow));
  assert.ok(!note('tripoli').includes(sizer.generator.snow));
});

test('a kind of home sets everything that can be chosen, except the place', () => {
  const fields = Object.keys(STARTS.flat).toSorted();
  for (const kind of KINDS) assert.deepEqual(Object.keys(STARTS[kind]).toSorted(), fields, kind);
});

test('the drawing has as much as the result', () => {
  for (const home of [...homes()].slice(0, 200)) {
    const result = size(home);
    const count = (part: string, is = 'on') =>
      Array.from({ length: 200 }, (_, i) => shown(part, i + 1, home, result)).filter((state) => state === is).length;
    const [least, most] = result.beyond ? [0, 0] : result.panels;
    assert.deepEqual([2 * count('panels'), 2 * count('panels', 'maybe')], [least, most - least]);
    assert.equal(count('battery') * BATTERY, result.beyond ? 0 : result.battery);
    for (const thing of ['fridges', 'air', 'washer', 'pump', 'heater', 'cooker'] as const)
      assert.equal(count(thing), Number(home[thing]), thing);
    assert.equal(count('showcases'), home.kind === 'shop' ? home.showcases : 0);
  }
});

test('a number can be written as people write it', () => {
  const written = { '7': 7, '٧': 7, '۷': 7, ' 12 ': 12, '1,200': 1200, '1 200': 1200, '1.200': 1200, '١٬٢٠٠': 1200 };
  const rounded = { '3,4': 3, '3.6': 4, '٣٫٦': 4, '': 0, '-': 0, many: 0 };
  for (const [text, number] of Object.entries({ ...written, ...rounded })) assert.equal(numberIn(text), number, text);
});

/** All numbers of a text, however the language writes them. */
const numbers = (text: string, language: Language) =>
  (text.replace(/(\d)[\u202F,](?=\d{3})/g, '$1').match(language === 'fr' ? /\d+(,\d+)?/g : /\d+(\.\d+)?/g) ?? []).map(
    (number) => Number(number.replace(',', '.')),
  );

test('the list of what it is based on has the numbers of the model', () => {
  const { small, things, air, battery, panels } = messages('en').sizer.basis;
  assert.deepEqual(
    numbers(small, 'en'),
    KINDS.map((kind) => SMALL[kind].energy),
  );
  const uses = [FRIDGE, WASHER, PUMP, COOKER, HEATER, SHOWCASE].map(({ energy }) => energy);
  assert.deepEqual(numbers(things, 'en').slice(0, uses.length), uses);
  assert.deepEqual(numbers(air, 'en'), [12_000, AIR.energy, INVERTER.energy]);
  assert.deepEqual(numbers(battery, 'en'), [90]);
  const [long, wide, area, step] = numbers(panels, 'en');
  near(long * wide, area);
  near(area, PANEL.area);
  assert.equal(step, BATTERY);
});

test('the line below the examples has their hours', () => {
  const { house, large, shop } = STARTS;
  const hours = [house.byDay, house.byNight, shop.byDay, house.heating];
  assert.deepEqual([large.byDay, large.byNight, shop.byDay, large.heating], hours);
  assert.deepEqual([shop.byNight, shop.heating], [0, 0]);
  for (const language of LANGUAGES)
    assert.deepEqual(numbers(messages(language).sizer.examples.note, language), [PLACE.state, ...hours], language);
});

test('that list has the same numbers and sources in every language', () => {
  const english = messages('en').sizer.basis;
  for (const language of LANGUAGES)
    for (const [name, text] of Object.entries(messages(language).sizer.basis)) {
      const same = english[name as keyof typeof english];
      // Arabic has a word for one, not a digit.
      const [here, there] = [numbers(text, language), numbers(same, 'en')].map((all) => all.filter((it) => it !== 1));
      assert.deepEqual(here, there, `${language} ${name}`);
      assert.equal(/\[[^\]]+\]/.test(text), /\[[^\]]+\]/.test(same), `${language} ${name}`);
    }
});

test('the guide around it says the same as the calculator', () => {
  const [flat, house, large, shop] = KINDS.map((kind) => size(example(kind)));
  /** One number, or the two ends of a range. */
  const panels = (result: Size) => [...new Set(result.panels)];
  const short = [
    ...[AMPERES.flat, ...panels(flat), PANEL.power * 1000, flat.inverter, flat.battery],
    ...[AMPERES.house, ...panels(house), house.inverter, house.battery],
    ...[AMPERES.large, ...panels(large), large.inverter, large.battery],
    ...[...panels(shop), shop.inverter, shop.battery],
  ];
  /** What the battery gives on a winter day, and what is lost on the way. */
  const winter = size({ ...example('house'), byNight: 0 }).night;
  const lost = winter / KEPT ** 2 - winter;
  const { format } = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
  const told = [
    ...panels(size({ ...example('house'), air: 0 })),
    ...panels(size({ ...example('house'), heater: true })),
    ...[house.energy.cold, winter + 1e-9, lost, house.energy.cold + lost].map((value) => Number(format(value))),
    ...[house.night, house.power, sunOf('tripoli').dark, PANEL.area].map((value) => Number(format(value))),
    ...house.dark.map((days) => Math.round(days / 5) * 5),
    house.roof[0],
  ];
  for (const language of LANGUAGES) {
    const file = join(import.meta.dirname, '../../src/content/guides', language, 'how-many-solar-panels.md');
    const [, head, text] = readFileSync(file, 'utf8').split('---\n');
    assert.deepEqual(numbers(/^answer: (.*)$/m.exec(head)![1], language), short, `the short answer, ${language}`);
    const there = numbers(text, language);
    assert.deepEqual(
      told.filter((number) => !there.includes(number)),
      [],
      `missing in ${language}`,
    );
  }
});
