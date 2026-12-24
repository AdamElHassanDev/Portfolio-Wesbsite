import assert from 'node:assert/strict';
import { test } from 'node:test';
import { address, alternates, chatTitle, known, PAGES, sitemap } from '../../src/content/site.ts';
import { LANGUAGES } from '../../src/i18n/languages.ts';

const SITE = 'https://elhassanservices.com';

test('addresses are complete and end with a slash', () => {
  assert.equal(address('en'), `${SITE}/`);
  assert.equal(address('en', 'solar'), `${SITE}/solar/`);
  assert.equal(address('ar'), `${SITE}/ar/`);
  assert.equal(address('fr', 'privacy'), `${SITE}/fr/privacy/`);
});

test('every page names itself, its other languages and x-default', () => {
  assert.deepEqual(alternates('networks'), [
    { hreflang: 'en', href: `${SITE}/networks/` },
    { hreflang: 'ar', href: `${SITE}/ar/networks/` },
    { hreflang: 'fr', href: `${SITE}/fr/networks/` },
    { hreflang: 'x-default', href: `${SITE}/networks/` },
  ]);
});

test('a page that nobody listed stops the build', () => {
  assert.equal(known('solar'), 'solar');
  assert.throws(() => known('prices'), /PAGES/);
});

test('chats get the title without the name of the site', () => {
  assert.equal(chatTitle('en', 'Privacy | ElHassan Services'), 'Privacy');
  assert.equal(chatTitle('ar', 'الخصوصية | خدمات الحسن'), 'الخصوصية');
  assert.equal(chatTitle('en', 'ElHassan Services: solar'), 'ElHassan Services: solar');
});

test('the sitemap has every page once, with all its languages', () => {
  const text = sitemap(() => undefined);
  const listed = [...text.matchAll(/<loc>(.+?)<\/loc>/g)].map(([, href]) => href);
  const expected = PAGES.flatMap((page) => LANGUAGES.map((language) => address(language, page)));
  assert.deepEqual(listed.toSorted(), expected.toSorted());
  assert.equal(new Set(listed).size, listed.length);
  assert.equal(text.match(/<xhtml:link /g)?.length, listed.length * (LANGUAGES.length + 1));
  assert.doesNotMatch(text, /lastmod/, 'a date that nobody knows is left out');
});

test('the sitemap gives a page its date', () => {
  const text = sitemap((language, page) => (language === 'ar' && page === 'solar' ? '2026-12-24' : undefined));
  assert.deepEqual(text.match(/<lastmod>/g)?.length, 1);
  assert.match(
    text,
    /<loc>https:\/\/elhassanservices\.com\/ar\/solar\/<\/loc>\n<lastmod>2026-12-24<\/lastmod>\n<xhtml/,
  );
});
