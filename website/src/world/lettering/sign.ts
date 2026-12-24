// The logo as a large sign on the hill: opal letters with light behind them, held by a steel frame.
import { DOTS, ELHASSAN, HASAN, KHADAMAT, SERVICES } from './outlines.ts';
import { Letters, type Solid } from './solid.ts';

export type Script = 'latin' | 'arabic';

export interface Sign extends Solid {
  /** Outlines with their shift down, for the picture of the glow. */
  outlines: [path: string, down: number][];
  /** Width and height in metres. The writing line of the lower word is at zero. */
  width: number;
  height: number;
  /** Middle of every letter. */
  centres: [number, number][];
  /** Middle of every dot. The first one is the dot the sun turns into. */
  dots: [number, number][];
}

/** Distance between the two writing lines in the approved drawings. */
const LINES = { latin: 850, arabic: 852 };

export function createSign(script: Script, detail = 1): Sign {
  const lift = LINES[script];
  const latin = script === 'latin';
  const upper = latin ? ELHASSAN : KHADAMAT;
  const lower = latin ? SERVICES : HASAN;
  const outlines: Sign['outlines'] = [
    ...upper.map((d): [string, number] => [d, -lift]),
    ...lower.map((d): [string, number] => [d, 0]),
  ];
  const width = latin ? 51.2 : 25.195;
  const height = (lift + 700) / 100;

  const letters = new Letters();
  for (const [path, down] of outlines) letters.add(path, 0, down, 1.5, 0.07, detail);
  const centres = [...letters.centres];
  frame(letters, width, height);

  const at = (list: number[][], up: number) => list.map(([x, y]): [number, number] => [x / 100, (up - y) / 100]);
  const dots = latin ? at(DOTS.services, 0) : [...at(DOTS.hasan, 0), ...at(DOTS.khadamat, lift)];
  return { ...letters.finish(), outlines, width, height, centres, dots };
}

/** The steel behind the letters: rails, posts that go down into the hill, and braces. */
function frame(m: Letters, width: number, height: number) {
  const t = 0.055;
  const back = -0.32;
  for (const y of [0.9, 4.1, 9.4, height - 2.3]) m.bar(0.2, y - t, back - t, width - 0.3, y + t, back + t);
  const bays = Math.round(width / 6.1);
  const step = (width - 2.4) / bays;
  for (let i = 0; i <= bays; i++) {
    const x = 1.2 + i * step;
    m.bar(x - t, -26, back - 0.4, x + t, height - 2.1, back - 0.4 + 2 * t);
    if (i === bays) break;
    const [a, b] = i % 2 ? [x + step, x] : [x, x + step];
    m.brace(a, 4.1, b, 9.4, back - 0.3, 0.035);
    m.brace(a, -4.6, b, 0.9, back - 0.3, 0.035);
  }
}
