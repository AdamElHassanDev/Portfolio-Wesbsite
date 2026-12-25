// The colour of the sky, calculated from how light scatters in the air, for twenty heights of the sun.
// Method after Hillaire (2020): single scattering along each ray, plus an estimate of light scattered many times.
// It runs once and fills one small 3D texture: angle from the sun × height above the horizon × height of the sun.
// The first picture waits for it, so nothing is calculated twice. The inner loops work with plain numbers and build no
// arrays, and what runs most often is a small function of its own: browsers make those quick much sooner than a long one.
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

/** A table of colours, and where in it a height `r` and a direction `mu` are found. */
interface Table {
  data: Float32Array;
  width: number;
  height: number;
  column: (mu: number) => number;
  row: (r: number) => number;
}

/** Reads between the points of a table. */
function read({ data, width, height }: Table, column: number, row: number, out: Float64Array) {
  const x = column * (width - 1);
  const y = row * (height - 1);
  const i = Math.min(width - 2, Math.floor(x));
  const j = Math.min(height - 2, Math.floor(y));
  const u = x - i;
  const v = y - j;
  const o = (j * width + i) * 3;
  const w = o + width * 3;
  for (let k = 0; k < 3; k++)
    out[k] =
      (data[o + k] * (1 - u) + data[o + 3 + k] * u) * (1 - v) + (data[w + k] * (1 - u) + data[w + 3 + k] * u) * v;
}

/** How much air, dust and ozone lies on every way out of the air. Points lie close together near the horizon and the ground. */
const WAYS = { width: 96, height: 32 };
function ways() {
  const { width: W, height: H } = WAYS;
  const data = new Float64Array(W * H * 3);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const t = (i / (W - 1)) * 2 - 1;
      const mu = Math.sign(t) * t * t * (t < 0 ? 0.3 : 1);
      const r = EARTH + 80 * (j / (H - 1)) ** 2;
      const o = (j * W + i) * 3;
      if (hitsEarth(r, mu)) {
        data[o] = Infinity;
        continue;
      }
      const end = toTop(r, mu);
      for (let k = 0; k < 24; k++) {
        const s = end * ((k + 0.5) / 24) ** 2;
        const ds = end * (((k + 1) / 24) ** 2 - (k / 24) ** 2);
        const h = Math.sqrt(r * r + s * s + 2 * r * mu * s) - EARTH;
        data[o] += air(h) * ds;
        data[o + 1] += dust(h) * ds;
        data[o + 2] += ozone(h) * ds;
      }
    }
  return data;
}

/** How much sunlight is left after its way through the air. */
function transmittance({ rayleigh, ozone: lost }: Air, way: Float64Array): Table {
  const { width: W, height: H } = WAYS;
  const data = new Float32Array(W * H * 3);
  for (let o = 0; o < data.length; o += 3)
    for (let k = 0; k < 3; k++)
      data[o + k] = Math.exp(-(rayleigh[k] * way[o] + MIE_LOST * way[o + 1] + lost[k] * way[o + 2]));
  const column = (mu: number) => ((mu < 0 ? -Math.sqrt(Math.min(1, -mu / 0.3)) : Math.sqrt(mu)) + 1) / 2;
  return { data, width: W, height: H, column, row: (r) => Math.sqrt(clamp((r - EARTH) / 80)) };
}

/** Light that was scattered more than once, gathered from 32 directions at a few heights. */
function manyTimes(gas: Air, through: Table): Table {
  const [W, H, N] = [24, 10, 32];
  const data = new Float32Array(W * H * 3);
  const suns = Array.from({ length: W }, (_, i) => mix(-0.36, 1, (i / (W - 1)) ** 1.5));
  const across = suns.map((sun) => Math.sqrt(1 - sun * sun));
  const light = new Float64Array(W * 3);
  const t = new Float64Array(3);
  const shine = (i: number, mu: number, row: number, got: Vec) => {
    read(through, through.column(mu), row, t);
    for (let m = 0; m < 3; m++) light[i * 3 + m] += (got[m] * t[m]) / (4 * Math.PI) / N;
  };
  for (let j = 0; j < H; j++) {
    const r = EARTH + 50 * (j / (H - 1)) ** 2 + 0.01;
    const kept = [0, 0, 0];
    light.fill(0);
    // The air on a way is the same for every height of the sun, so the sun comes last.
    for (let d = 0; d < N; d++) {
      const y = 1 - (2 * d + 1) / N;
      const q = Math.sqrt(1 - y * y);
      const x = q * Math.cos(d * 2.39996);
      const below = hitsEarth(r, y);
      const end = below ? -r * y - Math.sqrt(r * r * (y * y - 1) + EARTH * EARTH) : toTop(r, y);
      const fade = [1, 1, 1];
      const got = [0, 0, 0];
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
        for (let m = 0; m < 3; m++) {
          const scattered = gas.rayleigh[m] * inAir + MIE * inDust;
          const lost = gas.rayleigh[m] * inAir + MIE_LOST * inDust + gas.ozone[m] * inOzone;
          const left = Math.exp(-lost * ds);
          got[m] = (fade[m] * scattered * (1 - left)) / Math.max(lost, 1e-9);
          kept[m] += got[m] / N;
          fade[m] *= left;
        }
        const row = through.row(R);
        for (let i = 0; i < W; i++) shine(i, (px * across[i] + py * suns[i]) / R, row, got);
      }
      if (!below) continue;
      const row = through.row(EARTH + 0.01);
      for (let i = 0; i < W; i++) {
        const facing = (x * end * across[i] + (r + y * end) * suns[i]) / EARTH;
        read(through, through.column(facing), row, t);
        for (let m = 0; m < 3; m++) light[i * 3 + m] += (fade[m] * t[m] * Math.max(0, facing) * 0.12) / Math.PI / N;
      }
    }
    for (let i = 0; i < W * 3; i++) data[j * W * 3 + i] = light[i] / (1 - kept[i % 3]);
  }
  return {
    data,
    width: W,
    height: H,
    column: (mu) => Math.cbrt(clamp((mu + 0.36) / 1.36) ** 2),
    row: (r) => Math.sqrt(clamp((r - EARTH) / 50)),
  };
}

export function createSky(): Sky {
  const { width, height, depth } = SKY;
  const sky: Sky = { data: new Float32Array(width * height * depth * 4), ambient: [], glow: [], sunlight: [] };
  const start = EARTH + 0.26; // the house stands 260 m above the sea
  const way = ways();
  const [day, dusk] = [DAY, DUSK].map((gas) => {
    const through = transmittance(gas, way);
    return { gas, through, again: manyTimes(gas, through) };
  });
  HEIGHTS.forEach((sunHeight, slice) => one(sky, sunHeight, slice, start, sunHeight > 6 ? day : dusk));
  return sky;
}

/** The palette of the evening: cold colours turn towards teal and warm ones towards orange, so nothing in between looks purple or pink. */
function painted([r, g, b]: Float64Array): Vec {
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
  { gas, through, again }: { gas: Air; through: Table; again: Table },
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
  const [t1, t2, sum] = [0, 1, 2].map(() => new Float64Array(3));
  let weight = 0;
  const angle = (j: number) => (clamp(j, 0, height - 1) / (height - 1)) ** 2 * 90 * RAD;
  /** Along a ray: the height of the sun as seen from there, towards the sun and across; the rows of the two tables. */
  const [ahead, up, clear, many] = [0, 1, 2, 3].map(() => new Float64Array(steps));
  /** How much of the light that air and dust scatter there arrives. */
  const [byAir, byDust] = [new Float64Array(steps * 3), new Float64Array(steps * 3)];
  /** Adds the light of one step, where the sun stands so high. */
  const gather = (k: number, sun: number, fromAir: number, fromDust: number) => {
    read(through, through.column(sun), clear[k], t1);
    read(again, again.column(sun), many[k], t2);
    for (let m = 0; m < 3; m++) {
      const p = byAir[k * 3 + m];
      const q = byDust[k * 3 + m];
      sum[m] += (p * fromAir + q * fromDust) * t1[m] + (p + q) * t2[m];
    }
  };

  for (let j = 0; j < height; j++) {
    const e = Math.min(angle(j) * squeeze, 90 * RAD);
    const [dy, out] = [Math.sin(e), Math.cos(e)];
    const ring = Math.sin(angle(j + 0.5)) ** 2 - Math.sin(angle(j - 0.5)) ** 2;
    const end = toTop(start, dy);
    const fade = [1, 1, 1];
    // All around the horizon the air on the rays is the same. Only the sun stands somewhere else.
    for (let k = 0; k < steps; k++) {
      const s = end * ((k + 0.5) / steps) ** 2;
      const ds = (end * (2 * k + 1)) / (steps * steps);
      const py = start + dy * s;
      const R = Math.sqrt(out * out * s * s + py * py);
      const h = Math.max(0, R - EARTH);
      const inAir = air(h);
      const inDust = dust(h);
      const inOzone = ozone(h);
      ahead[k] = (out * s * sx) / R;
      up[k] = (py * sy) / R;
      clear[k] = through.row(R);
      many[k] = again.row(R);
      for (let m = 0; m < 3; m++) {
        const p = gas.rayleigh[m] * inAir;
        const q = MIE * inDust;
        const lost = p + MIE_LOST * inDust + gas.ozone[m] * inOzone;
        const left = Math.exp(-lost * ds);
        const share = (fade[m] * (1 - left)) / Math.max(lost, 1e-9);
        byAir[k * 3 + m] = p * share;
        byDust[k * 3 + m] = q * share;
        fade[m] *= left;
      }
    }
    for (let i = 0; i < width; i++) {
      const a = (i / (width - 1)) * Math.PI;
      const turn = Math.cos(a);
      const mu = out * turn * sx + dy * sy;
      const g = 0.8;
      const fromAir = (3 / (16 * Math.PI)) * (1 + mu * mu);
      const fromDust =
        ((3 / (8 * Math.PI)) * ((1 - g * g) * (1 + mu * mu))) / ((2 + g * g) * (1 + g * g - 2 * g * mu) ** 1.5);
      sum.fill(0);
      for (let k = 0; k < steps; k++) gather(k, ahead[k] * turn + up[k], fromAir, fromDust);
      const seen = evening ? painted(sum) : sum;
      const at = first + (j * width + i) * 4;
      sky.data[at + 3] = 1;
      const share = (ring * (i === 0 || i === width - 1 ? 0.5 : 1)) / (width - 1);
      const close = e < 14 * RAD && a < 50 * RAD ? 1 : 0;
      weight += close;
      for (let m = 0; m < 3; m++) {
        sky.data[at + m] = seen[m];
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
  read(through, through.column(Math.sin(Math.max(sunHeight, -0.6) * RAD)), through.row(start), t1);
  const top = Math.max(...t1, 1e-6);
  sky.sunlight.push([...t1].map((c) => c / top));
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
