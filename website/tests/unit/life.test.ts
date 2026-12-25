// What lives around the house, tried on the scene itself, without a graphics card.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { split } from '../../src/scripts/stage/day.ts';
import { AT, windows } from '../../src/story/apartments.ts';
import { EVENING } from '../../src/story/evening.ts';
import { CHAPTERS } from '../../src/story/index.ts';
import { act, type Step } from '../../src/story/life/act.ts';
import { balconies } from '../../src/story/life/balconies.ts';
import { ROUND as DAY_OF_CAT, deeds } from '../../src/story/life/cat.ts';
import { FIRST, LONG, STEPS, ROUND as DAY_OF_DOG } from '../../src/story/life/dog.ts';
import { flock } from '../../src/story/life/flock.ts';
import { PATHS, ROUND as DAY_OF_HENS } from '../../src/story/life/hens.ts';
import { settle } from '../../src/story/life/index.ts';
import { laundry } from '../../src/story/life/laundry.ts';
import { since, type Now } from '../../src/story/life/now.ts';
import { createTraffic } from '../../src/story/life/traffic.ts';
import { PACE, momentAfter } from '../../src/story/pace.ts';
import type { Place } from '../../src/story/place.ts';
import { PLATES } from '../../src/world/lettering/sign.ts';
import { CAT, DOG, LEAP, STAND, TROT } from '../../src/world/life/beast.ts';
import { walking } from '../../src/world/life/person.ts';
import { standing } from '../../src/world/life/stand.ts';
import { transform, type Matrix, type Vec } from '../../src/world/math.ts';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import type { Body, Rank } from '../../src/world/render/bodies.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { viewOf, type Renderer } from '../../src/world/render/renderer.ts';
import { JOINTS } from '../../src/world/render/shaders/bodies.ts';
import { BALCONY, CELL, FLATS } from '../../src/world/render/storey.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { EAST, PLOT } from '../../src/world/scene/plan.ts';
import { roadside } from '../../src/world/scene/terrain.ts';
import { STAGES } from './opening-screens.ts';
import { CLOCK, PLACES, nameOf } from './solar-screens.ts';

const scene = createScene();
const solid = scene.solid.pack(LIGHT_WIDTH).arrays();
const { car, cards } = scene;
const NAMES = Object.keys(PACE) as (keyof typeof PACE)[];
/** The triangles that come close to a way, so that nobody looks through all of them at every step. */
function near(steps: Step[]) {
  const [low, high] = [Math.min, Math.max].map((end) =>
    [0, 1, 2].map((k) => end(...steps.map(({ place }) => place[k])) + (end === Math.min ? -0.7 : 0.7)),
  );
  const index: number[] = [];
  for (let i = 0; i < solid.index.length; i += 3) {
    const corners = solid.index.subarray(i, i + 3);
    const isNear = [0, 1, 2].every((k) => {
      const at = [...corners].map((corner) => solid.position[corner * 3 + k]);
      return Math.min(...at) < high[k] && Math.max(...at) > low[k];
    });
    if (isNear) index.push(...corners);
  }
  return { position: solid.position, index: new Uint32Array(index) };
}
const seconds = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/** What a first visitor sees after so many seconds, with everything that lives there. */
const world = (rank: Rank) =>
  ({ parts: { solid, car }, rank, bodies: { prepare: () => Promise.resolve() } }) as unknown as Renderer;
const everybody = await settle(world(3), () => -Infinity);
function visit(second: number, place: Place, lively = 1, inhabit = everybody): Frame {
  const { chapter, t } = split(momentAfter(second - EVENING.end + 1), NAMES.length);
  const [name, at] = NAMES[chapter] === 'contact' ? (['software', 1 + t] as const) : ([NAMES[chapter], t] as const);
  const clock = { ...CLOCK, time: second, intro: second, lively };
  return inhabit(CHAPTERS[name as keyof typeof CHAPTERS](at, place, clock), name as Now['chapter'], at, place, clock);
}
const [LAPTOP] = PLACES;
const numbers = ({ bodies = [], glints = [], beams = [] }: Frame) => [
  ...bodies.flatMap(({ joints, lamps = [], seen = 1 }) => [...joints.flat(), ...lamps, seen]),
  ...glints.flatMap(({ at, reach, colour }) => [...at, reach, ...colour]),
  ...beams.flatMap(({ at, aim, power }) => [...at, ...aim, power]),
];

test('the same second shows the same picture, whichever way the day was wound', () => {
  const some = seconds(0, 90, 9);
  const forward = some.map((second) => numbers(visit(second, LAPTOP)));
  const back = [...some].reverse().map((second) => numbers(visit(second, LAPTOP)));
  assert.deepEqual(back.reverse(), forward);
});

test('everything that lives fits into the table of the graphics card, and there are no bad numbers', () => {
  for (const place of PLACES.filter((_, i) => i % 4 === 0))
    for (const second of seconds(0, 100, 2.3)) {
      const frame = visit(second, place);
      const { bodies = [], beams = [] } = frame;
      const name = `${nameOf(place)} after ${second} s`;
      assert.ok(numbers(frame).every(Number.isFinite), `${name}: a bad number`);
      assert.ok(bodies.length <= 64 && beams.length <= 2, `${name}: ${bodies.length} bodies, ${beams.length} beams`);
      assert.ok(
        bodies.every(({ joints }) => joints.length <= JOINTS),
        `${name}: too many joints`,
      );
    }
});

test('something lives in every chapter, and in the first seconds of the opening', () => {
  for (const second of [1, 6, 20, 34, 48, 62, 80])
    for (const place of [LAPTOP, PLACES[15]]) {
      const view = viewOf(visit(second, place), place.width / place.height);
      const seen = (visit(second, place).bodies ?? []).filter(({ joints: [m] }) => {
        const [x, y, , w] = transform(view, m.slice(12, 15));
        return w > 0 && Math.abs(x) < 1 && Math.abs(y) < 1;
      });
      assert.ok(seen.length, `${nameOf(place)}: nobody is there after ${second} s`);
    }
});

test('weaker graphics cards have less to draw, and the weakest still see people and cars', async () => {
  const few = await settle(world(1), () => -Infinity);
  const near = await settle(world(2), () => -Infinity);
  const ranks = (inhabit: typeof few) =>
    new Set(
      seconds(0, 90, 3).flatMap((second) =>
        (visit(second, LAPTOP, 1, inhabit).bodies ?? []).map(({ model: { rank = 1 } }) => rank),
      ),
    );
  assert.deepEqual([few, near, everybody].map(ranks), [new Set([1]), new Set([2, 1]), new Set([2, 1, 3])]);
});

/** Those who go around on their own feet: their way, how long a round of it is, and half of their length and width. */
const WALKERS: { name: string; steps: Step[]; round: number; end: number; half: [number, number]; high: number }[] = [
  { name: 'the cat', steps: deeds(solid), round: DAY_OF_CAT, end: DAY_OF_CAT, half: [0.16, 0.04], high: 0.33 },
  { name: 'the dog', steps: STEPS, round: DAY_OF_DOG, end: LONG, half: [0.25, 0.08], high: 0.7 },
  ...PATHS.map((steps, i) => ({
    name: `hen ${i}`,
    steps,
    round: DAY_OF_HENS,
    end: DAY_OF_HENS,
    half: [0.12, 0.08] as [number, number],
    high: 0.45,
  })),
];

for (const { name, steps, round, end, half, high } of WALKERS) {
  const going = act(steps, round);
  const ground = near(steps);

  test(`${name} stands on the ground everywhere on its way, and never inside of anything`, () => {
    for (const now of seconds(0, end, 0.1)) {
      const { place, angle, step } = going(now);
      if ((step as { stance?: unknown }).stance === LEAP) continue;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      for (const [ahead, side] of [[0, 0], half, [half[0], -half[1]], [-half[0], half[1]], [-half[0], -half[1]]]) {
        const [x, z] = [place[0] + ahead * c + side * s, place[2] - ahead * s + side * c];
        const below = standing(ground, x, z, place[1] + high);
        // Its middle stands on something, and nose and tail may reach over an edge, but not into a wall.
        const isOn = ahead || side ? below - place[1] < 0.09 : Math.abs(below - place[1]) < 0.09;
        assert.ok(isOn, `${below - place[1]} m at ${[x, z]} after ${now} s`);
      }
    }
  });

  test(`${name} goes without a jump, also from the end of a round to the next one`, () => {
    for (const now of seconds(0, end === round ? round * 2 : end, 0.05).slice(1)) {
      const [a, b] = [now - 0.05, now].map((time) => going(time % round));
      const way = Math.hypot(...b.place.map((x, k) => x - a.place[k]));
      const turned = Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle));
      assert.ok(way < 0.05 * 6, `${way / 0.05} m/s after ${now} s`);
      assert.ok(Math.abs(turned) < 0.56, `it turns by ${turned} after ${now} s`);
    }
  });
}

test('the dog keeps to the edge of the road', () => {
  const going = act(STEPS, DAY_OF_DOG);
  for (const now of seconds(0, LONG, 0.1)) {
    const [x, , z] = going(now).place;
    // Around the corner it takes the short way over the grass.
    assert.ok(roadside(x, z) > -0.9 && roadside(x, z) < 0.8, `${roadside(x, z)} m after ${now} s`);
  }
});

test('no car touches another one, or the dog', () => {
  const { traffic, all } = createTraffic(car);
  const going = act(STEPS, DAY_OF_DOG);
  const [LENGTH, WIDTH] = [2.2, 0.82];
  const inside = (m: Matrix, [x, , z]: Vec) => {
    const [dx, dz] = [x - m[12], z - m[14]];
    return Math.abs(dx * m[0] + dz * m[2]) < LENGTH && Math.abs(dx * m[8] + dz * m[10]) < WIDTH;
  };
  const frame = visit(80, LAPTOP);
  for (const time of seconds(0, 600, 0.1)) {
    const cars = traffic({ frame, place: LAPTOP, time } as Now)
      .bodies.filter(({ model }) => all.some(({ body }) => body === model))
      .map(({ joints: [m] }) => m);
    const now = since(time, FIRST, DAY_OF_DOG);
    const { place, angle } = going(now);
    const dog = [-0.35, 0, 0.45].map((x) => [place[0] + x * Math.cos(angle), 0, place[2] - x * Math.sin(angle)]);
    cars.forEach((m, i) => {
      if (now < LONG) assert.ok(!dog.some((p) => inside(m, p)), `a car hits the dog after ${time} s`);
      const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => transform(m, [x * LENGTH, 0, z * WIDTH]).slice(0, 3)));
      for (const other of cars.slice(i + 1))
        assert.ok(!corners.some((p) => inside(other, p)), `two cars touch after ${time} s`);
    });
  }
});

test('the pigeons fly over every screen, and never in front of the name', () => {
  const wrong: string[] = [];
  for (const place of STAGES) {
    let most = 0;
    for (const time of seconds(0, 9, 0.25)) {
      const frame = CHAPTERS.open(0, place, { ...CLOCK, time, intro: time });
      const view = viewOf(frame, place.width / place.height);
      const on = (point: Vec) => {
        const [x, y] = transform(view, point);
        return [((x + 1) / 2) * place.width, ((1 - y) / 2) * place.height];
      };
      const { width, height, low } = PLATES[place.language === 'ar' ? 'arabic' : 'latin'];
      const corners = [0, width].flatMap((x) =>
        [low, height].map((y) => on(transform(frame.sign!.matrix, [x, y, 1.4]).slice(0, 3))),
      );
      const [left, right] = [Math.min, Math.max].map((end) => end(...corners.map(([x]) => x)));
      const [top, bottom] = [Math.min, Math.max].map((end) => end(...corners.map(([, y]) => y)));
      const birds = flock({ chapter: 'open', t: 0, frame, place, time, lively: 1 }).bodies.map(({ joints: [m] }) =>
        on(m.slice(12, 15)),
      );
      const hidden = birds.filter(([x, y]) => x > left && x < right && y > top && y < bottom).length;
      if (hidden) wrong.push(`${place.name}: ${hidden} birds after ${time} s`);
      most = Math.max(most, birds.filter(([x, y]) => x > 0 && x < place.width && y > 0 && y < place.height).length);
    }
    if (most < 16) wrong.push(`${place.name}: only ${most} birds can be seen`);
  }
  assert.deepEqual(wrong, []);
});

test('everybody in the block stays on their own balcony', () => {
  for (const place of [LAPTOP, PLACES[15]]) {
    const [columns, rows] = windows(place);
    const frame = { block: { light: new Uint8Array(columns * rows).fill(255) } } as unknown as Frame;
    for (const time of seconds(0, 60, 0.7)) {
      const { bodies } = balconies({ frame, place, time, lively: 1 } as Now);
      assert.ok(bodies.length > 10);
      for (const {
        joints: [m],
      } of bodies) {
        const [x, y, z] = [0, 1, 2].map((k) => m[12 + k] - AT[k]);
        const column = (x / CELL[0] + columns / 2) % FLATS;
        const own = Math.min(column, FLATS - column) * CELL[0];
        assert.ok(own > 0.25 && own < 3 * CELL[0] - 0.25, `${own} m from the end of the balcony`);
        assert.ok(z > 0.2 && z < BALCONY - 0.2, `${z} m in front of the wall`);
        assert.ok(y / CELL[1] - Math.floor(y / CELL[1] + 0.2) < 0.2, `${y} m high`);
      }
    }
  }
});

test('the washing hangs free between the wall, the fence and the trees', () => {
  for (const time of seconds(0, 120, 1.3)) {
    const [{ model, joints }] = laundry({ frame: visit(20, LAPTOP), time } as Now).bodies as [Body];
    const { position, normal } = model.make();
    for (let i = 0; i < position.length / 3; i++) {
      const joint = normal[i * 4 + 3] >> 3;
      if (!joint) continue;
      const [x, y, z] = transform(joints[joint], [...position.subarray(i * 3, i * 3 + 3)]);
      assert.ok(x > EAST + 0.2 && x < PLOT.x1 - 0.4 && y > 0.5, `a cloth at ${[x, y, z]} after ${time} s`);
      assert.ok(Math.abs(z - 5.2) < 1.2, `a cloth at ${[x, y, z]} after ${time} s`);
    }
  }
  for (const {
    at: [x, y, z],
  } of cards)
    assert.ok(!(x > EAST + 0.3 && x < 12.4 && y > 0.8 && y < 2.4 && z > 4.6 && z < 5.8), `a leaf at ${[x, y, z]}`);
});

test('whoever comes to rest puts all feet on the ground', () => {
  // Text does not know of a zero below zero.
  const same = (a: unknown, b: unknown) => assert.equal(JSON.stringify(a), JSON.stringify(b));
  same(CAT.walk(STAND, 1.234, 0), STAND);
  same(DOG.walk(STAND, 1.234, 0, TROT), STAND);
  same(walking(0.3, 0), walking(0.8, 0));
});
