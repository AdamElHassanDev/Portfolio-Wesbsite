import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexOfQuote, quoteIn } from '../../src/scripts/stage/quote.ts';

const at = (directive: string) => quoteIn(`https://example.com/${directive}`);

test('an address that quotes a sentence gives its first words', () => {
  assert.equal(at('#:~:text=your%20Battery'), 'your battery');
  assert.equal(at('#solar:~:text=your%20battery,before%20morning'), 'your battery');
  assert.equal(at('#:~:text=if-,your%20battery,-dies'), 'your battery');
  assert.equal(at('#:~:text=Wi%2DFi%2C%20everywhere&text=second'), 'wi-fi, everywhere');
  assert.equal(at('ar/#:~:text=%D8%B7%D8%A7%D9%82%D8%A9'), 'طاقة');
});

test('every other address gives nothing', () => {
  for (const address of ['', '#solar', '?text=solar', '#:~:text=', '#:~:text=%D8%B7%D8'])
    assert.ok(!at(address), address);
});

test('a quote is found however the text is written', () => {
  assert.equal(indexOfQuote('combien coûte ?', ['Solaire', 'Combien\n  coûte\u00a0?']), 1);
  assert.equal(indexOfQuote('nothing', ['Solar']), -1);
});
