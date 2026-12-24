import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSign, type Script } from '../../src/world/lettering/sign.ts';
import { PART } from '../../src/world/lettering/solid.ts';
import { cross, len, sub } from '../../src/world/math.ts';

const SCRIPTS: Script[] = ['latin', 'arabic'];

/** Every triangle of the sign: its part, the direction it is seen from (as long as twice its area), and the normal it has. */
function triangles(script: Script) {
  const { position, normal, index } = createSign(script);
  const at = (i: number) => [...position.slice(i * 3, i * 3 + 3)];
  return Array.from({ length: index.length / 3 }, (_, i) => {
    const [a, b, c] = [...index.slice(i * 3, i * 3 + 3)];
    return {
      part: normal[a * 4 + 3],
      seen: cross(sub(at(b), at(a)), sub(at(c), at(a))),
      normal: [...normal.slice(a * 4, a * 4 + 3)],
    };
  });
}

test('the faces cover the outlines of the logo exactly once', () => {
  for (const script of SCRIPTS) {
    const { lamps } = createSign(script);
    const faces = triangles(script).filter(({ part }) => part < PART.edge);
    const letters = new Set(faces.map(({ part }) => part));
    assert.equal(letters.size, { latin: 16, arabic: 5 }[script]);
    for (const letter of letters) {
      const covered = faces.filter(({ part }) => part === letter).reduce((sum, { seen }) => sum + len(seen) / 2, 0);
      const drawn = lamps[letter * 3 + 2];
      assert.ok(
        Math.abs(covered / drawn - 1) < 1e-4,
        `${script} ${letter}: ${covered} instead of ${drawn} square metres`,
      );
    }
  }
});

test('every surface is seen from the side its normal points to', () => {
  const leaves: number[] = [PART.needles, PART.leaves]; // seen from both sides
  for (const script of SCRIPTS)
    for (const { part, seen, normal } of triangles(script)) {
      if (leaves.includes(part)) continue;
      assert.ok(seen[0] * normal[0] + seen[1] * normal[1] + seen[2] * normal[2] >= 0, `${script}, part ${part}`);
    }
});
