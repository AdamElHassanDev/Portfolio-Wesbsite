import { LIGHT, type Style } from '../builder.ts';
import { add, type Vec } from '../math.ts';
import { PLASTIC } from './materials.ts';
import { NOTCH, ROOF, UPPER_SOUTH } from './plan.ts';
import type { Scene } from './scene.ts';
import { LINE } from './street.ts';

/** The top of the walls around the flat roof. */
const EDGE = ROOF + 0.78;

/** The line from the street goes on along the edge of the roof to an access point on the ridge, from where it covers the whole garden. */
export function accessPoint(scene: Scene) {
  const b = scene.solid;
  const cable: Style = { colour: '#a9a59a' };
  const [wall, front, side] = [LINE.to[0] + 0.02, UPPER_SOUTH - 0.005, NOTCH + 0.21];
  const runs: Vec[][] = [
    [add(LINE.to, [0.06, 0, 0.03]), [wall, 6.1, 1.25], [wall, EDGE - 0.1, 1.25], [wall + 0.05, EDGE - 0.03, 1.26]],
    [
      [wall + 0.05, EDGE - 0.03, 1.26],
      [wall, EDGE, 1.3],
      [wall - 0.12, EDGE, front],
      [side, EDGE, front],
    ],
    [
      [side, EDGE, front],
      [side, EDGE, -1.48],
      [side - 0.02, EDGE + 0.2, -1.545],
      [side - 0.1, EDGE + 0.25, -1.545],
      [0.1, EDGE + 0.25, -1.54],
    ],
  ];
  for (const run of runs) b.tube(run, 0.009, cable, 4);

  const white: Style = { ...PLASTIC, light: LIGHT.one, chart: b.single([0, 7.55, -1.4]) };
  b.box(-0.105, 7.34, -1.56, 0.105, 7.49, -1.5, white);
  for (const x of [-0.075, 0.075]) b.bar([x, 7.48, -1.53], [x * 1.25, 7.68, -1.53], 0.016, white);
}
