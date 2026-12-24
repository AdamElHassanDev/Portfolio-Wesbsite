// Composes a picture the way a painter does: first where things stand on the screen, then the camera that sees them so.
import {
  RAD,
  add,
  lookAt,
  mix,
  mul,
  multiply,
  norm,
  perspective,
  placed,
  transform,
  type Matrix,
  type Vec,
} from '../world/math.ts';
import type { Plate } from '../world/lettering/sign.ts';
import type { Camera } from '../world/render/frame.ts';

/** Where things stand on the screen: x runs from -1 (left) to 1 (right), widths are shares of the screen, heights shares of half of it. */
export interface Composition {
  fov: number;
  /** Where the camera stands, seen from the house, in degrees: 90 is east, 180 is south. */
  from: number;
  house: { x: number; width: number };
  /** `behind` is how far behind the house it stands, in metres, and `turn` how far it turns away from the camera, in degrees. */
  sign: { x: number; width: number; behind: number; turn: number };
  /** Where the sun goes down, and how high it stands over the eye in the first picture, in degrees. */
  sun: { x: number; high: number };
  /** Free space, from top to bottom: above the sign, between sign and horizon, between horizon and house. */
  gaps: [number, number, number];
}

/** The sign on the hill: its place, and the middle of every dot, a little in front of the letters. */
export interface Stand {
  matrix: Matrix;
  front: Vec;
  along: Vec;
  size: number;
  angle: number;
  dots: Vec[];
}

export interface Setting {
  camera: Camera;
  /** Height of the horizon on the screen. */
  horizon: number;
  sign: Stand;
  /** Direction of the sunset and first height of the sun in degrees. West is 270; a little past north is more than 360. */
  sunset: { azimuth: number; high: number };
}

/** Middle of the house, half its width across the corners, and the upper edge of its panels. */
const MIDDLE: Vec = [-0.4, 5, 1.5];
const HALF = 11.6;
const TOP: Vec = [-1, 11.2, -5];

/** `top` is the lower edge of the bar on the screen, from -1 to 1. */
export function compose(c: Composition, plate: Plate, aspect: number, top: number): Setting {
  const half = Math.tan((c.fov * RAD) / 2);
  const degrees = (share: number) => Math.atan(share * half);
  const tall = (2 * c.sign.width * aspect * (plate.height - plate.low)) / plate.width;
  const horizon = top - c.gaps[0] - tall - c.gaps[1];

  const pitch = degrees(horizon);
  const away = HALF / (c.house.width * half * aspect);
  const from = c.from * RAD;
  const heading = from + Math.PI - Math.atan(c.house.x * half * aspect);
  const ahead: Vec = [Math.sin(heading) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(heading) * Math.cos(pitch)];
  const at = (steep: number): Camera => {
    const eye = add(MIDDLE, [
      Math.sin(from) * Math.cos(steep) * away,
      Math.sin(steep) * away,
      -Math.cos(from) * Math.cos(steep) * away,
    ]);
    return { eye, target: add(eye, mul(ahead, away)), fov: c.fov };
  };
  const view = (camera: Camera) =>
    multiply(perspective(c.fov * RAD, aspect, 0.1, 1000), lookAt(camera.eye, camera.target));

  // The camera goes up or down until the roof of the house ends where it should.
  let steep = pitch;
  for (let i = 0; i < 8; i++) steep += degrees(transform(view(at(steep)), TOP)[1] - (horizon - c.gaps[2]));
  const camera = at(steep);

  const look = lookAt(camera.eye, camera.target);
  /** The direction from the camera through a place on the screen. */
  const ray = (x: number, y: number): Vec =>
    norm([0, 1, 2].map((k) => -look[k * 4 + 2] + look[k * 4] * x * half * aspect + look[k * 4 + 1] * y * half));
  const [side, up] = [ray(c.sun.x, horizon), ray(c.sign.x, horizon + c.gaps[1])];
  const foot = add(camera.eye, mul(up, away + c.sign.behind));
  const azimuth = Math.atan2(side[0], -side[2]) / RAD;
  return {
    camera,
    horizon,
    sign: stand(c.sign, plate, view(camera), foot, Math.atan2(-up[0], -up[2]) + c.sign.turn * RAD),
    sunset: { azimuth: azimuth + 360, high: c.sun.high },
  };
}

/** How far the dots stand in front of the writing, in metres of the drawing. */
const AHEAD = 1;

/** Turns and sizes the sign so that it has the wanted width on the screen and its lowest letter stands at `foot`. */
function stand(sign: Composition['sign'], plate: Plate, view: Matrix, foot: Vec, angle: number): Stand {
  const { width, low } = plate;
  const along: Vec = [Math.cos(angle), 0, -Math.sin(angle)];
  const front: Vec = [Math.sin(angle), 0, Math.cos(angle)];
  let [size, shift] = [1, 0];
  const point = (x: number): Vec => add(foot, mul(along, (x - width / 2) * size + shift));
  for (let i = 0; i < 8; i++) {
    const [left, right] = [transform(view, point(0))[0], transform(view, point(width))[0]];
    const share = (right - left) / 2;
    shift += ((sign.x - (left + right) / 2) / share) * (width / 2) * size;
    size *= sign.width / share;
  }
  const origin = add(point(0), [0, -low * size, 0]);
  return {
    matrix: placed(origin, angle, size),
    front,
    along,
    size,
    angle,
    dots: plate.dots.map(([x, y]) =>
      add(add(add(origin, mul(along, x * size)), [0, y * size, 0]), mul(front, AHEAD * size)),
    ),
  };
}

export const between = (a: Composition, b: Composition, k: number): Composition => ({
  fov: mix(a.fov, b.fov, k),
  from: mix(a.from, b.from, k),
  house: { x: mix(a.house.x, b.house.x, k), width: mix(a.house.width, b.house.width, k) },
  sign: {
    x: mix(a.sign.x, b.sign.x, k),
    width: mix(a.sign.width, b.sign.width, k),
    behind: mix(a.sign.behind, b.sign.behind, k),
    turn: mix(a.sign.turn, b.sign.turn, k),
  },
  sun: { x: mix(a.sun.x, b.sun.x, k), high: mix(a.sun.high, b.sun.high, k) },
  gaps: [mix(a.gaps[0], b.gaps[0], k), mix(a.gaps[1], b.gaps[1], k), mix(a.gaps[2], b.gaps[2], k)],
});
