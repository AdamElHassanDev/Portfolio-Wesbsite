// The apartment block whose windows write words: storeys, two stair towers and the roof, with the street around them.
// The rooms behind the windows only exist in the shader.
import { random, type Vec } from '../math.ts';
import { Shapes, type Shape } from './shapes.ts';
import { BALCONY, BAY, CELL, CONCRETE, FLATS, KIND, PLASTER, STEEL, TOWER, createStorey, dish } from './storey.ts';
import { createStreet, type Cards } from './street.ts';

const PANEL = '#141b2a';
const TANK = '#a9bac4';

export interface BlockShape {
  /** The walls of one storey with their windows, and what stands before and between them. */
  fronts: Shape;
  storey: Shape;
  /** Everything that exists only once. */
  rest: Shape;
  cards: Cards;
  size: [width: number, height: number];
}

/** `at` is the middle of the lowest floor, where the front wall stands. */
export function createBlock(columns: number, rows: number, at: Vec): BlockShape {
  const size: [number, number] = [columns * CELL[0], rows * CELL[1]];
  const rest = new Shapes();
  roof(rest, columns, size);
  for (const side of [-1, 1]) tower(rest, side, size);
  const cards = createStreet(rest, size, at);
  return { ...createStorey(columns, size[0]), rest: rest.finish(), cards, size };
}

/** How far the light of a window reaches in the air, in windows to each side. */
const REACH = [0.3, 0.2, 0.1, 0.05];

/** Puts the lamps (red) and the light they spread around them (green) into the picture for the shader. */
export function spread(light: Uint8Array, columns: number, rows: number, out: Uint8Array) {
  const half = new Float32Array(columns * rows);
  const weight = (i: number) => (light[i] / 255) ** 2;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++) {
      let sum = 0;
      for (let k = Math.max(-3, -x); k <= Math.min(3, columns - 1 - x); k++)
        sum += weight(y * columns + x + k) * REACH[Math.abs(k)];
      half[y * columns + x] = sum;
    }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++) {
      const i = y * columns + x;
      let sum = 0;
      for (let k = Math.max(-3, -y); k <= Math.min(3, rows - 1 - y); k++)
        sum += half[i + k * columns] * REACH[Math.abs(k)];
      out[i * 2] = light[i];
      out[i * 2 + 1] = Math.min(255, sum * 255);
    }
}

/** Stairs at both ends, a little higher than the roof. */
function tower(s: Shapes, side: number, [width, height]: [number, number]) {
  const near = (side * width) / 2 + side * 0.11;
  const far = near + side * TOWER;
  const [x0, x1] = [Math.min(near, far), Math.max(near, far)];
  const top = height + 4.2;
  const wall = { kind: KIND.plain, colour: BAY };
  s.quad([x0, -4.2, BALCONY + 0.2], [TOWER, 0, 0], [0, top + 4.2, 0], { kind: KIND.stairs, colour: BAY });
  s.box([x0, -4.2, -15], [x1, top, BALCONY + 0.2], wall, ['left', 'right']);
  s.box([x0 - 0.25, top - 0.3, -5], [x1 + 0.25, top + 0.25, BALCONY + 0.5], { kind: KIND.plain, colour: CONCRETE }, [
    'front',
    'left',
    'right',
    'bottom',
  ]);
}

function roof(s: Shapes, columns: number, [width, height]: [number, number]) {
  const r = random(23);
  const concrete = { kind: KIND.plain, colour: CONCRETE };
  const steel = { kind: KIND.plain, colour: STEEL };
  s.box([-width / 2, height - 0.24, 0], [width / 2, height + 0.95, BALCONY + 0.25], concrete, ['front', 'bottom']);

  const post = (x: number, z: number, y0: number, y1: number, thick = 0.09) =>
    s.box([x - thick / 2, y0, z - thick / 2], [x + thick / 2, y1, z + thick / 2], steel, ['front', 'left', 'right']);

  const tank = (x: number, y: number, z: number, tall: number) => {
    s.tube([x, y, z], [x, y + tall, z], 0.62, 10, { kind: KIND.plain, colour: TANK });
    s.tube([x, y + tall, z], [x, y + tall + 0.22, z], 0.3, 8, { kind: KIND.plain, colour: TANK });
  };

  /** Solar panels, raised on posts so that the roof below stays free. */
  const panels = (x: number, count: number) => {
    const [y, z, wide] = [height + 2.3, 0.6, count * 1.16];
    const slope: Vec = [0, 1.15, -4.2];
    s.quad([x, y, z], [wide, 0, 0], slope, { kind: KIND.plain, colour: PANEL });
    s.quad([x, y - 0.12, z + 0.02], [wide, 0, 0], [0, 0.13, 0], { kind: KIND.plain, colour: '#b9bcbd' });
    for (let i = 0; i <= count; i += 2) {
      post(x + i * 1.16, z - 0.2, height, y);
      post(x + i * 1.16, z - 3.8, height, y + 1.05);
    }
  };

  const heater = (x: number) => {
    const y = height + 1;
    s.quad([x, y, 0.7], [1.7, 0, 0], [0, 1.15, -1.1], { kind: KIND.plain, colour: '#1c2230' });
    s.tube([x - 0.15, y + 1.3, -0.55], [x + 1.85, y + 1.3, -0.55], 0.27, 8, { kind: KIND.plain, colour: '#d5d3cc' });
    for (const side of [0.1, 1.6]) post(x + side, -0.5, height, y + 1.2, 0.06);
  };

  const antenna = (x: number, z: number, tall: number) => {
    const foot = height + 1;
    post(x, z, foot, foot + tall, 0.07);
    for (let i = 0; i < 5; i++)
      s.box(
        [x - 0.75 + i * 0.09, foot + tall - 0.3 - i * 0.24, z],
        [x + 0.75 - i * 0.09, foot + tall - 0.24 - i * 0.24, z + 0.05],
        steel,
        ['front'],
      );
  };

  /** The end of the stairs, with the water tanks of the house on top. */
  const stairs = (x: number) => {
    const [half, top] = [2.9, height + 3.3];
    s.box([x - half, height, -6], [x + half, top, -0.4], { kind: KIND.plain, colour: PLASTER }, [
      'front',
      'left',
      'right',
    ]);
    s.box([x - half - 0.3, top, -6], [x + half + 0.3, top + 0.22, 0], concrete, ['front', 'left', 'right', 'bottom']);
    for (const dx of [-1.9, -0.4, 1.4]) if (r() < 0.8) tank(x + dx, top + 0.22, -1.6 - r(), r.between(1.3, 1.7));
    if (r() < 0.6) dish(s, [x + half - 0.4, top + 0.9, -0.3], 0.6, { kind: KIND.plain, colour: '#b5b1a8' });
  };

  const modules = columns / FLATS;
  for (let i = 0; i < modules; i++) {
    const x = i * FLATS * CELL[0] - width / 2;
    if (i % 2) stairs(x);
    if (i % 2 === 0) panels(x + 4.6 + r() * 2, i % 4 ? 8 : 10);
    else {
      heater(x + 5.5);
      heater(x + 8.2);
      if (r() < 0.7) heater(x + 14.5);
    }
    // Columns for a storey that has not been built yet.
    if (i % 3 === 1)
      for (const dx of [11, 15.8])
        s.box([x + dx, height, 0.3], [x + dx + 0.4, height + r.between(2, 2.9), 0.7], concrete);
    if (i % 2 === 0) antenna(x + r.between(1.5, 3.5), -0.5, r.between(3.6, 5.2));
  }
}
