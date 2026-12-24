import { LIGHT } from '../builder.ts';
import { clayRoof, roofAt } from './clayRoof.ts';
import { RAIL, flatRoof } from './flatRoof.ts';
import { CAP, CREAM, FLOOR, WHITE } from './materials.ts';
import { EAST, INNER, LIVING_SOUTH, NORTH, NOTCH, ROOF, SOUTH, TERRACE, UPPER_SOUTH, WEST } from './plan.ts';
import { rooms } from './rooms.ts';
import type { Scene } from './scene.ts';
import { room, wall, type Opening } from './walls.ts';

/** Cream belongs to the walls around the terrace. All others are white from the ground to the roof. */
export function house(scene: Scene) {
  groundFloor(scene);
  terraceFloor(scene);
  livingRoom(scene);
  upperRooms(scene);
  gables(scene);
  clayRoof(scene);
  flatRoof(scene);
  rooms(scene);
}

function groundFloor(scene: Scene) {
  const grille = (from: number, to: number, panes = 2): Opening => ({
    from,
    to,
    low: 1,
    high: 2.35,
    kind: 'grille',
    panes,
    curtains: [(to - from) * 0.22, (to - from) * 0.18],
  });
  const door: Opening = { from: 0.5, to: 1.5, low: 0.02, high: 2.25, kind: 'door' };
  const store: Opening = { from: -5.4, to: -3.8, low: 1, high: 2.35, kind: 'shut' };
  const base = { low: 0, high: TERRACE, outside: WHITE };
  wall(scene, {
    ...base,
    axis: 'x',
    at: SOUTH,
    from: WEST,
    to: EAST,
    out: 1,
    open: [grille(-6.4, -4.6), grille(-2.9, -1.1), door, grille(3.2, 5.5, 3)],
  });
  wall(scene, {
    ...base,
    axis: 'z',
    at: EAST,
    from: NORTH,
    to: SOUTH,
    out: 1,
    open: [grille(7.4, 9.2), grille(1.2, 2.9), store],
  });
  wall(scene, { ...base, axis: 'x', at: NORTH, from: WEST, to: EAST, high: ROOF + RAIL, out: -1, inside: 0 });

  room(scene, WEST + 0.22, 0.02, 6.4, -0.1, 3, SOUTH - 0.22);
  room(scene, 0.1, 0.02, 0.4, EAST - 0.22, 3, SOUTH - 0.22, '#94897a');
}

function terraceFloor(scene: Scene) {
  const b = scene.solid;
  b.face([WEST, TERRACE, SOUTH], [EAST - WEST, 0, 0], [0, 0, UPPER_SOUTH - SOUTH], { ...FLOOR, density: 1.15 });
  // The edge of the slab shows as a thin band around the house.
  b.box(WEST - 0.1, 3.02, SOUTH, EAST + 0.1, TERRACE, SOUTH + 0.1, CAP, 'z-');
  b.box(EAST, 3.02, UPPER_SOUTH, EAST + 0.1, TERRACE, SOUTH, CAP, 'x-');
  b.box(WEST - 0.1, 3.02, LIVING_SOUTH, WEST, TERRACE, SOUTH, CAP, 'x+');
  /** A low wall with a stone cap on top. */
  const parapet = (x0: number, z0: number, x1: number, z1: number) => {
    const top = TERRACE + 0.86;
    b.box(x0, TERRACE, z0, x1, top, z1, { ...WHITE, light: LIGHT.map }, 'y+y-');
    b.box(x0 - 0.05, top, z0 - 0.05, x1 + 0.05, top + 0.07, z1 + 0.05, CAP);
  };
  parapet(WEST, SOUTH - 0.18, EAST, SOUTH);
  parapet(EAST - 0.18, UPPER_SOUTH, EAST, SOUTH - 0.18);
  parapet(WEST, LIVING_SOUTH, WEST + 0.18, SOUTH - 0.18);
}

function livingRoom(scene: Scene) {
  const slide = (from: number, to: number, curtains: [number, number]): Opening => ({
    from,
    to,
    low: 3.24,
    high: 5.25,
    kind: 'slide',
    curtains,
  });
  wall(scene, {
    axis: 'x',
    at: LIVING_SOUTH,
    from: WEST,
    to: NOTCH,
    low: TERRACE,
    high: roofAt(LIVING_SOUTH) - 0.1,
    out: 1,
    outside: CREAM,
    open: [
      slide(-7.5, -4.8, [0.55, 0.45]),
      slide(-4.2, -1.5, [0.35, 0.45]),
      { from: -1, to: 0, low: 4.05, high: 5.2, kind: 'window', curtains: [0.22, 0.2] },
    ],
  });

  room(scene, WEST + 0.22, 3.24, INNER + 0.22, NOTCH - 0.22, 5.42, LIVING_SOUTH - 0.22, '#9b8568');
}

/** The walls of the upper floor go on as the parapet of its roof. */
function upperRooms(scene: Scene) {
  const window = (from: number, to: number, panes = 2): Opening => ({
    from,
    to,
    low: 4.1,
    high: 5.45,
    kind: 'window',
    panes,
    curtains: [(to - from) * 0.2, (to - from) * 0.16],
  });
  const door: Opening = { from: 1.1, to: 2, low: 3.24, high: 5.35, kind: 'door' };
  const upper = { low: TERRACE, high: ROOF + RAIL, inside: 6.2 };
  wall(scene, {
    ...upper,
    outside: CREAM,
    axis: 'x',
    at: UPPER_SOUTH,
    from: NOTCH,
    to: EAST,
    out: 1,
    open: [door, window(3.6, 5.9, 3)],
  });
  wall(scene, {
    ...upper,
    outside: WHITE,
    axis: 'z',
    at: EAST,
    from: NORTH,
    to: UPPER_SOUTH,
    out: 1,
    open: [window(-1.6, 0.4), window(-6.4, -4.8)],
  });

  room(scene, NOTCH + 0.22, 3.24, -7.6, EAST - 0.22, 6.2, UPPER_SOUTH - 0.22, '#8e8272');
}

/** The walls that end under the slope of the clay roof, and the one that rises beside it. */
function gables(scene: Scene) {
  const b = scene.solid;
  const under = (z: number) => roofAt(z) - 0.1;
  const flat = ROOF + RAIL;
  const ridge = -1.72;

  // The west wall is one piece from the ground to the roof. It is drawn from a point in the middle of its foot.
  const [deep, tall] = [SOUTH - NORTH, under(ridge)];
  const west: [z: number, y: number][] = [
    [0, 0],
    [SOUTH, 0],
    [SOUTH, TERRACE],
    [LIVING_SOUTH, TERRACE],
    [LIVING_SOUTH, under(LIVING_SOUTH)],
    [ridge, under(ridge)],
    [ridge, flat],
    [NORTH, flat],
    [NORTH, 0],
  ];
  b.plate(
    [WEST, 0, NORTH],
    [0, 0, deep],
    [0, tall, 0],
    west.map(([z, y]) => [(z - NORTH) / deep, y / tall]),
    WHITE,
  );
  const [short, low] = [LIVING_SOUTH - UPPER_SOUTH, under(UPPER_SOUTH) - TERRACE];
  b.plate(
    [NOTCH, TERRACE, LIVING_SOUTH],
    [0, 0, -short],
    [0, low, 0],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, (under(LIVING_SOUTH) - TERRACE) / low],
    ],
    CREAM,
  );
  b.face([NOTCH, 5.5, INNER], [0, 0, UPPER_SOUTH - INNER], [0, flat - 5.5, 0], CREAM);
}
