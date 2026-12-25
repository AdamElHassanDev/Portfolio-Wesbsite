// What search engines and assistants read about the business, in the words of schema.org.
// Only facts that also stand on the pages: data that visitors cannot see is not trusted. The places in the North stand
// on the page about the area, to which every page leads.
import { LANGUAGES, messages, type Language } from '../i18n/index.ts';
import { BUSINESS, SERVICES, whatsapp, type Service } from './business.ts';
import { placePage, DISTRICTS, type Place } from './places.ts';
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
  /** Only on the page about a district. */
  place?: PlaceFacts;
}

interface Source {
  name: string;
  url: string;
}

export interface ArticleFacts {
  /** The service that the guide is about, or nothing where it names prices of others: see subjectOf() in guides.ts. */
  service?: Service;
  /** The question. */
  heading: string;
  /** The text was first there on this day, if that is known. */
  published?: string;
  sources: Source[];
}

export interface PlaceFacts {
  place: Place;
  heading: string;
  answer: string;
  sources: Source[];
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

/** The first district is a town with its harbour. The page about the area names both. */
const TOWNS: Record<Language, string[]> = {
  en: ['Tripoli', 'El Mina'],
  ar: ['طرابلس', 'الميناء'],
  fr: ['Tripoli', 'El-Mina'],
};
/** Software is developed for businesses everywhere. schema.org has no thing for that, but it takes plain words. */
const ANYWHERE: Record<Language, string> = { en: 'any country', ar: 'أي بلد', fr: 'tous les pays' };

const town = (name: string): Thing => ({ '@type': 'City', name });
const region = (name: string): Thing => ({ '@type': 'AdministrativeArea', name });
const district = (language: Language, place: Place) => region(messages(language).places.names[place]);

/** Where we work. The region comes first: whoever searches there should find somebody from there. */
const area = (language: Language, inside: Thing[] = []): Thing[] => [
  region(REGION[language]),
  ...inside,
  lebanon(language),
];

/**
 * schema.org has no type for solar, networks or software companies. Electrician is the closest one: a business
 * that works in homes and buildings. So every page also says which four subjects it knows.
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
    areaServed: area(language, [
      ...TOWNS[language].map(town),
      ...DISTRICTS.filter((place) => place !== 'tripoli').map((place) => district(language, place)),
    ]),
    // As the navigation of every page names them.
    knowsAbout: SERVICES.map((name) => messages(language).services[name].name),
    knowsLanguage: ['ar', 'en'],
    ...(BUSINESS.profiles.length > 0 && { sameAs: BUSINESS.profiles }),
  };
}

/** A service on a page that only names it. Its own page describes it. */
const named = (language: Language, name: Service): Thing => ({
  '@type': 'Service',
  '@id': serviceId(language, name),
  name: messages(language).services[name].name,
  url: address(language, name),
  provider: { '@id': BUSINESS_ID },
  areaServed: [...area(language), ...(name === 'software' ? [ANYWHERE[language]] : [])],
});

function service(language: Language, name: Service, { intro, work }: Pick<PageFacts, 'intro' | 'work'> = {}): Thing {
  return {
    ...named(language, name),
    description: intro ?? messages(language).services[name].sentence,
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

/** Everything the business does, as a list. */
const offers = (language: Language, describe: (language: Language, name: Service) => Thing) => ({
  makesOffer: SERVICES.map((name): Thing => ({ '@type': 'Offer', itemOffered: describe(language, name) })),
});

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
function breadcrumbs({ language, page, article, place }: PageFacts): Thing | undefined {
  const { footer, guides, places, services } = messages(language);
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
        : place
          ? [
              [footer.area, 'area'],
              [places.names[place.place], page],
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

const citations = (sources: Source[]) =>
  sources.map(({ name, url }): Thing => ({ '@type': 'CreativeWork', name, url }));

/** A guide, written and published by the business. */
function guide(facts: PageFacts, { service, heading, published, sources }: ArticleFacts): Thing[] {
  const { language, page, description, image, photos: [photo = image] = [], modified } = facts;
  const url = address(language, page);
  const about = service && named(language, service);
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
      ...(about && { about: { '@id': about['@id'] } }),
      citation: citations(sources),
      image: photo,
      isPartOf: { '@id': url },
      mainEntityOfPage: { '@id': url },
    },
    ...(about ? [about] : []),
  ];
}

/** What we do in one district. It is the same business as everywhere, so it has no second address there. */
const local = (language: Language, { place, heading, answer }: PlaceFacts): Thing => ({
  '@type': 'Service',
  '@id': `${address(language, placePage(place))}#service`,
  name: heading,
  description: answer,
  serviceType: SERVICES.map((name) => messages(language).services[name].name),
  url: address(language, placePage(place)),
  provider: { '@id': BUSINESS_ID },
  areaServed: [{ ...district(language, place), containedInPlace: lebanon(language) }],
});

/** Everything about one page in a single graph. Its parts point to each other by their identifiers. */
export function graph(facts: PageFacts): Graph {
  const { language, page, title, description, image, modified, photos = [], article, place } = facts;
  const url = address(language, page);
  const name = SERVICES.find((known) => known === page);
  const here = place && local(language, place);
  const subject =
    page === '' || page === 'area'
      ? BUSINESS_ID
      : name
        ? serviceId(language, name)
        : (here?.['@id'] ?? (article && `${url}#article`));
  const way = breadcrumbs(facts);
  // Photos of our work show what the page is about.
  const shown = photos.length > 0 && { image: photos };
  // Two pages are about the business itself, and only the first one describes what it does.
  const portrait = {
    ...(page === '' && { description: messages(language).open.text, ...offers(language, service), ...shown }),
    ...(page === 'area' && offers(language, named)),
  };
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
    ...(place && { citation: citations(place.sources) }),
    ...(way && { breadcrumb: { '@id': way['@id'] } }),
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { ...business(language), ...portrait },
      website,
      webpage,
      ...(name ? [{ ...service(language, name, facts), ...shown }] : []),
      ...(article ? guide(facts, article) : []),
      ...(here ? [here] : []),
      ...(way ? [way] : []),
    ],
  };
}

/** The text for a script element. A "<" inside it could end the element too early. */
export const toScript = (data: Graph) => JSON.stringify(data).replaceAll('<', '\\u003c');
