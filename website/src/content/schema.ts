// What search engines and assistants read about the business, in the words of schema.org.
// Only facts that also stand on the pages: data that visitors cannot see is not trusted.
import { LANGUAGES, messages, type Language } from '../i18n/index.ts';
import { BUSINESS, SERVICES, whatsapp, type Service } from './business.ts';
import { absolute, address, siteName, type PageName } from './site.ts';

export interface Thing {
  '@type': string;
  '@id'?: string;
  [property: string]: unknown;
}

export interface Graph {
  '@context': 'https://schema.org';
  '@graph': Thing[];
}

export interface PageFacts {
  language: Language;
  page: PageName;
  title: string;
  description: string;
  /** The full address of the picture that people see when the page is sent in a chat. */
  image: string;
  /** When its texts last changed, if that is known. */
  modified?: string;
  /** The first words of the page about a service. */
  intro?: string;
  /** What this service includes, as it stands on its page. */
  work?: { title: string; items: { title: string; text: string }[] };
  /** The full addresses of our photos on this page. */
  photos?: string[];
  /** Only on the page of a guide. */
  article?: ArticleFacts;
}

export interface ArticleFacts {
  service: Service;
  /** The question. */
  heading: string;
  /** The text was first there on this day, if that is known. */
  published?: string;
  sources: { name: string; url: string }[];
}

const HOME = address('en');
/** One business and one site stand behind all pages and languages, so each has a single identifier. */
const BUSINESS_ID = `${HOME}#business`;
const WEBSITE_ID = `${HOME}#website`;
const serviceId = (language: Language, name: Service) => `${address(language, name)}#service`;

/** Where the business is based. There is no street: nobody can visit it, it comes to the customer. */
const REGION: Record<Language, string> = { en: 'North Lebanon', ar: 'شمال لبنان', fr: 'Liban-Nord' };

const lebanon = (language: Language): Thing => ({
  '@type': 'Country',
  name: new Intl.DisplayNames(language, { type: 'region' }).of('LB'),
});

/** Where we work. The region comes first: whoever searches there should find somebody from there. */
const area = (language: Language): Thing[] => [
  { '@type': 'AdministrativeArea', name: REGION[language] },
  lebanon(language),
];

/**
 * schema.org has no type for solar, networks or software companies. Electrician is the closest one: a business
 * that works in homes and buildings. The other services are named in the offers.
 */
function business(language: Language): Thing {
  return {
    '@type': 'Electrician',
    '@id': BUSINESS_ID,
    name: BUSINESS.name,
    alternateName: BUSINESS.arabicName,
    url: HOME,
    logo: absolute('/icon-512.png'),
    telephone: BUSINESS.phone,
    email: BUSINESS.email,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      telephone: BUSINESS.phone,
      email: BUSINESS.email,
      url: whatsapp(messages(language).message),
      availableLanguage: ['ar', 'en'],
    },
    address: { '@type': 'PostalAddress', addressRegion: REGION[language], addressCountry: 'LB' },
    areaServed: area(language),
    knowsLanguage: ['ar', 'en'],
    ...(BUSINESS.profiles.length > 0 && { sameAs: BUSINESS.profiles }),
  };
}

/** What only the home page says about the business: everything it does, in one sentence and as a list. */
const portrait = (language: Language) => ({
  description: messages(language).open.text,
  makesOffer: SERVICES.map((name): Thing => ({ '@type': 'Offer', itemOffered: service(language, name) })),
});

function service(language: Language, name: Service, { intro, work }: Pick<PageFacts, 'intro' | 'work'> = {}): Thing {
  const text = messages(language).services[name];
  return {
    '@type': 'Service',
    '@id': serviceId(language, name),
    name: text.name,
    description: intro ?? text.sentence,
    url: address(language, name),
    provider: { '@id': BUSINESS_ID },
    // Software is made for customers anywhere, so it has no area.
    ...(name !== 'software' && { areaServed: area(language) }),
    ...(work && {
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: work.title,
        itemListElement: work.items.map(({ title, text: what }): Thing => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: title, description: what },
        })),
      },
    }),
  };
}

const website: Thing = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: HOME,
  name: BUSINESS.name,
  // Best first. Google shows one of them above a result, and the domain is what it falls back to.
  alternateName: [BUSINESS.arabicName, new URL(HOME).host],
  inLanguage: LANGUAGES,
  publisher: { '@id': BUSINESS_ID },
};

/** The way from the home page to this one, or nothing where it is a single step that says little. */
function breadcrumbs({ language, page, article }: PageFacts): Thing | undefined {
  const { guides, services } = messages(language);
  const name = SERVICES.find((known) => known === page);
  const steps: [name: string, page: PageName][] = name
    ? [[services[name].name, name]]
    : page === 'guides'
      ? [[guides.name, page]]
      : article
        ? [
            [guides.name, 'guides'],
            [article.heading, page],
          ]
        : [];
  if (!steps.length) return undefined;
  return {
    '@type': 'BreadcrumbList',
    '@id': `${address(language, page)}#breadcrumbs`,
    itemListElement: [[siteName(language), ''] as (typeof steps)[number], ...steps].map(([name, step], i): Thing => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: { '@id': address(language, step) },
    })),
  };
}

/** A guide, written and published by the business. */
function guide(facts: PageFacts, { service, heading, published, sources }: ArticleFacts): Thing[] {
  const { language, page, description, image, photos: [photo = image] = [], modified } = facts;
  const url = address(language, page);
  const about = { '@id': serviceId(language, service) };
  return [
    {
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: heading,
      description,
      inLanguage: language,
      ...(published && { datePublished: published }),
      ...(modified && { dateModified: modified }),
      author: { '@id': BUSINESS_ID },
      publisher: { '@id': BUSINESS_ID },
      about,
      citation: sources.map(({ name, url }): Thing => ({ '@type': 'CreativeWork', name, url })),
      image: photo,
      isPartOf: { '@id': url },
      mainEntityOfPage: { '@id': url },
    },
    // The page of the service describes it. Here it only has a name.
    {
      '@type': 'Service',
      ...about,
      name: messages(language).services[service].name,
      url: address(language, service),
      provider: { '@id': BUSINESS_ID },
    },
  ];
}

/** Everything about one page in a single graph. Its parts point to each other by their identifiers. */
export function graph(facts: PageFacts): Graph {
  const { language, page, title, description, image, modified, photos = [], article } = facts;
  const url = address(language, page);
  const name = SERVICES.find((known) => known === page);
  const subject =
    page === '' || page === 'area' ? BUSINESS_ID : name ? serviceId(language, name) : article && `${url}#article`;
  const way = breadcrumbs(facts);
  // Photos of our work show what the page is about.
  const shown = photos.length > 0 && { image: photos };
  const webpage: Thing = {
    '@type': 'WebPage',
    '@id': url,
    url,
    name: title,
    description,
    inLanguage: language,
    ...(modified && { dateModified: modified }),
    isPartOf: { '@id': WEBSITE_ID },
    // Search results want a picture that shows the thing itself, without words on it. The one for chats has words.
    primaryImageOfPage: { '@type': 'ImageObject', url: photos[0] ?? image },
    ...(subject && { mainEntity: { '@id': subject } }),
    ...(way && { breadcrumb: { '@id': way['@id'] } }),
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { ...business(language), ...(page === '' && { ...portrait(language), ...shown }) },
      website,
      webpage,
      ...(name ? [{ ...service(language, name, facts), ...shown }] : []),
      ...(article ? guide(facts, article) : []),
      ...(way ? [way] : []),
    ],
  };
}

/** The text for a script element. A "<" inside it could end the element too early. */
export const toScript = (data: Graph) => JSON.stringify(data).replaceAll('<', '\\u003c');
