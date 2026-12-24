import { LIGHT, type Style, type Surface } from '../builder.ts';
import { cross, mix, norm, sub, type Vec } from '../math.ts';
import { MATERIAL } from './materials.ts';
import type { Scene } from './scene.ts';

/** A slice through the car: its place along the car, half its width below and above, its lower and upper edge. */
type Slice = [along: number, low: number, high: number, bottom: number, top: number];

const BODY: Slice[] = [
  [-2.1, 0.66, 0.62, 0.46, 0.84],
  [-2, 0.82, 0.74, 0.32, 1],
  [-1.3, 0.87, 0.8, 0.26, 1.03],
  [0.2, 0.87, 0.8, 0.25, 1],
  [1.1, 0.87, 0.78, 0.26, 0.97],
  [1.75, 0.83, 0.7, 0.3, 0.86],
  [2.02, 0.74, 0.62, 0.36, 0.74],
  [2.1, 0.6, 0.56, 0.44, 0.62],
];
const CABIN: Slice[] = [
  [-2, 0.72, 0.7, 0.98, 1],
  [-1.62, 0.76, 0.6, 0.98, 1.48],
  [-0.6, 0.78, 0.6, 0.98, 1.58],
  [0.18, 0.78, 0.6, 0.96, 1.54],
  [1.12, 0.74, 0.68, 0.94, 0.97],
];

/** A skin around the slices, open below. */
function skin(slices: Slice[]): Surface {
  const point = (u: number, v: number): Vec => {
    const k = Math.min(slices.length - 1.0001, Math.max(0, v * (slices.length - 1)));
    const [a, b] = [slices[Math.floor(k)], slices[Math.floor(k) + 1]];
    const [along, low, high, bottom, top] = a.map((x, i) => mix(x, b[i], k % 1));
    const shoulder = mix(bottom, top, 0.72);
    const ring: [number, number][] = [
      [low * 0.94, bottom],
      [low, mix(bottom, top, 0.3)],
      [low * 0.99, shoulder],
      [high, top],
      [0, top + 0.03],
    ];
    const at = Math.min(7.9999, Math.max(0, 8 - u * 8));
    const from = Math.floor(at);
    const side = (i: number): [number, number] => (i <= 4 ? ring[i] : [-ring[8 - i][0], ring[8 - i][1]]);
    const [p, q] = [side(from), side(from + 1)];
    return [along, mix(p[1], q[1], at % 1), mix(p[0], q[0], at % 1)];
  };
  return (u, v) => {
    const e = 0.03;
    const slope = (du: number, dv: number) => sub(point(u + du, v + dv), point(u - du, v - dv));
    return [point(u, v), norm(cross(slope(e, 0), slope(0, e)))];
  };
}

/** A small family car. It looks along its own x axis. */
export function car(scene: Scene, at: Vec, angle: number, colour: string) {
  const b = scene.solid;
  b.within(at, angle, () => {
    const paint: Style = { colour, material: MATERIAL.metal };
    const glass: Style = { colour: '#22282c', material: MATERIAL.metal };
    b.surface(8, BODY.length - 1, skin(BODY), paint, [4, 4]);
    b.surface(8, CABIN.length - 1, skin(CABIN), glass, [4, 4]);
    const part: Style = { light: LIGHT.one, probe: [0, 0.3, 0] };
    b.box(-1.56, 1.53, -0.58, 0.16, 1.6, 0.58, { ...paint, ...part }, 'y-');
    for (const side of [-1, 1]) {
      const pillar = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
        b.bar([x0, y0, z0 * side], [x1, y1, z1 * side], 0.075, { ...paint, probe: [0, 0, side * 0.2] });
      pillar(1.08, 0.98, 0.74, 0.16, 1.56, 0.6);
      pillar(-0.62, 0.98, 0.79, -0.58, 1.58, 0.6);
      pillar(-1.96, 1, 0.71, -1.56, 1.54, 0.6);
      const lamp = (x: number, tone: string) =>
        b.box(x - 0.05, 0.66, side * 0.56 - 0.13, x + 0.05, 0.8, side * 0.56 + 0.13, { ...part, colour: tone });
      lamp(2.02, '#d9dcd8');
      lamp(-2.05, '#6b2620');
      for (const x of [-1.32, 1.3]) {
        const hub = (deep: number): Vec => [x, 0.32, side * deep];
        const probe: Vec = [0, 0, side * 0.4];
        b.drum(hub(0.68), hub(0.895), 0.32, { colour: '#1c1d1e', probe }, 14);
        b.disc(hub(0.9), [0, 0, side], 0.2, { colour: '#aeb2b1', material: MATERIAL.metal, probe }, 10);
      }
    }
    b.box(-2.13, 0.44, -0.24, -2.1, 0.56, 0.24, { ...part, colour: '#d8d6cc' });
    b.face([-1.9, 0.02, 0.8], [3.8, 0, 0], [0, 0, -1.6], { colour: '#1a1a1a', light: LIGHT.one });
  });
}
