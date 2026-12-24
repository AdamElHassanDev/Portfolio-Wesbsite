// The screen stays on while the day plays, and not a moment longer, however slowly the browser answers.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { setImmediate as heard } from 'node:timers/promises';
import { Awake } from '../../src/scripts/stage/awake.ts';

/** The locks that keep the screen on. */
const held = new Set<object>();
/** What the browser has not answered yet. */
let asked: (() => void)[] = [];

const request = () =>
  new Promise((done) =>
    asked.push(() => {
      const lock = {
        get released() {
          return !held.has(lock);
        },
        release: () => Promise.resolve(held.delete(lock)),
      };
      held.add(lock);
      done(lock);
    }),
  );

async function answer() {
  for (const give of asked.splice(0)) give();
  await heard();
}

const page = new EventTarget();
const touch = () => page.dispatchEvent(new Event('pointerup'));
Object.defineProperty(globalThis, 'window', { value: page });
Object.defineProperty(globalThis, 'navigator', { value: { wakeLock: { request } } });

let life: AbortController;
let awake: Awake;
beforeEach(() => {
  held.clear();
  asked = [];
  life = new AbortController();
  awake = new Awake(life.signal);
});
afterEach(() => life.abort());

test('one lock holds the screen as long as it is wanted', async () => {
  awake.want(true);
  await answer();
  assert.equal(held.size, 1);
  touch();
  await answer();
  assert.equal(held.size, 1);
  awake.want(false);
  assert.equal(held.size, 0);
});

test('touches before the answer bring no lock that nobody gives back', async () => {
  awake.want(true);
  for (let i = 0; i < 4; i++) touch();
  await answer();
  assert.equal(held.size, 1);
  awake.want(false);
  assert.equal(held.size, 0);
});

test('a lock that comes too late is given back', async () => {
  awake.want(true);
  awake.want(false);
  await answer();
  assert.equal(held.size, 0);
  awake.want(true);
  await answer();
  assert.equal(held.size, 1, 'and the next one counts again');
});

test('a lock is kept that is wanted again when it comes', async () => {
  awake.want(true);
  awake.want(false);
  awake.want(true);
  await answer();
  assert.equal(held.size, 1);
});

test('after the phone has taken the lock away, the next touch asks again', async () => {
  awake.want(true);
  await answer();
  held.clear();
  touch();
  await answer();
  assert.equal(held.size, 1);
});

test('nothing holds the screen after the end of the scene', async () => {
  awake.want(true);
  await answer();
  life.abort();
  touch();
  await answer();
  assert.equal(held.size, 0);
});
