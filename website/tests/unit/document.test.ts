import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elements, find, parse, read, words } from '../../tools/lib/document.ts';

const PAGE = `<!doctype html><html lang="en"><head><title>A &amp; B</title><script>if (1 < 2) "<p>no</p>"</script></head>
<body><!-- <p>no</p> --><a href="/?a=1&amp;b=2"><svg><text>no</text></svg></a>
<main><h1><span>Sun</span><span>light</span></h1><p>One<br>two&nbsp;<b>th</b>ree</p>
<ul><li>First</li><li><h3>Second</h3><p>with text</p></li></ul><img src=x.jpg alt="A &quot;roof&quot;" hidden></main></body></html>`;

test('a page becomes a tree', () => {
  const page = parse(PAGE);
  assert.equal(words(find(page, 'title')[0]), 'A & B');
  assert.equal(find(page, 'script')[0].children[0], 'if (1 < 2) "<p>no</p>"');
  assert.equal(find(page, 'a')[0].attributes.href, '/?a=1&b=2');
  assert.deepEqual(find(page, 'img')[0].attributes, { src: 'x.jpg', alt: 'A "roof"', hidden: '' });
  assert.equal(find(find(page, 'main')[0], 'li').length, 2);
  assert.equal(find(page, 'p').length, 2, 'nothing out of comments and scripts');
});

test('tags are read as a browser reads them', () => {
  const names = (html: string) => elements(parse(html)).map(({ name }) => name);
  assert.deepEqual(names('<!-- <p> --><IMG alt="a > b"><br/>'), ['img', 'br']);
  assert.deepEqual(names('<script>"<p>"</script><p>'), ['script', 'p']);
  assert.deepEqual(names('<script>"<p>"'), ['script'], 'without an end, the rest of the page is code');
  assert.deepEqual(elements(parse('<a href="/?a=1&amp;b" HREF="/c" download>'))[0].attributes, {
    href: '/?a=1&b',
    download: '',
  });
});

test('only elements of their own part words, because a crawler sees no styles', () => {
  assert.equal(words(find(parse(PAGE), 'main')[0]), 'Sunlight One two three First Second with text');
});

test('a page reads from top to bottom', () => {
  assert.deepEqual(read(parse(PAGE)), [
    '[](/?a=1&b=2)',
    '<main>',
    '# Sunlight',
    'One two three',
    '- First',
    '- ### Second',
    'with text',
    '![A "roof"]',
    '</main>',
  ]);
});
