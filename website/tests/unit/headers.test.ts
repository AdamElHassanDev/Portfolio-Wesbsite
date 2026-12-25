import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { applyHeaders, findRedirect, parseHeaders, parseRedirects } from '../../tools/lib/rules.ts';

const PUBLIC = join(import.meta.dirname, '../../public');

/** The headers a file with these rules gives to an address. */
function sent(text: string, address: string, before: Record<string, string> = {}) {
  const headers = new Headers(before);
  applyHeaders(headers, parseHeaders(text), new URL(address));
  return Object.fromEntries(headers);
}

test('header rules work as in the documentation of Cloudflare', () => {
  const file = `
# This is a comment
/secure/page
	X-Frame-Options: DENY
	Referrer-Policy: no-referrer

/static/*
	Access-Control-Allow-Origin: *
	X-Robots-Tag: nosnippet

https://myproject.pages.dev/*
	X-Robots-Tag: noindex`;
  const secure = { 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' };
  assert.deepEqual(sent(file, 'https://custom.domain/secure/page'), secure);
  assert.deepEqual(sent(file, 'https://myproject.pages.dev/home'), { 'x-robots-tag': 'noindex' });
  assert.deepEqual(sent(file, 'https://myproject.pages.dev/secure/page'), { ...secure, 'x-robots-tag': 'noindex' });
  assert.deepEqual(sent(file, 'https://myproject.pages.dev/static/a.css'), {
    'access-control-allow-origin': '*',
    'x-robots-tag': 'nosnippet, noindex',
  });
});

test('a header can be taken away and set again', () => {
  const file = '/*\n  ! Link\n  Cache-Control: no-cache\n/a/*\n  ! Cache-Control\n  Cache-Control: public';
  assert.deepEqual(sent(file, 'https://x.y/a/b', { link: '<x>' }), { 'cache-control': 'public' });
  assert.deepEqual(sent(file, 'https://x.y/b', { 'cache-control': 'private' }), { 'cache-control': 'no-cache' });
});

test('stars and names stand for pieces of the address', () => {
  assert.deepEqual(sent('/films/:title\n  X-Film: ":title"', 'https://x.y/films/roof'), { 'x-film': '"roof"' });
  assert.deepEqual(sent('/films/:title\n  X-Film: ":title"', 'https://x.y/films/roof/1'), {});
  const host = 'https://:project.pages.dev/*\n  X-Rest: :project :splat';
  assert.deepEqual(sent(host, 'http://site.pages.dev:8080/a/b'), { 'x-rest': 'site a/b' });
  assert.deepEqual(sent(host, 'https://old.site.pages.dev/a'), {});
});

test('mistakes that Cloudflare would skip in silence are errors', () => {
  const wrong = {
    'a header without a path': 'X-A: 1',
    'a header without a value': '/a\n  X-A:',
    'a name with a space': '/a\n  X A: 1',
    'two stars': '/*/a/*\n  X-A: 1',
    'a port': 'https://x.y:80/*\n  X-A: 1',
    'a path twice, of which only the last would count': '/a\n  X-A: 1\n/a\n  X-B: 1',
    'a line that is too long': `/a\n  X-A: ${'1'.repeat(2000)}`,
    'too many blocks': Array.from({ length: 101 }, (_, i) => `/${i}\n  X-A: 1`).join('\n'),
  };
  for (const [what, text] of Object.entries(wrong)) assert.throws(() => parseHeaders(text), /line \d|101 blocks/, what);
});

test('redirects keep the rest of the address', () => {
  const rules = parseRedirects(readFileSync(join(PUBLIC, '_redirects'), 'utf8'));
  const from = (path: string) => findRedirect(rules, new URL(path, 'https://x.y'));
  assert.deepEqual(from('/en'), { status: 301, location: '/' });
  assert.deepEqual(from('/en/'), { status: 301, location: '/' });
  assert.deepEqual(from('/en/solar/?a=1'), { status: 301, location: '/solar/?a=1' });
  assert.deepEqual(from('/en//evil.com'), { status: 301, location: '/evil.com' }, 'stays on this site');
  assert.equal(from('/energy/'), undefined);
  assert.throws(() => parseRedirects('/a'));
  assert.throws(() => parseRedirects('/a /b 200'));
});

test('the headers of the site', () => {
  const file = readFileSync(join(PUBLIC, '_headers'), 'utf8');
  const site = (path: string) => sent(file, `https://elhassanservices.com${path}`);
  const page = site('/ar/solar/');
  const policy = page['content-security-policy'].split('; ');
  // The drawings of the services need the first one in Firefox before version 132.
  for (const rule of ["default-src 'self'", "object-src 'none'", "frame-src 'none'", "frame-ancestors 'none'"])
    assert.ok(policy.includes(rule), rule);
  assert.doesNotMatch(page['content-security-policy'], /unsafe|\*|https?:/, 'nothing inline, nothing from elsewhere');
  for (const name of ['strict-transport-security', 'permissions-policy', 'cross-origin-opener-policy'])
    assert.ok(page[name], name);
  assert.equal(page['x-content-type-options'], 'nosniff');
  assert.equal(page['cache-control'], undefined, 'pages are asked for again every time');
  assert.match(site('/_astro/index.abc.js')['cache-control'], /^public, max-age=31536000, immutable$/);
  assert.match(site('/media/roof/1.m4s')['cache-control'], /immutable/);
  assert.equal(site('/media/roof/main.m3u8')['content-type'], 'application/vnd.apple.mpegurl');
  assert.equal(site('/media/roof/main.mpd')['content-type'], 'application/dash+xml');
  assert.equal(site('/media/roof/1.m4s')['content-type'], 'video/iso.segment');
  assert.equal(site('/site.webmanifest')['content-type'], 'application/manifest+json');
});

test('only the addresses for trying things out are hidden from search engines', () => {
  const file = readFileSync(join(PUBLIC, '_headers'), 'utf8');
  const robots = (address: string) => sent(file, address)['x-robots-tag'];
  assert.equal(robots('https://elhassanservices.com/'), undefined);
  assert.equal(robots('https://elhassanservices.pages.dev/'), 'noindex');
  assert.equal(robots('https://a1b2c3.elhassanservices.pages.dev/solar/'), 'noindex');
});
