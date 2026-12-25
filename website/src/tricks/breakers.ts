// The breakers in the box on the west wall. A tap flips a lever, and what hangs on it goes dead until somebody flips it
// again. When nobody does, somebody in the house comes and switches everything on.
import { start } from '../story/evening.ts';
import { unlit } from '../story/lamps.ts';
import { clamp, lerp, mix, mul, type Vec } from '../world/math.ts';
import type { Frame, Wired } from '../world/render/frame.ts';
import { GROUP } from '../world/scene/scene.ts';
import { BOARD, WEST } from '../world/scene/plan.ts';
import { BREAKERS } from '../world/scene/switchboard.ts';
import type { Aim, Box } from './aim.ts';
import { twitch, type Found, type Say, type Trick } from './trick.ts';

/** The first breaker feeds all others. The others from the left, and the small one: the word, the rooms, and everything outside. */
const [MAIN, WORD, ROOMS, OUTSIDE] = [0, 1, 2, 3];

/** What goes out and on by itself: the breaker it hangs on, and how many seconds after the current it starts. */
const CONSUMERS = {
  board: { breaker: MAIN, starts: 0.3 },
  word: { breaker: WORD, starts: 0.05 },
  living: { breaker: ROOMS, starts: 0.12 },
  upstairs: { breaker: ROOMS, starts: 0.34 },
  ground: { breaker: ROOMS, starts: 0.56 },
  garden: { breaker: OUTSIDE, starts: 0.78 },
};
type Consumer = keyof typeof CONSUMERS;

/** The lamps in the order in which a picture counts them. */
const LAMPS: Consumer[] = [];
for (const name of ['living', 'upstairs', 'ground', 'garden'] as const) LAMPS[GROUP[name]] = name;

/** After so many seconds in the dark somebody has found the box. */
const PATIENCE = 9;
/** Seconds after which everything that has been switched stands or burns as it should, and what was always so starts with them. */
const SETTLED = 3;
/** Seconds in which the current runs once more through the whole word. Its lamps wait for it. */
const RUN = 0.9;
/** A lever is down after so many seconds, and trembles for a moment. */
const SNAP = 0.07;
/** Seconds in which a lever that is only touched gives way a little, and how far. */
const [NUDGE, GIVE] = [0.3, 0.3];

const FRONT: Box = [
  [WEST - BOARD.depth, BOARD.y, BOARD.z - BOARD.width / 2],
  [WEST, BOARD.y + BOARD.height, BOARD.z + BOARD.width / 2],
];

/** Breakers that stand closer than this part of the reach of a finger cannot be told apart by it. */
const APART = 0.8;

/** A spring throws the lever over, and it bounces a little at its end. */
const snap = (seconds: number) =>
  seconds < SNAP
    ? (seconds / SNAP) ** 2
    : 1 - 0.09 * Math.exp((SNAP - seconds) * 28) * Math.abs(Math.sin((seconds - SNAP) * 48));

/** A lamp without current is dark after a tenth of a second. */
const fading = (seconds: number) => clamp(1 - seconds / 0.1);

export class Breakers implements Trick {
  /** For each lever whether it is up, and how many seconds ago it was flipped. */
  private readonly levers = BREAKERS.map(() => ({ isOn: true, since: SETTLED, nudged: SETTLED }));
  private readonly live = Object.fromEntries(
    Object.keys(CONSUMERS).map((name) => [name, { isOn: true, since: SETTLED }]),
  ) as Record<Consumer, { isOn: boolean; since: number }>;
  private dark = 0;
  private readonly say: Say;

  constructor(say: Say) {
    this.say = say;
  }

  find(aim: Aim): Found | null {
    // From behind the wall nobody sees the box.
    if (aim.eye[0] > WEST - BOARD.depth) return null;
    const at: Vec = [WEST, BOARD.y, BOARD.z];
    const depth = Math.hypot(...at.map((x, k) => x - aim.eye[k]));
    const [first, second] = BREAKERS.map(({ room }) => aim.place(room[0]));
    // From far away a finger covers several breakers, and the whole box is one switch.
    const isFar = !first || !second || Math.abs(first.x - second.x) < aim.point.reach * APART;
    const away = isFar ? [aim.to(FRONT)] : BREAKERS.map(({ room }) => aim.to(room));
    const nearest = Math.min(...away);
    if (nearest === Infinity) return null;
    const i = isFar ? MAIN : away.indexOf(nearest);
    return { away: nearest, depth, thing: this.levers[i], tap: () => this.flip(i), lean: () => this.nudge(i) };
  }

  private nudge(i: number, before = 0) {
    this.say('lever', 0, 0.25);
    this.levers[i].nudged = -before;
  }

  /** The main lever gives way twice, as if somebody tried it. */
  hint() {
    this.nudge(MAIN, 0.45);
  }

  private flip(i: number) {
    const lever = this.levers[i];
    this.set(i, !lever.isOn);
    this.say('lever', lever.isOn ? 1 : 0);
    // With the main breaker everything comes back. Nobody has to look for the others too.
    if (i === MAIN && lever.isOn) this.levers.forEach((_, k) => this.set(k, true));
    this.dark = 0;
    for (const [name, { breaker }] of Object.entries(CONSUMERS)) {
      const state = this.live[name as Consumer];
      const isOn = this.levers[MAIN].isOn && this.levers[breaker].isOn;
      if (state.isOn === isOn) continue;
      state.isOn = isOn;
      state.since = 0;
    }
  }

  private set(i: number, isOn: boolean) {
    const lever = this.levers[i];
    if (lever.isOn === isOn) return;
    Object.assign(lever, { isOn, since: 0, nudged: SETTLED });
  }

  advance(seconds: number) {
    for (const state of [...this.levers, ...Object.values(this.live)]) state.since += seconds;
    for (const lever of this.levers) lever.nudged += seconds;
    if (this.levers.every(({ isOn }) => isOn)) return;
    this.dark += seconds;
    if (this.dark < PATIENCE) return;
    // Whatever is off goes on together with the main breaker.
    this.levers[MAIN].isOn = false;
    this.flip(MAIN);
  }

  get isMoving() {
    const isChanging = [...this.levers, ...Object.values(this.live)].some(({ since }) => since < SETTLED);
    return isChanging || this.levers.some(({ nudged }) => nudged < NUDGE);
  }

  /** How much current something has, from 0 to 1. */
  private power(name: Consumer) {
    const { isOn, since } = this.live[name];
    return isOn ? start(since - CONSUMERS[name].starts) : fading(since);
  }

  dress(frame: Frame): Frame {
    if (!this.isMoving && this.levers.every(({ isOn }) => isOn)) return frame;
    const { dots, flares, lamps, cable, board, sun } = frame;
    const word = this.live.word;
    // The current runs from the beginning of the cable again, and lights the lamps of the letters when it has passed.
    const run = word.isOn ? clamp((word.since - CONSUMERS.word.starts) / RUN) : 1;
    const glow = word.isOn ? 1 : fading(word.since);
    const power: Record<Wired, number> = {
      board: this.power('board'),
      word: word.isOn ? start(word.since - RUN) : glow,
      // It has a small battery of its own, as every router needs here.
      router: 1,
    };
    return {
      ...frame,
      lamps: lamps.map((strength, i) => strength * this.power(LAMPS[i])),
      board: board * power.board,
      dots: dots.map((dot) =>
        dot.wired ? { ...dot, colour: lerp(unlit(sun.height), dot.colour, power[dot.wired]) } : dot,
      ),
      flares: flares.map((flare) =>
        flare.wired ? { ...flare, colour: mul(flare.colour, power[flare.wired]) } : flare,
      ),
      cable: cable && {
        ...cable,
        current: [Math.min(cable.current[0], run * 1.1), cable.current[1] * glow, ...cable.current.slice(2)],
      },
      touched: {
        ...frame.touched,
        levers: this.levers.map(({ isOn, since, nudged }) => {
          const down = isOn ? 1 - snap(since) : snap(since);
          return mix(down, isOn ? 1 : 0, GIVE * (twitch(nudged, NUDGE) + twitch(nudged + 0.45, NUDGE)));
        }),
      },
    };
  }
}
