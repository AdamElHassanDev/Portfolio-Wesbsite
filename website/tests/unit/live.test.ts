import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';
import { host } from '../../tools/lib/host.ts';
import { compare, hasArrived } from '../../tools/lib/live.ts';
import { openPages, type Answer } from '../../tools/lib/pages.ts';
import { folderWith } from './folder.ts';

const page = (text: string) => `<!doctype html><title>${text}</title><p>${text}</p><a href="mailto:a@b.c">a@b.c</a>`;
const folder = folderWith({
  'index.html': page('Home'),
  'solar/index.html': page('Solar'),
  '404.html': page('Missing'),
  'ar/404.html': page('Arabic missing'),
  'boot.js': 'let mode;',
  'media/roof/1.m4s': 'film',
  '_astro/page.x7.css': 'p{}',
  _headers: [
    '/*\n  Content-Security-Policy: default-src *',
    '/boot.js\n  Cache-Control: public, max-age=600',
    '/_astro/*\n  Cache-Control: public, max-age=31536000, immutable',
  ].join('\n'),
  _redirects: '/en/ / 301',
});

const servers: ReturnType<typeof createServer>[] = [];
after(() => servers.forEach((server) => server.close()));

/** Stands for the site on the internet. `change` is what goes wrong on the way. */
async function internet(change: (answer: Answer, path: string) => void) {
  const pages = openPages(folder);
  const server = createServer(({ url, method }, response) => {
    const answer = pages(new URL(url!, 'http://site'), new Headers(), method);
    answer.headers.delete('content-length');
    change(answer, url!);
    response.writeHead(answer.status, Object.fromEntries(answer.headers)).end(answer.body);
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

test('a site that arrived as it is has no differences', async () => {
  const { origin, close } = await host({ folder });
  const { asked, faults } = await compare(folder, origin);
  assert.deepEqual(faults, []);
  assert.ok(asked >= 10, 'files, pages, wrong addresses and redirects');
  assert.equal(await hasArrived(folder, origin), true);
  close();
});

test('the script that Cloudflare puts into every page does not count', async () => {
  const script = "<script>(function(){var u='/cdn-cgi/challenge-platform/scripts/jsd/main.js';})();</script>";
  const origin = await internet((answer) => {
    if (answer.headers.get('content-type')?.startsWith('text/html'))
      answer.body = Buffer.from(`${answer.body}`.replace('</title>', `</title>${script}`));
  });
  assert.deepEqual((await compare(folder, origin)).faults, []);
  assert.equal(await hasArrived(folder, origin), true);
});

test('a file that is kept for a year may still have the policy of an older day', async () => {
  const origin = await internet(({ headers }, path) => {
    if (path.startsWith('/_astro/')) headers.set('content-security-policy', "default-src 'none'");
  });
  assert.deepEqual((await compare(folder, origin)).faults, []);
});

const FAULTS: Record<string, [change: (answer: Answer, path: string) => void, fault: RegExp]> = {
  'an older version': [
    (answer, path) => {
      if (path === '/') answer.body = Buffer.from(page('Older'));
    },
    /^\/ has other content: it is an older version/,
  ],
  'a switch that hides email addresses': [
    (answer, path) => {
      if (path === '/solar/') answer.body = Buffer.from(answer.body.toString().replaceAll('a@b.c', '[protected]'));
    },
    /^\/solar\/ has other content/,
  ],
  'code that a switch at Cloudflare adds': [
    (answer, path) => {
      if (path === '/solar/')
        answer.body = Buffer.from(`${answer.body}<script src="https://static.cloudflareinsights.com/beacon.min.js">`);
    },
    /^\/solar\/ has code of Cloudflare in it\. Analytics & logs > Web Analytics/,
  ],
  'a cookie': [({ headers }) => headers.set('set-cookie', 'a=b'), /^\/ set-cookie is a=b instead of nothing/m],
  'a lost security policy': [
    ({ headers }) => headers.delete('content-security-policy'),
    /content-security-policy is missing instead of default-src \*/,
  ],
  'other times for keeping files': [
    ({ headers }, path) => path === '/boot.js' && headers.set('cache-control', 'public, max-age=14400'),
    /^\/boot\.js cache-control is public, max-age=14400 instead of public, max-age=600$/m,
  ],
  'a missing film': [
    (answer, path) => {
      if (path.startsWith('/media/')) answer.status = 404;
    },
    /^\/media\/roof\/1\.m4s answers with 404 instead of 200$/m,
  ],
  'a redirect to somewhere else': [
    ({ headers }, path) => path === '/en/' && headers.set('location', 'https://x.y/'),
    /^\/en\/ leads to https:\/\/x\.y\/ instead of/m,
  ],
};

for (const [what, [change, fault]] of Object.entries(FAULTS))
  test(`${what} is noticed`, async () => {
    const { faults } = await compare(folder, await internet(change));
    assert.match(faults.join('\n'), fault);
  });

test('a site that is not there says why', async () => {
  const { faults } = await compare(folder, 'http://127.0.0.1:1');
  assert.match(faults[0], /cannot be reached/);
  assert.equal(await hasArrived(folder, 'http://127.0.0.1:1'), false);
});
