// The net of the house. Whoever taps on it is a new device there: a ring runs out from the place, and when it has come
// to the router, the router answers with one of its own.
import { ROUTER } from '../story/router.ts';
import { len, sub, type Vec } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import { REACH, RINGS } from '../world/render/shaders/signal.ts';
import type { Aim } from './aim.ts';
import type { Found, Trick } from './trick.ts';

/** Metres a second. The rings of the router creep along, this one is quick. */
const SPEED = 10;
/** A ring is seen only where the net is: the first wave has to be so many metres ahead, and the last one not yet on its way. */
const [AHEAD, LAST] = [12, 81];

const GARDEN: Vec = [-10.5, 0, 12];

interface Ring {
  from: Vec;
  /** Metres. Below 0 it has not set off yet. */
  run: number;
}

export class Signal implements Trick {
  private rings: Ring[] = [];

  find(aim: Aim, { wave }: Frame): Found | null {
    const at = wave && aim.atHome();
    if (!at) return null;
    const reach = wave.now[3];
    const far = len(sub(at, ROUTER));
    if (reach < far + AHEAD || reach > LAST) return null;
    // It lies behind every thing that a finger could mean.
    return { away: aim.point.reach, depth: len(sub(at, aim.eye)), thing: this, tap: () => this.send(at, far) };
  }

  /** Somebody in the garden looks at a phone. */
  hint() {
    this.send(GARDEN, len(sub(GARDEN, ROUTER)));
  }

  private send(from: Vec, far: number) {
    this.rings = [...this.rings, { from, run: 0 }, { from: ROUTER, run: -far }].slice(-RINGS);
  }

  advance(seconds: number) {
    if (!this.isMoving) return;
    for (const ring of this.rings) ring.run += seconds * SPEED;
    this.rings = this.rings.filter(({ run }) => run < REACH);
  }

  get isMoving() {
    return this.rings.length > 0;
  }

  dress(frame: Frame): Frame {
    const rings = this.rings.filter(({ run }) => run > 0).map(({ from, run }) => [...from, run]);
    return frame.wave && rings.length ? { ...frame, touched: { ...frame.touched, rings } } : frame;
  }
}
