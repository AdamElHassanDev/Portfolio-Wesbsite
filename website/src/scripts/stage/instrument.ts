// Makes the sounds of the day: the air with everybody who lives in it, and whatever moves or is touched. There are no
// recordings. Fetched when the scene lives, and silent until somebody switches the sounds on.
import { smooth } from '../../world/math.ts';
import type { Voice } from '../../world/render/bodies.ts';
import type { Frame } from '../../world/render/frame.ts';
import { ears, type Heard } from './ears.ts';
import type { Air, Noise } from './moments.ts';
import { NOISES } from './noises.ts';
import { VOICES, bulbul, cricket, dove, owl, sparrow } from './voices.ts';
import { Waves } from './waves.ts';

/** So loud that a phone in the hand can be heard, and nobody beside it turns round. */
const LOUD = 2.5;
/** How loud the wind, the leaves and the sea behind the village are by day and by night. */
const AIR = {
  day: { wind: 0.03, leaves: 0.013, sea: 0.013 },
  night: { wind: 0.022, leaves: 0.007, sea: 0.016 },
};
/** Seconds after which the air is asked again, and how quickly it follows. */
const [OFTEN, FOLLOWS] = [0.05, 0.06];
/** Seconds in which everything becomes silent. */
const FADING = 0.3;
/** Whoever is further away than this is not heard at all, and nobody is louder than that. */
const [FAR, MOST] = [0.02, 0.6];
/** Ears hear what is far away better than the measure says. */
const heardAt = (near: number) => Math.min(MOST, near ** 0.7);

/** The gusts of the trees, see render/shaders/wind.ts: they come and go. */
const gust = (time: number) => smooth(-0.5, 1.45, Math.sin(time * 0.5) + 0.5 * Math.sin(time * 1.05 + 1));

export class Instrument {
  private readonly waves: Waves;
  private readonly streams;
  private kind: Air | null = null;
  /** When the air was asked, and when each of them is heard again. */
  private asked = 0;
  private readonly next: Record<string, number> = {};

  constructor(context: AudioContext) {
    const waves = new Waves(context, LOUD);
    this.waves = waves;
    this.streams = {
      wind: waves.stream('lowpass', 600, 0.5),
      leaves: waves.stream('bandpass', 3100, 0.5),
      sea: waves.stream('bandpass', 620, 0.6),
      car: waves.stream('lowpass', 400, 0.8),
      cloth: waves.stream('bandpass', 950, 0.9),
    };
  }

  /** Nobody listens any more, or somebody does again. */
  hush(isSilent: boolean) {
    this.waves.hush(isSilent);
  }

  play(noise: Noise, step = 0, loud = 1) {
    NOISES[noise](this.waves, step, loud);
  }

  /** The air of the day or of the night with everybody in this picture, or silence. Called with every picture. */
  air(kind: Air | null, frame: Frame | null) {
    const { now } = this.waves;
    if (kind === this.kind && now < this.asked + OFTEN) return;
    [this.kind, this.asked] = [kind, now];
    const heard = kind && frame ? ears(frame) : {};
    this.blow(kind, heard);
    if (!kind) return;
    for (const [voice, { pause, more, call }] of Object.entries(VOICES)) {
      const one = heard[voice as Voice];
      if (one && one.near > FAR) this.often(voice, pause, more, () => call(this.waves, heardAt(one.near), one.side));
    }
    const side = Math.random() * 1.6 - 0.8;
    if (kind === 'day') {
      this.often('sparrow', 0.8, 2.6, () => sparrow(this.waves, 0.4 + 0.6 * Math.random(), side));
      this.often('bulbul', 5, 7, () => bulbul(this.waves, 0.8, side));
      this.often('dove', 8, 9, () => dove(this.waves, 0.8, side));
    } else {
      this.often('cricket', 0.55, 0.3, () => cricket(this.waves, 1, -0.6));
      this.often('second cricket', 0.8, 0.5, () => cricket(this.waves, 0.7, 0.7));
      this.often('owl', 2.7, 0.8, () => owl(this.waves, 0.7, 0.35));
      this.often('dog in the village', 12, 16, () => VOICES.dog?.call(this.waves, 0.09, side));
    }
  }

  /** What never stops: gusts in the trees and the washing, waves on the shore, and a car as long as it passes. */
  private blow(kind: Air | null, { car, cloth }: Heard) {
    const { now } = this.waves;
    const { streams } = this;
    const { wind, leaves, sea } = kind ? AIR[kind] : { wind: 0, leaves: 0, sea: 0 };
    const gusts = gust(now);
    const flaps = gusts * (0.55 + 0.45 * Math.sin(now * 31 + 3 * Math.sin(now * 2.3)));
    const set = (param: AudioParam, value: number) => param.setTargetAtTime(value, now, kind ? FOLLOWS : FADING);
    set(streams.wind.level, wind * (0.45 + 0.75 * gusts));
    set(streams.leaves.level, leaves * (0.25 + gusts));
    set(streams.leaves.side, 0.5 * Math.sin(now * 0.21));
    // A wave comes in quickly, and runs back slowly.
    set(streams.sea.level, sea * (0.35 + 0.8 * Math.sin(((now / 7.5) % 1) ** 0.6 * Math.PI) ** 2));
    set(streams.cloth.level, 0.08 * (cloth?.near ?? 0) * flaps);
    set(streams.cloth.side, cloth?.side ?? 0);
    set(streams.car.level, 0.17 * (car?.near ?? 0));
    set(streams.car.pitch, 260 + 700 * (car?.near ?? 0));
    set(streams.car.side, car?.side ?? 0);
  }

  /** Again and again, after so many seconds and up to as many more. */
  private often(name: string, pause: number, more: number, call: () => void) {
    const { now } = this.waves;
    const at = (this.next[name] ??= now + Math.random() * pause);
    if (now < at) return;
    // Whoever has been away for long does not have to catch up.
    this.next[name] = now + pause + Math.random() * more;
    call();
  }
}
