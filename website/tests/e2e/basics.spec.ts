// What a screen reader, a search engine and a visitor in another language find on every page.
import type { Page } from '@playwright/test';
import { BUSINESS, SERVICES, whatsapp } from '../../src/content/business.ts';
import { jobsOf, jobText } from '../../src/content/jobs.ts';
import { placeOn } from '../../src/content/places.ts';
import { LANGUAGES, NAMES as LANGUAGE_NAMES, direction, messages, path as pathOf } from '../../src/i18n/index.ts';
import { report, wordsOf } from '../../src/sizer/say.ts';
import { example } from '../../src/sizer/starts.ts';
import { HOOKS, LAPTOP, NAMES, PHONE, WHATSAPP_ADDRESS } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { PAGES } from './site.ts';

/** The page as a screen reader gets it: what every part is, and how it is called. */
async function spoken(page: Page) {
  const client = await page.context().newCDPSession(page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  const all = new Map(nodes.map((node) => [node.nodeId, node]));
  // Chrome lists them level by level. Read aloud, every part is followed by what it contains.
  const inOrder = (id: string): typeof nodes => {
    const node = all.get(id);
    return node ? [node, ...(node.childIds ?? []).flatMap(inOrder)] : [];
  };
  return inOrder(nodes[0].nodeId)
    .filter(({ ignored }) => !ignored)
    .map(({ role, name, properties }) => ({
      role: String(role?.value),
      name: String(name?.value ?? '').trim(),
      level: Number(properties?.find((property) => property.name === 'level')?.value.value),
    }));
}

const NEEDS_A_NAME =
  /^(link|button|textbox|searchbox|combobox|checkbox|radio|img|image|navigation|region|dialog|heading)$/;

/** Mistakes in the markup that only somebody with a screen reader or a keyboard would notice. */
const slips = () => {
  const faults: string[] = [];
  for (const attribute of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for'])
    for (const element of document.querySelectorAll(`[${attribute}]`))
      for (const id of element.getAttribute(attribute)!.split(/\s+/))
        if (!document.getElementById(id)) faults.push(`${attribute}="${id}" leads to nothing`);
  for (const element of document.querySelectorAll('[tabindex]'))
    if (Number(element.getAttribute('tabindex')) > 0)
      faults.push(`<${element.localName}> changes the order of the keyboard`);
  for (const inner of document.querySelectorAll(':is(a, button, summary, label) :is(a, button, summary, input)'))
    faults.push(`<${inner.localName}> inside of something that can be pressed itself`);
  if (
    /user-scalable\s*=\s*(no|0)|maximum-scale/.test(
      document.querySelector<HTMLMetaElement>('meta[name=viewport]')!.content,
    )
  )
    faults.push('the page cannot be enlarged with two fingers');
  return faults;
};

for (const size of [PHONE, LAPTOP])
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ viewport: size, isMobile: !!size.touch, hasTouch: !!size.touch });

    for (const { path, language, page: name } of PAGES)
      test(path, async ({ page }) => {
        await page.goto(path);
        const root = page.locator('html');
        await expect(root).toHaveAttribute('lang', language);
        await expect(root).toHaveAttribute('dir', direction(language));
        await expect(page).toHaveTitle(/.{5}/);
        expect(await page.locator('meta[name=description]').getAttribute('content')).toMatch(/.{20}/);
        expect(await page.evaluate(slips)).toEqual([]);

        const parts = await spoken(page);
        expect(parts.filter((part) => NEEDS_A_NAME.test(part.role) && !part.name)).toEqual([]);
        for (const landmark of ['main', 'banner', 'contentinfo'])
          expect(
            parts.filter(({ role }) => role === landmark),
            landmark,
          ).toHaveLength(1);
        const places = parts.filter(({ role }) => role === 'navigation').map((part) => part.name);
        expect(new Set(places).size, `two navigations with the same name: ${places}`).toBe(places.length);

        const headings = parts.filter(({ role }) => role === 'heading');
        expect(headings.filter(({ level }) => level === 1)).toHaveLength(1);
        expect(headings[0].level, 'the first heading is the title of the page').toBe(1);
        for (const [i, { name: text, level }] of headings.entries())
          if (i) expect(level, `"${text}" leaves out a level`).toBeLessThanOrEqual(headings[i - 1].level + 1);

        await test.step('contact links', async () => {
          const links = await page.locator('a[href]').evaluateAll((all) => all.map((a) => a.getAttribute('href')!));
          const { message, services, jobs, guides, places } = messages(language);
          const guide = name.startsWith('guides/') && guides.message((await page.locator('h1').innerText()).trim());
          const place = placeOn(name);
          const local = place && places.message(places.names[place]);
          const calculates = (await page.locator(HOOKS.sizer).count()) > 0;
          const first = [
            message,
            ...SERVICES.map((service) => services[service].message),
            ...jobsOf().map((job) => jobs.message(jobText(language, job).caption)),
            ...(guide ? [guide] : []),
            ...(local ? [local] : []),
            ...(calculates ? [report(example('house'), wordsOf(messages(language).sizer), language).message] : []),
          ].map(whatsapp);
          const contact = links.filter((href) =>
            /^(https?:\/\/(wa\.me|\w+\.whatsapp\.com\/send)|whatsapp:|tel:|mailto:)/.test(href),
          );
          for (const href of contact) {
            if (href.startsWith('tel:')) expect(href).toBe(`tel:${BUSINESS.phone}`);
            else if (href.startsWith('mailto:')) expect(href).toBe(`mailto:${BUSINESS.email}`);
            else expect(first, `an unknown first message: ${decodeURIComponent(href)}`).toContain(href);
          }
          expect(contact.some((href) => href.startsWith(WHATSAPP_ADDRESS))).toBe(true);
          const service = SERVICES.find((one) => one === name);
          if (service) expect(contact, 'asks about this service').toContain(whatsapp(services[service].message));
          if (guide) expect(contact, 'asks about this guide').toContain(whatsapp(guide));
          if (local) expect(contact, 'names this district').toContain(whatsapp(local));
        });

        await test.step('the other languages', async () => {
          for (const other of LANGUAGES.filter((one) => one !== language)) {
            const link = page.locator(`body a[hreflang="${other}"]`).first();
            await expect(link).toHaveText(LANGUAGE_NAMES[other]);
            await expect(link).toHaveAttribute('lang', other);
            if (name !== '404') await expect(link).toHaveAttribute('href', pathOf(other, name));
          }
        });

        if (language === 'ar')
          await test.step('nothing in Latin letters except names', async () => {
            const texts = await page.evaluate(() => [
              // Whole lines, because a long address may stand in several parts. The sources of a guide keep their names.
              ...[...document.querySelectorAll<HTMLElement>('main [lang], main [id^="source-"] bdi')]
                .reduce((text, foreign) => text.replace(foreign.innerText, ''), document.body.innerText)
                .split('\n'),
              ...['alt', 'title', 'aria-label', 'placeholder'].flatMap((attribute) =>
                [...document.querySelectorAll(`body [${attribute}]`)].map((element) =>
                  element.getAttribute(attribute)!,
                ),
              ),
            ]);
            const left = texts
              .map((text) => NAMES.reduce((rest, one) => rest.replaceAll(one, ''), text))
              .filter((text) => /[A-Za-z]{2}/.test(text));
            expect(left).toEqual([]);
          });
      });
  });
