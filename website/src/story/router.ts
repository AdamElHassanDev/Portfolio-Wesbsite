// The router on the roof: its red dot is the light of the Networks chapter, and from there it flies on to Software.
import { RAD, add, len, lookAt, mul, norm, sub, type Vec } from '../world/math.ts';
import type { Camera, Frame } from '../world/render/frame.ts';
import type { Place } from './place.ts';

/** On the edge of the roof beside the dishes: every corner of house and garden can see it. */
export const ROUTER: Vec = [0, 7.42, -1.45];

/** On a phone the house is small. The lights of the signal then grow a little, so that one still sees them. */
export const sizeOn = ({ eye, target, fov }: Camera, { height }: Place) =>
  Math.max(1, (38 * Math.tan((fov * RAD) / 2) * len(sub(eye, target))) / height);

/** The dot of the logo at the router, turned towards the camera, with its glow. `flash` is the moment a ring leaves it. */
export function routerLight(camera: Camera, place: Place, awake = 1, flash = 0): Pick<Frame, 'dots' | 'flares'> {
  const [view, size] = [lookAt(camera.eye, camera.target), sizeOn(camera, place)];
  const axis = (i: number) => [...[view[i], view[4 + i], view[8 + i]].map((x) => x * 0.26 * size * awake), 0];
  const glow = add(ROUTER, mul(norm(sub(camera.eye, ROUTER)), 0.6));
  return {
    dots: [
      {
        matrix: [...axis(0), ...axis(1), ...axis(2), ...ROUTER, 1],
        colour: [1, 0.12, 0.03],
        paint: 0.75,
        horizon: -2,
        wired: 'router',
      },
    ],
    flares: [
      {
        at: glow,
        reach: 2.6 * size,
        colour: mul([1, 0.14, 0.04], (0.34 + 0.4 * flash) * awake),
        horizon: -2,
        wired: 'router',
      },
    ],
  };
}
