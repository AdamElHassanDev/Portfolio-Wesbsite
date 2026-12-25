// A browser drops a value that it cannot use and says nothing: one wrong size in a gradient, and there is no gradient.
// So this test asks Chrome about every value of the styles. Build first, then: node --test tests/built/*.test.ts
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium, type Browser } from '@playwright/test';

const DIST = process.env.DIST ?? join(import.meta.dirname, '../../dist');
const PLACES = [
  '/',
  '/ar/',
  '/solar/',
  '/software/',
  '/area/',
  '/area/batroun/',
  '/guides/',
  '/guides/how-many-solar-panels/',
  '/guides/wifi-stone-house/',
  '/privacy/',
  '/404.html',
];
const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
];
const LOOKS = [
  { theme: 'light', mode: 'still' },
  { theme: 'dark', mode: 'live' },
];
/** Two mistakes that the test has to find on every page. If it does not, it has not looked. */
const PLANTED = {
  styles: 'body { rotate: var(--planted, 1rem); translate: var(--planted); }',
  found: ['body { rotate: var(--planted, 1rem) } is 1rem', 'body { translate: var(--planted) } is nothing'],
};

let browser: Browser;
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(() => browser.close());

/** Shows a page of the build with its styles and nothing else, so it needs no server. */
async function open(place: string) {
  const page = await browser.newPage();
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    const path = join(DIST, pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    return /\.(html|css)$/.test(path) ? route.fulfill({ path }) : route.abort();
  });
  await page.goto(`http://site.test${place}`);
  return page;
}

/**
 * Runs inside the page. Each value with a variable gets a twin in the same rule, under a new name that nothing
 * overrides. The browser fills in the variables of the twin, and then says whether the property accepts the result.
 */
function lost() {
  const twins: { rule: CSSStyleRule; twin: string; name: string; value: string }[] = [];

  function pair(rules: CSSRuleList) {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule) {
        // As if the visitor were pointing at everything.
        rule.selectorText = rule.selectorText.replace(/(?<!:not\():(hover|active|focus(-\w+)?)(?![\w-])/g, ':is(*)');
        for (const [, name, value] of rule.style.cssText.matchAll(/([\w-]+): ([^;]+)/g)) {
          if (name.startsWith('--') || !value.includes('var(')) continue;
          const twin = `--twin-${twins.length}`;
          rule.style.setProperty(twin, value.replace(' !important', ''));
          rule.style.setProperty(`${twin}-stands`, 'yes');
          twins.push({ rule, twin, name, value });
        }
      }
      if ('cssRules' in rule) pair(rule.cssRules as CSSRuleList);
    }
  }
  for (const sheet of document.styleSheets) pair(sheet.cssRules);

  return twins.flatMap(({ rule, twin, name, value }) => {
    const owners = rule.selectorText.replace(/(?<=^|[\s,])(?=::)/g, '*').replace(/::[\w-]+(\(.*?\))?/g, '');
    const style = Array.from(document.querySelectorAll(owners))
      .flatMap((element) => ['', '::before', '::after'].map((part) => getComputedStyle(element, part)))
      .find((style) => style.getPropertyValue(`${twin}-stands`));
    const filled = style?.getPropertyValue(twin);
    if (filled === undefined || CSS.supports(name, filled)) return [];
    return [`${rule.selectorText} { ${name}: ${value} } is ${filled || 'nothing'}`];
  });
}

for (const place of PLACES)
  test(`${place} uses every value that has a variable in it`, async () => {
    const page = await open(place);
    await page.addStyleTag({ content: PLANTED.styles });
    for (const size of SIZES) {
      await page.setViewportSize(size);
      for (const look of LOOKS) {
        await page.evaluate((look) => Object.assign(document.documentElement.dataset, look), look);
        assert.deepEqual(await page.evaluate(lost), PLANTED.found, `${size.width} x ${size.height}, ${look.mode}`);
      }
    }
    await page.close();
  });

test('the browser knows every other value', async () => {
  const files = readdirSync(join(DIST, '_astro')).filter((name) => name.endsWith('.css'));
  const styles = files.map((name) => readFileSync(join(DIST, '_astro', name), 'utf8')).join('');
  // These two hold no properties.
  const rules = styles.replace(/@(font-face|view-transition)\{[^}]*\}/g, '');
  const values = [...rules.matchAll(/(?<=[{;])([a-z-]+):([^;{}]+)(?=[;}])/g)]
    // A name that starts with "-webkit-" or "-moz-" is for other browsers.
    .filter(([, name, value]) => !name.startsWith('-') && !value.includes('var('))
    .map(([, name, value]) => [name, value.replace('!important', '')]);
  assert.ok(values.length > 0);
  const page = await open('/');
  assert.deepEqual(await page.evaluate((all) => all.filter(([name, value]) => !CSS.supports(name, value)), values), []);
});
