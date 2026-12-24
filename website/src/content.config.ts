import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { SERVICES } from './content/business.ts';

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

export const collections = { services, pages };
