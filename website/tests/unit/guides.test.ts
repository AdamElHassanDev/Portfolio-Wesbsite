// The guides: the list, the files, and how a text is taken apart.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SERVICES } from '../../src/content/business.ts';
import { GUIDES, guideOn, guidePage, guidesOf, relatedTo, subjectOf, type Guide } from '../../src/content/guides.ts';
import {
  cited,
  finish,
  followLinks,
  measured,
  placed,
  takeApart,
  unbroken,
  type Table,
} from '../../src/content/prose.ts';
import { pieces } from '../../src/content/words.ts';
import { LANGUAGES, type Language } from '../../src/i18n/languages.ts';

const SRC = join(import.meta.dirname, '../../src');

test('every guide in the list has its three files, and every file is in the list', () => {
  for (const language of LANGUAGES)
    assert.deepEqual(
      readdirSync(join(SRC, 'content/guides', language)).toSorted(),
      Object.keys(GUIDES)
        .map((name) => `${name}.md`)
        .toSorted(),
      `src/content/guides/${language} and the list in src/content/guides.ts`,
    );
});

test('an address is made of plain words, and a page knows its guide', () => {
  for (const name of guidesOf()) {
    assert.match(name, /^[a-z]+(-[a-z]+)*$/);
    assert.equal(guideOn(guidePage(name)), name);
  }
  assert.equal(guideOn('guides'), undefined);
  assert.equal(guideOn('solar'), undefined);
  assert.deepEqual(
    SERVICES.flatMap((service) => guidesOf(service)).toSorted(),
    guidesOf().toSorted(),
    'every guide belongs to one service',
  );
});

test('in the data a guide leads to its service, unless it says that the prices in it are not ours', () => {
  const says: Record<Language, RegExp> = {
    en: /\bnot (our prices|ours)\b/,
    ar: /ليست (أسعارنا|لنا)/,
    fr: /pas (nos prix|les nôtres)/,
  };
  for (const name of guidesOf())
    for (const language of LANGUAGES) {
      const text = readFileSync(join(SRC, 'content/guides', language, `${name}.md`), 'utf8');
      const service = says[language].test(text) ? undefined : GUIDES[name].service;
      assert.equal(subjectOf(name), service, `${name} in ${language}: see "othersPrices" in src/content/guides.ts`);
    }
});

test('a guide leads to three others: first the chosen ones, then its own service, never to itself', () => {
  const list = [
    { name: 'a', service: 'solar' },
    { name: 'b', service: 'solar', related: ['e'] },
    { name: 'c', service: 'electrical' },
    { name: 'd', service: 'solar' },
    { name: 'e', service: 'networks' },
  ] as unknown as Parameters<typeof relatedTo>[1];
  const related = (name: string) => relatedTo(name as Guide, list).join(' ');
  assert.equal(related('a'), 'b d c');
  assert.equal(related('b'), 'e d a');
  assert.equal(related('e'), 'a b c');
  assert.equal(relatedTo('a' as Guide, list!.slice(0, 1)).length, 0);
  for (const name of guidesOf()) assert.ok(!relatedTo(name).includes(name));
});

test('every related guide exists', () => {
  for (const [name, { related = [] }] of Object.entries(GUIDES) as [string, { related?: readonly string[] }][])
    for (const other of related) assert.ok(other in GUIDES && other !== name, `${name} leads to ${other}`);
});

const TABLE = `<table>
<thead>
<tr>
<th style="text-align: left">Wall</th>
<th style="text-align: right">Loss</th>
<th>What to do</th>
</tr>
</thead>
<tbody>
<tr>
<td style="text-align: left"><strong>Stone</strong>, 40 cm</td>
<td style="text-align: right">20 dB</td>
<td>One access point for each room behind it</td>
</tr>
</tbody>
</table>`;

test('a text becomes sections with their blocks', () => {
  const sections = takeApart(
    `<p>First.</p>\n<h2 id="why">Why?</h2>\n<p>So.</p>\n<ul>\n<li>one</li>\n</ul>\n${TABLE}\n<p>: By <em>rule</em>.</p>\n<p>{{floors}}</p>\n<p>Last.</p>`,
  );
  assert.deepEqual(
    sections.map(({ id, title, blocks }) => [id, title, blocks.map((block) => Object.keys(block)[0]).join(' ')]),
    [
      ['', '', 'html'],
      ['why', 'Why?', 'html table figure html'],
    ],
  );
  assert.deepEqual(placed(sections), ['floors']);
  const { table } = sections[1].blocks[1] as { table: Table };
  assert.deepEqual(table, {
    columns: ['Wall', 'Loss', 'What to do'],
    rows: [['<strong>Stone</strong>, 40 cm', '20 dB', 'One access point for each room behind it']],
    numbers: [false, true, false],
    caption: 'By <em>rule</em>.',
    fits: 'tablet',
    brief: true,
  });
});

test('ranges and sums stay together, in the text and in what is shown without one', () => {
  /** What belongs together stands in brackets. */
  const kept = (text: string, language: Language = 'en') =>
    finish(text, language, (number) => number)
      .replace(/<span class="amount">(.*?)<\/span>/g, '($1)')
      .replace(/<[^>]*>/g, '')
      .replace(/[\u00A0\u202F]/g, '~');
  assert.equal(kept('It costs 2,800 to 4,800 dollars.'), 'It costs (2,800 to 4,800~dollars).');
  assert.equal(
    kept('De 2\u202F800 à 3\u202F500 dollars, 12 à 14 panneaux', 'fr'),
    'De (2~800 à 3~500~dollars), (12 à 14~panneaux)',
  );
  assert.equal(kept('الكلفة من 2,800 إلى 4,800 دولار', 'ar'), 'الكلفة (من 2,800 إلى 4,800~دولار)');
  assert.equal(kept('بين 5,100 و5,850 دولارًا، و20 لوحًا', 'ar'), 'بين (5,100 و5,850~دولارًا)، و20~لوحًا');
  assert.equal(
    kept('between 25 and 50 A, and in 10 houses and 5 shops'),
    'between (25 and 50~A), and in 10~houses and 5~shops',
  );
  assert.equal(kept('20 to 30% [1]'), '(20 to 30%)~[1]');
  assert.equal(kept('30 × 54, so 12.5 ÷ 2.5 = 5 kW.'), '(30 ×~54), so (12.5 ÷~2.5 =~5~kW).');
  assert.equal(kept('(5,000 W ÷ 220 V)'), '((5,000~W ÷~220~V))');
  // The result of a long sum may stand on the next line, and nothing else.
  assert.equal(kept('385,000 + 150 × 50,382 = 7,942,300 LBP'), '(385,000 +~150 ×~50,382) =~7,942,300~LBP');
  assert.deepEqual(pieces('With Wi-Fi, 5 to 6 rooms'), [
    { text: 'With ' },
    { text: 'Wi-Fi', kind: 'whole' },
    { text: ', ' },
    { text: '5 to 6', kind: 'amount' },
    { text: ' rooms' },
  ]);
  assert.deepEqual(pieces('Minieh, Sir ed-Danniyeh'), [
    { text: 'Minieh, ' },
    { text: 'Sir ed-Danniyeh', kind: 'whole' },
  ]);
  // Without its last part the name of a standard would be read in the wrong order in Arabic.
  assert.deepEqual(pieces('معيار IEC 61215-1، 2021'), [
    { text: 'معيار ' },
    { text: 'IEC 61215-1', kind: 'whole' },
    { text: '، 2021' },
  ]);
  assert.deepEqual(pieces('IEC 62619:2022، متطلّبات'), [
    { text: 'IEC 62619:2022', kind: 'whole' },
    { text: '، متطلّبات' },
  ]);
});

test('a table stays a table on a phone when it is narrow enough', () => {
  const fits = (rows: string[][]) => {
    const cells = (row: string[], name: string) =>
      `<tr>${row.map((cell) => `<${name}>${cell}</${name}>`).join('')}</tr>`;
    const [head, ...body] = rows;
    const html = `<table>${cells(head, 'th')}${body.map((row) => cells(row, 'td')).join('')}</table>`;
    return (takeApart(html)[0].blocks[0] as { table: Table }).table.fits;
  };
  assert.equal(
    fits([
      ['What', 'What it means for you'],
      ['A', 'A long sentence that needs three lines on a phone'],
    ]),
    'small',
  );
  assert.equal(
    fits([
      ['Month', '5 A', '10 A', '15 A'],
      ['January', '1.1', '2.2', '3.3'],
    ]),
    'small',
  );
  assert.equal(
    fits([
      ['What', 'Where', 'Why'],
      ['A', 'On the wall beside the stairs', 'It is short'],
    ]),
    'tablet',
  );
  assert.equal(
    fits([
      ['Place', 'Day in December', 'Day from June to August', 'Whole year'],
      ['Sir ed-Danniyeh', '2.4', '5.7', '1,540'],
    ]),
    'phone',
  );
  // It would be 2 px too wide on the smallest phone.
  assert.equal(
    fits([
      ['Place and height', 'Day in December or January', 'Day from June to August', 'Whole year'],
      ['Batroun, 10\u00A0m, south of Anfeh', '2.6', '5.4', '1,560'],
    ]),
    'phone',
  );
  // Digits are wider than many letters, and a line ends at no space of an amount.
  const battery = (size: string, price: string) =>
    fits([
      ['Battery', 'Dollars', 'Per kWh', 'Shops'],
      [size, price, '105–135', '5'],
    ]);
  assert.equal(battery('14 to 16 kWh', 'a few'), 'small');
  assert.equal(battery('14 to 16 kWh', '1,650–2,200'), 'phone');
  assert.equal(battery('<span class="amount">14 to 16\u00A0kWh</span>', '1,650–2,200'), 'tablet');
  assert.equal(
    fits([
      ['GB per month', 'Mbps up to', 'LBP with VAT', 'Dollars'],
      ['1,000', '300', '3,885,000', '43.40'],
      ['Unlimited', '50', '2,497,500', '27.90'],
    ]),
    'phone',
  );
  // The place and the range stay whole, the last column may break between its words.
  const prices = (source: string) =>
    fits([
      ['Example', 'What it needs', 'Dollars, installed', 'Where the number is from'],
      [
        'Large house, 15 amperes',
        'An inverter, a refrigerator',
        '<span class="numbers">1\u202F800 à 2\u202F400</span>',
        source,
      ],
    ]);
  assert.equal(prices('An offer that anybody can read'), 'tablet');
  assert.equal(prices('Several manufacturers’ recommendations-in-writing'), 'laptop');
});

test('what a guide cannot have stops the build and says what to do', () => {
  const says = (html: string, advice: RegExp) => assert.throws(() => takeApart(html), advice, html);
  says('<p>See {{floors}} here.</p>', /line of its own/);
  says('<h1 id="x">x</h1>', /"heading"/);
  says('<p><img src="a.jpg" alt=""></p>', /figures/);
  says('<p>a<sup><a href="#x" data-footnote-ref>1</a></sup></p>', /source/);
  says(`<ul>\n<li>${TABLE.replace('<table>', '<table >')}</li>\n</ul>`, /inside a list/);
  says('<h2 id="a">A</h2>\n<h2 id="b">B</h2>\n<p>b</p>', /Nothing stands below the heading "A"/);
  says('<table><tr><th></th><th>b</th></tr><tr><td>a</td><td>b</td></tr></table>', /needs a name/);
});

test('names, numbers and sources are set the way they are read', () => {
  const source = (number: string) => `Source ${number}`;
  const en = finish('<p title="Wi-Fi 5 A">Wi-Fi at 2.4 GHz or 5–10 A, not 5 Apples [1].</p>', 'en', source);
  assert.equal(
    en,
    '<p title="Wi-Fi 5 A"><span class="whole">Wi-Fi</span> at 2.4\u00A0GHz or ' +
      '<span class="whole">5–10</span>\u00A0A, not 5\u00A0Apples\u202F<a class="cite" href="#source-1" aria-label="Source 1"><sup>[1]</sup></a>.</p>',
  );
  assert.equal(finish('على 2.4 GHz', 'ar', source), 'على <bdi dir="ltr">2.4\u00A0GHz</bdi>');
  assert.equal(finish('عنوان .com.lb في لبنان.', 'ar', source), 'عنوان <bdi dir="ltr">.com.lb</bdi> في لبنان.');
  assert.equal(finish('IEC 62619 وRCD', 'ar', source), '<span class="whole">IEC 62619</span> وRCD');
  assert.equal(finish('Où passe-t-il demain ?', 'fr', source), 'Où <span class="whole">passe-t-il</span> demain ?');
  assert.equal(
    finish('A wall [1] and a floor [2] [3].', 'en', (n) => n)
      .match(/\u202F+/g)
      ?.join('|').length,
    7,
  );
  assert.deepEqual(cited('<p>One [2]. <a href="/a[9]">Two</a> [1].</p>'), [2, 1]);
});

test('a number stays with what it counts, and percent is written as the language does it', () => {
  assert.equal(measured('20 cm leave 3 % of 5 GHz, 7 mice', 'en'), '20\u00A0cm leave 3% of 5\u00A0GHz, 7\u00A0mice');
  assert.equal(measured('5 or 10 at 220 V, 15 orders', 'en'), '5 or 10 at 220\u00A0V, 15\u00A0orders');
  assert.equal(measured('5 و10 أمتار أو 20 مترًا', 'ar'), '5 و10\u00A0أمتار أو 20\u00A0مترًا');
  assert.equal(measured('إلى 30,000 وأكثر أو 5 واط', 'ar'), 'إلى 30,000 وأكثر أو 5\u00A0واط');
  assert.equal(measured('10 كيلوواط ساعة في الساعة', 'ar'), '10\u00A0كيلوواط\u00A0ساعة في الساعة');
  assert.equal(measured('3%, 4 % et 5\u202F%', 'fr'), '3\u00A0%, 4\u00A0% et 5\u00A0%');
  assert.equal(measured('نحو 90 % أو 20%', 'ar'), 'نحو 90% أو 20%');
  assert.equal(measured('3 × 200 = 600', 'en'), '3 ×\u00A0200 =\u00A0600');
  // The name of a source stays as others wrote it.
  assert.equal(unbroken('5 % or 5% of 220 V'), '5\u00A0% or 5% of 220\u00A0V');
});

test('a link stays in its language, and a guide may be named before it is there', () => {
  const pages = ['', 'solar', 'guides/one'];
  const link = (to: string) => `<p><a href="${to}">it</a></p>`;
  const follow = (to: string, language: 'en' | 'ar' = 'en') => followLinks(link(to), language, pages);
  for (const to of ['/', '/solar/', '/guides/one/#why', 'https://example.com/ar/']) assert.equal(follow(to), link(to));
  assert.equal(follow('/ar/solar/', 'ar'), link('/ar/solar/'));
  assert.equal(follow('/guides/two/'), '<p>it</p>');
  // In Arabic "and" is a part of the word after it.
  assert.equal(
    followLinks('<p>هذا و<a href="/ar/solar/">ذاك</a></p>', 'ar', pages),
    '<p>هذا <a href="/ar/solar/">وذاك</a></p>',
  );
  assert.throws(() => follow('/solar/', 'ar'), /begin with \/ar\//);
  assert.throws(() => follow('/ar/solar/'), /begin with \//);
  assert.throws(() => follow('/solar'), /end with a slash/);
  assert.throws(() => follow('/prices/'), /leads nowhere/);
});
