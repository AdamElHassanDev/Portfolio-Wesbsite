import { LIGHT, type Style } from '../builder.ts';
import { TAU, add, mix, norm, random, type Vec } from '../math.ts';
import { car } from './car/index.ts';
import { DRIVE } from './garden.ts';
import { BARK, CONCRETE, MATERIAL, STEEL } from './materials.ts';
import { PLOT } from './plan.ts';
import { across, between, leaf, tones } from './plants/foliage.ts';
import { SPRITE, type Scene } from './scene.ts';

const [X0, X1, Z0, Z1] = [-14.5, -9.7, -12.7, -9.1];
const HIGH = 2.4;

/** Where the drive ends: a steel frame with an evergreen climber over it, and the family car in its shade. */
export function carport(scene: Scene) {
  const b = scene.solid;
  const steel: Style = { ...STEEL, colour: '#7f8583' };
  for (const x of [X0, X1]) for (const z of [Z0, Z1]) b.bar([x, 0, z], [x, HIGH, z], 0.08, steel);
  for (const z of [Z0, Z1]) b.bar([X0 - 0.25, HIGH, z], [X1 + 0.25, HIGH, z], 0.09, steel);
  for (let x = X0; x < X1 + 0.1; x += (X1 - X0) / 6)
    b.bar([x, HIGH + 0.07, Z0 - 0.3], [x, HIGH + 0.07, Z1 + 0.3], 0.05, steel);
  // The end of the drive is a slab of its own. It keeps its light so finely that the car stands in a soft shadow.
  b.box(PLOT.x0 + 0.4, 0, DRIVE.from, DRIVE.end - 0.005, 0.04, DRIVE.to, { ...CONCRETE, light: LIGHT.map }, 'y-');
  const place: Vec = [-12.1, 0.04, -10.9];
  scene.car = b.copied(() => car(scene, place, 0, '#66727a'), place);
  climber(scene);
}

/** Two stems climb the posts at the back and spread over the whole frame, thicker on their side. */
function climber(scene: Scene) {
  const b = scene.solid;
  const r = random(52);
  const colours = tones('#2f3f25', '#7a8a4e');
  const bark: Style = { ...BARK, material: MATERIAL.wood };
  for (const x of [X0 + 0.12, X1 - 1.6]) {
    const top: Vec = [x + 0.5, HIGH + 0.1, Z0 + 0.4];
    b.limb(
      [[x, 0, Z0 - 0.05], [x + 0.08, 1.2, Z0 + 0.06], top, add(top, [0.4, 0.05, 1.5])],
      [0.045, 0.035, 0.028, 0.012],
      bark,
      6,
    );
  }
  const cells = 4;
  const charts = Array.from({ length: cells }, (_, i) =>
    b.single([mix(X0, X1, (i + 0.5) / cells), HIGH + 0.55, (Z0 + Z1) / 2], [0, 1, 0]),
  );
  for (let i = 0; i < 330; i++) {
    const [u, v] = [r(), r() ** 1.35];
    const hangs = r() < 0.12;
    const at: Vec = [
      mix(X0 - 0.35, X1 + 0.35, u),
      HIGH + (hangs ? r.between(-0.42, 0) : r.between(0.05, 0.34) * (1.2 - v * 0.7)),
      hangs ? r.pick([Z0 - 0.3, Z1 + 0.28]) : mix(Z0 - 0.35, Z1 + 0.35, v),
    ];
    const face = norm([r.between(-0.5, 0.5), 1, r.between(-0.5, 0.5)]);
    const grow = hangs ? norm([r.between(-0.4, 0.4), -1, r.between(-0.4, 0.4)]) : across(face, r() * TAU);
    leaf(
      scene,
      { sprite: SPRITE.broad, wide: 0.21, tall: 0.23, sway: 0.2 },
      {
        at,
        grow,
        side: across(grow, r() * TAU),
        normal: norm(add(face, [0, 0.5, 0])),
        colour: between(colours, hangs ? 0.25 : 0.4 + r() * 0.5),
        chart: charts[Math.min(cells - 1, Math.floor(u * cells))],
        size: r.between(0.8, 1.2),
      },
    );
  }
}
