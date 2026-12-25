// The light that the letters of the sign throw on what stands around them, calculated once for every corner. The full
// programs ask all letters again for every corner in every picture, which is too much for a weak graphics card.
import type { Parts } from '../parts.ts';

/** So many letters go together, because they are switched on one after the other. */
const TOGETHER = 4;
/** No corner gets more than this from them. The numbers are shares of it. */
const MOST = 4;

/** How much light a corner takes that does not look at a letter: needles all of it, houses and the hill a part. */
const roundness = (kind: number) => (kind === 66 || kind === 67 ? 1 : kind === 64 || kind > 67 ? 0.25 : 0);

/** Four numbers for every corner, one for each group of letters. The formula is that of SPILL in shaders/sign.ts. */
export function spilled({ position, normal, lamps }: Pick<Parts['sign'], 'position' | 'normal' | 'lamps'>) {
  const out = new Uint16Array((position.length / 3) * 4);
  for (let c = 0; c < position.length / 3; c++) {
    const kind = normal[c * 4 + 3];
    // The faces of the letters shine themselves.
    if (kind < 16) continue;
    const round = roundness(kind);
    for (let i = 0; i < lamps.length / 3; i++) {
      const x = lamps[i * 3] - position[c * 3];
      const y = lamps[i * 3 + 1] - position[c * 3 + 1];
      const z = 1.7 - position[c * 3 + 2];
      const square = x * x + y * y + z * z + 3;
      const far = Math.sqrt(square);
      const towards = (x * normal[c * 4] + y * normal[c * 4 + 1] + z * normal[c * 4 + 2]) / (127 * far);
      const beam = z < 0 ? 0.06 - z / far : 0.08 + (0.16 * z) / far;
      const light = (lamps[i * 3 + 2] / square) * beam * Math.max(towards + (1 - towards) * round, 0);
      out[c * 4 + Math.floor(i / TOGETHER)] += (light / MOST) * 65535;
    }
  }
  return out;
}

/** How brightly each group shines, from the brightness of all letters. */
export const groupsOf = (lit: number[], lamps: number[]) =>
  [0, 1, 2, 3].map((group) => {
    let [light, area] = [0, 1e-6];
    for (let i = group * TOGETHER; i < (group + 1) * TOGETHER; i++) {
      light += (lit[i] ?? 0) * lamps[i * 3 + 2];
      area += lamps[i * 3 + 2];
    }
    return (MOST * light) / area;
  });
