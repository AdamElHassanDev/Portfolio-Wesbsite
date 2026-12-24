import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { findFaults } from '../../tools/budget/faults.ts';
import { applies, phoneFile, pixels } from '../../tools/budget/phone.ts';
import { openSite } from '../../tools/budget/site.ts';
import { openWeights } from '../../tools/budget/weight.ts';
import { readTags } from '../../tools/lib/html.ts';
import { folderWith } from './folder.ts';

/** A page in every language, with the pages for wrong addresses. */
const everywhere = (html: string) => ({
  'index.html': html,
  'ar/index.html': html,
  'fr/index.html': html,
  '404.html': '',
  'ar/404.html': '',
  'fr/404.html': '',
});

const faults = (html: string, more: Record<string, string> = {}) =>
  findFaults(openSite(folderWith({ ...everywhere(html), ...more })))
    .filter((fault) => /^(\/: |\/_astro)/.test(fault))
    .map((fault) => fault.replace(/^\/: /, ''));

test('a clean page has no faults', () => {
  const page = `<!doctype html><html lang="en"><head><link rel="stylesheet" href="/_astro/a.css">
    <script type="application/ld+json">{"name": "x"}</script></head>
    <body><a href="#here">Here</a><a href="/ar/">Arabic</a><a href="https://wa.me/1?text=a">Write</a>
    <a href="mailto:a@b.c">Mail</a><p id="here">Text</p><img src="/a.png" alt=""></body></html>`;
  const files = { '_astro/a.css': 'p{background:url(b.png)}', '_astro/b.png': '', 'a.png': '' };
  assert.deepEqual(findFaults(openSite(folderWith({ ...everywhere(page), ...files }))), []);
});

test('tags are read as a browser reads them', () => {
  const names = (html: string) => readTags(html).map(({ name }) => name);
  assert.deepEqual(names('<!-- <p> --><IMG alt="a > b"><br/>'), ['img', 'br']);
  assert.deepEqual(names('<script>"<p>"</script><p>'), ['script', 'p']);
  assert.deepEqual(names('<script>"<p>"'), ['script'], 'without an end, the rest of the page is code');
  assert.deepEqual(readTags('<a href="/?a=1&amp;b" HREF="/c" download>')[0].attributes, {
    href: '/?a=1&b',
    download: '',
  });
});

test('everything the security policy would block is found', () => {
  assert.deepEqual(faults('<p style="color:red">'), ['<p> has a style attribute']);
  assert.deepEqual(faults('<style>p{}</style>'), ['a <style> inside the page']);
  assert.deepEqual(faults('<script>alert(1)</script>'), ['a script inside the page']);
  assert.deepEqual(faults('<button onclick="a()">'), ['<button> has a onclick attribute']);
  assert.deepEqual(faults('<a href="javascript:a()">'), ['a link that runs code']);
});

test('dead links and missing files are found', () => {
  assert.deepEqual(faults('<a href="/nothing/">'), ['/nothing/ does not exist']);
  assert.deepEqual(faults('<a href="/ar">'), ['/ar is not the final address']);
  assert.deepEqual(faults('<a href="#nowhere">'), ['#nowhere has no such place']);
  assert.deepEqual(faults('<a href="/ar/#nowhere">'), ['/ar/#nowhere has no such place']);
  assert.deepEqual(faults('<img src="/a.png" srcset="/b.png 1x, /c.png 2x" alt="">', { 'a.png': '', 'c.png': '' }), [
    '/b.png does not exist',
  ]);
  assert.deepEqual(faults('<meta property="og:image" content="https://elhassanservices.com/og.png">'), [
    'https://elhassanservices.com/og.png does not exist',
  ]);
  assert.deepEqual(faults('', { '_astro/a.css': 'p{background:url("./b.png")}' }), [
    '/_astro/a.css: ./b.png does not exist',
  ]);
});

test('nothing may be loaded from elsewhere', () => {
  for (const tag of [
    '<script src="https://a.b/c">',
    '<link rel="stylesheet" href="https://a.b/c">',
    '<img src="https://a.b/c" alt="">',
    '<iframe src="https://a.b/c">',
  ])
    assert.deepEqual(faults(tag), ['https://a.b/c is loaded from elsewhere']);
  assert.deepEqual(faults('', { '_astro/a.css': '@import "https://a.b/c"' }), [
    '/_astro/a.css: https://a.b/c is loaded from elsewhere',
  ]);
});

test('a picture without a description and an id used twice are found', () => {
  assert.deepEqual(faults('<img src="/a.png">', { 'a.png': '' }), ['<img> without alt: /a.png']);
  assert.deepEqual(faults('<p id="a"></p><p id="a"></p>'), ['two elements with id="a"']);
});

test('films may be missing, but if some are there, all must be', () => {
  const page = '<video src="/media/a.mp4">';
  assert.deepEqual(faults(page), []);
  assert.deepEqual(faults(page, { 'media/b.mp4': '' }), ['/media/a.mp4 does not exist']);
});

test('every page needs all three languages', () => {
  const names = ['index', 'ar/index', 'fr/index', '404', 'fr/404', 'ar/solar/index'];
  assert.deepEqual(findFaults(openSite(folderWith(Object.fromEntries(names.map((name) => [`${name}.html`, '']))))), [
    '/404: missing in ar',
    '/solar/: missing in en',
    '/solar/: missing in fr',
  ]);
});

test('lengths and media queries on a phone of 390 by 844', () => {
  assert.equal(pixels('100vw'), 390);
  assert.equal(pixels('max(100vw, calc(100vh - 9rem))'), 700);
  assert.equal(pixels('min(50vw, 10rem)'), 160);
  assert.throws(() => pixels('10cqi'));
  assert.equal(applies('(orientation: portrait)'), true);
  assert.equal(applies('(min-width: 48rem) and (orientation: portrait)'), false);
  assert.equal(applies('(min-width: 48rem), (max-width: 400px)'), true);
  assert.equal(applies('(scripting: none)'), false);
  assert.throws(() => applies('(hover: hover)'));
});

test('the phone loads the smallest file that is sharp enough', () => {
  const file = (html: string) => {
    const tags = readTags(html);
    return phoneFile(tags.at(-1)!, tags.slice(0, -1));
  };
  const widths = (sizes: string) => `<img src="a" srcset="480.webp 480w, 720.webp 720w, 1440.webp 1440w" ${sizes}>`;
  assert.equal(file(widths('sizes="100vw"')), '1440.webp', '390 px at three times the density are 1170');
  assert.equal(file(widths('sizes="(orientation: landscape) 100vw, 40vw"')), '480.webp');
  assert.equal(file(widths('sizes="200vw"')), '1440.webp', 'the largest one if none is enough');
  assert.equal(file('<img src="a.png">'), 'a.png');
  assert.equal(
    file('<source media="(orientation: landscape)" srcset="wide.avif"><source srcset="tall.avif"><img src="a.png">'),
    'tall.avif',
  );
});

test('the first view and the scene are weighed apart', () => {
  // Noise cannot be compressed, so the numbers are known.
  const noise = (size: number) => randomBytes(size);
  const code = (size: number, text: string) => `${text}\n//${noise(size).toString('hex')}`;
  const site = openSite(
    folderWith({
      'index.html': `<link rel="stylesheet" href="/_astro/a.css"><link rel="preload" as="font" href="/_astro/f.woff2">
        <script type="module" src="/_astro/first.js"></script>
        <img src="/_astro/open.webp" alt=""><img src="/_astro/later.webp" alt="" loading="lazy">
        <img src="/_astro/urgent.webp" alt="" loading="lazy" fetchpriority="high">`,
      '_astro/a.css': '@font-face{src:url(/_astro/f.woff2)}@font-face{src:url(/_astro/other.woff2)}',
      '_astro/f.woff2': noise(5000),
      '_astro/other.woff2': noise(9000),
      '_astro/open.webp': noise(20_000),
      '_astro/later.webp': noise(20_000),
      '_astro/urgent.webp': noise(30_000),
      '_astro/first.js': code(
        1000,
        'import{a}from"./shared.js";a();const b=()=>import("./stage.js"),c=()=>import(`./hls.js`);',
      ),
      '_astro/shared.js': code(2000, 'export{a}'),
      '_astro/stage.js': code(3000, 'import"./shared.js";import("./world.js")'),
      '_astro/hls.js': code(50_000, ''),
      '_astro/world.js': code(
        4000,
        'var s=`#version 300 es`;new Worker(new URL("/_astro/worker-1.js",import.meta.url));import("./player.js");import("./finer.js")',
      ),
      '_astro/finer.js': code(
        1500,
        'import{s}from"./world.js";new URL(`/_astro/surface-sand.A-b_1.webp`);new URL(`/_astro/surface-sand-small-Cd2.webp`)',
      ),
      '_astro/surface-sand.A-b_1.webp': noise(30_000),
      '_astro/surface-sand-small-Cd2.webp': noise(10_000),
      '_astro/worker-1.js': code(6000, ''),
      '_astro/player.js': code(9000, ''),
      '_astro/light.a1.webp': noise(7000),
      '_astro/light-exact-b_2.webp': noise(8000),
    }),
  );
  const { weigh, firstView, scene, second } = openWeights(site);
  const view = firstView(site.pages[0]);
  const about = (files: string[], expected: number) =>
    assert.ok(Math.abs(weigh(files) - expected) < 0.2 * expected, `${weigh(files)} instead of about ${expected}`);
  assert.equal(weigh(view.fonts), 14_000, 'every font once');
  assert.equal(weigh(view.pictures), 50_000, 'the picture that is not lazy, and the urgent one');
  about(view.scripts, 3000);
  about(scene(site.pages[0]), 3000 + 4000 + 6000 + 7000 + 8000);
  about(second(site.pages[0], 'large'), 1500 + 30_000);
  about(second(site.pages[0], 'small'), 1500 + 10_000);
});
