import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { host } from '../../tools/lib/host.ts';
import { openPages } from '../../tools/lib/pages.ts';

const LONG = 'A text that is long enough to be worth compressing. '.repeat(40);

function build(files: Record<string, string>) {
  const folder = mkdtempSync(join(tmpdir(), 'site-'));
  after(() => rmSync(folder, { recursive: true }));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), text);
  }
  return folder;
}

const folder = build({
  'index.html': `home ${LONG}`,
  'ar/index.html': 'arabic home',
  'ar/solar/index.html': 'arabic solar',
  'ar/404.html': 'arabic missing',
  '404.html': 'missing',
  'plain.html': 'plain',
  '_astro/a.js': LONG,
  _headers: '/_astro/*\n  Cache-Control: immutable',
  _redirects: '/en/* /:splat 301',
});
const pages = openPages(folder);
const ask = (path: string, headers = {}, method = 'GET') => {
  const { status, headers: sent, body } = pages(new URL(path, 'https://x.y'), new Headers(headers), method);
  return { status, body: body.toString(), header: (name: string) => sent.get(name) };
};

test('an address leads to its page, with a slash at the end', () => {
  assert.equal(ask('/ar/solar/').body, 'arabic solar');
  for (const [from, to] of [
    ['/ar/solar?a=1', '/ar/solar/?a=1'],
    ['/ar/solar/index.html', '/ar/solar/'],
    ['/index', '/'],
    ['/plain.html', '/plain'],
    ['/plain/', '/plain'],
  ]) {
    const { status, header } = ask(from);
    assert.deepEqual([status, header('location')], [308, to], from);
  }
  assert.equal(ask('/plain').body, 'plain');
  assert.deepEqual([ask('/en/ar/').status, ask('/en/ar/').header('location')], [301, '/ar/']);
});

test('a missing page is answered by the closest 404.html and never kept', () => {
  for (const [path, body] of [
    ['/nothing', 'missing'],
    ['/nothing/at/all/', 'missing'],
    ['/ar/nothing', 'arabic missing'],
    ['/ar/solar/nothing.jpg', 'arabic missing'],
    ['/_headers', 'missing'],
    ['/%2e%2e/%2e%2e/etc/passwd', 'missing'],
  ]) {
    const answer = ask(path);
    assert.deepEqual([answer.status, answer.body, answer.header('cache-control')], [404, body, 'no-store'], path);
  }
  assert.equal(ask('/_astro/old.js').header('cache-control'), 'no-store', 'also where files are kept for a year');
  const app = openPages(build({ 'index.html': 'the only page' }));
  assert.equal(app(new URL('https://x.y/a/b')).status, 200, 'without a 404.html every address shows the home page');
});

test('a part of a file is answered with all of it', () => {
  const { status, body, header } = ask('/_astro/a.js', { range: 'bytes=0-9' });
  assert.deepEqual([status, body.length], [200, LONG.length]);
  assert.equal(header('accept-ranges'), null);
});

test('text is compressed if the browser can read it', () => {
  const { headers, body } = pages(new URL('https://x.y/'), new Headers({ 'accept-encoding': 'gzip, deflate, br' }));
  assert.equal(headers.get('content-encoding'), 'br');
  assert.match(brotliDecompressSync(body).toString(), /^home/);
  const other = pages(new URL('https://x.y/'), new Headers({ 'accept-encoding': 'gzip, deflate' }));
  assert.match(gunzipSync(other.body).toString(), /^home/);
  assert.equal(ask('/').header('content-encoding'), null);
});

test('a page that did not change is not sent again', () => {
  const tag = ask('/').header('etag')!;
  assert.equal(ask('/', { 'if-none-match': tag }).status, 304);
  assert.equal(ask('/', { 'if-none-match': `W/${tag}` }).status, 304);
  assert.equal(ask('/', { 'if-none-match': '"old"' }).status, 200);
});

test('only reading is allowed', () => {
  assert.equal(ask('/', {}, 'POST').status, 405);
  assert.deepEqual([ask('/', {}, 'HEAD').status, ask('/', {}, 'HEAD').body], [200, '']);
});

test('a slow line is as slow as asked, for everything together', async (t) => {
  const site = await host({ folder, rate: 10, delay: 100 });
  t.after(site.close);
  const start = performance.now();
  const answers = await Promise.all([1, 2].map(() => fetch(`${site.origin}/_astro/a.js`).then((a) => a.text())));
  const time = performance.now() - start;
  assert.deepEqual(answers, [LONG, LONG]);
  const compressed = 2 * Number((await fetch(`${site.origin}/_astro/a.js`)).headers.get('content-length'));
  assert.ok(time >= 100 + compressed / 10 - 5, `${time} ms for ${compressed} bytes`);
});
