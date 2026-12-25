import { LIGHT, type Style } from '../builder.ts';
import { add, cross, mul, norm, sub, type Vec } from '../math.ts';
import { curve } from './curve.ts';
import { ALUMINIUM, PLASTIC, STEEL } from './materials.ts';
import { ROOF, UPPER_SOUTH } from './plan.ts';
import type { Scene } from './scene.ts';

/** One panel, in metres, and the gap to the next. */
export const PANEL = { width: 1.134, length: 2.278, gap: 0.02 };
/** The two rails under every row, measured from its ends. */
const RAIL = 0.45;

interface Leg {
  /** Metres to the right, and down from the upper edge. */
  at: [number, number];
  /** The height it stands on. */
  foot: number;
  /** Where its brace meets the beam above, in metres down from the upper edge. */
  brace?: number;
}

interface PanelGroup {
  /** The upper left corner, as seen from the south. */
  corner: Vec;
  columns: number;
  rows: number;
  slope: number;
  turn: number;
  /** Beams from the upper to the lower edge: metres to the right. */
  beams: number[];
  /** How far the beams reach out below the lowest panel. */
  out: number;
  legs: Leg[];
}

/** Twenty panels in three groups, on frames of galvanised steel, copied from a real roof of ours. */
const GROUPS: PanelGroup[] = [
  {
    corner: [0, 10.2, -0.2],
    columns: 6,
    rows: 1,
    slope: 0.264,
    turn: 0,
    beams: [0.84, 2.65, 4.45, 6.25],
    out: 0,
    legs: [
      { at: [0.84, 2.16], foot: 7.1, brace: 1.6 },
      { at: [0.84, 0.15], foot: ROOF, brace: 0.9 },
      { at: [2.65, 2.08], foot: 9.45 },
      { at: [4.45, 0.15], foot: ROOF, brace: 0.9 },
      { at: [6.25, 2.08], foot: 9.42 },
      { at: [6.25, 0.15], foot: ROOF, brace: 0.9 },
    ],
  },
  {
    corner: [0.06, 11.01, -2.85],
    columns: 6,
    rows: 1,
    slope: 0.276,
    turn: 0,
    beams: [0.3, 3.5, 6.42],
    out: 0.12,
    legs: [
      { at: [0.3, 2.1], foot: ROOF, brace: 1.2 },
      { at: [0.3, 0.2], foot: ROOF, brace: 1.1 },
      { at: [3.5, 2.1], foot: ROOF, brace: 1.2 },
      { at: [3.5, 0.2], foot: ROOF, brace: 1.1 },
      { at: [6.42, 2.1], foot: ROOF, brace: 1.2 },
      { at: [6.42, 0.2], foot: ROOF },
    ],
  },
  {
    corner: [-7.57, 11.2, -6.89],
    columns: 4,
    rows: 2,
    slope: 0.353,
    turn: -0.035,
    beams: [0.2, 2.2, 4.4],
    out: 0.34,
    legs: [
      { at: [0.2, 4.42], foot: ROOF, brace: 3.4 },
      { at: [2.2, 4.42], foot: ROOF, brace: 3.4 },
      { at: [4.4, 4.42], foot: ROOF, brace: 3.4 },
      { at: [0.2, 0.25], foot: ROOF, brace: 1.3 },
      { at: [2.2, 0.25], foot: ROOF },
      { at: [4.4, 0.25], foot: ROOF, brace: 1.4 },
    ],
  },
];

export function solar(scene: Scene) {
  for (const group of GROUPS) {
    const on = plane(group);
    panels(scene, group, on);
    gaps(scene, group, on);
    frame(scene, group, on);
  }
  junctionBox(scene);
  conduit(scene);
}

interface Plane {
  across: Vec;
  down: Vec;
  up: Vec;
  /** Metres to the right, metres down, height above the glass. */
  at: (s: number, t: number, h?: number) => Vec;
}

function plane({ corner, slope, turn }: PanelGroup): Plane {
  const across: Vec = [Math.cos(turn), 0, -Math.sin(turn)];
  const down: Vec = [Math.sin(turn) * Math.cos(slope), -Math.sin(slope), Math.cos(turn) * Math.cos(slope)];
  const up = norm(cross(down, across));
  return { across, down, up, at: (s, t, h = 0) => add(add(add(corner, mul(across, s)), mul(down, t)), mul(up, h)) };
}

/** The three groups as planes: from the upper left corner to the right and down, in the order in which the panels are built. */
export const ROOFS = GROUPS.map((group) => ({ ...plane(group), columns: group.columns, rows: group.rows }));

/** The glass, a thin silver frame around it, and the pale back. */
function panels(scene: Scene, g: PanelGroup, { across, down, up, at }: Plane) {
  const b = scene.solid;
  for (let row = 0; row < g.rows; row++)
    for (let column = 0; column < g.columns; column++) {
      const [s, t] = [column * (PANEL.width + PANEL.gap), row * (PANEL.length + PANEL.gap)];
      const [s1, t1] = [s + PANEL.width, t + PANEL.length];
      const chart = b.addChart(4, 4, (u, v) => [at(s + u * PANEL.width, t + PANEL.length * (1 - v), 0.02), up]);
      scene.panels.push({ origin: at(s, t1), u: mul(across, PANEL.width), v: mul(down, -PANEL.length), chart });
      const silver: Style = {
        ...ALUMINIUM,
        colour: '#c9cdce',
        chart: b.single(at(s + PANEL.width / 2, t + PANEL.length / 2, 0.06), up),
      };
      const side = (p: Vec, q: Vec) => b.face(add(p, mul(up, -0.035)), sub(q, p), mul(up, 0.035), silver);
      side(at(s, t1), at(s1, t1));
      side(at(s1, t1), at(s1, t));
      side(at(s1, t), at(s, t));
      side(at(s, t), at(s, t1));
      b.face(at(s, t, -0.034), mul(across, PANEL.width), mul(down, PANEL.length), {
        colour: '#d8dad8',
        light: LIGHT.few,
      });
    }
}

/** Under the gaps between two panels runs a strip of steel; no sun falls through them. */
function gaps(scene: Scene, g: PanelGroup, { across, down, up, at }: Plane) {
  for (let row = 0; row < g.rows; row++)
    for (let k = 1; k < g.columns; k++) {
      const s = k * (PANEL.width + PANEL.gap) - PANEL.gap / 2;
      const t = row * (PANEL.length + PANEL.gap) + PANEL.length;
      const chart = scene.solid.single(at(s, t / 2, 0.06), up);
      scene.solid.face(at(s - 0.04, t, -0.0355), mul(across, 0.08), mul(down, -PANEL.length), { ...STEEL, chart });
    }
}

/** Rails under the panels with clamps in the gaps, beams under the rails, legs under the beams, and braces between them. */
function frame(scene: Scene, g: PanelGroup, { across, down, up, at }: Plane) {
  const b = scene.solid;
  const width = g.columns * (PANEL.width + PANEL.gap) - PANEL.gap;
  const length = g.rows * (PANEL.length + PANEL.gap) - PANEL.gap;
  /** A piece of steel that lies in the plane, as wide and high as given, seen from its lower left corner. */
  const steel = (s: number, t: number, h: number, wide: number, long: number, high: number, style = STEEL) =>
    b.block(at(s, t + long, h), mul(across, wide), mul(down, -long), mul(up, high), style);

  for (let row = 0; row < g.rows; row++)
    for (const end of [RAIL, PANEL.length - RAIL]) {
      const t = row * (PANEL.length + PANEL.gap) + end;
      steel(-0.06, t - 0.02, -0.08, width + 0.12, 0.04, 0.04);
      const silver: Style = { ...ALUMINIUM, chart: b.single(at(width / 2, t, 0.06), up) };
      for (let k = 0; k <= g.columns; k++) {
        const gap = k * (PANEL.width + PANEL.gap) - PANEL.gap / 2;
        const shift = k === 0 ? -0.012 : k === g.columns ? 0.012 : 0;
        steel(gap + shift - 0.018, t - 0.025, -0.036, 0.036, 0.05, 0.042, silver);
      }
    }
  for (const s of g.beams) steel(s - 0.022, 0.04, -0.157, 0.044, length + g.out - 0.08, 0.08);
  for (const leg of g.legs) {
    const [s, t] = leg.at;
    const head = at(s, t, -0.12);
    b.bar([head[0], leg.foot, head[2]], head, 0.06, STEEL);
    if (leg.brace === undefined) continue;
    const drop = Math.min(0.95, (head[1] - leg.foot) * 0.6);
    b.bar([head[0], head[1] - drop, head[2]], at(s, leg.brace, -0.13), 0.04, STEEL);
  }
}

/** The small box on a leg of the group in the back, where the strings come together. */
function junctionBox(scene: Scene) {
  const b = scene.solid;
  const { at } = plane(GROUPS[2]);
  const [x, y, z] = at(4.4, 4.42, -0.12);
  const box: Style = { ...PLASTIC, light: LIGHT.one, probe: [0, 0, 0.15] };
  b.box(x - 0.09, y - 1.5, z + 0.03, x + 0.07, y - 1.28, z + 0.12, box);
  // Short arms that hold the legs to the columns beside them.
  for (const s of [0.2, 2.2, 4.4]) {
    const [px, py, pz] = at(s, 4.42, -0.12);
    b.bar([px, py - 1.15, pz], [px + (s < 1 ? 0.7 : -0.42), py - 1.15, pz + 0.02], 0.04, STEEL);
  }
}

/** The cables of the panels go down the wall in a pipe and into the house. */
function conduit(scene: Scene) {
  const b = scene.solid;
  const [x, z] = [2.31, UPPER_SOUTH + 0.08];
  const pipe: Style = { colour: '#c3c7c7', probe: [0, 0, 0.2] };
  b.tube(
    [
      [x, 3.6, z - 0.14],
      [x, 3.62, z - 0.05],
      [x, 3.72, z],
      [x, 6, z],
      [x, 9, z],
    ],
    0.055,
    pipe,
    10,
  );
  b.disc([x, 8.98, z], [0, 1, 0], 0.052, { colour: '#1f2022' }, 10);
  for (const y of [4.2, 5.6, 6.9])
    b.box(x - 0.075, y, UPPER_SOUTH, x + 0.075, y + 0.03, z + 0.064, { ...STEEL, probe: [0, 0, 0.2] }, 'z-');
  for (const [dx, reach] of [
    [-0.02, 0.5],
    [0.02, 1.1],
  ]) {
    const from: Vec = [x + dx, 8.95, z];
    const to: Vec = [x + reach, 9.62, z - 0.6];
    b.tube(
      curve([from, add(from, [0, 0.7, 0.05]), add(to, [-0.4, -0.35, 0.2]), to], 8),
      0.012,
      { colour: '#1f2022' },
      4,
    );
  }
}
