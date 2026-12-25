// The net of the house. Whoever taps on the roof is a new device there: a ring runs out from the place, and when it has
// come to the router, its lamp blinks and it answers with a ring of its own. The word lies on the terrace and the garden:
// there a tap belongs to the day.
import { ROUTER } from '../story/router.ts';
import { len, mul, sub, type Vec } from '../world/math.ts';
import type { Dot, Flare, Frame } from '../world/render/frame.ts';
import { REACH, RINGS } from '../world/render/shaders/signal.ts';
import type { Aim } from './aim.ts';
import { twitch, type Found, type Say, type Trick } from './trick.ts';

/** Metres a second. The rings of the router creep along, this one is quick. */
const SPEED = 10;
/** A ring is seen only where the net is: the first wave has to be so many metres ahead, and the last one not yet on its way. */
const [AHEAD, LAST] = [12, 81];

/** Seconds in which the lamp of the router blinks twice, and how dark it becomes. */
const [BLINK, DIM] = [0.44, 0.96];

interface Ring {
  from: Vec;
  /** Metres. Below 0 it has not set off yet. */
  run: number;
}

export class Signal implements Trick {
  private rings: Ring[] = [];
  /** Seconds since the lamp began to blink. */
  private blinked = BLINK;
  private readonly say: Say;

  constructor(say: Say) {
    this.say = say;
  }

  find(aim: Aim, { wave }: Frame): Found | null {
    const at = wave && aim.onRoof();
    if (!at) return null;
    const reach = wave.now[3];
    const far = len(sub(at, ROUTER));
    if (reach < far + AHEAD || reach > LAST) return null;
    // It lies behind every thing that a finger could mean.
    return { away: aim.point.reach, depth: len(sub(at, aim.eye)), thing: this, tap: () => this.send(at, far) };
  }

  /** The router is busy with something. */
  hint() {
    this.blinked = 0;
    this.say('ring', 1, 0.4);
  }

  private send(from: Vec, far: number) {
    this.rings = [...this.rings, { from, run: 0 }, { from: ROUTER, run: -far }].slice(-RINGS);
    this.say('ring');
  }

  advance(seconds: number) {
    this.blinked += seconds;
    for (const ring of this.rings) {
      const isWaiting = ring.run < 0;
      ring.run += seconds * SPEED;
      if (!isWaiting || ring.run < 0) continue;
      this.blinked = 0;
      this.say('ring', 1, 0.7);
    }
    this.rings = this.rings.filter(({ run }) => run < REACH);
  }

  get isMoving() {
    return this.rings.length > 0 || this.blinked < BLINK;
  }

  dress(frame: Frame): Frame {
    const rings = this.rings.filter(({ run }) => run > 0).map(({ from, run }) => [...from, run]);
    const lamp = 1 - DIM * twitch(this.blinked % (BLINK / 2), BLINK / 2) * (this.blinked < BLINK ? 1 : 0);
    if (!frame.wave || (!rings.length && lamp === 1)) return frame;
    const dim = <T extends Dot | Flare>(light: T): T =>
      light.wired === 'router' ? { ...light, colour: mul(light.colour, lamp) } : light;
    return {
      ...frame,
      dots: frame.dots.map(dim),
      flares: frame.flares.map(dim),
      touched: { ...frame.touched, rings },
    };
  }
}
