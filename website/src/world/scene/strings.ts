import { add, mix, type Vec } from '../math.ts';
import { IRON, MATERIAL } from './materials.ts';
import { EAST, NOTCH, SOUTH, TERRACE, UPPER_SOUTH, WEST } from './plan.ts';
import { GROUP, type Scene } from './scene.ts';
import { hanging } from './street.ts';
import { swinging } from './wind.ts';

/**
 * Bulbs on strings around three sides of the terrace, from hook to hook and out to a post in each corner.
 * Nothing crosses the floor: by day a shadow writes a word there.
 */
export function strings(scene: Scene) {
  const [west, east] = [WEST + 0.3, EAST - 0.3].map((x): Vec => [x, 6.5, SOUTH - 0.3]);
  for (const top of [west, east]) post(scene, top);

  const eave = [WEST + 0.1, -5.25, -2.5, NOTCH - 0.12].map((x): Vec => [x, 5.09, 4.02]);
  const wall = [NOTCH + 0.2, 3, EAST - 0.2].map((x): Vec => [x, 5.86, UPPER_SOUTH + 0.05]);
  for (const hook of [...eave, ...wall]) {
    const back = add(hook, [0, 0.03, -0.06]);
    scene.solid.bar(back, hook, 0.014, IRON);
  }
  run(scene, eave, 0.17, 3);
  run(scene, wall, 0.2, 4);
  free(scene, eave[0], west, 0.45, 9);
  free(scene, wall[2], east, 0.5, 10);
}

/** A string that hangs in the open, where the wind can swing it. */
function free(scene: Scene, from: Vec, to: Vec, sag: number, bulbs: number) {
  const line = (z: number) => mix(from[1], to[1], (z - from[2]) / (to[2] - from[2]));
  swinging(
    scene,
    (_, y, z) => line(z) - y,
    () => run(scene, [from, to], sag, bulbs),
  );
}

function post(scene: Scene, top: Vec) {
  const b = scene.solid;
  const [x, y, z] = top;
  b.tube(
    [
      [x, TERRACE, z],
      [x, y + 0.05, z],
    ],
    0.024,
    { ...IRON, probe: [-0.2, 0, -0.2] },
    6,
  );
  b.box(x - 0.09, TERRACE, z - 0.09, x + 0.09, TERRACE + 0.015, z + 0.09, IRON, 'y-');
}

/** One string through all the points, with so many bulbs between two of them. */
function run(scene: Scene, points: Vec[], sag: number, bulbs: number) {
  for (let k = 0; k < points.length - 1; k++) {
    const at = (t: number) => hanging(points[k], points[k + 1], sag, t);
    const steps = points.length > 2 ? 8 : 16;
    scene.solid.tube(
      Array.from({ length: steps + 1 }, (_, i) => at(i / steps)),
      0.008,
      { ...IRON, probe: [0, -0.1, 0] },
      3,
    );
    for (let i = 0; i < bulbs; i++) bulb(scene, at(mix(0.5 / bulbs, 1 - 0.5 / bulbs, i / (bulbs - 1))));
  }
}

function bulb(scene: Scene, at: Vec) {
  const b = scene.solid;
  const middle = add(at, [0, -0.08, 0]);
  const chart = b.single(middle);
  const socket: [number, number][] = [
    [0.014, 0],
    [0.014, 0.04],
    [0, 0.045],
  ];
  b.turned(add(at, [0, -0.045, 0]), socket, 5, { colour: '#2a2a28', chart });
  const glass: [number, number][] = [
    [0.001, -0.042],
    [0.024, -0.032],
    [0.036, -0.005],
    [0.03, 0.02],
    [0.013, 0.04],
  ];
  b.turned(middle, glass, 7, { colour: '#ffe9c4', material: MATERIAL.bulb, extra: GROUP.garden, chart });
  scene.light(GROUP.garden, middle, 0.76, 0.05, 0.34);
}
