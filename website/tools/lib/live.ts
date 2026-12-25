// Asks the site on the internet for everything that is in dist/. The answers must be the ones of tools/preview.ts.
import { resolveMx } from 'node:dns/promises';
import { DEFAULT, LANGUAGES, path } from '../../src/i18n/languages.ts';
import { openSite } from '../budget/site.ts';
import { openPages, type Answer } from './pages.ts';

/** The headers that matter to a browser. Cloudflare adds others of its own. */
const HEADERS = [
  'content-type',
  'cache-control',
  'content-security-policy',
  'strict-transport-security',
  'x-content-type-options',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-opener-policy',
  'access-control-allow-origin',
  'speculation-rules',
  'x-robots-tag',
  'set-cookie',
];
/** What a switch at Cloudflare puts into our pages, and where that switch is. */
const SWITCHES: [trace: string, place: string][] = [
  ['static.cloudflareinsights.com', 'Analytics & logs > Web Analytics > Manage site: Disable'],
  ['/cdn-cgi/l/email-protection', 'Security > Settings > Email Address Obfuscation: off'],
];
/**
 * On the free plan Cloudflare puts this script into every page, with "Bot fight mode" switched off, too. Our security
 * policy does not let it run, so it changes nothing for visitors.
 */
const DETECTION = /<script>\(function\(\)\{(?:(?!<\/script>).)*\/cdn-cgi\/challenge-platform\/.*?<\/script>/s;
const LANES = 8;
const PATIENCE = 20_000;
/** Some of what Cloudflare adds comes only to those who ask like a browser. */
const LIKE_A_BROWSER = { accept: 'text/html,*/*' };

const ask = (url: URL | string, options: RequestInit = {}) =>
  fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(PATIENCE), ...options });

const reason = (error: unknown) => {
  const { cause, message } = error as Error & { cause?: { code?: string } };
  return `cannot be reached (${cause?.code ?? message})`;
};

/** The content of an answer, without what no switch at Cloudflare takes away. */
async function contentOf(answer: Response) {
  const content = Buffer.from(await answer.arrayBuffer());
  const isPage = answer.headers.get('content-type')?.startsWith('text/html');
  return isPage ? Buffer.from(content.toString().replace(DETECTION, '')) : content;
}

/** Why the content of an answer is not the one of this computer. */
function strange(headers: Headers, body: string) {
  if (!headers.get('content-type')?.startsWith('text/html')) return ['has other content'];
  const found = SWITCHES.filter(([trace]) => body.includes(trace));
  return found.length
    ? found.map(([, place]) => `has code of Cloudflare in it. ${place}`)
    : ['has other content: it is an older version, or a switch at Cloudflare changes the pages on their way'];
}

/**
 * A file whose name changes with its content is kept by Cloudflare for a year, together with the headers of the day on which
 * somebody first asked for it. A newer security policy never reaches it, and need not: the one of the page counts.
 */
const headersOf = (wanted: Answer) =>
  wanted.headers.get('cache-control')?.includes('immutable')
    ? HEADERS.filter((name) => name !== 'content-security-policy')
    : HEADERS;

/** How an answer from the internet differs from the one of this computer. */
async function differences(url: URL, wanted: Answer, real: Response) {
  if (real.status !== wanted.status) return [`answers with ${real.status} instead of ${wanted.status}`];
  const goal = (headers: Headers) => new URL(headers.get('location') ?? '', url).href;
  if (wanted.headers.has('location')) {
    const [to, should] = [goal(real.headers), goal(wanted.headers)];
    return to === should ? [] : [`leads to ${to} instead of ${should}`];
  }
  const found = headersOf(wanted).flatMap((name) => {
    const [is, should] = [real.headers.get(name), wanted.headers.get(name)];
    return is === should ? [] : [`${name} is ${is ?? 'missing'} instead of ${should ?? 'nothing'}`];
  });
  // Nobody needs to load whole films for this.
  if (url.pathname.startsWith('/media/')) return found;
  const body = await contentOf(real);
  return body.equals(wanted.body) ? found : [...found, ...strange(real.headers, body.toString())];
}

/** Every address of a built site: its files, its pages, a wrong address in each language and the redirects. */
function addresses(folder: string) {
  const { files, pages } = openSite(folder);
  const wrong = LANGUAGES.map((language) => path(language, 'nothing/here'));
  return [...new Set([...files.keys(), ...pages.map((page) => page.path), ...wrong, `/${DEFAULT}/`])];
}

/** Compares a site on the internet with a built one, address by address. */
export async function compare(folder: string, origin: string) {
  const answer = openPages(folder);
  const all = addresses(folder);
  const faults: string[] = [];
  const queue = all.values();
  const lane = async () => {
    for (const address of queue) {
      const url = new URL(address, origin);
      const method = address.startsWith('/media/') ? 'HEAD' : 'GET';
      const found = await ask(url, { method, headers: LIKE_A_BROWSER })
        .then((real) => differences(url, answer(url, new Headers(), method), real))
        .catch((error: unknown) => [reason(error)]);
      faults.push(...found.map((fault) => `${address} ${fault}`));
    }
  };
  await Promise.all(Array.from({ length: LANES }, lane));
  return { asked: all.length, faults };
}

/** Whether the home page on the internet is already the one of this computer. */
export async function hasArrived(folder: string, origin: string) {
  const { body } = openPages(folder)(new URL(origin));
  const real = await ask(origin).then(contentOf, () => Buffer.alloc(0));
  return body.equals(real);
}

/** What only the real domain has: https everywhere, no www, pages fetched ahead, and the email that arrives there. */
export async function checkDomain(origin: string) {
  const { hostname } = new URL(origin);
  const leads = async (from: string, to: string, help: string) => {
    const goal = await ask(from).then(({ headers }) => headers.get('location') ?? 'nowhere', reason);
    return goal === to ? [] : [`${from} leads to ${goal} instead of ${to}: ${help}`];
  };
  const ahead = await ask(`${origin}/`, { headers: { 'sec-purpose': 'prefetch' } }).then(
    ({ status }) => status,
    reason,
  );
  const mail = await resolveMx(hostname).catch(() => []);
  return [
    ...(await leads(`http://${hostname}/`, `${origin}/`, 'switch on "Always Use HTTPS"')),
    ...(await leads(`https://www.${hostname}/solar/`, `${origin}/solar/`, 'add the redirect for www')),
    ...(ahead === 200 ? [] : [`a page fetched ahead answers with ${ahead}: switch off "Speed Brain"`]),
    ...(mail.length ? [] : [`${hostname} has no MX records, so no email arrives there`]),
  ];
}
