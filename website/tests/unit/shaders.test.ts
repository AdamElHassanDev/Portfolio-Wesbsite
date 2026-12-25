import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { packShaders } from '../../tools/lib/shaders.ts';

const FOLDER = new URL('../../src/world/render/shaders/', import.meta.url);

/** All that a compiler reads, line by line: a "#" has to stay on a line of its own. */
const read = (code: string) =>
  code
    .split('\n')
    .map((line) => line.replace(/\s*\/\/[^`]*/, '').trim())
    .filter((line) => line !== '');

test('on the way to a visitor the shaders lose their comments and indents, and nothing else', () => {
  assert.equal(
    packShaders('float a; // one\n  // two\n\n#if B\n    a = 1.;\n#endif'),
    'float a;\n#if B\na = 1.;\n#endif',
  );
  for (const name of readdirSync(FOLDER)) {
    const code = readFileSync(new URL(name, FOLDER), 'utf8');
    const packed = packShaders(code);
    assert.deepEqual(read(packed), read(code), name);
    assert.ok(!packed.includes('//'), `${name} keeps a comment`);
    assert.equal(packed.split('`').length, code.split('`').length, `${name} loses the end of a text`);
  }
});
