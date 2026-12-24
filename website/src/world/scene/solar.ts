import { LIGHT, type Style } from '../builder.ts';
import { add, cross, mul, norm, sub, type Vec } from '../math.ts';
import { ALUMINIUM, IRON, PLASTIC, STEEL } from './materials.ts';
import { EAST, ROOF, UPPER_SOUTH } from './plan.ts';
import type { Scene } from './scene.ts';

/** One panel, in metres, and the gap to the next. */
const PANEL = { width: 1.134, length: 2.278, gap: 0.02 };

interface PanelGroup {
  /** The upper left corner, as seen from the south. */
  corner: Vec;
  columns: number;
  rows: number;
  slope: number;
  turn: number;
  /** Steel legs: metres to the right, metres down, and the height they stand on. */
  legs: number[][];
}

/** Twenty panels in three groups, placed where they stand on a real roof of ours. */
const GROUPS: PanelGroup[] = [
  {
    corner: [0, 10.2, -0.2],
    columns: 6,
    rows: 1,
    slope: 0.264,
    turn: 0,
    legs: [
      [0.84, 2.16, 7.1],
      [0.84, 0.15, ROOF],
      [6.4, 0.15, ROOF],
    ],
  },
  {
    corner: [0.06, 11.01, -2.85],
    columns: 6,
    rows: 1,
    slope: 0.276,
    turn: 0,
    legs: [
      [0.3, 2.1, ROOF],
      [0.3, 0.2, ROOF],
      [3.5, 0.2, ROOF],
      [6.6, 2.1, ROOF],
      [6.6, 0.2, ROOF],
    ],
  },
  {
    corner: [-7.57, 11.2, -6.89],
    columns: 4,
    rows: 2,
    slope: 0.353,
    turn: -0.035,
    legs: [
      [2.2, 4.42, ROOF],
      [4.4, 4.42, ROOF],
      [2.2, 0.25, ROOF],
      [4.4, 0.25, ROOF],
      [0.2, 4.42, ROOF],
      [0.2, 0.25, ROOF],
    ],
  },
];

export function solar(scene: Scene) {
  GROUPS.forEach((group) => panels(scene, group));
  wiring(scene);
}

function panels(scene: Scene, g: PanelGroup) {
  const b = scene.solid;
  const across: Vec = [Math.cos(g.turn), 0, -Math.sin(g.turn)];
  const down: Vec = [Math.sin(g.turn) * Math.cos(g.slope), -Math.sin(g.slope), Math.cos(g.turn) * Math.cos(g.slope)];
  const up = norm(cross(down, across));
  const width = g.columns * (PANEL.width + PANEL.gap) - PANEL.gap;
  const length = g.rows * (PANEL.length + PANEL.gap) - PANEL.gap;
  /** A point on the group: metres to the right, metres down, height above the glass. */
  const on = (s: number, t: number, h = 0) => add(add(add(g.corner, mul(across, s)), mul(down, t)), mul(up, h));
  const steel = (from: Vec, to: Vec, thickness: number) => b.bar(from, to, thickness, STEEL);

  for (let row = 0; row < g.rows; row++) {
    const t = row * (PANEL.length + PANEL.gap);
    for (let column = 0; column < g.columns; column++) {
      const s = column * (PANEL.width + PANEL.gap);
      const [s1, t1] = [s + PANEL.width, t + PANEL.length];
      const chart = b.addChart(4, 4, (u, v) => [on(s + u * PANEL.width, t + PANEL.length * (1 - v), 0.02), up]);
      scene.panels.push({ origin: on(s, t1), u: mul(across, PANEL.width), v: mul(down, -PANEL.length), chart });
      const frame: Style = {
        ...ALUMINIUM,
        colour: '#c9cdce',
        chart: b.single(on(s + PANEL.width / 2, t + PANEL.length / 2, 0.06), up),
      };
      const side = (p: Vec, q: Vec) => b.face(add(p, mul(up, -0.035)), sub(q, p), mul(up, 0.035), frame);
      side(on(s, t1), on(s1, t1));
      side(on(s1, t1), on(s1, t));
      side(on(s1, t), on(s, t));
      side(on(s, t), on(s, t1));
      b.face(on(s, t, -0.034), mul(across, PANEL.width), mul(down, PANEL.length), {
        colour: '#d8dad8',
        light: LIGHT.few,
      });
    }
    for (const rail of [0.45, PANEL.length - 0.45])
      steel(on(-0.06, t + rail, -0.06), on(width + 0.06, t + rail, -0.06), 0.045);
  }
  for (const s of new Set(g.legs.map((leg) => leg[0]))) steel(on(s, 0.05, -0.12), on(s, length - 0.05, -0.12), 0.07);
  for (const [s, t, foot] of g.legs) {
    const head = on(s, t, -0.16);
    steel([head[0], foot, head[2]], head, 0.07);
    if (g.rows > 1) steel([head[0], head[1] - 0.9, head[2]], on(s, t + (t > 2 ? -0.95 : 0.95), -0.14), 0.045);
  }
}

/** The line of the job: from the panels, down the wall, into the house, with the two boxes on the east wall. */
function wiring(scene: Scene) {
  const b = scene.solid;
  const z = UPPER_SOUTH + 0.12;
  b.tube(
    [
      [2.31, 9, z],
      [2.31, 6, z],
      [2.31, 3.3, z],
    ],
    0.058,
    { colour: '#b9bec1', probe: [0, 0, 0.14] },
    8,
  );
  for (const [y, z0] of [
    [4.9, -3.2],
    [1.3, 4.6],
  ]) {
    b.box(EAST, y, z0, EAST + 0.32, y + 0.62, z0 + 0.85, { ...PLASTIC, light: LIGHT.few }, 'x-');
    b.box(EAST + 0.321, y + 0.08, z0 + 0.1, EAST + 0.33, y + 0.54, z0 + 0.62, {
      colour: '#8d9192',
      light: LIGHT.one,
      probe: [0.1, 0, 0],
    });
  }
  for (const z0 of [1.8, -7.6])
    b.tube(
      [
        [EAST + 0.06, 6.7, z0],
        [EAST + 0.06, 5, z0],
        [EAST + 0.06, 0.1, z0],
      ],
      0.045,
      { colour: '#c4c0b5', probe: [0.12, 0, 0] },
      6,
    );
  // The antenna mast for the internet line, beside the stair room.
  b.bar([2.35, ROOF, -7.6], [2.35, 10.9, -7.6], 0.05, STEEL);
  b.bar([2.35, 10.6, -7.6], [2.75, 10.6, -7.6], 0.03, IRON);
}
