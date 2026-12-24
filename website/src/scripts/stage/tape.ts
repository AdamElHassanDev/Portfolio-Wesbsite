// The day as a tape: it plays, it runs ahead or back while somebody holds it, it takes every push of a wheel along, it
// rests, and it winds to a moment. There is no page and no clock in here: time comes in steps, and the answer is a
// moment of the day. Whatever happens only changes the speed, so one movement always flows into the next.
import { LENGTH, momentAfter, secondOf } from '../../story/pace.ts';
import { clamp } from '../../world/math.ts';

/** Speed while somebody holds a side of the picture, in seconds of the day for every second. */
export const RUN = 3;
/** The swing of a hand is never quicker than this. */
const FASTEST = 5;
/** So long a picture stands still that somebody has asked for. */
export const REST = 6;
/** And so long after somebody has turned the day back: they want to see something once more. */
const AGAIN = 2.5;
/** How eagerly the tape follows a wish: 4 takes about a second and a half, 12 less than half a second. */
const [GENTLE, QUICK, AT_ONCE] = [4, 8, 12];
/** Seconds in which most of the push of a wheel runs off. */
const SWING = 0.25;
/** A cut leaves out everything until so many seconds before the moment. The rest is a soft landing. */
const APPROACH = 2.2;
/** Closer than this, two speeds are the same. */
const SAME = 0.004;
/** Shorter steps than any screen has, so that a slow device takes the same way as a quick one. */
const STEP = 1 / 240;

/** How the tape winds: its greatest speed, how eagerly it gets there, and how early it slows down before the goal. */
interface Way {
  fastest: number;
  eager: number;
  landing: number;
}
const FLIGHT: Way = { fastest: 10, eager: 9, landing: 1.4 };
/** Under a finger that pulls the line it has to come along at once. */
const PULL: Way = { fastest: 30, eager: 36, landing: 6 };

interface Goal {
  second: number;
  way: Way;
  /** Seconds it rests there. */
  rests: number;
}

export class Tape {
  /** The day has passed so many seconds. */
  private second = 0;
  /** Its own speed, and how quickly that changes. It follows a wish as softly as a heavy wheel. */
  private own = 0;
  private change = 0;
  /** What a wheel has given it on top of that. */
  private swing = 0;
  /** Seconds it still rests. */
  rests = 0;
  private goal: Goal | null = null;

  /** Seconds of the day for every second, at this instant. */
  get speed() {
    return this.own + this.swing;
  }

  get moment() {
    return momentAfter(this.second);
  }

  get isWinding() {
    return !!this.goal;
  }

  get isOver() {
    return this.second >= LENGTH && !this.goal;
  }

  /** Somebody lets go of the day at a moment, with a speed. Backwards is below 0. */
  letGo(moment: number, speed = 0) {
    this.set(secondOf(moment), clamp(speed, -FASTEST, FASTEST), speed < 0 ? AGAIN : 0);
  }

  /** Stands still at a moment and then goes on. */
  rest(moment: number, seconds = REST) {
    this.set(secondOf(moment), 0, seconds);
  }

  /** Something has moved the day a little. It goes on from there as if nothing had happened. */
  shift(moment: number) {
    this.second = secondOf(moment);
  }

  /** A turn of the wheel: so many seconds of the day on top of what the tape does by itself. */
  push(seconds: number) {
    this.release();
    // Whoever turns round is not carried on in the old direction.
    if (seconds * this.speed < 0) this.own = this.change = this.swing = 0;
    this.swing += seconds / SWING;
    this.rests = seconds < 0 ? AGAIN : 0;
  }

  /** Winds to a moment and rests there. */
  windTo(moment: number) {
    this.aim({ second: secondOf(moment), way: FLIGHT, rests: REST });
  }

  /** Leaves out everything on the way, and lands softly. The day comes from before, as it does when it plays. */
  cutTo(moment: number) {
    const second = secondOf(moment);
    const from = second > APPROACH ? second - APPROACH : second + APPROACH;
    this.set(from, (second - from) * FLIGHT.landing, 0);
    this.windTo(moment);
  }

  /** Comes along with somebody who pulls the line, and rests there for so many seconds. */
  pullTo(second: number, rests: number) {
    this.aim({ second, way: PULL, rests });
  }

  /** Stays where it is on its way, but keeps its speed. */
  release() {
    this.goal = null;
  }

  /** After an interruption it starts as softly as at the beginning. */
  soften() {
    if (!this.goal) this.own = this.change = this.swing = 0;
  }

  /** Goes on for some seconds. `wish` is the speed it should have: 1 plays, 0 stands still. It always winds to the end. */
  step(seconds: number, wish = 1) {
    for (let left = seconds; left > 1e-9; left -= STEP) this.move(Math.min(left, STEP), wish);
  }

  private aim(goal: Goal) {
    // What a wheel has given belongs to the tape from now on.
    this.own = this.speed;
    this.swing = this.rests = 0;
    this.goal = goal;
  }

  private move(seconds: number, wish: number) {
    const { goal, second } = this;
    if (goal) {
      const left = goal.second - second;
      if (Math.abs(left) < (goal.rests ? 0.02 : 0.4) && Math.abs(this.own) < 0.4) return this.arrive(goal);
      const { fastest, eager, landing } = goal.way;
      return this.pass(this.follow(clamp(left * landing, -fastest, fastest), eager, seconds));
    }
    // Whoever holds the day does not wait.
    this.rests = wish === 0 || wish === 1 ? Math.max(0, this.rests - seconds) : 0;
    const aim = wish === 1 && this.rests ? 0 : wish;
    const isRace = Math.max(Math.abs(this.own), Math.abs(aim)) > 1 + SAME || this.own < 0 || aim < 0;
    const eager = aim === 0 && this.own > 0 ? AT_ONCE : isRace ? QUICK : GENTLE;
    let way = this.follow(aim, eager, seconds);
    const left = Math.exp(-seconds / SWING);
    way += this.swing * SWING * (1 - left);
    this.swing = Math.abs(this.swing * left) < SAME ? 0 : this.swing * left;
    this.pass(way);
  }

  /** Brings its own speed closer to a wish, like a weight on a spring that never swings over. Returns the way it goes. */
  private follow(aim: number, eager: number, seconds: number) {
    const before = this.own;
    const [away, turn] = [before - aim, this.change + eager * (before - aim)];
    const fade = Math.exp(-eager * seconds);
    this.own = aim + (away + turn * seconds) * fade;
    this.change = (this.change - eager * turn * seconds) * fade;
    const hasTurned = aim === 0 && before * this.own < 0;
    if (hasTurned || (Math.abs(this.own - aim) < SAME && Math.abs(this.change) < SAME * 10))
      [this.own, this.change] = [aim, 0];
    return aim * seconds + (away * (1 - fade)) / eager + (turn * (1 - fade * (1 + eager * seconds))) / (eager * eager);
  }

  private pass(way: number) {
    const second = this.second + way;
    this.second = clamp(second, 0, LENGTH);
    // There is nothing before the beginning and after the end.
    if (this.second !== second) this.own = this.change = this.swing = 0;
  }

  private arrive({ second, rests }: Goal) {
    // After a rest the place has to be exact. Without one the day goes on without stopping.
    if (rests) this.set(second, 0, rests);
    else this.goal = null;
  }

  private set(second: number, speed: number, rests: number) {
    this.second = second;
    [this.own, this.change, this.swing, this.rests] = [speed, 0, 0, rests];
    this.goal = null;
  }
}

/** Seconds of a movement that count for its speed. One step of a key is short, but it is not a race. */
const WINDOW = 0.35;
/** The same for the end of a swing, which has to be seen at once. */
const LATEST = 0.1;
/** No swing, only the direction of it. */
const HARDLY = 1e-3;
/** A hand has let go when the page has stood still for so long, in seconds. */
const QUIET = 0.15;
/** Slower than this, the swing of a phone is not quicker than the day itself. */
const CALM = 1.2;

/** Measures how fast a hand turns the tape. */
export class Hand {
  private turns: { time: number; second: number }[] = [];

  /** The hand touches the tape at a moment. `time` is in seconds. */
  take(time: number, moment: number) {
    this.turns = [{ time, second: secondOf(moment) }];
  }

  turn(time: number, moment: number) {
    this.turns.push({ time, second: secondOf(moment) });
    // One turn from before the window stays: the movement came from there.
    while (this.turns.length > 2 && this.turns[1].time <= time - WINDOW) this.turns.shift();
  }

  /** Seconds of the day for every second. A hand that rests before it lets go gives no swing. */
  speed(time: number) {
    const [first, last] = [this.turns[0], this.turns[this.turns.length - 1]];
    if (!first) return 0;
    const way = last.second - first.second;
    if (time - last.time > WINDOW) return Math.sign(way) * HARDLY;
    return way / Math.max(WINDOW, last.time - first.time);
  }

  /**
   * The page has come to rest. The swing that a finger has given it (`isSwing`) counts as over a little earlier: when
   * it is only as quick as the day, the day takes it over, and nothing ever stands still in between.
   */
  isOver(time: number, isSwing: boolean) {
    const last = this.turns[this.turns.length - 1];
    if (!last || time - last.time >= QUIET) return true;
    if (!isSwing || this.turns.length < 3) return false;
    const from = this.turns.findLast((turn) => turn.time <= last.time - LATEST) ?? this.turns[0];
    const speed = (last.second - from.second) / Math.max(1e-3, last.time - from.time);
    return speed > 0 && speed < CALM;
  }
}
