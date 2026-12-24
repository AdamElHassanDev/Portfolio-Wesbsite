import { LIGHT, type Style } from '../builder.ts';
import { MATERIAL } from './materials.ts';
import { BOARD, WEST } from './plan.ts';
import type { Scene } from './scene.ts';

/** Which of the seven strokes of a display each digit lights: a is the top one, then clockwise, g is the middle. */
const STROKES: Record<string, string> = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc' };

/** The distribution board, drawn after one we built: cream frame, two rows of breakers, and a meter with red digits. */
export function switchboard(scene: Scene) {
  const { width: w, height: h, depth: d } = BOARD;
  const [y, left] = [BOARD.y, BOARD.z - BOARD.width / 2];
  const part = (z0: number, y0: number, z1: number, y1: number, deep: number, style: Style) =>
    scene.solid.box(
      WEST - deep,
      y + y0,
      left + z0,
      WEST,
      y + y1,
      left + z1,
      { light: LIGHT.one, probe: [-0.35, 0, 0], ...style },
      'x+',
    );

  const cream: Style = { colour: '#cfc8b7', light: LIGHT.few };
  part(0, 0, w, 0.24, d + 0.035, cream);
  part(0, h - 0.22, w, h, d + 0.035, cream);
  part(0.012, 0.24, w - 0.012, h - 0.22, d * 0.62, { colour: '#8f8f88' });
  for (const row of [0.36, 0.63])
    for (const edge of [row - 0.03, row + 0.155])
      part(0.07, edge, w - 0.07, edge + 0.008, d * 0.63, { colour: '#a5573a' });

  for (let i = 0; i < 9; i++) {
    const z = 0.12 + i * 0.069;
    part(z, 0.64, z + 0.06, 0.78, d * 0.72, { colour: i % 3 === 1 ? '#4a4c4d' : '#cfcdc6' });
    part(z + 0.015, 0.69, z + 0.045, 0.735, d * 0.8, { colour: '#17181a' });
  }
  part(0.12, 0.37, 0.34, 0.5, d * 0.7, { colour: '#c4c2ba' });
  part(0.36, 0.37, 0.43, 0.5, d * 0.74, { colour: '#7a2f22' });
  part(0.45, 0.36, 0.72, 0.51, d * 0.72, { colour: '#26282a' });

  const lit: Style = { colour: '#ff3a22', material: MATERIAL.signal };
  const digit = (n: string, z0: number, y0: number) => {
    const [s, t] = [0.024, 0.0085];
    const strokes: Record<string, number[]> = {
      a: [t, 2 * s, s - t, 2 * s + t],
      b: [s - t, s, s, 2 * s],
      c: [s - t, 0, s, s],
      d: [t, 0, s - t, t],
      e: [0, 0, t, s],
      f: [0, s, t, 2 * s],
      g: [t, s - t / 2, s - t, s + t / 2],
    };
    for (const k of STROKES[n])
      part(z0 + strokes[k][0], y0 + strokes[k][1], z0 + strokes[k][2], y0 + strokes[k][3], d * 0.735, lit);
  };
  digit('2', 0.55, 0.445);
  digit('3', 0.592, 0.445);
  digit('1', 0.622, 0.445);
  digit('2', 0.592, 0.38);
  digit('4', 0.634, 0.38);
  part(0.505, 0.385, 0.518, 0.398, d * 0.735, { ...lit, colour: '#5fd39a' });

  scene.glass.push({ origin: [WEST - d, y + 0.24, left + 0.012], u: [0, 0, w - 0.024], v: [0, h - 0.46, 0] });
}
