// The texts of all three languages: complete, translated, and in the voice of the business.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { BUSINESS, SERVICES } from '../../src/content/business.ts';
import { PLACES } from '../../src/content/places.ts';
import { DEFAULT, LANGUAGES, messages, type Language } from '../../src/i18n/index.ts';
import { NAMES, WHATSAPP } from '../e2e/contract.ts';

const CONTENT = join(import.meta.dirname, '../../src/content');
const OTHERS = LANGUAGES.filter((language) => language !== DEFAULT);

/** Every text with the place where it stands, for example "services.solar.ask". */
type Texts = [place: string, text: string][];

function collect(value: unknown, place = ''): Texts {
  if (typeof value === 'string') return [[place, value]];
  // A text around a name or a number.
  if (typeof value === 'function') return [[place, value(7)]];
  return Object.entries(value as object).flatMap(([key, inner]) => collect(inner, place ? `${place}.${key}` : key));
}

/** Lines that nobody reads: marks, names of files and figures, and the sources, which keep the words of others. */
const UNREAD =
  /^---$|^\|[-:| ]+\|$|^\{\{.*\}\}$|^\s*(service|place|url|date|language|photo|component|guide): .*|^ {2}- name: .*/;

/** The lines of the longer texts, without their keys, the signs of Markdown and the addresses of links. */
const longTexts = (language: Language): Texts =>
  ['services', 'pages', 'guides', 'places'].flatMap((folder) =>
    readdirSync(join(CONTENT, folder, language)).flatMap((file) =>
      readFileSync(join(CONTENT, folder, language, file), 'utf8')
        .split('\n')
        .map((line, i): Texts[number] => [
          `${folder}/${language}/${file}:${i + 1}`,
          line
            .replace(UNREAD, '')
            .replace(/^\s*(- |\d+\. |#+ |: )?([a-z]+:(?=\s|$))?\s*/i, '')
            .replace(/\]\([^)]*\)/g, ']')
            .replace(/^'(.*)'$/, '$1'),
        ])
        .filter(([, text]) => text),
    ),
  );

const texts = Object.fromEntries(
  LANGUAGES.map((language) => [language, [...collect(messages(language)), ...longTexts(language)]]),
) as Record<Language, Texts>;

/** The places whose text has something it should not have. */
const wrong = (language: Language, pattern: RegExp) =>
  texts[language].filter(([, text]) => pattern.test(text)).map(([place, text]) => `${place}: ${text}`);

const withoutNames = (text: string) => NAMES.reduce((rest, name) => rest.replaceAll(name, ''), text);

test('every language has the same texts, and none is empty', () => {
  const places = (language: Language) =>
    collect(messages(language))
      .map(([place]) => place)
      .sort();
  for (const language of LANGUAGES) {
    assert.deepEqual(places(language), places(DEFAULT), language);
    assert.deepEqual(wrong(language, /^\s*$|^\s|\s$| {2}/), []);
  }
});

test('every service and every longer page is written in every language', () => {
  const files = (folder: string, language: Language) => readdirSync(join(CONTENT, folder, language)).sort();
  for (const language of LANGUAGES) {
    assert.deepEqual(files('services', language), SERVICES.map((name) => `${name}.yaml`).sort(), language);
    assert.deepEqual(files('pages', language), files('pages', DEFAULT), language);
    assert.deepEqual(files('guides', language), files('guides', DEFAULT), language);
    assert.deepEqual(files('places', language), PLACES.map((name) => `${name}.md`).sort(), language);
  }
});

test('no English is left in Arabic and French', () => {
  assert.deepEqual(
    texts.ar.filter(([, text]) => /[a-z]{2}/i.test(withoutNames(text))),
    [],
    'Latin letters in Arabic',
  );
  // Small words that French does not have.
  assert.deepEqual(wrong('fr', /\b(the|and|with|your?|from|is|are|of|to)\b/i), []);
  const english = new Set(
    texts[DEFAULT].map(([, text]) => text).filter((text) => /\p{L}\s+\p{L}/u.test(withoutNames(text))),
  );
  for (const language of OTHERS)
    assert.deepEqual(
      texts[language].filter(([, text]) => english.has(text)),
      [],
      language,
    );
});

test('every button that opens WhatsApp says so, and every first message is its own', () => {
  for (const language of LANGUAGES) {
    const { actions, services, message } = messages(language);
    for (const label of [actions.whatsapp, ...SERVICES.map((name) => services[name].ask)])
      assert.match(label, new RegExp(WHATSAPP), language);
    const first = [message, ...SERVICES.map((name) => services[name].message)];
    assert.equal(new Set(first).size, first.length, `${language}: we would not know what somebody asks about`);
  }
});

test('the voice stays calm and nothing is unfinished', () => {
  for (const language of LANGUAGES) {
    assert.deepEqual(wrong(language, /[!—]|\s[-–]\s/), [], 'shouting or dashes');
    assert.deepEqual(wrong(language, /\p{L}'|'\p{L}|"/u), [], 'typewriter quotes');
    assert.deepEqual(wrong(language, /todo|tbd|lorem|\bxx+\b|\?\?|\.\.\./i), [], 'unfinished');
  }
});

test('phone number and address stand only in business.ts', () => {
  const [phone, host] = [BUSINESS.phone.slice(-6), new URL(BUSINESS.site).hostname];
  for (const language of LANGUAGES)
    assert.deepEqual(
      texts[language].filter(([, text]) => text.replace(/\D/g, '').includes(phone) || text.includes(host)),
      [],
    );
});
