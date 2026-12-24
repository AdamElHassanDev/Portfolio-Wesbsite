// Can the camera see a place, or does something of the house stand in front of it?
import { add, cross, dot, mul, sub, type Vec } from '../../src/world/math.ts';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import { createScene } from '../../src/world/scene/index.ts';

/** One corner of a triangle and the ways to the other two. */
type Triangle = [corner: Vec, u: Vec, v: Vec];

function trianglesOfTheHouse(): Triangle[] {
  const { panels, solid } = createScene();
  const { position, index } = solid.pack(LIGHT_WIDTH).arrays();
  const corner = (i: number): Vec => [...position.subarray(index[i] * 3, index[i] * 3 + 3)];
  return [
    ...panels.flatMap(({ origin, u, v }): Triangle[] => [
      [origin, u, v],
      [add(origin, add(u, v)), mul(u, -1), mul(v, -1)],
    ]),
    ...Array.from({ length: index.length / 3 }, (_, i): Triangle => {
      const [a, b, c] = [corner(i * 3), corner(i * 3 + 1), corner(i * 3 + 2)];
      return [a, sub(b, a), sub(c, a)];
    }),
  ];
}
const TRIANGLES = trianglesOfTheHouse();

/** Something stands in the straight line from the camera to a place. */
export function covered(eye: Vec, place: Vec) {
  const way = sub(place, eye);
  return TRIANGLES.some(([corner, u, v]) => {
    const across = cross(way, v);
    const size = dot(u, across);
    const from = sub(eye, corner);
    const a = dot(from, across) / size;
    // The triangle is as good as parallel to the line, or the line passes beside it.
    if (Math.abs(size) < 1e-9 || a < 0 || a > 1) return false;
    const turned = cross(from, u);
    const [b, far] = [dot(way, turned) / size, dot(v, turned) / size];
    return b >= 0 && a + b <= 1 && far > 0.001 && far < 0.999;
  });
}
