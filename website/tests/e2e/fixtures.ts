// What every test starts with: the address of the site, and a page that is not allowed to complain.
import { test as base, expect } from '@playwright/test';
import { isScene } from './site.ts';

export { expect };

export const test = base.extend<{
  allowed: RegExp;
  living: boolean;
  invited: boolean;
  quiet: undefined;
  line: undefined;
}>({
  // The server chooses a free port. playwright.config.ts reads it from its first line.
  baseURL: async ({}, use) => use(`http://127.0.0.1:${process.env.SITE_PORT}`),

  /** Complaints a test expects, for example about a file it holds back. */
  allowed: [/^$/, { option: true }],

  /** Whether the 3D scene arrives. Most tests do not wait for it: on a slow line it is not there for a while either. */
  living: [false, { option: true }],

  /** Whether the visitor has already seen what the button for the sounds says at first, in place of the names below the line. */
  invited: [true, { option: true }],

  line: [
    async ({ page, living, invited }, use) => {
      // Chrome finds out by itself how good a line is, and on a busy computer it takes ours for a very slow one. A test about
      // a poor line says so.
      await page.addInitScript(() => {
        const { connection } = navigator as Navigator & { connection: object };
        Object.defineProperty(connection, 'effectiveType', { get: () => '4g' });
      });
      // An empty page has no storage.
      if (invited)
        await page.addInitScript(
          () => location.protocol.startsWith('http') && sessionStorage.setItem('sound-invited', 'yes'),
        );
      // The files stay on their way until the end of the test.
      if (!living)
        await page.route(
          ({ href }) => isScene(href),
          () => undefined,
        );
      await use(undefined);
    },
    { auto: true },
  ],

  /** Fails on errors in the console, on everything the security policy blocks and on files that do not arrive. */
  quiet: [
    async ({ page, allowed, javaScriptEnabled }, use) => {
      const complaints: string[] = [];
      page.on('pageerror', (error) => complaints.push(`error: ${error.message}`));
      page.on('console', (message) => {
        const { url } = message.location();
        // The page for wrong addresses is sent as a mistake, as it should be.
        if (url === page.url() && message.text().includes('404')) return;
        const text = `${message.text()} (${url})`;
        if (message.type() === 'error' || /preload|deprecated/i.test(text)) complaints.push(text);
      });
      page.on('requestfailed', (request) => {
        const why = request.failure()?.errorText ?? '';
        // With scripts switched off, the browser refuses those that the page names in its head. They are never sent for.
        if (!javaScriptEnabled && why === 'csp' && request.url().endsWith('.js')) return;
        // A page that closes or a film that is no longer needed ends its requests.
        if (why !== 'net::ERR_ABORTED') complaints.push(`${why} ${request.url()}`);
      });
      await use(undefined);
      expect(complaints.filter((text) => !allowed.test(text))).toEqual([]);
    },
    { auto: true },
  ],
});
