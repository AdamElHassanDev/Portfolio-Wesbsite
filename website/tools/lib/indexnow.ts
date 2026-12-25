// Tells search engines which pages are new, changed or gone. One message to IndexNow reaches Bing, whose results
// ChatGPT and Copilot use, and also Yandex, Seznam, Naver, Yep, Amazon and the Internet Archive. Google does not take
// part.
import { absolute, INDEXNOW_KEY } from '../../src/content/site.ts';

const ENDPOINT = 'https://api.indexnow.org/indexnow';
const HOME = absolute('/');

/**
 * Cloudflare has one switch each for programs that search, that look something up for a person, and that learn. On the
 * free plan it knows them by their name, so one name of each group shows whether its switch is right. Google and Bing
 * are known by their addresses instead: only their own tools can test whether they get in.
 */
const PROGRAMS = ['OAI-SearchBot', 'ChatGPT-User', 'GPTBot'];

const MEANING: Record<number, string> = {
  200: 'They have received it. Whether a page is listed is still their own choice.',
  202: 'They have received it and will now look for the key file.',
  400: 'They cannot read the message.',
  403: 'They do not accept the key.',
  422: 'An address is not on our domain, or the key does not belong to it.',
  429: 'Too many messages. Wait ten minutes, then try again.',
};

/** The date that each address had in the sitemap when it was last announced. */
export type Announced = Record<string, string | undefined>;

interface Task {
  /** Every page, not only those with a new date. */
  all: boolean;
  /** Without it, everything is checked and nothing is announced. */
  send: boolean;
  announced: Announced;
  fetch: (address: string, options?: RequestInit) => Promise<Response>;
  log: (line: string) => void;
}

export function readSitemap(text: string): Announced {
  const pages = text.matchAll(/<loc>(.+?)<\/loc>(?:\s*<lastmod>(.+?)<\/lastmod>)?/g);
  return Object.fromEntries(Array.from(pages, ([, address, date]) => [address, date]));
}

/** What is wrong with a page as the world gets it now, or undefined. */
async function fault(address: string, fetch: Task['fetch']) {
  const answer = await fetch(address, { redirect: 'manual' });
  if (answer.status !== 200) return `${address} answers ${answer.status}`;
  if (answer.headers.get('x-robots-tag')?.includes('noindex')) return `${address} forbids search engines to list it`;
  if (address.endsWith('.txt') && (await answer.text()).trim() !== INDEXNOW_KEY) return `${address} has another key`;
}

/** Pages that were announced once and are no longer there, so that search engines stop sending people to them. */
async function findGone(pages: Announced, announced: Announced, fetch: Task['fetch']) {
  const missing = Object.keys(announced).filter((address) => !(address in pages));
  const answers = await Promise.all(missing.map((address) => fetch(address, { redirect: 'manual' })));
  return missing.filter((_, i) => answers[i].status !== 200);
}

async function findShutOut(fetch: Task['fetch']) {
  const ask = (name: string) => fetch(HOME, { headers: { 'User-Agent': `Mozilla/5.0 (compatible; ${name}/1.0)` } });
  const answers = await Promise.all(PROGRAMS.map(ask));
  return PROGRAMS.filter((_, i) => !answers[i].ok);
}

/** Returns the new record of what has been announced. */
export async function announce({ all, send, announced, fetch, log }: Task): Promise<Announced> {
  const sitemap = await fetch(absolute('/sitemap.xml'));
  if (!sitemap.ok) throw new Error(`The sitemap answers ${sitemap.status}. Is the site online?`);
  const pages = readSitemap(await sitemap.text());
  if (!all && !Object.values(pages).some(Boolean))
    throw new Error(
      'The sitemap has no dates, so nothing tells what has changed. Use --all, or build with the full git history.',
    );

  const shutOut = await findShutOut(fetch);
  if (shutOut.length)
    log(`Programs like ${shutOut.join(', ')} are refused. README.md, "Set the switches", says where to change that.`);

  const changed = Object.keys(pages).filter((address) => all || pages[address] !== announced[address]);
  const gone = await findGone(pages, announced, fetch);
  if (!changed.length && !gone.length) {
    log('Nothing has changed since the last time.');
    return announced;
  }

  const faults = await Promise.all(
    [absolute(`/${INDEXNOW_KEY}.txt`), ...changed].map((address) => fault(address, fetch)),
  );
  if (faults.some(Boolean)) throw new Error(faults.filter(Boolean).join('\n'));

  changed.forEach((address) => log(`${pages[address] ?? 'no date'}  ${address}`));
  gone.forEach((address) => log(`gone  ${address}`));
  if (!send) {
    log('A trial: nothing was announced. Add --send to do it.');
    return announced;
  }

  const answer = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(HOME).host, key: INDEXNOW_KEY, urlList: [...changed, ...gone] }),
  });
  const meaning = `${answer.status}: ${MEANING[answer.status] ?? 'Not in their list of answers.'}`;
  if (!answer.ok) throw new Error(meaning);
  log(meaning);
  const kept = Object.entries(announced).filter(([address]) => !gone.includes(address));
  return { ...Object.fromEntries(kept), ...pages };
}
