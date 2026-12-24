// The colour of the sky, calculated from how light scatters in the air, for twenty heights of the sun.
// Method after Hillaire (2020): single scattering along each ray, plus an estimate of light scattered many times.
// It runs once and fills one small 3D texture: angle from the sun × height above the horizon × height of the sun.
// The first picture waits for it, so the inner loops work with plain numbers and build no arrays.
import { RAD, clamp, mix, smooth, type Vec } from './math.ts';

const HEIGHTS = [-18, -14, -11, -9, -7.5, -6, -5, -4, -3, -2, -1, 0, 1, 2.5, 5, 9, 15, 25, 40, 60];
export const SKY = { width: 48, height: 32, depth: HEIGHTS.length };

/** Radii in kilometres; scattering and loss per kilometre for red, green and blue. */
const EARTH = 6360;
const TOP = 6460;
interface Air {
  rayleigh: Vec;
  ozone: Vec;
}
const DAY: Air = { rayleigh: [5.802e-3, 13.558e-3, 33.1e-3], ozone: [0.65e-3, 1.881e-3, 0.085e-3] };
/** Red as our eyes see it, near 610 nm: ozone takes much of it away, which is why the sky after sunset turns blue and not mauve. */
const DUSK: Air = { rayleigh: [8.8e-3, 13.6e-3, 27e-3], ozone: [2.1e-3, 1.881e-3, 0.2e-3] };
const MIE = 3.996e-3;
const MIE_LOST = 8.4e-3;

const air = (h: number) => Math.exp(-h / 8);
const dust = (h: number) => Math.exp(-h / 1.2);
const ozone = (h: number) => Math.max(0, 1 - Math.abs(h - 25) / 15);
const toTop = (r: number, mu: number) => -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + TOP * TOP));
const hitsEarth = (r: number, mu: number) => mu < 0 && r * r * (mu * mu - 1) + EARTH * EARTH >= 0;

export interface Sky {
  data: Float32Array<ArrayBuffer>;
  ambient: Vec[];
  glow: Vec[];
  sunlight: Vec[];
}

type Lookup = (r: number, mu: number, out: Vec) => Vec;

/** Reads a table of colours between its points. */
function table(
  data: Float32Array,
  W: number,
  H: number,
  column: (mu: number) => number,
  row: (r: number) => number,
): Lookup {
  return (r, mu, out) => {
    const x = column(mu) * (W - 1);
    const y = row(r) * (H - 1);
    const i = Math.min(W - 2, Math.floor(x));
    const j = Math.min(H - 2, Math.floor(y));
    const u = x - i;
    const v = y - j;
    const o = (j * W + i) * 3;
    const w = W * 3;
    for (let k = 0; k < 3; k++)
      out[k] =
        (data[o + k] * (1 - u) + data[o + 3 + k] * u) * (1 - v) +
        (data[o + w + k] * (1 - u) + data[o + w + 3 + k] * u) * v;
    return out;
  };
}

/** How much sunlight is left after its way through the air. Points lie close together near the horizon and the ground. */
function transmittance({ rayleigh, ozone: lost }: Air): Lookup {
  const [W, H] = [96, 32];
  const data = new Float32Array(W * H * 3);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const t = (i / (W - 1)) * 2 - 1;
      const mu = Math.sign(t) * t * t * (t < 0 ? 0.3 : 1);
      const r = EARTH + 80 * (j / (H - 1)) ** 2;
      if (hitsEarth(r, mu)) continue;
      const end = toTop(r, mu);
      const sum = [0, 0, 0];
      for (let k = 0; k < 24; k++) {
        const s = end * ((k + 0.5) / 24) ** 2;
        const ds = end * (((k + 1) / 24) ** 2 - (k / 24) ** 2);
        const h = Math.sqrt(r * r + s * s + 2 * r * mu * s) - EARTH;
        sum[0] += air(h) * ds;
        sum[1] += dust(h) * ds;
        sum[2] += ozone(h) * ds;
      }
      for (let k = 0; k < 3; k++)
        data[(j * W + i) * 3 + k] = Math.exp(-(rayleigh[k] * sum[0] + MIE_LOST * sum[1] + lost[k] * sum[2]));
    }
  const column = (mu: number) => ((mu < 0 ? -Math.sqrt(Math.min(1, -mu / 0.3)) : Math.sqrt(mu)) + 1) / 2;
  return table(data, W, H, column, (r) => Math.sqrt(clamp((r - EARTH) / 80)));
}

/** Light that was scattered more than once, gathered from 32 directions at a few heights. */
function manyTimes(gas: Air, through: Lookup): Lookup {
  const [W, H, N] = [24, 10, 32];
  const data = new Float32Array(W * H * 3);
  const t: Vec = [0, 0, 0];
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const r = EARTH + 50 * (j / (H - 1)) ** 2 + 0.01;
      const sun = mix(-0.36, 1, (i / (W - 1)) ** 1.5);
      const sunX = Math.sqrt(1 - sun * sun);
      const light = [0, 0, 0];
      const kept = [0, 0, 0];
      for (let d = 0; d < N; d++) {
        const y = 1 - (2 * d + 1) / N;
        const q = Math.sqrt(1 - y * y);
        const x = q * Math.cos(d * 2.39996);
        const below = hitsEarth(r, y);
        const end = below ? -r * y - Math.sqrt(r * r * (y * y - 1) + EARTH * EARTH) : toTop(r, y);
        const fade = [1, 1, 1];
        for (let k = 0; k < 12; k++) {
          const s = end * ((k + 0.5) / 12) ** 2;
          const ds = (end * (2 * k + 1)) / 144;
          const px = x * s;
          const py = r + y * s;
          const R = Math.sqrt(px * px + py * py + (q * q - x * x) * s * s);
          const h = Math.max(0, R - EARTH);
          const inAir = air(h);
          const inDust = dust(h);
          const inOzone = ozone(h);
          through(R, (px * sunX + py * sun) / R, t);
          for (let m = 0; m < 3; m++) {
            const scattered = gas.rayleigh[m] * inAir + MIE * inDust;
            const lost = gas.rayleigh[m] * inAir + MIE_LOST * inDust + gas.ozone[m] * inOzone;
            const left = Math.exp(-lost * ds);
            const got = (fade[m] * scattered * (1 - left)) / Math.max(lost, 1e-9);
            light[m] += (got * t[m]) / (4 * Math.PI) / N;
            kept[m] += got / N;
            fade[m] *= left;
          }
        }
        if (!below) continue;
        const facing = (x * end * sunX + (r + y * end) * sun) / EARTH;
        through(EARTH + 0.01, facing, t);
        for (let m = 0; m < 3; m++) light[m] += (fade[m] * t[m] * Math.max(0, facing) * 0.12) / Math.PI / N;
      }
      for (let m = 0; m < 3; m++) data[(j * W + i) * 3 + m] = light[m] / (1 - kept[m]);
    }
  return table(
    data,
    W,
    H,
    (mu) => clamp((mu + 0.36) / 1.36) ** (1 / 1.5),
    (r) => Math.sqrt(clamp((r - EARTH) / 50)),
  );
}

export function createSky(): Sky {
  const { width, height, depth } = SKY;
  const sky: Sky = { data: new Float32Array(width * height * depth * 4), ambient: [], glow: [], sunlight: [] };
  const start = EARTH + 0.26; // the house stands 260 m above the sea
  const [day, dusk] = [DAY, DUSK].map((gas) => {
    const through = transmittance(gas);
    return { gas, through, again: manyTimes(gas, through) };
  });
  HEIGHTS.forEach((sunHeight, slice) => one(sky, sunHeight, slice, start, sunHeight > 6 ? day : dusk));
  return sky;
}

/** The palette of the evening: cold colours turn towards teal and warm ones towards orange, so nothing in between looks purple or pink. */
function painted([r, g, b]: Vec): Vec {
  const [cold, warm] = [Math.max(0, b - g), Math.max(0, r - g)];
  const out = [r - cold * 0.35, g + cold * 0.2 - warm * 0.1 + Math.max(0, Math.min(r, b) - g) * 0.6, b - warm * 0.12];
  const least = (r + g + b) * 0.02;
  return out.map((c) => Math.max(c, least));
}

/** While the sun stands low its gold is in the shade as well: it comes back from walls, from the ground and from the far side of the sky. */
const GOLD: Vec = [1.75, 1.45, 1];

/** One height of the sun: the whole dome, and from it the light that reaches the ground. */
function one(
  sky: Sky,
  sunHeight: number,
  slice: number,
  start: number,
  { gas, through, again }: { gas: Air; through: Lookup; again: Lookup },
) {
  const { width, height } = SKY;
  const steps = 22;
  /** The picture shows only the lowest part of the sky; at dusk it holds the colours of a wider view. */
  const squeeze = mix(1.4, 1, smooth(3, 12, sunHeight));
  const evening = sunHeight < 6;
  const [sx, sy] = [Math.cos(sunHeight * RAD), Math.sin(sunHeight * RAD)];
  const first = slice * width * height * 4;
  const whole = [0, 0, 0];
  const near = [0, 0, 0];
  const [t1, t2]: Vec[] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  let weight = 0;
  const angle = (j: number) => (clamp(j, 0, height - 1) / (height - 1)) ** 2 * 90 * RAD;

  for (let j = 0; j < height; j++) {
    const e = Math.min(angle(j) * squeeze, 90 * RAD);
    const dy = Math.sin(e);
    const ring = Math.sin(angle(j + 0.5)) ** 2 - Math.sin(angle(j - 0.5)) ** 2;
    for (let i = 0; i < width; i++) {
      const a = (i / (width - 1)) * Math.PI;
      const dx = Math.cos(e) * Math.cos(a);
      const dz = Math.cos(e) * Math.sin(a);
      const mu = dx * sx + dy * sy;
      const end = toTop(start, dy);
      const g = 0.8;
      const byAir = (3 / (16 * Math.PI)) * (1 + mu * mu);
      const byDust =
        ((3 / (8 * Math.PI)) * ((1 - g * g) * (1 + mu * mu))) / ((2 + g * g) * (1 + g * g - 2 * g * mu) ** 1.5);
      const fade = [1, 1, 1];
      const sum = [0, 0, 0];
      for (let k = 0; k < steps; k++) {
        const s = end * ((k + 0.5) / steps) ** 2;
        const ds = (end * (2 * k + 1)) / (steps * steps);
        const px = dx * s;
        const py = start + dy * s;
        const R = Math.sqrt(px * px + py * py + dz * dz * s * s);
        const h = Math.max(0, R - EARTH);
        const inAir = air(h);
        const inDust = dust(h);
        const inOzone = ozone(h);
        const sun = (px * sx + py * sy) / R;
        through(R, sun, t1);
        again(R, sun, t2);
        for (let m = 0; m < 3; m++) {
          const p = gas.rayleigh[m] * inAir;
          const q = MIE * inDust;
          const lost = p + MIE_LOST * inDust + gas.ozone[m] * inOzone;
          const left = Math.exp(-lost * ds);
          const source = (p * byAir + q * byDust) * t1[m] + (p + q) * t2[m];
          sum[m] += (fade[m] * source * (1 - left)) / Math.max(lost, 1e-9);
          fade[m] *= left;
        }
      }
      const seen = evening ? painted(sum) : sum;
      sky.data.set([...seen, 1], first + (j * width + i) * 4);
      const share = (ring * (i === 0 || i === width - 1 ? 0.5 : 1)) / (width - 1);
      const close = e < 14 * RAD && a < 50 * RAD ? 1 : 0;
      weight += close;
      for (let m = 0; m < 3; m++) {
        whole[m] += seen[m] * share;
        near[m] += seen[m] * close;
      }
    }
  }
  // Every dome is stored with the same brightness; the real brightness is chosen for the picture, as a photographer would.
  const level = whole[0] * 0.2126 + whole[1] * 0.7152 + whole[2] * 0.0722;
  for (let k = first; k < first + width * height * 4; k += 4) for (let m = 0; m < 3; m++) sky.data[k + m] /= level;
  const low = smooth(-2, 1, sunHeight) * smooth(9, 4, sunHeight);
  sky.ambient.push(whole.map((c, m) => mix(c / level, GOLD[m], low * 0.75)));
  sky.glow.push(near.map((c) => c / weight / level));
  through(start, Math.sin(Math.max(sunHeight, -0.6) * RAD), t1);
  const top = Math.max(...t1, 1e-6);
  sky.sunlight.push(t1.map((c) => c / top));
}

/** Everything that depends on the height of the sun, blended between the two nearest calculated heights. */
export function skyAt(sky: Sky, sunHeight: number) {
  const { depth } = SKY;
  const h = clamp(sunHeight, HEIGHTS[0], HEIGHTS[depth - 1]);
  let i = 0;
  while (i < depth - 2 && HEIGHTS[i + 1] < h) i++;
  const t = (h - HEIGHTS[i]) / (HEIGHTS[i + 1] - HEIGHTS[i]);
  const blend = (list: Vec[]) => list[i].map((c, k) => mix(c, list[i + 1][k], t));
  return {
    slice: (i + t + 0.5) / depth,
    ambient: blend(sky.ambient),
    glow: blend(sky.glow),
    sunlight: blend(sky.sunlight),
  };
}
