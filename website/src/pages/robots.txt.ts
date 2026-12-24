import { absolute } from '../content/site.ts';

// The star stands for every search engine, assistant and chat, also for those that do not exist yet.
const TEXT = `# Everybody may read everything.
User-agent: *
Allow: /

Sitemap: ${absolute('/sitemap.xml')}
`;

export const GET = () => new Response(TEXT);
