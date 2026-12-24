import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUSINESS, SERVICES } from '../../src/content/business.ts';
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

test('the home page offers the four services in their order and in its own language', () => {
  for (const language of LANGUAGES) {
    const business = find(make(language, ''), 'Electrician')!;
    const offered = (business.makesOffer as { itemOffered: Thing }[]).map(({ itemOffered }) => itemOffered.name);
    assert.deepEqual(
      offered,
      SERVICES.map((name) => messages(language).services[name].name),
    );
  }
});

test('only the home page describes the business, with our photos once there are any', () => {
  const photos = ['https://elhassanservices.com/roof.webp'];
  const home = find(make('en', '', { photos }), 'Electrician')!;
  assert.equal(home.description, messages('en').open.text);
  assert.deepEqual(home.image, photos);
  assert.ok(!('image' in find(make('en', ''), 'Electrician')!));
  const other = find(make('en', 'solar', { photos }), 'Electrician')!;
  for (const part of ['description', 'areaServed', 'image', 'makesOffer']) assert.ok(!(part in other), part);
});

test('a service is described in the words of its own page', () => {
  assert.equal(find(make('en', 'solar', { intro: 'We plan it.' }), 'Service')!.description, 'We plan it.');
});

test('a page tells when it changed, if that is known', () => {
  const date = '2026-12-24T17:03:43+02:00';
  assert.equal(find(make('ar', 'solar', { modified: date }), 'WebPage')!.dateModified, date);
  assert.ok(!('dateModified' in find(make('ar', 'solar'), 'WebPage')!));
});

test('only software has no area, because it is made for customers anywhere', () => {
  for (const name of SERVICES) {
    const service = find(make('en', name), 'Service')!;
    assert.deepEqual(service.areaServed, name === 'software' ? undefined : { '@type': 'Country', name: 'Lebanon' });
  }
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

test('a text cannot end the script element', () => {
  const data = graph({ language: 'en', page: '', title: '</script><b>', description: 'x', image: 'x' });
  const script = toScript(data);
  assert.doesNotMatch(script, /</);
  assert.deepEqual(JSON.parse(script), JSON.parse(JSON.stringify(data)));
});
