import { curved, type Builder, type Style } from '../../builder.ts';
import { TAU, clamp, mix, type Vec } from '../../math.ts';
import { MATERIAL } from '../materials.ts';

export const RADIUS = 0.315;
const TYRE: Style = { colour: '#1a1b1c' };
const METAL: Style = { colour: '#8b9092', material: MATERIAL.metal };
const BEHIND: Style = { colour: '#222425' };

/** Radius and distance from the middle of the car: from the rim over the tread to the inner side. */
const RUBBER: [number, number][] = [
  [0.205, 0.822],
  [0.22, 0.843],
  [0.264, 0.846],
  [0.302, 0.828],
  [RADIUS, 0.79],
  [RADIUS, 0.68],
  [0.29, 0.648],
];
const LIP: [number, number][] = [
  [0.174, 0.735],
  [0.18, 0.806],
  [0.193, 0.827],
  [0.206, 0.822],
];
const SPOKES = 5;
/** Enough for a round tyre, even close by. */
const SIDES = 28;

/** A wheel on the right side with a rim of five double spokes. */
export function wheel(b: Builder, x: number) {
  const chart = b.single([x, RADIUS, 0.88], [0, 0, 1]);
  const turned = (profile: [number, number][]) =>
    curved((u, v) => {
      const k = v * (profile.length - 1);
      const i = clamp(Math.floor(k), 0, profile.length - 2);
      const [r, z] = [0, 1].map((n) => mix(profile[i][n], profile[i + 1][n], k - i));
      const a = -u * TAU;
      return [x + r * Math.cos(a), RADIUS + r * Math.sin(a), z];
    });
  b.surface(SIDES, RUBBER.length - 1, turned(RUBBER), TYRE, [9, 3]);
  b.surface(SIDES, LIP.length - 1, turned(LIP), { ...METAL, chart });
  const round = (z: number, radius: number, style: Style, sides = 20) =>
    b.disc([x, RADIUS, z], [0, 0, 1], radius, { ...style, chart }, sides);
  round(0.74, 0.175, BEHIND);
  round(0.75, 0.125, { colour: '#4d5052', material: MATERIAL.metal });

  for (let i = 0; i < SPOKES * 2; i++) {
    const a = TAU * (0.25 + Math.floor(i / 2) / SPOKES) + (i % 2 ? 0.17 : -0.17);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [wide, long]: Vec[] = [
      [-s * 0.026, c * 0.026, 0],
      [c * 0.148, s * 0.148, 0],
    ];
    const corner: Vec = [x + c * 0.035 - wide[0] / 2, RADIUS + s * 0.035 - wide[1] / 2, 0.782];
    b.block(corner, long, wide, [0, 0, 0.034], { ...METAL, chart });
  }
  b.drum([x, RADIUS, 0.77], [x, RADIUS, 0.824], 0.052, { ...METAL, chart }, 14);
  round(0.8255, 0.03, BEHIND, 12);
}
