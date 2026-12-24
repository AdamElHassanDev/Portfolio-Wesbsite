import assert from 'node:assert/strict';
import { test } from 'node:test';
import { address, INDEXNOW_KEY, sitemap } from '../../src/content/site.ts';
import { announce, readSitemap } from '../../tools/lib/indexnow.ts';

const HOME = address('en');
const SOLAR = address('ar', 'solar');
const dates = (language: string, page: string) =>
  language === 'ar' && page === 'solar' ? '2026-12-24T10:00:00+02:00' : '2026-12-01T10:00:00+02:00';

/** The live site and IndexNow, played on this computer. Other answers can take the place of the usual ones. */
function world(others: Record<string, Response> = {}) {
  const sent: { host: string; key: string; urlList: string[] }[] = [];
  const lines: string[] = [];
  const fetch = async (to: string, options?: RequestInit) => {
    const [, name] = /compatible; ([\w-]+)/.exec(new Headers(options?.headers).get('User-Agent') ?? '') ?? [];
    if (name && others[name]) return others[name];
    if (others[to]) return others[to].clone();
    if (options?.method === 'POST') {
      sent.push(JSON.parse(String(options.body)));
      return new Response(null, { status: 200 });
    }
    if (to === `${HOME}sitemap.xml`) return new Response(sitemap(dates));
    return new Response(to === `${HOME}${INDEXNOW_KEY}.txt` ? INDEXNOW_KEY : 'A page');
  };
  return { sent, lines, fetch, log: (line: string) => lines.push(line), all: false, send: true };
}
const everything = readSitemap(sitemap(dates));

test('the key has a form that IndexNow accepts', () => {
  assert.match(INDEXNOW_KEY, /^[a-zA-Z0-9-]{8,128}$/);
});

test('the first time every page is new, the second time none is', async () => {
  const first = world();
  const announced = await announce({ ...first, announced: {} });
  assert.deepEqual(first.sent, [{ host: 'elhassanservices.com', key: INDEXNOW_KEY, urlList: Object.keys(everything) }]);
  assert.deepEqual(announced, everything);

  const second = world();
  assert.equal(await announce({ ...second, announced }), announced);
  assert.deepEqual(second.sent, []);
});

test('only a page with a new date is announced', async () => {
  const { sent, ...rest } = world();
  const before = { ...everything, [SOLAR]: '2026-12-02T10:00:00+02:00' };
  assert.deepEqual(await announce({ ...rest, announced: before }), everything);
  assert.deepEqual(sent[0].urlList, [SOLAR]);
});

test('a page that was taken away is announced once, a page that is still there is not', async () => {
  const old = `${HOME}old/`;
  const { sent, lines, ...rest } = world({ [old]: new Response('', { status: 404 }) });
  const before = { ...everything, [old]: '2026-12-01T10:00:00+02:00', [`${HOME}hidden/`]: undefined };
  const after = await announce({ ...rest, announced: before });
  assert.deepEqual(sent[0].urlList, [old]);
  assert.equal(lines[0], `gone  ${old}`);
  assert.deepEqual(after, { ...everything, [`${HOME}hidden/`]: undefined });
});

test('nothing is announced without --send', async () => {
  const { sent, lines, ...rest } = world();
  assert.deepEqual(await announce({ ...rest, send: false, announced: {} }), {});
  assert.deepEqual(sent, []);
  assert.match(lines.at(-1)!, /nothing was announced/);
});

test('a site that is not ready is not announced', async () => {
  const stops = async (others: Record<string, Response>, reason: RegExp) => {
    const { sent, ...rest } = world(others);
    await assert.rejects(announce({ ...rest, announced: {} }), reason);
    assert.deepEqual(sent, []);
  };
  await stops({ [`${HOME}sitemap.xml`]: new Response('', { status: 522 }) }, /sitemap answers 522/);
  await stops({ [SOLAR]: new Response('', { status: 404 }) }, /ar\/solar\/ answers 404/);
  await stops({ [HOME]: new Response('', { status: 301 }) }, /com\/ answers 301/);
  await stops({ [HOME]: new Response('', { headers: { 'X-Robots-Tag': 'noindex' } }) }, /forbids/);
  await stops({ [`${HOME}${INDEXNOW_KEY}.txt`]: new Response('A page') }, /another key/);
});

test('a program that is refused because of its name is reported', async () => {
  const { lines, ...rest } = world({ GPTBot: new Response('', { status: 403 }) });
  await announce({ ...rest, announced: everything });
  assert.match(lines[0], /Programs like GPTBot are refused/);

  const open = world();
  await announce({ ...open, announced: everything });
  assert.deepEqual(open.lines, ['Nothing has changed since the last time.']);
});

test('a sitemap without dates needs --all', async () => {
  const others = () => ({ [`${HOME}sitemap.xml`]: new Response(sitemap(() => undefined)) });
  await assert.rejects(announce({ ...world(others()), announced: {} }), /--all/);
  const { sent, ...rest } = world(others());
  await announce({ ...rest, all: true, announced: {} });
  assert.equal(sent[0].urlList.length, Object.keys(everything).length);
});

test('a refusal is explained and not taken for a success', async () => {
  const refusal = { 'https://api.indexnow.org/indexnow': new Response('', { status: 403 }) };
  await assert.rejects(announce({ ...world(refusal), announced: {} }), /403: They do not accept the key/);
});
