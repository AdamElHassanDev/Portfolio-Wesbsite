import { LIGHT, type Style } from '../builder.ts';
import { TAU, add, mix, norm, random, type Random, type Vec } from '../math.ts';
import { CLAY, CONCRETE, MATERIAL, STEEL } from './materials.ts';
import { across, between, leaf, tones, type Tones, type Twig } from './plants/foliage.ts';
import { SPRITE, type Scene } from './scene.ts';

const PLANK: Style = { colour: '#86745f', material: MATERIAL.wood, light: LIGHT.few };
const RIM = 0.24;

/** Four raised beds between the wall and the path, and the stone basin that waters them. */
export function kitchenGarden(scene: Scene) {
  const r = random(41);
  const [x0, x1] = [-14.1, -10.7];
  const bed = (z: number, grow: (x: number, z: number, chart: number) => void, rows: number[], every: number) => {
    const chart = raisedBed(scene, x0, z, x1, z + 1.5);
    for (const row of rows)
      for (let x = x0 + 0.25; x < x1 - 0.15; x += every) grow(x + r.between(-0.03, 0.03), z + row, chart);
  };
  bed(-2.5, head(scene, r, tones('#4a5c30', '#94a45e'), 0.15), [0.4, 1.1], 0.38);
  bed(-0.4, stalks(scene, r), [0.25, 0.6, 0.95, 1.3], 0.2);
  bed(1.7, head(scene, r, tones('#435244', '#8fa08c'), 0.21), [0.4, 1.1], 0.5);
  bed(3.8, beans(scene, r), [0.4, 1.1], 0.55);
  basin(scene, -13.9, 8.1, -11.5, 10.1);
}

/** Boards around dark earth. Returns the light of the bed. */
function raisedBed(scene: Scene, x0: number, z0: number, x1: number, z1: number) {
  const b = scene.solid;
  b.box(x0, 0, z0, x1, RIM, z0 + 0.05, PLANK, 'y-');
  b.box(x0, 0, z1 - 0.05, x1, RIM, z1, PLANK, 'y-');
  b.box(x0, 0, z0 + 0.05, x0 + 0.05, RIM, z1 - 0.05, PLANK, 'y-z-z+');
  b.box(x1 - 0.05, 0, z0 + 0.05, x1, RIM, z1 - 0.05, PLANK, 'y-z-z+');
  b.face([x0, RIM - 0.05, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], {
    colour: '#6d5a49',
    material: MATERIAL.ground,
    light: LIGHT.few,
  });
  return b.single([(x0 + x1) / 2, RIM + 0.2, (z0 + z1) / 2], [0, 1, 0]);
}

/** Lettuce and cabbage: an open rose of leaves that lies on the earth. */
const head = (scene: Scene, r: Random, colours: Tones, size: number) => (x: number, z: number, chart: number) => {
  const twig: Twig = { sprite: SPRITE.rosette, wide: size, tall: size, sway: 0 };
  for (const [up, k, light] of [
    [0.02, 1.1, 0.35],
    [0.1, 0.72, 0.85],
  ]) {
    const grow = norm([r.between(-1, 1), r.between(-0.18, 0.18), r.between(-1, 1)]);
    const colour = between(colours, light + r.between(-0.15, 0.15));
    const flat = norm([-grow[2], 0, grow[0]]);
    leaf(scene, twig, { at: [x, RIM - 0.03 + up, z], grow, side: flat, normal: [0, 1, 0], colour, chart, size: k });
  }
};

/** Onions and garlic: thin green stalks in rows. */
const stalks = (scene: Scene, r: Random) => (x: number, z: number, chart: number) => {
  const twig: Twig = { sprite: SPRITE.grass, wide: 0.12, tall: 0.15, sway: 0.05 };
  const grow = norm([r.between(-0.2, 0.2), 1, r.between(-0.2, 0.2)]);
  const colour = between(tones('#50663a', '#87a05f'), r());
  leaf(scene, twig, { at: [x, RIM + 0.08, z], grow, side: across(grow, r() * TAU), normal: [0, 1, 0], colour, chart });
};

/** Beans that climb on canes, two and two leaning against each other. */
const beans = (scene: Scene, r: Random) => (x: number, z: number, chart: number) => {
  // Only at the outer end: closer to the house they would stand in front of the west wall.
  if (x > -12.5) return;
  const lean = z > 4.5 ? -0.28 : 0.28;
  const top = 1.25;
  scene.solid.bar([x, RIM - 0.1, z], [x, RIM + top, z + lean], 0.022, { ...PLANK, colour: '#a08d6c', chart });
  for (let i = 0; i < 16; i++) {
    const t = r.between(0.02, 0.95);
    const grow = norm([r.between(-1, 1), r.between(-0.4, 0.8), r.between(-1, 1)]);
    leaf(
      scene,
      { sprite: SPRITE.broad, wide: 0.11, tall: 0.12, sway: 0.15 },
      {
        at: [x + r.between(-0.12, 0.12), RIM + t * top, z + lean * t + r.between(-0.1, 0.1)],
        grow,
        side: across(grow, r() * TAU),
        normal: norm([grow[0], 0.8, grow[2]]),
        colour: between(tones('#36482a', '#7f9152'), mix(0.2, 1, t) + r.between(-0.2, 0.2)),
        chart,
      },
    );
  }
};

/** A basin of stone with a tap: it fills when the water comes, and waters the beds when it does not. */
function basin(scene: Scene, x0: number, z0: number, x1: number, z1: number) {
  const b = scene.solid;
  const [thick, high, water] = [0.24, 0.52, 0.4];
  const stone: Style = { colour: '#b9ad95', material: MATERIAL.stone, light: LIGHT.few };
  const ring = (y0: number, y1: number, out: number, style: Style, skip: string) => {
    b.box(x0 - out, y0, z0 - out, x1 + out, y1, z0 + thick, style, skip);
    b.box(x0 - out, y0, z1 - thick, x1 + out, y1, z1 + out, style, skip);
    b.box(x0 - out, y0, z0 + thick, x0 + thick, y1, z1 - thick, style, skip);
    b.box(x1 - thick, y0, z0 + thick, x1 + out, y1, z1 - thick, style, skip);
  };
  ring(0, high, 0, stone, 'y-y+');
  ring(high, high + 0.06, 0.04, { ...CONCRETE, colour: '#c4bba6', light: LIGHT.few }, '');
  const [w, d] = [x1 - x0 - 2 * thick, z1 - z0 - 2 * thick];
  b.face([x0 + thick, 0.12, z1 - thick], [w, 0, 0], [0, 0, -d], { colour: '#3d4a48', light: LIGHT.few });
  scene.glass.push({ origin: [x0 + thick, water, z1 - thick], u: [w, 0, 0], v: [0, 0, -d] });
  const pipe: Vec = [x0 + 0.12, 0, z0 + 0.7];
  b.tube([pipe, add(pipe, [0, 0.95, 0]), add(pipe, [0.05, 1, 0]), add(pipe, [0.32, 1, 0])], 0.022, STEEL, 6);
  const jar: [number, number][] = [
    [0.12, 0],
    [0.24, 0.18],
    [0.27, 0.36],
    [0.2, 0.56],
    [0.11, 0.64],
    [0.13, 0.7],
    [0.08, 0.7],
  ];
  const foot: Vec = [x1 + 0.42, 0, z1 - 0.2];
  b.turned(foot, jar, 14, CLAY);
  b.disc(add(foot, [0, 0.665, 0]), [0, 1, 0], 0.1, { ...CLAY, colour: '#2a1c16' });
}
