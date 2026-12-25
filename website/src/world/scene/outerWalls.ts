import { LIGHT, type Style } from '../builder.ts';
import type { Vec } from '../math.ts';
import { IRON, PLASTIC, STEEL } from './materials.ts';
import { EAST, ROOF } from './plan.ts';
import type { Scene } from './scene.ts';

/** What hangs on the wall towards the road: two cooling units and the pipes for the rain. */
export function outerWalls(scene: Scene) {
  coolingUnit(scene, 4.9, -2.8);
  coolingUnit(scene, 1.35, 5);
  for (const z of [0.8, -7.6]) rainPipe(scene, z);
}

/** A white box with a fan behind a round grille, on two brackets, with its pipe going into the wall. */
function coolingUnit(scene: Scene, y: number, z: number) {
  const b = scene.solid;
  const [back, front] = [EAST + 0.08, EAST + 0.36];
  const [wide, tall] = [0.82, 0.56];
  b.box(back, y, z - wide / 2, front, y + tall, z + wide / 2, { ...PLASTIC, light: LIGHT.few });
  const part: Style = { light: LIGHT.one, probe: [0.15, 0, 0] };
  const fan = z + 0.1;
  const middle = y + tall / 2;
  const grille = (x: number, radius: number, colour: string) =>
    b.disc([x, middle, fan], [1, 0, 0], radius, { ...part, colour }, 20);
  grille(front + 0.006, 0.225, '#c3c7c5');
  grille(front + 0.012, 0.205, '#3c4042');
  for (let i = -2; i <= 2; i++) {
    const reach = Math.sqrt(0.205 ** 2 - (i * 0.07) ** 2);
    b.bar([front + 0.02, middle + i * 0.07, fan - reach], [front + 0.02, middle + i * 0.07, fan + reach], 0.008, {
      ...PLASTIC,
      ...part,
    });
  }
  for (const s of [-0.28, 0.28]) {
    const arm = (from: Vec, to: Vec) => b.bar(from, to, 0.03, IRON);
    arm([EAST, y - 0.015, z + s], [front, y - 0.015, z + s]);
    arm([EAST, y - 0.26, z + s], [front - 0.06, y - 0.03, z + s]);
  }
  b.tube(
    [
      [back + 0.1, y + 0.12, z - wide / 2],
      [back + 0.1, y + 0.12, z - wide / 2 - 0.1],
      [back + 0.03, y + 0.2, z - wide / 2 - 0.16],
      [EAST - 0.05, y + 0.24, z - wide / 2 - 0.16],
    ],
    0.026,
    { colour: '#d5d4cd', probe: [0.12, 0, 0] },
    6,
  );
}

function rainPipe(scene: Scene, z: number) {
  const b = scene.solid;
  const x = EAST + 0.075;
  const style: Style = { colour: '#c4c0b5', probe: [0.14, 0, 0] };
  b.tube(
    [
      [EAST - 0.05, ROOF + 0.06, z],
      [x, ROOF, z],
      [x, ROOF - 0.12, z],
      [x, 3.4, z],
      [x, 0.2, z],
      [x + 0.1, 0.07, z],
    ],
    0.045,
    style,
    8,
  );
  for (const y of [1.6, 4.3, 5.9])
    b.box(EAST, y, z - 0.065, x + 0.055, y + 0.03, z + 0.065, { ...STEEL, probe: [0.14, 0, 0] }, 'x-');
}
