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
  /** The full addresses of our photos on this page. */
  photos?: string[];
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
    knowsLanguage: ['ar', 'en'],
    ...(BUSINESS.profiles.length > 0 && { sameAs: BUSINESS.profiles }),
  };
}

/** What only the home page says about the business: everything it does, in one sentence and as a list. */
const portrait = (language: Language) => ({
  description: messages(language).open.text,
  areaServed: lebanon(language),
  makesOffer: SERVICES.map((name): Thing => ({ '@type': 'Offer', itemOffered: service(language, name) })),
});

function service(language: Language, name: Service, description?: string): Thing {
  const text = messages(language).services[name];
  return {
    '@type': 'Service',
    '@id': serviceId(language, name),
    name: text.name,
    description: description ?? text.sentence,
    url: address(language, name),
    provider: { '@id': BUSINESS_ID },
    // Software is made for customers anywhere, so it has no area.
    ...(name !== 'software' && { areaServed: lebanon(language) }),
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

function breadcrumbs(language: Language, name: Service): Thing {
  const steps = [
    { name: siteName(language), item: { '@id': address(language) } },
    { name: messages(language).services[name].name, item: { '@id': address(language, name) } },
  ];
  return {
    '@type': 'BreadcrumbList',
    '@id': `${address(language, name)}#breadcrumbs`,
    itemListElement: steps.map((step, i): Thing => ({ '@type': 'ListItem', position: i + 1, ...step })),
  };
}

/** Everything about one page in a single graph. Its parts point to each other by their identifiers. */
export function graph(facts: PageFacts): Graph {
  const { language, page, title, description, image, modified, intro, photos = [] } = facts;
  const url = address(language, page);
  const name = SERVICES.find((known) => known === page);
  const subject = page === '' ? BUSINESS_ID : name && serviceId(language, name);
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
    ...(name && { breadcrumb: { '@id': `${url}#breadcrumbs` } }),
  };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { ...business(language), ...(page === '' && { ...portrait(language), ...shown }) },
      website,
      webpage,
      ...(name ? [{ ...service(language, name, intro), ...shown }, breadcrumbs(language, name)] : []),
    ],
  };
}

/** The text for a script element. A "<" inside it could end the element too early. */
export const toScript = (data: Graph) => JSON.stringify(data).replaceAll('<', '\\u003c');
