// A check that never fails proves nothing. Every check of visit.ts meets a small page with the fault it is made for.
import { PHONE, WHATSAPP_ADDRESS } from './contract.ts';
import { expect, test } from './fixtures.ts';
import { readPictures } from './photos.ts';
import { visit } from './visit.ts';

const FILLER = '<div class="screen"></div>';
const BUTTON = `<a class="button" href="${WHATSAPP_ADDRESS}"><svg width="20" height="20"><path d="M0 0H20V20H0Z"/></svg> WhatsApp</a>`;

const page = (
  body: string,
  style = '',
) => `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>
  body { margin: 0; font: 16px/1.5 sans-serif; color: #111; background: #fff }
  p { margin: 0; padding: 8px }
  .screen { height: 100vh }
  .bar { position: sticky; top: 0; height: 60px; background: #eee }
  .button { display: flex; align-items: center; height: 56px; padding: 0 12px; background: #8e3b22; color: #fff }
  .cover { position: absolute; inset: 0; background: #ccc }
  ${style}</style>${body}`;

/** Text that is held in place and gets paler with the scrolling. */
const fade = (range: string, frames: string) => `
  .long { height: 300vh; view-timeline: --long block }
  .held { position: sticky; top: 0; animation: away linear both; animation-timeline: --long; animation-range: ${range} }
  @keyframes away { ${frames} }`;

const RIGHT: Record<string, string> = {
  'a plain page': page(`<p>Text with <a href="#">a link</a> in the middle of it.</p>${FILLER}<p>The end</p>`),
  'text that passes below a bar on its way': page(`<div class="bar">Bar</div>${FILLER}<p>Text</p>${FILLER}`),
  'text that is held in place and fits': page(
    `<div class="long"><div class="held"><p>One</p><p>Two</p></div></div>${FILLER}`,
    '.long { height: 300vh } .held { position: sticky; top: 0 }',
  ),
  'text that fades before it leaves': page(
    `<div class="long"><div class="held"><a class="button" href="#">Press</a><p>Text</p></div></div>${FILLER}`,
    fade('contain 50% contain 100%', 'to { opacity: 0 }'),
  ),
  'text only for screen readers': page(
    '<p class="unseen">Not drawn</p>',
    '.unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }',
  ),
  'a part of a drawing that is switched off': page(
    '<svg width="200" height="40"><g class="off"><text x="100" y="20">Not drawn</text></g></svg>',
    '.off { display: none }',
  ),
  'closed details': page('<details><summary class="button">More</summary><p>Hidden</p></details>'),
  'something invisible in front': page('<p>Text</p><div class="cover">Not there</div>', '.cover { opacity: 0 }'),
  'a list that moves sideways': page(
    '<div class="list"><p>One</p><p>Two</p><p>Three</p></div>',
    '.list { display: flex; overflow-x: auto } .list p { flex: 0 0 80% }',
  ),
  'a small sign with a large area': page(
    '<a class="sign" href="#">x</a>',
    `
    .sign { position: relative; display: block; width: 20px; height: 20px; margin: 40px }
    .sign::after { content: ''; position: absolute; inset: -12px }`,
  ),
  'text on a picture': page(
    '<div class="photo"><p>White on a photo</p></div>',
    '.photo { background: linear-gradient(#000, #222); color: #fff }',
  ),
  'a thin line in front of white letters': page(
    '<div class="red"><p>White on red</p></div>',
    '.red { background: #8e3b22; color: #fff } body::after { content: ""; position: absolute; top: 19px; left: 0; width: 100%; height: 2px; background: #999 }',
  ),
  'half transparent colours that are dark enough': page('<p>Text</p>', 'p { color: rgb(0 0 0 / .7) }'),
};

const WRONG: Record<string, [html: string, fault: RegExp]> = {
  'text that is held in place and too high for the screen': [
    page(
      `<div class="long"><div class="held"><p>One</p><p>Two</p></div></div>${FILLER}`,
      `
      .long { display: grid; height: 400vh }
      .held { position: sticky; bottom: 0; align-self: end; height: 120vh; display: grid; align-content: space-between }`,
    ),
    /^<div\.held> .* is held in place, but never shows all of its text at once$/,
  ],
  'something in front of the text': [
    page('<div class="box"><p>Text</p><div class="cover"></div></div>', '.box { position: relative }'),
    /"Text" cannot be read: behind <div\.cover>/,
  ],
  'something in front that lets clicks through': [
    page(
      '<div class="box"><p>Text</p><canvas class="cover"></canvas></div>',
      '.box { position: relative } canvas { pointer-events: none }',
    ),
    /"Text" cannot be read: behind <canvas\.cover>/,
  ],
  'text cut off below': [
    page('<div class="low"><p>First</p><p>Second</p></div>', '.low { height: 40px; overflow: hidden }'),
    /"Second" cannot be read: cut off by <div\.low>/,
  ],
  'text cut off at the side': [
    page(
      '<p class="narrow">A long line that does not fit</p>',
      '.narrow { width: 90px; overflow: hidden; white-space: nowrap }',
    ),
    /"A long line that does not fit" sticks out of <p\.narrow>/,
  ],
  'text outside of the screen': [
    page('<p class="out">Text</p>', '.out { position: absolute; left: -300px }'),
    /"Text" cannot be read: never on the screen/,
  ],
  'a panel in place whose text is too long': [
    page(
      `<div class="panel">${'<p>Line</p>'.repeat(30)}<p>Last</p></div>`,
      '.panel { position: fixed; bottom: 0; height: 90vh; background: #fff }',
    ),
    /"Last" cannot be read: never on the screen/,
  ],
  'text on text': [
    page('<p>First text</p><p class="up">Second text</p>', '.up { margin-top: -34px }'),
    /"Second text" lies on "First text"/,
  ],
  'text that sticks out of its button': [
    page('<a class="button" href="#">A label that is much longer</a>', '.button { width: 100px; white-space: nowrap }'),
    /"A label that is much longer" sticks out of <a\.button>/,
  ],
  'something wider than the screen': [
    page('<div class="wide">Text</div>', '.wide { width: 120vw }'),
    /moves sideways.*wide/,
  ],
  'something wider than the screen on the other side': [
    page('<div dir="rtl"><div class="wide">Text</div></div>', 'html { direction: rtl } .wide { width: 120vw }'),
    /moves sideways/,
  ],
  'a button that is too small': [
    page('<button>OK</button>', 'button { padding: 0; width: 30px; height: 50px }'),
    /<button> "OK" is only 30 by 50 px/,
  ],
  'a button behind something invisible': [
    page(
      '<div class="box"><button>Press here</button><div class="veil"></div></div>',
      `
      .box { position: relative } button { width: 100px; height: 60px } .veil { position: absolute; inset: 0 }`,
    ),
    /<button> "Press here" cannot be pressed: behind <div\.veil>/,
  ],
  'two links that nearly touch': [
    page(
      '<div class="row"><a class="button" href="#">One</a><a class="button" href="#">Two</a></div>',
      '.row { display: flex } .button { padding: 0 1px }',
    ),
    /<a\.button> "Two" stands too close to <a\.button> "One"/,
  ],
  'pale text': [page('<p>Text</p>', 'p { color: #999 }'), /"Text" is pale: 2\.8 to 1/],
  'text that is never done with fading': [
    page(
      `<div class="long"><p class="held">Text</p></div>${FILLER}`,
      fade('cover -50% cover 150%', 'from { opacity: 0.9 } to { opacity: 0.6 }'),
    ),
    /"Text" cannot be read: always fading in or out/,
  ],
  'text that stays pale after fading': [
    page(
      `<div class="long"><p class="held">Text</p></div>${FILLER}`,
      fade('contain 0% contain 50%', 'to { opacity: 0.3 }'),
    ),
    /"Text" is pale: 2\.0 to 1/,
  ],
  'fading text on other text': [
    page(
      `<div class="long"><p class="held">Old</p><p class="new">New</p></div>${FILLER}`,
      `${fade('contain 0% contain 100%', 'to { opacity: 0 }')} .new { position: sticky; top: 0; margin-top: 60vh }`,
    ),
    /"New" lies on "Old"/,
  ],
  'text that is pale only in the dark theme': [
    page('<p>Text</p>', '@media (prefers-color-scheme: dark) { body { background: #222; color: #555 } }'),
    /"Text" is pale: .*\(dark/,
  ],
};

test.use({ viewport: { width: 400, height: 700 } });

for (const [what, html] of Object.entries(RIGHT))
  test(`right: ${what}`, async ({ page }) => {
    await page.setContent(html);
    expect(await visit(page, { whatsapp: false })).toEqual([]);
  });

for (const [what, [html, fault]] of Object.entries(WRONG))
  test(`wrong: ${what}`, async ({ page }) => {
    await page.setContent(html);
    expect((await visit(page, { whatsapp: false })).join('\n')).toMatch(fault);
  });

const HIDDEN: Record<string, [html: string, fault: RegExp]> = {
  'without a button': [page(FILLER), /none on the page/],
  'when the button scrolls away': [page(BUTTON + FILLER + FILLER), /is not on the screen/],
  'when something lies on a corner of it': [
    page(
      `<div class="bar">${BUTTON}<i class="chat"></i></div>`,
      '.chat { position: absolute; right: 0; bottom: -20px; width: 40px; height: 40px; background: red }',
    ),
    /is behind <i\.chat>/,
  ],
  'when it shows only the sign': [page(BUTTON.replace(' WhatsApp', '')), /does not show the name/],
  'when it shows only the name': [page(BUTTON.replace(/<svg.*svg>/, '')), /has no sign/],
  'when it is only a link': [page(BUTTON, '.button { background: none; color: #111 }'), /has no solid colour/],
  'when it is too small': [page(BUTTON, '.button { height: 30px }'), /is too small/],
};

test('right: a WhatsApp button that is always there', async ({ page: tab }) => {
  await tab.setContent(page(`<div class="bar">${BUTTON}</div>${FILLER}${FILLER}`));
  expect(await visit(tab)).toEqual([]);
});

for (const [what, [html, fault]] of Object.entries(HIDDEN))
  test(`wrong: WhatsApp ${what}`, async ({ page: tab }) => {
    await tab.setContent(html);
    expect((await visit(tab)).join('\n')).toMatch(fault);
  });

test('words on a picture are compared with what is behind them', async ({ page: tab }) => {
  const photo = (colours: string, style = '') =>
    page(
      '<div class="photo"><p>White on a photo</p></div>',
      `.photo { background: linear-gradient(${colours}); color: #fff } ${style}`,
    );
  await tab.setContent(photo('#000, #555'));
  expect(await readPictures(tab)).toEqual({ faults: [], seen: 2 });
  await tab.setContent(photo('#888, #ccc'));
  expect((await readPictures(tab)).faults.join()).toMatch(/"White on a photo" is pale on its picture: [12]\.\d to 1/);
  for (const style of ['p { opacity: 0.3 }', 'p { color: rgb(255 255 255 / 0.3) }']) {
    await tab.setContent(photo('#000, #111', style));
    expect((await readPictures(tab)).faults.join(), style).toMatch(/pale on its picture: 2\.\d to 1/);
  }
});

for (const [where, options] of Object.entries({
  'with scripts switched off': { javaScriptEnabled: false, viewport: { width: 400, height: 700 } },
  'on a phone': { javaScriptEnabled: true, viewport: PHONE, isMobile: true, hasTouch: true },
}))
  test(`the same checks work ${where}`, async ({ browser }) => {
    test.slow();
    const context = await browser.newContext(options);
    const tab = await context.newPage();
    const faults = async (html: string) => {
      await tab.setContent(html);
      return visit(tab, { scripts: options.javaScriptEnabled, whatsapp: false });
    };
    for (const html of Object.values(RIGHT)) expect(await faults(html)).toEqual([]);
    for (const [html, fault] of Object.values(WRONG)) expect((await faults(html)).join('\n')).toMatch(fault);
    await context.close();
  });
