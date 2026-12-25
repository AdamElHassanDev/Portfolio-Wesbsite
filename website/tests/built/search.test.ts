// The built site as search engines, assistants and chats get it. Build first, then: node --test tests/built/*.test.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { BUSINESS, SERVICES, whatsapp, type Service } from '../../src/content/business.ts';
import { guidePage, guidesOf, subjectOf, type Guide } from '../../src/content/guides.ts';
import { NEAR, placePage, PLACES } from '../../src/content/places.ts';
import type { Graph, Thing } from '../../src/content/schema.ts';
import { address, INDEXNOW_KEY, siteName } from '../../src/content/site.ts';
import { DEFAULT, direction, LANGUAGES, messages, path, type Language } from '../../src/i18n/index.ts';
import { find, readPages, words, type Element } from '../../tools/lib/document.ts';
import { readSitemap } from '../../tools/lib/indexnow.ts';

const DIST = process.env.DIST ?? join(import.meta.dirname, '../../dist');
const read = (name: string) => readFileSync(join(DIST, name), 'utf8');

/** The file behind an address of our own site. */
function file(url: string) {
  const { pathname } = new URL(url, BUSINESS.site);
  return join(DIST, decodeURIComponent(pathname), pathname.endsWith('/') ? 'index.html' : '');
}

/** What the head of a page says, and its text without scripts. */
const everything = Array.from(readPages(DIST), ([place, document]) => {
  const language = LANGUAGES.find((name) => name !== DEFAULT && place.startsWith(path(name))) ?? DEFAULT;
  const metas = find(document, 'meta').map(({ attributes }) => attributes);
  const links = find(document, 'link').map(({ attributes }) => attributes);
  return {
    place,
    language,
    document,
    url: new URL(place, BUSINESS.site).href,
    title: find(document, 'title').map(words).join(),
    meta: (name: string) => metas.filter((meta) => (meta.property ?? meta.name) === name).map(({ content }) => content),
    link: (rel: string) => links.filter((link) => link.rel === rel),
    data: find(document, 'script')
      .filter(({ attributes }) => attributes.type === 'application/ld+json')
      .map(({ children }) => JSON.parse(children.join('')) as Graph),
    text: words(find(document, 'body')[0]),
  };
});
const missing = everything.filter(({ place }) => place.endsWith('/404.html'));
const pages = everything.filter((page) => !missing.includes(page));
const urls = pages.map(({ url }) => url);
const sitemap = readSitemap(read('sitemap.xml'));

/** All objects of the structured data, also those inside others. */
function things(value: unknown): Thing[] {
  if (typeof value !== 'object' || value === null) return [];
  return [...('@id' in value || '@type' in value ? [value as Thing] : []), ...Object.values(value).flatMap(things)];
}

test('every page is in the sitemap, and nothing else', () => {
  assert.deepEqual(Object.keys(sitemap).sort(), urls.toSorted());
});

test('every page says its language and has one heading for the whole page', () => {
  for (const { place, language, document } of everything) {
    const { lang, dir } = find(document, 'html')[0].attributes;
    assert.deepEqual([lang, dir], [language, direction(language)], place);
    assert.equal(find(document, 'h1').length, 1, place);
    assert.equal(find(document, 'main').length, 1, place);
  }
});

test('titles and descriptions are never the same and fit into a search result', () => {
  for (const { place, title, meta } of pages) {
    assert.ok(title.length >= 20 && title.length <= 70, `${place} has a title of ${title.length} letters`);
    const [description, ...more] = meta('description');
    assert.deepEqual(more, [], place);
    assert.ok(description.length >= 70 && description.length <= 155, `${place}: ${description.length} letters`);
  }
  assert.equal(new Set(pages.map(({ title }) => title)).size, pages.length);
  assert.equal(new Set(pages.map(({ meta }) => meta('description')[0])).size, pages.length);
});

/** How wide Arial draws the letters of a title in Google's results, in thousandths of their height. An accent adds nothing. */
const WIDTHS = Object.entries({
  222: 'ijl’',
  260: '|',
  278: ' ,.:;/!Ift',
  333: '()-r',
  500: 'cksvxyzJ',
  556: 'abdeghnopquL?0123456789',
  611: 'FTZ',
  667: 'ABEKPSVXY&',
  722: 'CDHNRUw',
  778: 'GOQ',
  833: 'Mm',
  944: 'W',
});

test('no title is cut off in a search result: a line of Google has room for 600 pixels, in letters of 20', () => {
  // The table has no Arabic letters. They are narrower, so there the number of letters above is enough.
  for (const { place, title } of pages.filter(({ language }) => language !== 'ar')) {
    const letters = [...title.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s/g, ' ')];
    const widths = letters.map((letter) => Number(WIDTHS.find(([, all]) => all.includes(letter))?.[0]));
    assert.ok(!widths.some(Number.isNaN), `${place}: a letter is missing in WIDTHS`);
    const width = Math.round((widths.reduce((sum, width) => sum + width, 0) * 20) / 1000);
    assert.ok(width <= 600, `${place} has a title of ${width} pixels`);
  }
});

test('only the pages for wrong addresses stay out of search results', () => {
  assert.equal(missing.length, LANGUAGES.length);
  for (const { place, meta, link, data } of missing) {
    assert.deepEqual(meta('robots'), ['noindex'], place);
    assert.deepEqual([...link('canonical'), ...link('alternate'), ...data], [], place);
  }
  for (const { place, meta } of pages) assert.deepEqual(meta('robots'), ['max-image-preview:large'], place);
});

test('every page names itself and its other languages, and they name it back', () => {
  const others = (page: (typeof pages)[number]) =>
    page.link('alternate').map(({ hreflang, href }) => `${hreflang} ${href}`);
  for (const page of pages) {
    assert.deepEqual(
      page.link('canonical').map(({ href }) => href),
      [page.url],
    );
    const list = others(page);
    assert.ok(list.includes(`${page.language} ${page.url}`), page.place);
    assert.deepEqual(
      page.link('alternate').map(({ hreflang }) => hreflang),
      [...LANGUAGES, 'x-default'],
      page.place,
    );
    for (const { href } of page.link('alternate')) {
      const other = pages.find(({ url }) => url === href);
      assert.deepEqual(other && others(other), list, `${page.place} and ${href}`);
    }
  }
});

test('a chat finds a picture for every page', () => {
  for (const { place, url, meta } of pages) {
    assert.deepEqual([meta('og:url'), meta('og:image:width'), meta('og:image:height')], [[url], ['1200'], ['630']]);
    for (const name of ['og:title', 'og:description', 'og:site_name', 'og:locale', 'og:image:alt', 'twitter:card'])
      assert.ok(meta(name)[0], `${place} has no ${name}`);
    const [picture] = meta('og:image');
    assert.ok(statSync(file(picture)).size < 300_000, `${picture} is too heavy for WhatsApp`);
  }
});

test('icons and the manifest exist', () => {
  for (const { link } of everything)
    for (const { href } of ['icon', 'apple-touch-icon', 'manifest'].flatMap(link))
      assert.ok(existsSync(file(href)), href);
});

test('the structured data is complete: every pointer finds its object, every address exists', () => {
  for (const { place, url, data } of pages) {
    assert.equal(data.length, 1, place);
    const all = things(data[0]['@graph']);
    const made = new Set(all.filter((thing) => thing['@type']).map((thing) => thing['@id']));
    for (const { '@id': id, '@type': type } of all)
      assert.ok(type || made.has(id) || urls.includes(id!), `${place} points to ${id}`);
    for (const [, own] of JSON.stringify(data).matchAll(/"(https:\/\/[^"]+)"/g))
      if (own.startsWith(BUSINESS.site)) assert.ok(existsSync(file(own)), `${place} names ${own}`);
    const page = all.find((thing) => thing['@type'] === 'WebPage');
    assert.deepEqual([page?.['@id'], page?.dateModified], [url, sitemap[url]], place);
  }
});

test('what the structured data says also stands in the text of the page', () => {
  for (const { place, language, data, text } of pages) {
    const all = things(data[0]['@graph']);
    const business = all.find((thing) => thing['@id'] === `${address(DEFAULT)}#business` && thing['@type'])!;
    const facts = [
      siteName(language),
      BUSINESS.phoneShown,
      business.email,
      business.description,
      ...(business.knowsAbout as string[]),
      ...all.filter((thing) => thing['@type'] === 'Service').flatMap(({ name, description }) => [name, description]),
    ];
    // French has spaces of its own before ":" and "?". The text has plain ones only.
    for (const fact of facts.filter((fact) => fact !== undefined))
      assert.ok(text.includes(String(fact).replace(/\s+/g, ' ')), `${place}: ${fact}`);
  }
});

test('picture search finds our photos under the same addresses in the data and on the page', () => {
  for (const { place, document, data, meta } of pages) {
    const shown = find(document, 'li')
      .filter(({ attributes }) => 'data-job' in attributes)
      .filter((job) => !find(job, 'div').some(({ attributes }) => 'data-film' in attributes))
      .map((job) => find(job, 'img').find(({ attributes }) => attributes.alt)?.attributes.src)
      .map((src) => src && new URL(src, BUSINESS.site).href);
    const named = data[0]['@graph'].flatMap(({ '@type': type, image }) => (type === 'Article' ? [] : (image ?? [])));
    assert.deepEqual(named, shown, place);
    // A guide always names one: a photo in its text, or else the picture for chats.
    const article = data[0]['@graph'].find(({ '@type': type }) => type === 'Article');
    const pictures = find(document, 'article')
      .flatMap((text) => find(text, 'img'))
      .map(({ attributes }) => new URL(attributes.src, BUSINESS.site).href);
    if (article)
      assert.ok([...pictures, ...meta('og:image')].includes(String(article.image)), `${place} ${article.image}`);
  }
});

test('a guide says to programs what its reader sees: the question, the answer, the dates and the sources', () => {
  const guides = pages.filter(({ data }) => data[0]['@graph'].some(({ '@type': type }) => type === 'Article'));
  assert.equal(guides.length, guidesOf().length * LANGUAGES.length);
  for (const { place, language, document, meta, data } of guides) {
    const article = data[0]['@graph'].find(({ '@type': type }) => type === 'Article')!;
    const [heading, answer] = [find(document, 'h1')[0], find(document, 'article')[0]].map(words);
    assert.equal(String(article.headline).replace(/\s+/g, ' '), heading, place);
    assert.deepEqual([article.inLanguage, meta('og:type')], [language, ['article']], place);
    // The answer is the first thing below the question, and it is short enough to be quoted.
    const [short] = find(document, 'p');
    // As in content.config.ts, "1 100" is one word, and a sign with a space before it is none.
    const joined = words(short).replace(/(?<=\d) (?=\d{3}\b)/g, '');
    const length = joined.split(' ').filter((word) => /[\p{L}\d]/u.test(word)).length;
    assert.ok(length >= 30 && length <= 75, `${place} answers in ${length} words`);
    assert.ok(answer.indexOf(words(short)) < heading.length + 150, `${place}: the answer comes too late`);

    const cited = (article.citation as Thing[]).map(({ url }) => url);
    const listed = find(document, 'li').filter(({ attributes }) => attributes.id?.startsWith('source-'));
    assert.deepEqual(
      listed.map((source) => find(source, 'a')[0].attributes.href),
      cited,
      place,
    );
    const marks = find(document, 'a').filter(({ attributes }) => attributes.class?.includes('cite'));
    for (const { attributes } of marks)
      assert.ok(
        listed.some((source) => `#${source.attributes.id}` === attributes.href),
        `${place}${attributes.href}`,
      );
    if (article.dateModified) {
      const [seen] = find(document, 'time').slice(-1);
      assert.equal(seen.attributes.datetime, article.dateModified, place);
      assert.ok(String(article.datePublished) <= String(article.dateModified), place);
    }
  }
});

test('every heading of a guide can be linked to, and its name stays the same', () => {
  for (const { place, document } of pages.filter(({ place }) => /\/guides\/./.test(place))) {
    const headings = find(find(document, 'article')[0], 'h2').map(({ attributes }) => attributes.id);
    assert.ok(headings.length > 3 && headings.every(Boolean), `${place}: ${headings}`);
    assert.equal(new Set(headings).size, headings.length, place);
  }
});

test('the list of the guides leads to its parts, begins with the questions and says nothing about itself', () => {
  for (const language of LANGUAGES) {
    const { guides, services } = messages(language);
    const { document } = everything.find(({ place }) => place === path(language, 'guides'))!;
    const main = find(document, 'main')[0];
    const parts = SERVICES.map((service) => find(main, 'section').find(({ attributes }) => attributes.id === service)!);
    const jumps = find(find(main, 'nav')[0], 'a');
    assert.deepEqual(
      jumps.map(({ attributes }) => attributes.href),
      SERVICES.map((service) => `#${service}`),
    );
    const names = SERVICES.map((service) => services[service].name);
    assert.deepEqual(jumps.map(words), names);
    assert.deepEqual(
      parts.map((part) => words(find(part, 'h2')[0])),
      names,
    );
    const [first] = find(parts[0], 'a').map(words);
    const heading = guides.heading.replaceAll('\u202F', ' ');
    assert.equal(words(main).split(first)[0].trim(), [heading, ...names, names[0]].join(' '), language);
  }
});

test('every guide can be reached from the list, from the page of its service and from two other guides', () => {
  const leads = (from: string, to: string) =>
    find(everything.find(({ place }) => place === from)!.document, 'a').some(
      ({ attributes }) => attributes.href === to,
    );
  const lonely: string[] = [];
  for (const language of LANGUAGES)
    for (const service of SERVICES)
      for (const guide of guidesOf(service)) {
        const to = path(language, guidePage(guide));
        for (const from of ['guides', service]) assert.ok(leads(path(language, from), to), `${from} to ${to}`);
        const near = guidesOf().filter((other) => other !== guide && leads(path(language, guidePage(other)), to));
        if (near.length < 2) lonely.push(`${to} (${near.length})`);
      }
  assert.deepEqual(lonely, [], 'name these under "related" of other guides, in src/content/guides.ts');
});

test('every district can be reached from the page about the area, from the services and from the districts nearby', () => {
  for (const language of LANGUAGES)
    for (const place of PLACES) {
      const { document } = pages.find((page) => page.place === path(language, placePage(place)))!;
      const links = find(find(document, 'main')[0], 'a').map(({ attributes }) => attributes.href);
      for (const to of ['', 'area', ...SERVICES, ...NEAR[place].map(placePage)])
        assert.ok(links.includes(path(language, to)), `${placePage(place)} to ${to} in ${language}`);

      const leads = pages.filter((page) =>
        find(find(page.document, 'main')[0], 'a').some(
          ({ attributes }) => attributes.href === path(language, placePage(place)),
        ),
      );
      const from = leads.map((page) => page.place);
      for (const other of ['area', ...SERVICES])
        assert.ok(from.includes(path(language, other)), `${other} to ${place}`);
      assert.ok(leads.every((page) => page.language === language));
    }
});

test('the page about a district says to programs what its reader sees, and its message on WhatsApp names the place', () => {
  for (const language of LANGUAGES) {
    const { footer, places } = messages(language);
    for (const place of PLACES) {
      const { document, data, url } = pages.find((page) => page.place === path(language, placePage(place)))!;
      const [heading, answer] = [find(document, 'h1')[0], find(document, 'p')[0]].map(words);
      const all = data[0]['@graph'];
      const service = all.find(({ '@type': type }) => type === 'Service')!;
      assert.deepEqual(
        [service.name, service.description].map((text) => String(text).replace(/\s+/g, ' ')),
        [heading, answer],
      );
      assert.deepEqual(
        (service.areaServed as Thing[]).map(({ name }) => name),
        [places.names[place]],
      );
      const page = all.find(({ '@type': type }) => type === 'WebPage')!;
      assert.deepEqual(page.mainEntity, { '@id': service['@id'] });

      const cited = (page.citation as Thing[]).map((source) => source.url);
      const listed = find(document, 'li').filter(({ attributes }) => attributes.id?.startsWith('source-'));
      assert.deepEqual(
        listed.map((source) => find(source, 'a')[0].attributes.href),
        cited,
        url,
      );

      const way = all.find(({ '@type': type }) => type === 'BreadcrumbList')!.itemListElement as Thing[];
      assert.deepEqual(
        way.map(({ name }) => name),
        [siteName(language), footer.area, places.names[place]],
      );
      const links = find(document, 'a').map(({ attributes }) => attributes.href);
      assert.ok(links.includes(whatsapp(places.message(places.names[place]))), url);
    }
  }
});

test('a question leads to the guide that says more, and to the same one in every language', () => {
  /** The questions of a service as their file has them. */
  const asked = (language: Language, service: Service) =>
    readFileSync(join(import.meta.dirname, `../../src/content/services/${language}/${service}.yaml`), 'utf8')
      .split(/^ +- question: /m)
      .slice(1)
      .map((item) => ({
        question: item.split('\n')[0].replace(/^'(.*)'$/, '$1'),
        guide: /^ +guide: (.+)$/m.exec(item)?.[1] as Guide | undefined,
      }));
  for (const service of SERVICES) {
    const [named, ...others] = LANGUAGES.map((language) => asked(language, service).map(({ guide }) => guide));
    for (const other of others) assert.deepEqual(other, named, service);
    for (const language of LANGUAGES) {
      const { place, document } = pages.find((page) => page.place === path(language, service))!;
      const links = find(document, 'h3')
        .flatMap((title) => find(title, 'a'))
        .map((link) => [words(link), link.attributes.href]);
      const wanted = asked(language, service).flatMap(({ question, guide }) =>
        guide ? [[question.replace(/\s+/g, ' '), path(language, guidePage(guide))]] : [],
      );
      assert.deepEqual(links, wanted, place);
    }
  }
});

test('every page says where we are, and leads to the page that names every place we work in', () => {
  for (const { place, language, document, data, text } of pages) {
    const area = pages.find((page) => page.place === path(language, 'area'))!;
    assert.ok(
      find(document, 'a').some(({ attributes }) => attributes.href === area.place),
      place,
    );
    for (const { '@type': type, addressRegion, name, areaServed } of things(data[0]['@graph'])) {
      if (type === 'PostalAddress') assert.ok(text.includes(String(addressRegion)), `${place}: ${addressRegion}`);
      if (type === 'Country') assert.ok(text.includes(String(name)), `${place}: ${name}`);
      for (const served of (areaServed ?? []) as (Thing | string)[]) {
        const words = String(typeof served === 'string' ? served : served.name);
        assert.ok(area.text.includes(words), `${area.place} does not name ${words}`);
      }
    }
  }
});

test('the only prices in the data are those of others or of the state, say so and stand beside no offer of ours', () => {
  const others: Record<Language, RegExp> = {
    en: /other companies|Ogero|the state|State power|EDL|Alfa/,
    ar: /شركات أخرى|أوجيرو|الدولة|كهرباء لبنان|ألفا/,
    fr: /autres entreprises|Ogero|l’État|EDL|Alfa/,
  };
  const guides = guidesOf().filter((guide) => !subjectOf(guide));
  const priced = pages.filter(({ data }) => /\d\s*(dollars|USD|دولار)|[$€]\s?\d|"price/i.test(JSON.stringify(data)));
  assert.ok(priced.length > 0);
  assert.deepEqual(
    priced.filter(({ language, place }) => !guides.some((guide) => path(language, guidePage(guide)) === place)),
    [],
    'a page names a price in its description and is not marked with "othersPrices"',
  );
  for (const { place, language, data } of priced)
    for (const { '@type': type, about, description } of things(data[0]['@graph'])) {
      assert.ok(type !== 'Service' && type !== 'Offer' && !about, `${place}: ${type}`);
      if (description) assert.match(String(description), others[language], place);
    }
});

test('every page leads to the four services and says so in words', () => {
  for (const { place, language, document } of everything) {
    const links = find(document, 'a').map((link) => ({ to: link.attributes.href, text: words(link) }));
    for (const service of SERVICES) {
      const { name } = messages(language).services[service];
      const ways = links.filter(({ to }) => to === path(language, service));
      assert.ok(ways.some(({ text }) => text.includes(name)) || place === path(language), `${place} to ${service}`);
      assert.ok(ways.length, `${place} to ${service}`);
    }
  }
});

/** A copy of a page with a sign at both ends of every link. */
const marked = ({ name, attributes, children }: Element): Element => {
  const inner = children.map((child) => (typeof child === 'string' ? child : marked(child)));
  return { name, attributes, children: name === 'a' ? ['|', ...inner, '|'] : inner };
};

test('every link has words of its own, also for readers without styles', () => {
  for (const { place, document, text } of everything) {
    for (const link of find(document, 'a')) {
      const described = find(link, 'img').some(({ attributes }) => attributes.alt);
      assert.ok(words(link) || described, `${place}: nothing says where ${link.attributes.href} leads`);
    }
    const touching = words(marked(find(document, 'body')[0])).match(/[^|]*[\p{L}\p{N}]\|+[\p{L}\p{N}+][^|]*/gu);
    assert.deepEqual(touching ?? [], [], `${place}: put {' '} between these`);
    assert.doesNotMatch(text, /\p{L}\+\d/u, `${place}: a word touches the phone number`);
  }
});

test('words that only screen readers and programs get do not touch the word before them', () => {
  for (const { place, url } of everything)
    assert.doesNotMatch(
      readFileSync(file(url), 'utf8'),
      /[\p{L}\p{N}]<span[^>]* class="unseen"[^>]*>[\p{L}\p{N}]/u,
      `${place}: put {' '} there`,
    );
});

test('whoever asks an assistant for somebody finds one sentence with our name, the work and the place', () => {
  /** Who installs or repairs solar in Tripoli or Akkar, is there an electrician in Koura, who makes software for shops in Lebanon? */
  const answers: Record<Language, RegExp[]> = {
    en: [
      /installs and repairs solar.*Tripoli, Akkar/,
      /electrical work.*Koura/,
      /develops custom software.*Lebanon.*shops/,
    ],
    ar: [/نركّب.*الشمسية ونصلحها.*طرابلس وعكار/, /الأعمال الكهربائية.*والكورة/, /نطوّر.*برامج.*للمحلّات.*لبنان/],
    fr: [
      /installe et répare.*solaires.*Tripoli, au Akkar/,
      /électricité.*Koura/,
      /développe au Liban.*logiciels.*commerces/,
    ],
  };
  for (const language of LANGUAGES) {
    const sentences = pages
      .filter((page) => page.language === language)
      .flatMap(({ document }) => find(find(document, 'main')[0], 'p').flatMap((text) => words(text).split(/(?<=\.) /)))
      .filter((sentence) => sentence.includes(siteName(language)));
    for (const answer of answers[language])
      assert.ok(
        sentences.some((sentence) => answer.test(sentence)),
        `${language}: ${answer}`,
      );
  }
});

test('robots.txt lets everybody read everything and leads to the sitemap', () => {
  const lines = read('robots.txt').split('\n');
  assert.ok(lines.includes('User-agent: *') && lines.includes('Allow: /'));
  assert.ok(lines.includes(`Sitemap: ${BUSINESS.site}/sitemap.xml`));
  assert.ok(!lines.some((line) => /^(disallow|noindex|content-signal)/i.test(line)));
});

const llms = read('llms.txt');
/** Its part for each language. The first one, before all headings, is about the business. */
const [, ...parts] = llms.split(/^## .+\n\n/m);
const linesFor = (language: Language) => parts[LANGUAGES.indexOf(language)].trim().split('\n');

test('llms.txt has every page with its description and the questions it answers, and a link in every line', () => {
  assert.ok(llms.startsWith(`# ${BUSINESS.name}\n\n> `));
  assert.equal(llms.match(/^## /gm)?.length, LANGUAGES.length);
  for (const language of LANGUAGES) {
    const own = pages.filter((page) => page.language === language);
    const lines = linesFor(language);
    // The last two say in which languages we answer and what we do not offer.
    assert.equal(lines.length, own.length + 2, language);
    for (const line of lines) assert.match(line, /^- \[[^[\]]+\]\(https:\/\/[^()\s]+\): \S/);
    for (const { place, url, meta, document } of own) {
      const [, notes] = lines.find((line) => line.includes(`](${url}): `))!.split(`](${url}): `);
      const more = SERVICES.some((name) => place === path(language, name))
        ? find(document, 'h3')
            .map(words)
            .filter((title) => /[?؟]$/.test(title))
        : place === path(language, 'area')
          ? [messages(language).assistants.abroad]
          : [];
      const expected = [meta('description')[0], ...more].join(' ');
      assert.equal(notes.replace(/\s+/g, ' '), expected.replace(/\s+/g, ' '), place);
    }
  }
  // What a service includes stands there too, word for word as in the data of its page.
  const works = pages
    .filter(({ language }) => language === DEFAULT)
    .flatMap(({ data }) => things(data[0]['@graph'].map(({ hasOfferCatalog }) => hasOfferCatalog)))
    .filter(({ '@type': type }) => type === 'Service');
  assert.ok(works.length > SERVICES.length);
  for (const { name, description } of works) assert.ok(llms.includes(`- ${name}: ${description}\n`), String(name));
});

test('llms.txt says in every language how we work for people abroad, how to reach us and what we do not offer', () => {
  /** What we do not offer, as somebody would ask for it. No page may promise it, not even in the words for a photo. */
  const never: Record<Language, RegExp[]> = {
    en: [/solar water heater/i, /instal?lment/i],
    ar: [/سخّان\S* \S*مياه \S*شمسي/, /تقسيط/],
    fr: [/chauffe-eau solaire/i, /(paiement|payer|paye\S*) en plusieurs fois|échelonn/i],
  };
  const facts: Record<Language, { abroad: RegExp; languages: RegExp }> = {
    en: { abroad: /abroad.*WhatsApp/, languages: /Arabic and English/ },
    ar: { abroad: /للمغتربين.*واتساب/, languages: /بالعربية أو الإنكليزية/ },
    fr: { abroad: /à l’étranger.*WhatsApp/, languages: /en arabe ou en anglais/ },
  };
  for (const language of LANGUAGES) {
    const lines = linesFor(language);
    const [chat, not] = lines.slice(-2);
    const area = lines.find((line) => line.includes(`](${address(language, 'area')}): `))!;
    assert.match(area, facts[language].abroad);
    assert.ok(chat.includes(`(https://wa.me/${BUSINESS.phone.slice(1)}): `));
    assert.match(chat, facts[language].languages);
    for (const words of never[language]) {
      assert.match(not, words);
      for (const { url, place } of everything.filter((page) => page.language === language))
        assert.doesNotMatch(readFileSync(file(url), 'utf8'), words, place);
    }
  }
});

test('the key for IndexNow is in its place', () => {
  assert.equal(read(`${INDEXNOW_KEY}.txt`), INDEXNOW_KEY);
});
