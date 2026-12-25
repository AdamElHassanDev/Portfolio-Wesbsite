import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUSINESS, SERVICES } from '../../src/content/business.ts';
import { guidePage, subjectOf } from '../../src/content/guides.ts';
import { placePage } from '../../src/content/places.ts';
import { graph, toScript, type Graph, type PageFacts, type Thing } from '../../src/content/schema.ts';
import { PAGES, type PageName } from '../../src/content/site.ts';
import { LANGUAGES, messages, type Language } from '../../src/i18n/index.ts';

const make = (language: Language, page: PageName, more: Partial<PageFacts> = {}) =>
  graph({
    language,
    page,
    title: 'A title',
    description: 'A text',
    image: 'https://elhassanservices.com/a.jpg',
    ...more,
  });
const find = (data: Graph, type: string) => data['@graph'].find((thing) => thing['@type'] === type);
const everyPage = LANGUAGES.flatMap((language) =>
  PAGES.map((page) => ({ language, page, data: make(language, page) })),
);

/** All objects of a graph, also those inside others. */
function* things(value: unknown): Generator<Thing> {
  if (typeof value !== 'object' || value === null) return;
  if ('@type' in value || '@id' in value) yield value as Thing;
  for (const inner of Object.values(value)) yield* things(inner);
}

test('no value is empty and no pointer leads nowhere', () => {
  const pages = everyPage.map(({ data }) => find(data, 'WebPage')!['@id']);
  for (const { language, page, data } of everyPage) {
    assert.doesNotMatch(JSON.stringify(data), /""|null|undefined|\[\]/, `${language}/${page}`);
    const all = [...things(data)];
    const made = new Set(all.filter((thing) => thing['@type']).map((thing) => thing['@id']));
    for (const { '@id': id, '@type': type } of all)
      if (!type) assert.ok(made.has(id) || pages.includes(id), `${language}/${page} points to ${id}`);
  }
});

test('the business is the same on every page and has no street, prices, hours or ratings', () => {
  for (const { data } of everyPage) {
    const business = find(data, 'Electrician')!;
    assert.equal(business['@id'], 'https://elhassanservices.com/#business');
    assert.equal(business.telephone, '+9613601360');
    assert.deepEqual(business.knowsLanguage, ['ar', 'en']);
    assert.equal('sameAs' in business, BUSINESS.profiles.length > 0);
    assert.doesNotMatch(
      JSON.stringify(data),
      /streetAddress|addressLocality|geo|priceRange|openingHours|[rR]ating|founder|employee|FAQPage/,
    );
  }
});

const named = (language: Language) => SERVICES.map((name) => messages(language).services[name].name);

test('the home page and the page about the area offer the four services, and only the first describes them', () => {
  for (const language of LANGUAGES)
    for (const page of ['', 'area'] as const) {
      const { makesOffer } = find(make(language, page), 'Electrician')!;
      const offered = (makesOffer as { itemOffered: Thing }[]).map(({ itemOffered }) => itemOffered);
      assert.deepEqual(
        offered.map(({ name }) => name),
        named(language),
      );
      for (const { description } of offered) assert.equal(Boolean(description), page === '', `${language}/${page}`);
    }
});

const photos = ['https://elhassanservices.com/roof.webp', 'https://elhassanservices.com/house.webp'];
const sources = [{ name: 'ITU, a table', url: 'https://example.com/table' }];
const article = { service: 'networks', heading: 'Why is it weak?', published: '2026-12-25', sources } as const;

test('only the home page describes the business', () => {
  const home = find(make('en', '', { photos }), 'Electrician')!;
  assert.equal(home.description, messages('en').open.text);
  for (const page of ['solar', 'area'] as const) {
    const other = find(make('en', page, { photos }), 'Electrician')!;
    for (const part of ['description', 'image']) assert.ok(!(part in other), `${page} ${part}`);
  }
  assert.ok(!('makesOffer' in find(make('en', 'solar'), 'Electrician')!));
});

test('our photos show what a page is about, and the first one stands for the page', () => {
  const guide = PAGES.find((name) => name.startsWith('guides/'))!;
  assert.equal(find(make('en', guide, { article, photos }), 'Article')!.image, photos[0]);
  assert.equal(find(make('en', guide, { article }), 'Article')!.image, 'https://elhassanservices.com/a.jpg');
  for (const [page, type] of [
    ['', 'Electrician'],
    ['solar', 'Service'],
  ] as const) {
    const shown = make('en', page, { photos });
    assert.deepEqual(find(shown, type)!.image, photos);
    assert.deepEqual(find(shown, 'WebPage')!.primaryImageOfPage, { '@type': 'ImageObject', url: photos[0] });

    const bare = make('en', page);
    assert.ok(!('image' in find(bare, type)!));
    assert.equal((find(bare, 'WebPage')!.primaryImageOfPage as Thing).url, 'https://elhassanservices.com/a.jpg');
  }
});

test('the site has its other names too, the best one first', () => {
  assert.deepEqual(find(make('ar', ''), 'WebSite')!.alternateName, ['خدمات الحسن', 'elhassanservices.com']);
});

test('a service is described in the words of its own page', () => {
  assert.equal(find(make('en', 'solar', { intro: 'We plan it.' }), 'Service')!.description, 'We plan it.');
});

test('a page tells when it changed, if that is known', () => {
  const date = '2026-12-24T17:03:43+02:00';
  assert.equal(find(make('ar', 'solar', { modified: date }), 'WebPage')!.dateModified, date);
  assert.ok(!('dateModified' in find(make('ar', 'solar'), 'WebPage')!));
});

test('every page says in its own language where we work, the region first, and which four things we do', () => {
  const places = (type: string, names: string[]) => names.map((name) => ({ '@type': type, name }));
  for (const page of PAGES)
    assert.deepEqual(find(make('en', page), 'Electrician')!.areaServed, [
      ...places('AdministrativeArea', ['North Lebanon']),
      ...places('City', ['Tripoli', 'El Mina']),
      ...places('AdministrativeArea', ['Akkar', 'Minieh-Danniyeh', 'Zgharta', 'Koura', 'Batroun', 'Bsharri']),
      ...places('Country', ['Lebanon']),
    ]);
  for (const { language, page, data } of everyPage) {
    const { areaServed, knowsAbout } = find(data, 'Electrician')!;
    assert.deepEqual(knowsAbout, named(language), `${language}/${page}`);
    const names = (areaServed as Thing[]).map(({ name }) => String(name));
    assert.equal(names.length, 10, `${language}/${page}`);
    assert.equal(
      names.every((name) => /\p{Script=Arabic}/u.test(name)),
      language === 'ar',
      names.join(),
    );
  }
});

test('a service is offered in the region and the country, and software in every country too', () => {
  const area = [
    { '@type': 'AdministrativeArea', name: 'North Lebanon' },
    { '@type': 'Country', name: 'Lebanon' },
  ];
  for (const name of SERVICES)
    assert.deepEqual(
      find(make('en', name), 'Service')!.areaServed,
      name === 'software' ? [...area, 'any country'] : area,
    );
});

test('a service lists what it includes, in the words of its page', () => {
  const work = { title: 'What we do', items: [{ title: 'House wiring', text: 'Cables and sockets.' }] };
  const catalog = find(make('en', 'electrical', { work }), 'Service')!.hasOfferCatalog as Thing;
  assert.equal(catalog.name, 'What we do');
  assert.deepEqual(catalog.itemListElement, [
    {
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: 'House wiring', description: 'Cables and sockets.' },
    },
  ]);
  assert.ok(!('hasOfferCatalog' in find(make('en', 'electrical'), 'Service')!));
});

test('a service page leads back to the home page of its language', () => {
  const steps = find(make('fr', 'solar'), 'BreadcrumbList')!.itemListElement as Thing[];
  assert.deepEqual(
    steps.map(({ position, item }) => [position, (item as Thing)['@id']]),
    [
      [1, 'https://elhassanservices.com/fr/'],
      [2, 'https://elhassanservices.com/fr/solar/'],
    ],
  );
  assert.equal(find(make('fr', 'privacy'), 'BreadcrumbList'), undefined);
});

test('a guide is an article of the business about one of its services, with its sources', () => {
  const page = PAGES.find((name) => name.startsWith('guides/'))!;
  const url = `https://elhassanservices.com/ar/${page}/`;
  const data = make('ar', page, { article, modified: '2026-12-26' });
  const { author, publisher, about, citation, ...text } = find(data, 'Article')!;
  assert.deepEqual([author, publisher], Array(2).fill({ '@id': 'https://elhassanservices.com/#business' }));
  assert.deepEqual(citation, [{ '@type': 'CreativeWork', ...sources[0] }]);
  assert.deepEqual(
    [text.headline, text.inLanguage, text.datePublished, text.dateModified, text.mainEntityOfPage],
    ['Why is it weak?', 'ar', '2026-12-25', '2026-12-26', { '@id': url }],
  );
  const { '@id': id, name } = find(data, 'Service')!;
  assert.deepEqual([{ '@id': id }, name], [about, messages('ar').services.networks.name]);
  assert.deepEqual(find(data, 'WebPage')!.mainEntity, { '@id': `${url}#article` });

  const steps = find(data, 'BreadcrumbList')!.itemListElement as Thing[];
  assert.deepEqual(
    steps.map(({ name, item }) => [name, (item as Thing)['@id']]),
    [
      ['خدمات الحسن', 'https://elhassanservices.com/ar/'],
      [messages('ar').guides.name, 'https://elhassanservices.com/ar/guides/'],
      ['Why is it weak?', url],
    ],
  );
  const unknown = find(make('ar', page, { article: { ...article, published: undefined } }), 'Article')!;
  assert.ok(!('datePublished' in unknown) && !('dateModified' in unknown));
});

test('a guide with prices of other companies names no service of ours', () => {
  const page = guidePage('solar-cost-lebanon');
  const data = make('en', page, { article: { ...article, service: subjectOf('solar-cost-lebanon') } });
  assert.ok(!('about' in find(data, 'Article')!));
  for (const { '@type': type } of things(data)) assert.ok(type !== 'Service' && type !== 'Offer');
});

test('the page about a district offers our services there, and no second business and no address', () => {
  const place = { place: 'batroun', heading: 'Solar in Batroun', answer: 'We install it.', sources } as const;
  const data = make('fr', placePage('batroun'), { place });
  const url = 'https://elhassanservices.com/fr/area/batroun/';
  const { serviceType, ...service } = find(data, 'Service')!;
  assert.deepEqual(serviceType, named('fr'));
  assert.deepEqual(service, {
    '@type': 'Service',
    '@id': `${url}#service`,
    name: 'Solar in Batroun',
    description: 'We install it.',
    url,
    provider: { '@id': 'https://elhassanservices.com/#business' },
    areaServed: [
      { '@type': 'AdministrativeArea', name: 'Batroun', containedInPlace: { '@type': 'Country', name: 'Liban' } },
    ],
  });
  assert.equal(data['@graph'].filter(({ '@type': type }) => type === 'Electrician').length, 1);
  assert.deepEqual(find(data, 'WebPage')!.mainEntity, { '@id': `${url}#service` });
  assert.deepEqual(find(data, 'WebPage')!.citation, [{ '@type': 'CreativeWork', ...sources[0] }]);
  assert.deepEqual(
    (find(data, 'BreadcrumbList')!.itemListElement as Thing[]).map(({ name, item }) => [name, (item as Thing)['@id']]),
    [
      ['ElHassan Services', 'https://elhassanservices.com/fr/'],
      [messages('fr').footer.area, 'https://elhassanservices.com/fr/area/'],
      ['Batroun', url],
    ],
  );
});

test('a text cannot end the script element', () => {
  const data = graph({ language: 'en', page: '', title: '</script><b>', description: 'x', image: 'x' });
  const script = toScript(data);
  assert.doesNotMatch(script, /</);
  assert.deepEqual(JSON.parse(script), JSON.parse(JSON.stringify(data)));
});
