// The things around the house that move when somebody touches them: chairs, pots, dishes and the ball.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL } from '../../src/tricks/ballShape.ts';
import { RADIUS } from '../../src/tricks/ball.ts';
import { THINGS, roomOf } from '../../src/tricks/things.ts';
import { add, dot, len, mul, sub, transform, type Matrix, type Vec } from '../../src/world/math.ts';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { MOST } from '../../src/world/render/shaders/moved.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { EAST, LIVING_SOUTH, NOTCH, ROOF, SOUTH, TERRACE, UPPER_SOUTH, WEST } from '../../src/world/scene/plan.ts';
import { CHAIRS, POTS } from '../../src/world/scene/terrace.ts';
import { nameOf } from './solar-screens.ts';
import { LAPTOP, PHONE, SCREENS, Visitor } from './touching.ts';

const isIn = (room: Matrix, p: Vec) =>
  transform(room, p)
    .slice(0, 3)
    .every((v) => Math.abs(v) <= 1);

test('every thing stands alone in its room, so that nothing is torn when it moves', () => {
  const scene = createScene();
  const { position, index } = scene.solid.pack(LIGHT_WIDTH).arrays();
  const corner = (i: number): Vec => [0, 1, 2].map((k) => position[index[i] * 3 + k]);
  // Only the poles of the dishes reach out of their rooms, and they turn around themselves.
  for (const thing of THINGS.filter(({ middle }) => middle[1] < ROOF)) {
    const room = roomOf(thing);
    let whole = 0;
    for (let i = 0; i < index.length; i += 3) {
      const inside = [0, 1, 2].filter((k) => isIn(room, corner(i + k))).length;
      assert.ok(inside === 0 || inside === 3, `a triangle is torn at ${corner(i)}`);
      if (inside) whole++;
    }
    assert.ok(whole > 100, `there is something at ${thing.middle}`);
    const cards = scene.cards.map(({ at, right, up }) =>
      [1, -1].flatMap((x) => [1, -1].map((y) => add(at, add(mul(right, x), mul(up, y))))),
    );
    const torn = cards.filter((corners) => ![0, 4].includes(corners.filter((p) => isIn(room, p)).length));
    assert.ok(torn.length < 2, `${torn.length} leaves are torn at ${thing.middle}`);
  }
});

test('things begin to move and come to rest without a jump', () => {
  for (const { way, half, middle } of THINGS) {
    const corners = [-1, 1].flatMap((x) => [-1, 1].map((y): Vec => [x * half[0], y * half[1], half[2]]));
    let before = corners;
    let seconds = 0;
    let farthest = 0;
    for (let at = way(0); at; at = way((seconds += 1 / 60))) {
      const now = corners.map((p) => transform(at!, p).slice(0, 3));
      const step = Math.max(...now.map((p, i) => len(sub(p, before[i]))));
      assert.ok(step < 0.07, `${step} m in one picture at ${middle}, after ${seconds} s`);
      farthest = Math.max(farthest, ...now.map((p, i) => len(sub(p, corners[i]))));
      before = now;
    }
    assert.ok(Math.max(...before.map((p, i) => len(sub(p, corners[i])))) < 0.004, 'it stands where it stood');
    assert.ok(farthest > 0.08, 'one can see it');
    assert.ok(seconds > 1.5 && seconds < 4);
  }
});

const moved = (frame: Frame) => frame.touched?.moved?.length ?? 0;

test('in the picture of Solar a finger moves a chair on every screen', () => {
  for (const place of SCREENS) {
    const visitor = new Visitor(place);
    const found = CHAIRS.some(({ at }) => {
      const thing = visitor.find(visitor.see('solar', 0.5), add(at, [0, 0.5, 0]));
      thing?.tap();
      return thing;
    });
    assert.ok(found, nameOf(place));
    assert.equal(moved(visitor.see('solar', 0.5)), 1);
    visitor.wait(4);
    assert.equal(moved(visitor.see('solar', 0.5)), 0);
    assert.equal(visitor.tricks.isMoving, false);
  }
});

test('the pots beside the door are not taken for a part of the house', () => {
  for (const [x, y, z] of [POTS[4], POTS[5]]) {
    const visitor = new Visitor(LAPTOP);
    visitor.tap(visitor.see('solar', 0.5), [x, y + 0.5, z], 'a pot');
    visitor.wait(0.2);
    assert.equal(moved(visitor.see('solar', 0.5)), 1);
  }
});

test('whoever clicks while a chair still answers the mouse does not make it jump', () => {
  const visitor = new Visitor(LAPTOP);
  const see = () => visitor.see('solar', 0.5);
  const placeOf = (frame: Frame) => frame.touched!.moved![0].place.slice(12, 15);
  const chair = () => visitor.find(see(), add(CHAIRS[0].at, [0, 0.5, 0]))!;
  chair().lean!();
  visitor.wait(0.3);
  const before = placeOf(see());
  chair().tap();
  assert.ok(len(sub(placeOf(see()), before)) < 1e-9);
  visitor.wait(0.6);
  assert.ok(len(sub(placeOf(see()), before)) > 0.2, 'and then it goes all the way');
});

test('from far away nobody sees what a chair does, so it does not answer', () => {
  const visitor = new Visitor(PHONE);
  assert.equal(visitor.find(visitor.see('networks', 0.1), CHAIRS[0].at), null);
});

test('whoever touches everything at once moves only as much as the shaders can', () => {
  const visitor = new Visitor(LAPTOP);
  for (const { middle } of THINGS) visitor.find(visitor.see('solar', 0.5), middle)?.tap();
  visitor.wait(0.2);
  assert.equal(moved(visitor.see('solar', 0.5)), MOST);
});

// --- The ball ---

const matrixOf = ({ bodies }: Frame) => bodies!.at(-1)!.joints[0];
const ballOf = (frame: Frame): Vec => matrixOf(frame).slice(12, 15);

test('the ball is there as soon as its shape is', () => {
  const visitor = new Visitor();
  assert.equal(visitor.see('solar', 0.5).bodies, undefined);
  visitor.tricks.bring(BALL);
  assert.equal(visitor.see('solar', 0.5).bodies!.length, 1);
  assert.equal(visitor.tricks.isMoving, false, 'it lies there and waits');
});

test('it rolls away from the finger, never leaves the terrace, and stops in the end', () => {
  for (const place of [PHONE, LAPTOP]) {
    const visitor = new Visitor(place);
    visitor.tricks.bring(BALL);
    for (let kick = 0; kick < 40; kick++) {
      const frame = visitor.see('solar', 0.5);
      const ball = ballOf(frame);
      const from: Vec = [Math.cos(kick * 2.4) * 0.12, 0, Math.sin(kick * 2.4) * 0.12];
      const found = visitor.find(frame, add(ball, from));
      // It can roll out of a narrow picture. Then somebody else has to bring it back.
      if (!found) break;
      found.tap();
      visitor.wait(0.1);
      const way = sub(ballOf(visitor.see('solar', 0.5)), ball);
      assert.ok(len(way) > 0.1, 'it sets off at once');
      let seconds = 0;
      for (; visitor.tricks.isMoving && seconds < 20; seconds += 0.1) {
        visitor.wait(0.1);
        const at = ballOf(visitor.see('solar', 0.5));
        const north = at[0] < NOTCH ? LIVING_SOUTH : UPPER_SOUTH;
        assert.ok(at[0] > WEST + 0.3 && at[0] < EAST - 0.3 && at[2] < SOUTH - 0.3 && at[2] > north + 0.1, `at ${at}`);
        assert.ok(at[1] >= TERRACE + RADIUS - 1e-9 && at[1] < TERRACE + 0.6);
      }
      assert.ok(seconds < 12, 'nobody waits longer for it');
    }
  }
});

test('for a hint the wind rolls the ball a little to the side, and not towards the word', () => {
  const visitor = new Visitor(PHONE);
  visitor.tricks.bring(BALL);
  const [x, y, z] = ballOf(visitor.see('solar', 0.42));
  visitor.tricks.hint('solar');
  visitor.wait(4);
  const at = ballOf(visitor.see('solar', 0.42));
  assert.ok(at[0] > x + 0.4 && at[0] < x + 1.2, `${at[0] - x} m`);
  assert.deepEqual(at.slice(1), [y, z]);
  assert.equal(visitor.tricks.isMoving, false);
});

test('when nobody sees the terrace, a child brings the ball back', () => {
  const visitor = new Visitor(LAPTOP);
  visitor.tricks.bring(BALL);
  const home = ballOf(visitor.see('solar', 0.5));
  visitor.find(visitor.see('solar', 0.5), home)!.tap();
  visitor.wait(9);
  assert.ok(len(sub(ballOf(visitor.see('solar', 0.5)), home)) > 1, 'not as long as somebody looks');
  visitor.see('software', 0.5);
  assert.deepEqual(ballOf(visitor.see('solar', 0.5)), home);
});

test('it stays a ball however long it rolls', () => {
  const visitor = new Visitor(LAPTOP);
  visitor.tricks.bring(BALL);
  for (let kick = 0; kick < 12; kick++) {
    const frame = visitor.see('solar', 0.5);
    visitor.find(frame, ballOf(frame))?.tap();
    visitor.wait(9);
  }
  const m = matrixOf(visitor.see('solar', 0.5));
  const axes = [0, 4, 8].map((i) => m.slice(i, i + 3));
  for (const axis of axes) assert.ok(Math.abs(len(axis) - RADIUS) < 1e-6);
  assert.ok(Math.abs(dot(axes[0], axes[1])) + Math.abs(dot(axes[1], axes[2])) < 1e-6);
});

test('its surface is closed and looks outwards', () => {
  const { position, normal, index } = BALL.make();
  for (let i = 0; i < position.length; i += 3) assert.ok(Math.abs(len([...position.slice(i, i + 3)]) - 1) < 1e-6);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [...position.slice(index[i + k] * 3, index[i + k] * 3 + 3)]);
    const [u, v] = [sub(b, a), sub(c, a)];
    const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    assert.ok(dot(out, a) >= -1e-9, 'seen from outside its corners run against the clock');
  }
  assert.ok(normal.length > 0);
});
