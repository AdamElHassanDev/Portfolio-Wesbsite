import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { SERVICES } from './content/business.ts';
import { GUIDES, type Guide } from './content/guides.ts';
import { JOBS, type Job } from './content/jobs.ts';
import { DISTRICTS } from './content/places.ts';
import { LANGUAGES } from './i18n/languages.ts';

const line = z.string().trim().min(1);

/** One page for each service and language: src/content/services/en/solar.yaml. */
const services = defineCollection({
  loader: glob({ pattern: '*/*.yaml', base: './src/content/services' }),
  schema: z.strictObject({
    service: z.enum(SERVICES),
    /** For search engines and link previews. */
    title: line,
    description: line.max(170),
    heading: line,
    intro: line,
    /** What we do, in the words of a customer. */
    work: z.strictObject({ title: line, items: z.array(z.strictObject({ title: line, text: line })).min(3) }),
    /** Belongs to the numbered dots on the drawing of the house. */
    parts: z.strictObject({
      title: line,
      text: line,
      items: z.array(z.strictObject({ title: line, text: line })).min(3),
    }),
    questions: z.strictObject({
      title: line,
      items: z
        .array(
          z.strictObject({
            question: line,
            answer: line,
            /** The guide that says more, by its name in content/guides.ts. The question leads there. */
            guide: z.enum(Object.keys(GUIDES) as [Guide, ...Guide[]]).optional(),
          }),
        )
        .min(4),
    }),
  }),
});

/** Longer texts, for example the privacy page: src/content/pages/en/privacy.md. */
const pages = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/pages' }),
  schema: z.strictObject({ title: line, description: line.max(170) }),
});

/** What stands between the paragraphs of a guide: one of our photos, or a component that draws or calculates. */
const figure = z
  .strictObject({
    /** A photo or a film, by its name in content/jobs.ts. It is described there. */
    photo: z.enum(Object.keys(JOBS) as [Job, ...Job[]]).optional(),
    /** See components/Figure.astro. */
    component: line.optional(),
    /** Describes a drawing to somebody who cannot see it. */
    alt: line.optional(),
    caption: line.optional(),
    /** The words in a drawing, by the names that its component has for them. */
    words: z.record(z.string(), line).default({}),
  })
  .superRefine(({ photo, component, alt, caption, words }, context) => {
    const say = (message: string) => context.addIssue({ code: 'custom', message });
    if (!photo === !component) say('A figure is either a "photo" or a "component"');
    if (photo && !caption) say('A photo needs a "caption"');
    if (photo && (alt || Object.keys(words).length)) say('A photo has only a "caption": jobs.ts describes it');
    if (component && !alt !== !caption) say('A drawing needs "alt" and "caption"');
  });

/** Letters that Google shows. */
const between = (least: number, most: number) =>
  line.min(least, `is shorter than ${least} letters`).max(most, `is longer than ${most} letters`);
/** A narrow space stands inside of a number or before a sign: neither of the two begins a word there. */
const countWords = (text: string) => text.split(/[^\S\u202f]+/).length;

/** The whole answer. Search engines and assistants quote it. */
const answer = (most: number) =>
  line.refine(
    (text) => countWords(text) >= 30 && countWords(text) <= most,
    `An answer has 30 to ${most} words. Less is no answer, and more is not read.`,
  );

/** What a guide and the page about a district have in common. */
const article = {
  /** What people type, for search engines. Without the name of the business. */
  title: between(20, 60),
  description: between(70, 155),
  /** The question. */
  heading: line.max(100, 'is longer than 100 letters'),
  figures: z.record(z.string(), figure).default({}),
  sources: z
    .array(
      z.strictObject({
        /** The publisher and the title. */
        name: line,
        url: z.url({ protocol: /^https?$/ }),
        /** Of the source, or of the day on which we read it. */
        date: z.coerce.date().max(new Date(), 'lies in the future'),
        /** Of its name, when that is not the language of the text. */
        language: z.enum(LANGUAGES).optional(),
      }),
    )
    .min(1, 'A text needs at least one source'),
};

/** One question and its answer: src/content/guides/en/wifi-stone-house.md. The list stands in content/guides.ts. */
const guides = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/guides' }),
  schema: z.strictObject({ service: z.enum(SERVICES), ...article, answer: answer(75) }),
});

/** What we do in one district: src/content/places/en/akkar.md. The list stands in content/places.ts. */
const places = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/places' }),
  schema: z.strictObject({ place: z.enum(DISTRICTS), ...article, answer: answer(60) }),
});

export const collections = { services, pages, guides, places };
