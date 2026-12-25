// The site on one page of plain text, in the notation of llmstxt.org. Nothing shows that the big assistants read it, but
// it costs nothing, and some programs ask for it.
import { BUSINESS, SERVICES, type Service } from '../content/business.ts';
import { guideOn } from '../content/guides.ts';
import { address, chatTitle, PAGES, type PageName } from '../content/site.ts';
import { guideText, pageText, serviceText } from '../content/texts.ts';
import { DEFAULT, LANGUAGES, messages, NAMES, type Language } from '../i18n/index.ts';

async function text(language: Language, page: PageName) {
  const service = SERVICES.find((name) => name === page);
  const guide = guideOn(page);
  if (service) return serviceText(language, service);
  if (guide) return guideText(language, guide);
  if (page === 'area' || page === 'privacy') return pageText(language, page);
  return page === 'guides' ? messages(language).guides : messages(language).meta;
}

async function line(language: Language, page: PageName) {
  const { title, description } = await text(language, page);
  return `- [${chatTitle(language, title)}](${address(language, page)}): ${description}`;
}

/** What a service includes, in the words of its page. */
async function works(service: Service) {
  const { items } = (await serviceText(DEFAULT, service)).work;
  const { name } = messages(DEFAULT).services[service];
  return [`${name}:\n`, ...items.map(({ title, text: what }) => `- ${title}: ${what}`)].join('\n');
}

const list = async (language: Language) =>
  [`## ${NAMES[language]}\n`, ...(await Promise.all(PAGES.map((page) => line(language, page))))].join('\n');

export async function GET() {
  const { open, contact } = messages(DEFAULT);
  const parts = [
    `# ${BUSINESS.name}`,
    `> ${open.text}`,
    contact.text.join(' '),
    `- ${contact.phone}: ${BUSINESS.phoneShown}\n- ${contact.email}: ${BUSINESS.email}`,
    ...(await Promise.all(SERVICES.map(works))),
    ...(await Promise.all(LANGUAGES.map(list))),
  ];
  return new Response(`${parts.join('\n\n')}\n`);
}
