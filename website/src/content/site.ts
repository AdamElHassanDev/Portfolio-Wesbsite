// The site as others see it: its name, its pages and their full addresses.
// The language links, the sitemap and the structured data are all made from this one list.
import { DEFAULT, LANGUAGES, path, type Language } from '../i18n/languages.ts';
import { BUSINESS, SERVICES } from './business.ts';
import { guidePage, guidesOf } from './guides.ts';
import { placePage, PLACES } from './places.ts';

/** Every page without its language, as in path(). '' is the home page. */
export const PAGES = [
  '',
  ...SERVICES,
  'area',
  ...PLACES.map(placePage),
  'guides',
  ...guidesOf().map(guidePage),
  'privacy',
] as const;
export type PageName = (typeof PAGES)[number];

/** Stops the build when a page is missing in the list above. Without this, search engines would never hear of it. */
export function known(page: string): PageName {
  const name = PAGES.find((listed) => listed === page);
  if (name === undefined) throw new Error(`Add the page "${page}" to PAGES in src/content/site.ts`);
  return name;
}

/** The name of the business in the letters of the page. */
export const siteName = (language: Language) => (language === 'ar' ? BUSINESS.arabicName : BUSINESS.name);

/** A title for chats, which show the address of the site next to it: "Solar | ElHassan Services" becomes "Solar". */
export const chatTitle = (language: Language, title: string) => title.replace(` | ${siteName(language)}`, '');

/** The full address of a file or a page, as search engines and chats need it. */
export const absolute = (file: string) => new URL(file, BUSINESS.site).href;
export const address = (language: Language, page: PageName = '') => absolute(path(language, page));

/** Shows IndexNow that an announcement comes from us. It stands at /<key>.txt for everybody, so it is no secret. */
export const INDEXNOW_KEY = '0d24540e31328064f4989cf8119f0e38';

/** The same page in every language. x-default is for readers of any other language. */
export const alternates = (page: PageName) => [
  ...LANGUAGES.map((language) => ({ hreflang: language as string, href: address(language, page) })),
  { hreflang: 'x-default', href: address(DEFAULT, page) },
];

/** All pages with their other languages, for sitemap.xml, and when their texts last changed, if that is known. */
export function sitemap(modified: (language: Language, page: PageName) => string | undefined) {
  const page = (language: Language, name: PageName) => {
    const date = modified(language, name);
    return [
      '<url>',
      `<loc>${address(language, name)}</loc>`,
      ...(date ? [`<lastmod>${date}</lastmod>`] : []),
      ...alternates(name).map(
        ({ hreflang, href }) => `<xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`,
      ),
      '</url>',
    ];
  };
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...PAGES.flatMap((name) => LANGUAGES.flatMap((language) => page(language, name))),
    '</urlset>',
    '',
  ].join('\n');
}
