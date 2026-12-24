// Composes a picture the way a painter does: first where things stand on the screen, then the camera that sees them so.
import {
  RAD,
  add,
  lookAt,
  mul,
  multiply,
  norm,
  perspective,
  placed,
  sub,
  transform,
  type Matrix,
  type Vec,
} from '../world/math.ts';
import type { Plate } from '../world/lettering/sign.ts';
import type { Camera } from '../world/render/frame.ts';
import { glide, type Path, type Way } from './glide.ts';

/** Where things stand on the screen: x runs from -1 (left) to 1 (right), widths are shares of the screen, heights shares of half of it. */
export interface Composition {
  fov: number;
  /** Where the camera stands, seen from the house, in degrees: 90 is east, 180 is south. */
  from: number;
  house: { x: number; width: number };
  /** `behind` is how far behind the house it stands, in metres, and `turn` how far it turns away from the camera, in degrees. */
  sign: { x: number; width: number; behind: number; turn: number };
  /** Where the sun stands in the first picture, how high over the eye, in degrees, and how wide it is, in radians. */
  sun: { x: number; high: number; wide: number };
  /** How the camera comes. Everything else, except the sun, describes the picture at the end of the way. */
  way: Way;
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

/** The camera, on its way with the lower end of the name at rest. It is the end away from the sun, so the name grows towards it. */
export interface Setting extends Path {
  sign: Stand;
  /** Direction of the sunset and first height of the sun in degrees, and its width in radians. West is 270; a little past north is more than 360. */
  sunset: { azimuth: number; high: number; wide: number };
}

/** Middle of the house, and the upper edge of its panels. */
const MIDDLE: Vec = [-0.4, 5, 1.5];
const TOP: Vec = [-1, 11.2, -5];
/** Half the width of the house across its corners, in metres. */
export const HALF = 11.6;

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

  /** The direction from a camera through a place on its screen. */
  const ray = (from: Camera, x: number, y: number): Vec => {
    const look = lookAt(from.eye, from.target);
    return norm([0, 1, 2].map((k) => -look[k * 4 + 2] + look[k * 4] * x * half * aspect + look[k * 4 + 1] * y * half));
  };
  const up = ray(camera, c.sign.x, horizon + c.gaps[1]);
  const foot = add(camera.eye, mul(up, away + c.sign.behind));
  const sign = stand(c.sign, plate, view(camera), foot, Math.atan2(-up[0], -up[2]) + c.sign.turn * RAD);
  const path: Path = {
    camera,
    way: c.way,
    corner: transform(sign.matrix, [c.sun.x > 0 ? 0 : plate.width, plate.low, 0]),
  };
  const first = glide(path, 0);
  const [x, y, z] = sub(first.target, first.eye);
  const side = ray(first, c.sun.x, -y / Math.hypot(x, z) / half);
  const azimuth = Math.atan2(side[0], -side[2]) / RAD;
  return {
    ...path,
    sign,
    sunset: { azimuth: azimuth + 360, high: c.sun.high, wide: c.sun.wide },
  };
}

/** How far the dots stand in front of the writing, in metres of the drawing. */
const AHEAD = 1;

/**
 * Turns and sizes the sign so that it has the wanted width on the screen and its lowest letter stands at `foot`. The
 * camera looks down a little, so the upper line is the wider one: both of them count.
 */
function stand(sign: Composition['sign'], plate: Plate, view: Matrix, foot: Vec, angle: number): Stand {
  const { width, height, low } = plate;
  const along: Vec = [Math.cos(angle), 0, -Math.sin(angle)];
  const front: Vec = [Math.sin(angle), 0, Math.cos(angle)];
  let [size, shift] = [1, 0];
  const point = (x: number, y = low): Vec =>
    add(add(foot, mul(along, (x - width / 2) * size + shift)), [0, (y - low) * size, 0]);
  const edge = (x: number) => [low, height].map((y) => transform(view, point(x, y))[0]);
  for (let i = 0; i < 8; i++) {
    const [left, right] = [Math.min(...edge(0)), Math.max(...edge(width))];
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
