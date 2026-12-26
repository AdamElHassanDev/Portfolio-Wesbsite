// The site on one page of plain text, in the notation of llmstxt.org. Nothing shows that the big assistants read it, but
// it costs nothing, and some programs ask for it.
import { BUSINESS, CHAT, SERVICES, type Service } from '../content/business.ts';
import { guideOn } from '../content/guides.ts';
import { placeOn } from '../content/places.ts';
import { address, chatTitle, PAGES, siteName, type PageName } from '../content/site.ts';
import { guideText, pageText, placeText, serviceText } from '../content/texts.ts';
import { DEFAULT, LANGUAGES, messages, NAMES, type Language } from '../i18n/index.ts';

async function text(language: Language, page: PageName) {
  const service = SERVICES.find((name) => name === page);
  const guide = guideOn(page);
  const place = placeOn(page);
  if (service) return serviceText(language, service);
  if (guide) return guideText(language, guide);
  if (place) return placeText(language, place);
  if (page === 'area' || page === 'privacy') return pageText(language, page);
  return page === 'guides' ? messages(language).guides : messages(language).meta;
}

/** What follows the description: the questions that a page about a service answers, and how we work for people abroad. */
async function more(language: Language, page: PageName) {
  const service = SERVICES.find((name) => name === page);
  if (service) return (await serviceText(language, service)).questions.items.map(({ question }) => question);
  return page === 'area' ? [messages(language).assistants.abroad] : [];
}

/** A line below a heading always leads somewhere: the program of llmstxt.org stops at one without a link. */
const link = (name: string, url: string, notes: string) => `- [${name}](${url}): ${notes}`;

async function line(language: Language, page: PageName) {
  const { title, description } = await text(language, page);
  const notes = [description, ...(await more(language, page))].join(' ');
  return link(chatTitle(language, title), address(language, page), notes);
}

/** In which languages we answer, and what we do not offer. */
function facts(language: Language) {
  const { actions, assistants } = messages(language);
  return [
    link(actions.whatsapp, CHAT, assistants.languages),
    link(siteName(language), address(language), assistants.never),
  ];
}

/** What a service includes, in the words of its page. */
async function works(service: Service) {
  const { items } = (await serviceText(DEFAULT, service)).work;
  const { name } = messages(DEFAULT).services[service];
  return [`${name}:\n`, ...items.map(({ title, text: what }) => `- ${title}: ${what}`)].join('\n');
}

async function list(language: Language) {
  const lines = await Promise.all(PAGES.map((page) => line(language, page)));
  return [`## ${NAMES[language]}\n`, ...lines, ...facts(language)].join('\n');
}

export async function GET() {
  const { open, contact } = messages(DEFAULT);
  const parts = [
    `# ${BUSINESS.name}`,
    `> ${open.text}`,
    contact.text.join(' '),
    `- Name in Arabic: ${BUSINESS.arabicName}\n- Also written: ${BUSINESS.spellings.join(', ')}\n- ${contact.phone}: ${BUSINESS.phoneShown}\n- ${contact.email}: ${BUSINESS.email}`,
    ...(await Promise.all(SERVICES.map(works))),
    ...(await Promise.all(LANGUAGES.map(list))),
  ];
  return new Response(`${parts.join('\n\n')}\n`);
}
