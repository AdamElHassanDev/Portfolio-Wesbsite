// The way of a car: along the road from the west, around the corner of the garden and up to the north, or back.
import { clamp, mix, smooth, type Vec } from '../math.ts';
import { eastBend, ground, southBend } from '../scene/terrain.ts';

/** The middles of the two roads, and the radius in which a car goes from one to the other. */
const [EAST, SOUTH, CORNER] = [17.7, 22.3, 6.6];
/** Where the way begins and ends. Both are out of sight. */
const [WEST_END, NORTH_END] = [-150, -215];
/** Metres from the middle of the road to the middle of the right side, and in the narrow bend at the corner. */
const [LANE, TIGHT] = [1.4, 0.45];
/** Metres per second on an open road, metres per second squared to the side in a bend, and when it speeds up or brakes. */
const [FASTEST, ASIDE, PULLS] = [9.5, 2, 1.7];
/** Metres between two points of the way. */
const STEP = 1;
/** Half of the distance between the axles. */
const AXLE = 1.3;

/** The middle of the road, point by point from the west to the north. */
function middle() {
  const points: [number, number][] = [];
  for (let x = WEST_END; x < EAST - CORNER; x += STEP) points.push([x, SOUTH + southBend(x)]);
  const turn = CORNER * (Math.PI / 2);
  for (let s = 0; s < turn; s += STEP) {
    const a = s / CORNER;
    points.push([EAST - CORNER + Math.sin(a) * CORNER, SOUTH - CORNER + Math.cos(a) * CORNER]);
  }
  for (let z = SOUTH - CORNER; z > NORTH_END; z -= STEP) points.push([EAST + eastBend(z), z]);
  return points;
}

export interface Drive {
  /** In seconds, from one end to the other. */
  long: number;
  /** After so many seconds: the middle between the axles on the road, the angle of the nose around the upright axis, how steep it is, how far the front wheels turn, and the metres so far. */
  at: (seconds: number) => { place: Vec; angle: number; pitch: number; steers: number; metres: number };
}

/** `way` 1 goes from the west to the north, -1 back. Cars drive on the right. */
export function drive(way: 1 | -1): Drive {
  const line = middle();
  if (way < 0) line.reverse();
  const last = line.length - 1;
  const lane = line.map(([x, z], i): [number, number] => {
    const [[ax, az], [bx, bz]] = [line[Math.max(0, i - 2)], line[Math.min(last, i + 2)]];
    const far = Math.hypot(bx - ax, bz - az);
    // Whoever turns right swings out, or the wheels would leave the road.
    const near = smooth(16, 6, Math.hypot(x - EAST, z - SOUTH));
    const out = way > 0 ? LANE : mix(LANE, TIGHT, near);
    return [x - ((bz - az) / far) * out, z + ((bx - ax) / far) * out];
  });
  const metres = [0];
  for (let i = 1; i <= last; i++)
    metres.push(metres[i - 1] + Math.hypot(lane[i][0] - lane[i - 1][0], lane[i][1] - lane[i - 1][1]));
  const heading = (i: number) => {
    const [a, b] = [lane[clamp(i - 1, 0, last)], lane[clamp(i + 1, 0, last)]];
    return Math.atan2(a[1] - b[1], b[0] - a[0]);
  };
  const bend = lane.map((_, i) => {
    const turn = heading(clamp(i + 2, 0, last)) - heading(clamp(i - 2, 0, last));
    return Math.atan2(Math.sin(turn), Math.cos(turn)) / (4 * STEP);
  });
  const speed = bend.map((b) => Math.min(FASTEST, Math.sqrt(ASIDE / Math.max(Math.abs(b), 1e-3))));
  const steady = (i: number, from: number) => {
    const most = Math.sqrt(speed[from] ** 2 + 2 * PULLS * Math.abs(metres[i] - metres[from]));
    speed[i] = Math.min(speed[i], most);
  };
  for (let i = 1; i <= last; i++) steady(i, i - 1);
  for (let i = last - 1; i >= 0; i--) steady(i, i + 1);
  const seconds = [0];
  for (let i = 1; i <= last; i++)
    seconds.push(seconds[i - 1] + ((metres[i] - metres[i - 1]) * 2) / (speed[i] + speed[i - 1]));

  /** A place on the lane by its metres. */
  const on = (m: number): Vec => {
    let [low, high] = [0, last];
    while (high - low > 1) {
      const half = (low + high) >> 1;
      if (metres[half] <= m) low = half;
      else high = half;
    }
    const u = clamp((m - metres[low]) / (metres[high] - metres[low]));
    const [x, z] = [mix(lane[low][0], lane[high][0], u), mix(lane[low][1], lane[high][1], u)];
    return [x, ground(x, z), z, mix(bend[low], bend[high], u)];
  };
  return {
    long: seconds[last],
    at(now) {
      let i = seconds.findIndex((s) => s > now);
      if (i < 1) i = now <= 0 ? 1 : last;
      const u = clamp((now - seconds[i - 1]) / (seconds[i] - seconds[i - 1]));
      const m = mix(metres[i - 1], metres[i], u);
      const [front, back] = [on(m + AXLE), on(m - AXLE)];
      const place = [0, 1, 2].map((k) => (front[k] + back[k]) / 2);
      return {
        place,
        angle: Math.atan2(back[2] - front[2], front[0] - back[0]),
        pitch: Math.atan2(front[1] - back[1], 2 * AXLE),
        steers: Math.atan(front[3] * 2 * AXLE),
        metres: m,
      };
    },
  };
}
