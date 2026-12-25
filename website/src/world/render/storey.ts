// One storey of the apartment block. It is drawn as often as the building has storeys, so it is small to build and to keep.
import { add, type Vec } from '../math.ts';
import { Shapes, type Paint } from './shapes.ts';

/** Width and height of one window with the wall around it, in metres. */
export const CELL = [2.4, 3];
/** Two flats side by side, mirrored: three windows with a balcony, one in the bay, one in the bay, three with a balcony. */
export const FLATS = 8;
/** Width of the stair tower at each end. */
export const TOWER = 4;

/** How the shader treats a surface. */
export const KIND = {
  /** Plaster, concrete, metal: everything that only reflects light. With an `extra` below 1 it is stone or earth. */
  plain: 0,
  /** A wall with windows and the rail of the balcony in front of it. */
  front: 1,
  /** Shines by itself; `extra` is its strength. */
  lamp: 2,
  /** Shops behind roller shutters or glass. */
  shop: 3,
  /** The stair tower with a small window on every landing. */
  stairs: 4,
  /** A thing on a balcony. Only the share `extra` of the flats has it. */
  thing: 5,
  /** A small house with a few windows. */
  house: 6,
  /** A car on its way through the street: to the west, or with 8 more to the east. */
  moving: 7,
};
/** Things that come and go together need the same number, so the kind of a thing counts on from KIND.thing in steps of 8. */
const thing = (group: number, colour: string, share: number) => ({
  kind: KIND.thing + group * 8,
  colour,
  extra: share,
});

export const PLASTER = '#c9bba6';
export const BAY = '#bba68d';
export const CONCRETE = '#a19d94';
export const STEEL = '#5d5a56';

/** Depth of a balcony, and how far the bays stand in front of the wall. */
export const BALCONY = 1.35;
const OUT = 0.95;

/**
 * The wall stands at z = 0 and faces south; x = 0 is the middle of the building and y = 0 the floor. The walls with the
 * windows come apart from what is around them, because a weak card has a program for each.
 */
export function createStorey(columns: number, width: number) {
  const fronts = new Shapes();
  const s = new Shapes();
  const plaster = { kind: KIND.front, colour: PLASTER };
  const bay = { kind: KIND.front, colour: BAY };
  const concrete = { kind: KIND.plain, colour: CONCRETE };
  const plain = { kind: KIND.plain, colour: PLASTER };
  const [w, h] = CELL;

  const balcony = (x0: number, x1: number) => {
    fronts.quad([x0, 0, 0], [x1 - x0, 0, 0], [0, h, 0], plaster);
    s.box([x0, -0.22, 0], [x1, 0, BALCONY], concrete, ['top', 'bottom']);
    s.box([x0, -0.24, BALCONY - 0.12], [x1, 0.24, BALCONY], concrete, ['front', 'top', 'back', 'bottom']);
  };

  for (let i = 0; i < columns / FLATS; i++) {
    const x = i * FLATS * w - width / 2;
    const [a, b, c] = [x + 3 * w, x + 5 * w, x + 8 * w];
    balcony(x, a);
    balcony(b, c);
    s.box([a, 0, 0], [b, h, OUT], { kind: KIND.plain, colour: BAY }, ['left', 'right']);
    fronts.quad([a, 0, OUT], [b - a, 0, 0], [0, h, 0], bay);
    s.box([a - 0.1, -0.2, 0], [b + 0.1, 0.06, OUT + 0.32], concrete, ['front', 'top', 'bottom', 'left', 'right']);
    // The wall between two neighbours, and the one in the middle of the bay.
    s.box([x - 0.11, 0, 0], [x + 0.11, h, BALCONY + 0.02], plain, ['front', 'left', 'right']);

    things(s, x, c);
  }
  s.box([width / 2 - 0.11, 0, 0], [width / 2 + 0.11, h, BALCONY + 0.02], plain, ['front', 'left', 'right']);
  return { fronts: fronts.finish(), storey: s.finish() };
}

/** What people keep on their balconies. */
function things(s: Shapes, x: number, end: number) {
  const curtains = ['#8d9a86', '#b6a58a', '#9c5a48', '#7f8c99'];
  [x + 0.12, end - 0.62].forEach((left, i) => {
    // The curtain against the sun is drawn aside at night.
    const cloth = thing(1 + i, curtains[(i * 2 + 1) % 4], 0.34);
    for (let fold = 0; fold < 3; fold++)
      s.polygon(
        [
          [left + fold * 0.17, 0.3, BALCONY - 0.1],
          [left + fold * 0.17 + 0.17, 0.3, BALCONY - 0.02],
          [left + fold * 0.17 + 0.17, 2.76, BALCONY - 0.02],
          [left + fold * 0.17, 2.76, BALCONY - 0.1],
        ],
        cloth,
      );
  });
  s.box([x + 7.05, 1.75, 0.2], [x + 7.19, 2.35, 0.95], thing(3, '#b9b8b2', 0.5), ['front', 'left', 'bottom']);
  s.box([end - 7.19, 1.75, 0.2], [end - 7.05, 2.35, 0.95], thing(4, '#b9b8b2', 0.4), ['front', 'right', 'bottom']);
  s.box([x + 5.9, 0, 0.75], [x + 6.7, 0.62, 1.05], thing(5, '#b3b2ac', 0.35));
  dish(s, [x + 4.6, 1.18, BALCONY + 0.3], 0.42, thing(6, '#c4c0b6', 0.07));
  dish(s, [end - 2.9, 1.18, BALCONY + 0.3], 0.42, thing(7, '#c4c0b6', 0.07));
  const linen = ['#c3beb4', '#7c8794', '#a5776a'];
  linen.forEach((colour, i) =>
    s.quad(
      [x + 1.5 + i * 0.62, 0.42 + i * 0.07, BALCONY + 0.05],
      [0.52, 0, 0],
      [0, 0.6 - i * 0.07, 0],
      thing(8, colour, 0.13),
    ),
  );
}

/** A satellite dish. All of them look to the same place in the south. */
export function dish(s: Shapes, middle: Vec, radius: number, paint: Paint) {
  const [side, over] = [
    [0.94, 0, 0.34],
    [0.2, 0.81, -0.55],
  ];
  const rim = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    const [c, d] = [Math.cos(a) * radius, Math.sin(a) * radius];
    return add(middle, [side[0] * c + over[0] * d, over[1] * d, side[2] * c + over[2] * d]);
  });
  s.polygon(rim, paint);
  s.box(add(middle, [-0.03, -radius, -0.3]), add(middle, [0.03, 0, -0.2]), { ...paint, colour: STEEL }, [
    'front',
    'left',
    'right',
  ]);
}
