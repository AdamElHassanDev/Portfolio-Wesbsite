// The logo as a large sign on the hill: opal letters with light behind them, held by a steel frame.
import { hill } from './hill.ts';
import { DOTS, ELHASSAN, HASAN, KHADAMAT, SERVICES } from './outlines.ts';
import { scaffold } from './scaffold.ts';
import { Letters, type Solid } from './solid.ts';

export type Script = 'latin' | 'arabic';

export interface Sign extends Solid {
  /** Outlines with their shift down, for the picture of the glow. */
  outlines: [path: string, down: number][];
  /** Width and height in metres. The writing line of the lower word is at zero. */
  width: number;
  height: number;
  /** Sixteen letters as lamps, one after another: middle and size of the face in square metres. Unused ones stay dark. */
  lamps: number[];
  /** Middle of every dot. The first one is the dot the sun turns into. */
  dots: [number, number][];
}

/** The flat drawing of the sign in metres, for the story that places it and lights it up. */
export interface Plate {
  width: number;
  height: number;
  /** The lowest point of all letters. */
  low: number;
  dots: [number, number][];
  /** About the middle of every letter. */
  letters: [number, number][];
}

/** Distance between the two writing lines in the approved drawings. */
const LINES = { latin: 850, arabic: 852 };
const dots = (list: number[][], up: number) => list.map(([x, y]): [number, number] => [x / 100, (up - y) / 100]);

const row = (list: number[], y: number) => list.map((x): [number, number] => [x, y]);

export const PLATES: Record<Script, Plate> = {
  latin: {
    width: 51.2,
    height: 15.5,
    low: -0.14,
    dots: dots(DOTS.services, 0),
    letters: [...row([3, 8, 14, 21, 28, 34, 41, 48], 11.5), ...row([3, 11, 17, 24, 29, 35, 42, 48], 3)],
  },
  arabic: {
    width: 25.195,
    height: 15.52,
    low: -2.4,
    dots: [...dots(DOTS.hasan, 0), ...dots(DOTS.khadamat, LINES.arabic)],
    letters: [...row([11, 20, 3], 11), ...row([12, 24], 3)],
  },
};

export function createSign(script: Script, detail = 1): Sign {
  const plate = PLATES[script];
  const [upper, lower] = script === 'latin' ? [ELHASSAN, SERVICES] : [KHADAMAT, HASAN];
  const outlines: Sign['outlines'] = [
    ...upper.map((d): [string, number] => [d, -LINES[script]]),
    ...lower.map((d): [string, number] => [d, 0]),
  ];
  const letters = new Letters();
  for (const [path, down] of outlines) letters.add(path, 0, down, { depth: 1.4, rim: 0.08, detail });
  const ground = hill(letters, plate, script === 'latin' ? 1 : -1);
  scaffold(letters, plate, ground);
  const { width, height } = plate;
  const lamps = Array.from({ length: 16 }, (_, i) => letters.lamps[i] ?? [0, 0, 0]).flat();
  return { ...letters.finish(), outlines, width, height, lamps, dots: plate.dots };
}
