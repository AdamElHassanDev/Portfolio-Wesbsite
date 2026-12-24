/** The languages of the site. English stands at the root, the others in their own folder. */
export const LANGUAGES = ['en', 'ar', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];

export const DEFAULT: Language = 'en';

/** Every language in its own words, for the language links. */
export const NAMES: Record<Language, string> = { en: 'English', ar: 'العربية', fr: 'Français' };

export const direction = (language: Language) => (language === 'ar' ? 'rtl' : 'ltr');

/** The address of a page in a language: path('ar', 'solar') is /ar/solar/. */
export const path = (language: Language, page = '') =>
  `/${[language === DEFAULT ? '' : language, page].filter(Boolean).join('/')}/`.replace('//', '/');

/** One build of a page for each language. Use it as getStaticPaths in every page. */
export const languagePaths = () =>
  LANGUAGES.map((language) => ({ params: { lang: language === DEFAULT ? undefined : language }, props: { language } }));
