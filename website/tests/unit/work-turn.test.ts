// How long the light stays on a work, also when its film is slow or does not come at all.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Turn } from '../../src/scripts/work/turn.ts';

const STEP = 1 / 60;

/** A film that starts after so many seconds, or never, and then runs as every film does. */
class Reel {
  state: 'still' | 'loading' | 'moving' | 'over' | 'broken' = 'still';
  second = 0;
  starts = 0;
  private wait = 0;
  private readonly delay: number;
  readonly length: number;
  /** At this second the line breaks off, for so many seconds. */
  private readonly gap: { at: number; lasts: number };
  private lost = 0;

  constructor(length: number, delay = 0.2, gap = { at: Infinity, lasts: 0 }) {
    this.length = length;
    this.delay = delay;
    this.gap = gap;
  }

  play() {
    this.start(this.delay);
  }

  /** The second time everything is there already. */
  again() {
    this.start(0.05);
  }

  private start(wait: number) {
    this.state = 'loading';
    this.wait = wait;
    this.starts++;
  }

  pass(seconds: number) {
    const { at, lasts } = this.gap;
    if (this.state === 'loading' && (this.wait -= seconds) <= 0) this.state = 'moving';
    else if (this.state === 'moving' && this.second >= at && this.lost < lasts) this.lost += seconds;
    else if (this.state === 'moving' && (this.second += seconds) >= this.length) {
      this.second = 0;
      this.state = 'over';
    }
  }
}

/** Lets a turn run to its end. Returns its seconds, and every moment that it told. */
function run(turn: Turn, film?: Reel, longest = 60) {
  const told: number[] = [];
  film?.play();
  for (let passed = 0; passed < longest; passed += STEP) {
    film?.pass(STEP);
    if (turn.pass(STEP)) return { passed, told };
    told.push(turn.second);
  }
  throw new Error('it never ends');
}

const never = (told: number[]) => told.every((second, i) => !i || second >= told[i - 1] - 1e-9);

test('the light stays on a photo for some seconds', () => {
  const turn = new Turn();
  const { passed, told } = run(turn);
  assert.ok(Math.abs(passed - turn.length) < 0.1);
  assert.ok(never(told), 'the time never goes back');
  assert.equal(turn.rest, 0);
});

test('a film is seen to its end, and then its last picture rests', () => {
  const film = new Reel(8);
  const turn = new Turn(film);
  const { passed, told } = run(turn, film);
  assert.equal(film.starts, 1);
  assert.ok(passed > 9 && passed < 10, String(passed));
  assert.ok(never(told));
});

test('a short film comes twice', () => {
  const film = new Reel(3.3);
  const turn = new Turn(film);
  const { passed, told } = run(turn, film);
  assert.equal(film.starts, 2);
  assert.ok(passed > turn.length && passed < turn.length + 1, String(passed));
  assert.ok(never(told), 'the handle goes on evenly');
});

test('a film that comes late is waited for, and one that never comes counts as a photo', () => {
  const late = new Reel(6, 2);
  assert.ok(run(new Turn(late), late).passed > 9);
  const never_ = new Reel(6, Infinity);
  const { passed } = run(new Turn(never_), never_);
  assert.ok(passed > 9 && passed < 11, String(passed));
  const broken = new Reel(6);
  broken.play = () => (broken.state = 'broken');
  assert.ok(run(new Turn(broken), broken).passed < 8);
});

test('a film that breaks off in the middle does not keep the light for ever', () => {
  const lost = new Reel(8, 0.2, { at: 1.9, lasts: Infinity });
  const turn = new Turn(lost);
  const { passed, told } = run(turn, lost);
  assert.ok(passed < turn.length + 4, String(passed));
  assert.ok(never(told), 'the time never goes back');
  // One that goes on after a while is seen to its end.
  const slow = new Reel(8, 2.5, { at: 1.9, lasts: 2.5 });
  run(new Turn(slow), slow);
  assert.equal(slow.state, 'over');
});

test('a turn can begin again', () => {
  const film = new Reel(6);
  const turn = new Turn(film);
  run(turn, film);
  turn.begin();
  assert.equal(turn.second, 0);
  run(turn, film);
  assert.equal(film.starts, 2);
});
