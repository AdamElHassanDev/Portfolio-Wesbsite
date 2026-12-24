import { sitemap } from '../content/site.ts';

export const GET = () => new Response(sitemap());
