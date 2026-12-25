import { clayRoof, roofAt } from './clayRoof.ts';
import { RAIL, flatRoof } from './flatRoof.ts';
import { clad } from './masonry.ts';
import { CAP, FLOOR } from './materials.ts';
import { OPENINGS } from './openings.ts';
import { parapet } from './parapet.ts';
import { EAST, INNER, LIVING_SOUTH, NORTH, NOTCH, ROOF, SOUTH, TERRACE, UPPER_SOUTH, WEST } from './plan.ts';
import { rooms } from './rooms.ts';
import type { Scene } from './scene.ts';
import { room, wall } from './walls.ts';

/** All walls are of limestone, from the ground to the edge of the roof. */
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
  const base = { low: 0, high: TERRACE };
  wall(scene, {
    ...base,
    outside: clad('south'),
    axis: 'x',
    at: SOUTH,
    from: WEST,
    to: EAST,
    out: 1,
    open: OPENINGS.south,
  });
  wall(scene, {
    ...base,
    outside: clad('east'),
    axis: 'z',
    at: EAST,
    from: NORTH,
    to: SOUTH,
    out: 1,
    open: OPENINGS.east,
  });
  wall(scene, {
    ...base,
    outside: clad('north'),
    axis: 'x',
    at: NORTH,
    from: WEST,
    to: EAST,
    high: ROOF + RAIL,
    out: -1,
    inside: 0,
  });

  room(scene, [WEST + 0.22, 0.02, 6.4], [-0.1, 3, SOUTH - 0.22], '#8b7a66');
  room(scene, [0.1, 0.02, 0.4], [EAST - 0.22, 3, SOUTH - 0.22], '#94897a', 'x+');
}

function terraceFloor(scene: Scene) {
  const b = scene.solid;
  b.face([WEST, TERRACE, SOUTH], [EAST - WEST, 0, 0], [0, 0, UPPER_SOUTH - SOUTH], { ...FLOOR, density: 1.15 });
  // The edge of the slab shows as a thin band around the house.
  b.box(WEST - 0.1, 3.02, SOUTH, EAST + 0.1, TERRACE, SOUTH + 0.1, CAP, 'z-');
  b.box(EAST, 3.02, UPPER_SOUTH, EAST + 0.1, TERRACE, SOUTH, CAP, 'x-');
  b.box(WEST - 0.1, 3.02, LIVING_SOUTH, WEST, TERRACE, SOUTH, CAP, 'x+');
  const height = [TERRACE, TERRACE + 0.86];
  parapet(scene, [WEST, SOUTH - 0.18, EAST, SOUTH], height, clad('south'));
  parapet(scene, [EAST - 0.18, UPPER_SOUTH, EAST, SOUTH - 0.18], height, clad('east'), {
    below: 'z-',
    joined: 'z+',
  });
  parapet(scene, [WEST, LIVING_SOUTH, WEST + 0.18, SOUTH - 0.18], height, clad('west'), {
    below: 'z-',
    joined: 'z+',
  });
}

function livingRoom(scene: Scene) {
  wall(scene, {
    axis: 'x',
    at: LIVING_SOUTH,
    from: WEST,
    to: NOTCH,
    low: TERRACE,
    high: roofAt(LIVING_SOUTH) - 0.1,
    out: 1,
    outside: clad('living'),
    open: OPENINGS.living,
  });

  room(scene, [WEST + 0.22, 3.24, INNER + 0.22], [NOTCH - 0.22, 5.42, LIVING_SOUTH - 0.22], '#9b8568');
}

/** The walls of the upper floor go on as the parapet of its roof. */
function upperRooms(scene: Scene) {
  const upper = { low: TERRACE, high: ROOF + RAIL, inside: 6.2 };
  wall(scene, {
    ...upper,
    outside: clad('upper'),
    axis: 'x',
    at: UPPER_SOUTH,
    from: NOTCH,
    to: EAST,
    out: 1,
    open: OPENINGS.upper,
  });
  wall(scene, {
    ...upper,
    outside: clad('east'),
    axis: 'z',
    at: EAST,
    from: NORTH,
    to: UPPER_SOUTH,
    out: 1,
    open: OPENINGS.aboveEast,
  });

  room(scene, [NOTCH + 0.22, 3.24, -7.6], [EAST - 0.22, 6.2, UPPER_SOUTH - 0.22], '#8e8272', 'x+');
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
    clad('west'),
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
    clad('notch'),
  );
  b.face([NOTCH, 5.5, INNER], [0, 0, UPPER_SOUTH - INNER], [0, flat - 5.5, 0], clad('roof'));
}
