// The site on one page of plain text, in the notation of llmstxt.org. Nothing shows that the big assistants read it, but
// it costs nothing, and some programs ask for it.
import { BUSINESS } from '../content/business.ts';
import { address, chatTitle, PAGES, type PageName } from '../content/site.ts';
import { pageText, serviceText } from '../content/texts.ts';
import { DEFAULT, LANGUAGES, messages, NAMES, type Language } from '../i18n/index.ts';

async function text(language: Language, page: PageName) {
  if (page === '') return messages(language).meta;
  return page === 'privacy' ? (await pageText(language, page)).data : serviceText(language, page);
}

async function line(language: Language, page: PageName) {
  const { title, description } = await text(language, page);
  return `- [${chatTitle(language, title)}](${address(language, page)}): ${description}`;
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
    ...(await Promise.all(LANGUAGES.map(list))),
  ];
  return new Response(`${parts.join('\n\n')}\n`);
}
