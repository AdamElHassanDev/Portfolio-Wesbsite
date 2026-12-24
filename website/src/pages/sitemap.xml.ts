import { modified } from '../content/dates.ts';
import { sitemap } from '../content/site.ts';

export const GET = () => new Response(sitemap(modified));
