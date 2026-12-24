// Hands the longer texts to the pages. A text that is missing in one language stops the build here.
import { getEntry, type CollectionEntry } from 'astro:content';
import { DEFAULT, languagePaths, type Language } from '../i18n/index.ts';
import type { Service } from './business.ts';

/** The languages whose longer texts are written. */
const WRITTEN: readonly Language[] = ['en'];

/** Like languagePaths, for pages with a text in src/content. */
export const textPaths = () => languagePaths().filter(({ props }) => WRITTEN.includes(props.language));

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

export async function pageText(language: Language, page: 'privacy'): Promise<CollectionEntry<'pages'>> {
  const text = await getEntry('pages', `${language}/${page}`);
  if (!text) throw new Error(`src/content/pages/${language}/${page}.md is missing.`);
  return text;
}
