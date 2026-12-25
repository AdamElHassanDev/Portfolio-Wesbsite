import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { SERVICES } from './content/business.ts';
import { JOBS, type Job } from './content/jobs.ts';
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
    questions: z.strictObject({ title: line, items: z.array(z.strictObject({ question: line, answer: line })).min(4) }),
  }),
});

/** Longer texts, for example the privacy page: src/content/pages/en/privacy.md. */
const pages = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/pages' }),
  schema: z.strictObject({ title: line, description: line.max(170) }),
});

/** What stands between the paragraphs of a guide. It is one of these four, each with the lines that belong to it. */
const KINDS = {
  /** One of our own photos or films, by its name in content/jobs.ts. It is described there. */
  photo: ['caption'],
  /** A picture of the day on the home page, by its service. */
  still: ['caption'],
  /** A file in src/assets/drawings/guides. */
  drawing: ['alt', 'caption'],
  /** A component of its own: see components/Figure.astro. */
  component: [],
} as const;
const kinds = Object.keys(KINDS) as (keyof typeof KINDS)[];

const figure = z
  .strictObject({
    photo: z.enum(Object.keys(JOBS) as [Job, ...Job[]]).optional(),
    still: z.enum(SERVICES).optional(),
    drawing: line.optional(),
    component: line.optional(),
    /** Describes the figure to somebody who cannot see it. */
    alt: line.optional(),
    caption: line.optional(),
    /** The words in a drawing, by the names that they have in its file. */
    words: z.record(z.string(), line).optional(),
  })
  .superRefine((value, context) => {
    const say = (message: string) => context.addIssue({ code: 'custom', message });
    const [kind, ...more] = kinds.filter((name) => value[name]);
    if (!kind || more.length) say(`A figure is one of these: ${kinds.join(', ')}`);
    else for (const name of KINDS[kind]) if (!value[name]) say(`A ${kind} needs "${name}"`);
  });

/** Letters that Google shows. */
const between = (least: number, most: number) =>
  line.min(least, `is shorter than ${least} letters`).max(most, `is longer than ${most} letters`);
const countWords = (text: string) => text.split(/\s+/).length;

/** One question and its answer: src/content/guides/en/wifi-stone-house.md. The list stands in content/guides.ts. */
const guides = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/guides' }),
  schema: z.strictObject({
    service: z.enum(SERVICES),
    /** What people type, for search engines. Without the name of the business. */
    title: between(20, 60),
    description: between(70, 155),
    /** The question. */
    heading: line.max(100, 'is longer than 100 letters'),
    /** The whole answer. Search engines and assistants quote it. */
    answer: line.refine(
      (text) => countWords(text) >= 30 && countWords(text) <= 75,
      'An answer has 40 to 70 words. Less is no answer, and more is not read.',
    ),
    figures: z.record(z.string(), figure).default({}),
    sources: z
      .array(
        z.strictObject({
          /** The publisher and the title. */
          name: line,
          url: z.url({ protocol: /^https?$/ }),
          /** Of the source, or of the day on which we read it. */
          date: z.coerce.date().max(new Date(), 'lies in the future'),
          /** Of its name, when that is not the language of the guide. */
          language: z.enum(LANGUAGES).optional(),
        }),
      )
      .min(1, 'A guide needs at least one source'),
  }),
});

export const collections = { services, pages, guides };
