// Hands the longer texts to the pages. A text that is missing in one language stops the build here.
import { getEntry, type CollectionEntry } from 'astro:content';
import { DEFAULT, messages, type Language } from '../i18n/index.ts';
import type { Service } from './business.ts';
import { GUIDES, type Guide } from './guides.ts';
import type { Place } from './places.ts';
import { cited, finish, followLinks, measured, placed, takeApart, type Section } from './prose.ts';
import { PAGES } from './site.ts';

/** Everything on a service page. The questions, for example, are in serviceText('en', 'solar').questions.items. */
export async function serviceText(language: Language, service: Service): Promise<CollectionEntry<'services'>['data']> {
  const file = `src/content/services/${language}/${service}.yaml`;
  const text = (await getEntry('services', `${language}/${service}`))?.data;
  if (!text) throw new Error(`${file} is missing.`);
  if (text.service !== service) throw new Error(`${file} says it is about ${text.service}.`);

  const { items } = language === DEFAULT ? text.parts : (await serviceText(DEFAULT, service)).parts;
  if (text.parts.items.length !== items.length)
    throw new Error(`${file} needs ${items.length} parts, one for each dot on the drawing.`);
  return text;
}

/** The parts of a text, with everything set the way a reader wants it. */
const sectionsOf = (html: string, language: Language) =>
  takeApart(followLinks(finish(html, language, messages(language).guides.source), language, PAGES));

/** A page that is only text, set like the text of a guide. */
export async function pageText(language: Language, page: 'area' | 'privacy') {
  const file = `src/content/pages/${language}/${page}.md`;
  const entry = await getEntry('pages', `${language}/${page}`);
  if (!entry) throw new Error(`${file} is missing.`);
  try {
    return { ...entry.data, sections: sectionsOf(entry.rendered?.html ?? '', language) };
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
  }
}

/** The folders with texts that have an answer at their top and sources at their end. */
type Folder = 'guides' | 'places';
type Data<From extends Folder> = CollectionEntry<From>['data'];
export type Figure = Data<Folder>['figures'][string];
export type Source = Data<Folder>['sources'][number];

/** The question, its short answer and the whole text of a guide. */
export async function guideText(language: Language, guide: Guide) {
  const text = await articleText('guides', language, guide);
  const { service } = GUIDES[guide];
  if (text.service !== service)
    throw new Error(`The guide "${guide}" is about ${service} in src/content/guides.ts, and not in ${language}.`);
  return text;
}

/** What we do in a district, first in short. */
export async function placeText(language: Language, place: Place) {
  const text = await articleText('places', language, place);
  if (text.place !== place) throw new Error(`src/content/places/${language}/${place}.md is about ${text.place}.`);
  return text;
}

/** All of it, set like the texts of the other pages. The first section below the answer has no heading. */
async function articleText<From extends Folder>(folder: From, language: Language, name: string) {
  const file = `src/content/${folder}/${language}/${name}.md`;
  const wrong = (message: string, cause?: unknown) => new Error(`${file}: ${message}`, { cause });
  const entry = await getEntry(folder, `${language}/${name}`);
  if (!entry) throw new Error(`${file} is missing.`);
  const data: Data<From> = entry.data;

  const html = entry.rendered?.html ?? '';
  const unknown = cited(html).find((number) => !data.sources[number - 1]);
  if (unknown !== undefined) throw wrong(`[${unknown}] needs an entry in "sources". There are ${data.sources.length}.`);

  let sections: Section[];
  try {
    sections = sectionsOf(html, language);
  } catch (error) {
    throw wrong((error as Error).message, error);
  }
  const names = placed(sections);
  for (const name of new Set([...names, ...Object.keys(data.figures)])) {
    const times = names.filter((other) => other === name).length;
    if (!data.figures[name]) throw wrong(`{{${name}}} needs an entry in "figures".`);
    if (times !== 1) throw wrong(`the figure "${name}" stands in the text ${times} times. It needs one {{${name}}}.`);
  }
  if (language !== DEFAULT) {
    /** The figures and their words, for example "floors" and "floors.router". */
    const parts = (figures: Record<string, Figure>) =>
      Object.entries(figures).flatMap(([name, { words }]) => [
        name,
        ...Object.keys(words).map((word) => `${name}.${word}`),
      ]);
    const original: Data<From> | undefined = (await getEntry(folder, `${DEFAULT}/${name}`))?.data;
    const [ours, others] = [data.figures, original?.figures ?? {}].map(parts);
    const different = [...ours, ...others].find((name) => !ours.includes(name) || !others.includes(name));
    if (different)
      throw wrong(`every language has the same figures and words, and "${different}" is not in all of them.`);
  }

  const say = (text: string) => measured(text, language);
  const sayAll = (words: Record<string, string>) =>
    Object.fromEntries(Object.entries(words).map(([name, word]) => [name, say(word)]));
  const { title, description, heading, answer } = data;
  return {
    ...data,
    title: say(title),
    description: say(description),
    heading: say(heading),
    answer: say(answer),
    figures: Object.fromEntries(
      Object.entries(data.figures).map(([name, { words, ...figure }]) => [
        name,
        {
          ...figure,
          alt: figure.alt && say(figure.alt),
          caption: figure.caption && say(figure.caption),
          words: sayAll(words),
        },
      ]),
    ),
    sections,
  };
}
