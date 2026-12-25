// The guides: the list, the files, and how a text and a drawing are taken apart.
import assert from 'node:assert/strict';
import { globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SERVICES } from '../../src/content/business.ts';
import { readDrawing } from '../../src/content/drawing.ts';
import { GUIDES, guideOn, guidePage, guidesOf, relatedTo, type Guide } from '../../src/content/guides.ts';
import { cited, finish, followLinks, measured, placed, takeApart, type Table } from '../../src/content/prose.ts';
import { LANGUAGES } from '../../src/i18n/languages.ts';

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
    wide: true,
  });
});

test('a table stays a table on a phone when it is narrow enough', () => {
  const wide = (rows: string[][]) => {
    const cells = (row: string[], name: string) =>
      `<tr>${row.map((cell) => `<${name}>${cell}</${name}>`).join('')}</tr>`;
    const [head, ...body] = rows;
    const html = `<table>${cells(head, 'th')}${body.map((row) => cells(row, 'td')).join('')}</table>`;
    return (takeApart(html)[0].blocks[0] as { table: Table }).table.wide;
  };
  assert.equal(
    wide([
      ['What', 'What it means for you'],
      ['A', 'A long sentence that needs three lines on a phone'],
    ]),
    false,
  );
  assert.equal(
    wide([
      ['Month', '5 A', '10 A', '15 A'],
      ['January', '1.1', '2.2', '3.3'],
    ]),
    false,
  );
  assert.equal(
    wide([
      ['What', 'Where', 'Why'],
      ['A', 'On the wall beside the stairs', 'It is short'],
    ]),
    true,
  );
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
    '<p title="Wi-Fi 5 A"><span class="whole">Wi-Fi</span> at 2.4\u00A0GHz or 5–10\u00A0A, not 5 Apples' +
      '\u202F<a class="cite" href="#source-1" aria-label="Source 1"><sup>[1]</sup></a>.</p>',
  );
  assert.equal(finish('على 2.4 GHz', 'ar', source), 'على <bdi dir="ltr">2.4\u00A0GHz</bdi>');
  assert.equal(
    finish('A wall [1] and a floor [2] [3].', 'en', (n) => n)
      .match(/\u202F+/g)
      ?.join('|').length,
    7,
  );
  assert.deepEqual(cited('<p>One [2]. <a href="/a[9]">Two</a> [1].</p>'), [2, 1]);
});

test('a number stays with its unit, and percent is written as the language does it', () => {
  assert.equal(measured('20 cm leave 3 % of 5 GHz, 7 mice', 'en'), '20\u00A0cm leave 3% of 5\u00A0GHz, 7 mice');
  assert.equal(measured('3%, 4 % et 5\u202F%', 'fr'), '3\u00A0%, 4\u00A0% et 5\u00A0%');
  assert.equal(measured('نحو 90 % أو 20%', 'ar'), 'نحو 90% أو 20%');
});

test('a link stays in its language, and a guide may be named before it is there', () => {
  const pages = ['', 'solar', 'guides/one'];
  const link = (to: string) => `<p><a href="${to}">it</a></p>`;
  const follow = (to: string, language: 'en' | 'ar' = 'en') => followLinks(link(to), language, pages);
  for (const to of ['/', '/solar/', '/guides/one/#why', 'https://example.com/ar/']) assert.equal(follow(to), link(to));
  assert.equal(follow('/ar/solar/', 'ar'), link('/ar/solar/'));
  assert.equal(follow('/guides/two/'), '<p>it</p>');
  assert.throws(() => follow('/solar/', 'ar'), /begin with \/ar\//);
  assert.throws(() => follow('/ar/solar/'), /begin with \//);
  assert.throws(() => follow('/solar'), /end with a slash/);
  assert.throws(() => follow('/prices/'), /leads nowhere/);
});

const drawing = (inside: string, box = '0 0 640 400') => readDrawing(`<svg viewBox="${box}">${inside}</svg>`);

test('a drawing hands over its shapes and the places of its words', () => {
  const { width, height, shapes, labels } = drawing(
    '\n<!-- a wall -->\n<g class="line"> <path d="M0 0H9"/> </g>\n<text x="160" y="100" class="middle">{router}</text>',
  );
  assert.deepEqual([width, height], [640, 400]);
  assert.equal(shapes, '<g class="line"><path d="M0 0H9"/></g>');
  assert.deepEqual(labels, [{ word: 'router', x: 0.25, y: 0.25, kinds: ['middle'] }]);
});

test('a drawing leaves colours, letters and words to the page', () => {
  assert.throws(() => drawing('<path d="M0 0" fill="#f00"/>'), /has "fill"/);
  assert.throws(() => drawing('<g style="opacity:0"/>'), /has "style"/);
  assert.throws(() => drawing('<image href="a.png"/>'), /has "image"/);
  assert.throws(() => drawing('<g class="blue"/>'), /class "blue"/);
  assert.throws(() => drawing('<text x="1" y="1">Router</text>'), /Write \{name\}/);
  assert.throws(() => drawing('<text x="1">{router}</text>'), /needs x and y/);
  assert.throws(() => drawing('<g/>', '10 0 5 5'), /viewBox/);
});

test('every drawing that a guide names can be used', () => {
  for (const file of globSync('content/guides/*/*.md', { cwd: SRC }))
    for (const [, name] of readFileSync(join(SRC, file), 'utf8').matchAll(/^ {4}drawing: ([\w-]+)$/gm))
      assert.doesNotThrow(
        () => readDrawing(readFileSync(join(SRC, 'assets/drawings/guides', `${name}.svg`), 'utf8')),
        `${file}: ${name}`,
      );
});
