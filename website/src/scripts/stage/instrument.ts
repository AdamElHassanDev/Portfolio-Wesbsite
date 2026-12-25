// Makes the sounds of the day: no recordings, only waves and a little rustling. All of them are soft, and their notes
// belong to one another (B minor). Loaded when somebody switches the sound on.
import type { Air, Noise } from './moments.ts';

/** A note, as half tones from A4. */
const hz = (steps: number) => 440 * 2 ** (steps / 12);
const [LOW_B, LOW_FIS, FIS, B, D] = [hz(-22), hz(-15), hz(-3), hz(2), hz(5)];
/** The four panels, and the letters in the windows. */
const PANELS = [hz(9), hz(14), hz(17), hz(21)];
const LETTERS = [2, 5, 9, 14, 17, 14, 17, 21].map(hz);

/** What a thing is made of: how many times its note, how loud, and how many seconds it rings. */
type Part = [times: number, loud: number, long: number];
const WOOD: Part[] = [
  [1, 1, 1.1],
  [4, 0.16, 0.25],
];
const GLASS: Part[] = [
  [1, 1, 0.7],
  [2.76, 0.35, 0.35],
  [5.4, 0.12, 0.15],
];
const STRING: Part[] = [
  [1, 1, 1.4],
  [2, 0.5, 0.9],
  [3, 0.3, 0.6],
  [4, 0.15, 0.4],
];
const BELL: Part[] = [
  [1, 1, 2],
  [2, 0.12, 0.9],
];

/** So loud that a phone in the hand can be heard, and nobody beside it turns round: the peaks stay below -16 dB. */
const LOUD = 2.5;
/** How loud the air is by day and by night. */
const AIR = { day: 0.02, night: 0.012 };

export class Instrument {
  private readonly context: AudioContext;
  private readonly out: AudioNode;
  private readonly rustling: AudioBuffer;
  private readonly wind: GainNode;
  private kind: Air | null = null;
  /** The second at which the next bird or cricket is heard. */
  private next = 0;

  constructor(context: AudioContext) {
    this.context = context;
    // Nothing is ever loud, whatever comes together.
    this.out = new DynamicsCompressorNode(context, { threshold: -26, ratio: 8, attack: 0.002, release: 0.2 });
    this.out.connect(new GainNode(context, { gain: LOUD })).connect(context.destination);
    const { sampleRate } = context;
    this.rustling = new AudioBuffer({ length: 2 * sampleRate, sampleRate });
    this.rustling.copyToChannel(
      Float32Array.from({ length: 2 * sampleRate }, () => Math.random() * 2 - 1),
      0,
    );
    this.wind = new GainNode(context, { gain: 0 });
    const source = new AudioBufferSourceNode(context, { buffer: this.rustling, loop: true });
    const dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: 420 });
    source.connect(dull).connect(this.wind).connect(this.out);
    source.start();
  }

  /** The air of the day or of the night, or silence. Called with every picture. */
  air(kind: Air | null) {
    const { currentTime } = this.context;
    if (kind !== this.kind) this.wind.gain.setTargetAtTime(kind ? AIR[kind] : 0, currentTime, 0.4);
    this.kind = kind;
    if (!kind || currentTime < this.next) return;
    if (kind === 'night') {
      // A cricket rubs three times and rests.
      for (let i = 0; i < 3; i++) this.tone(4300, 0.005, [[1, 1, 0.03]], 0.6, i * 0.045);
      this.next = currentTime + 0.7 + Math.random() * 0.5;
    } else {
      const side = Math.random() * 1.6 - 0.8;
      for (let i = 0; i < 3; i++) this.tone(2700 + Math.random() * 900, 0.007, [[1, 1, 0.09]], side, i * 0.11, 0.02);
      this.next = currentTime + 2 + Math.random() * 4;
    }
  }

  play(noise: Noise, step = 0) {
    if (noise === 'dot') this.tone(FIS, 0.09, WOOD);
    else if (noise === 'cut') {
      // Far away a heavy switch falls.
      this.tone(LOW_B, 0.12, [[1, 1, 0.25]]);
      this.hit(700, 0.1, 0.05);
    } else if (noise === 'battery') this.hit(2400, 0.2, 0.03);
    else if (noise === 'glass') this.tone(PANELS[step % PANELS.length], 0.05, GLASS, step * 0.3 - 0.45);
    else if (noise === 'cable') this.tone(LOW_FIS, 0.055, STRING);
    else if (noise === 'lever') {
      // The lever goes over, and the contacts close.
      this.hit(1500, 0.16, 0.03);
      this.hit(3200, 0.14, 0.02, 0.022);
      this.tone(LOW_B * 1.5, 0.08, [[1, 1, 0.12]], 0, 0.022);
    } else if (noise === 'lamp') this.tone(B, 0.04, WOOD);
    else if (noise === 'ring') this.tone(step ? D : B * 2, 0.045, BELL, 0, 0, 0.04);
    else {
      this.hit(2600, 0.14, 0.02);
      this.tone(LETTERS[step % LETTERS.length], 0.022, WOOD, step * 0.14 - 0.5);
    }
  }

  /** A note that begins at once, or after `late` seconds, and dies away. */
  private tone(pitch: number, gain: number, parts: Part[], side = 0, late = 0, rise = 0.004) {
    const { context } = this;
    const at = context.currentTime + late;
    const place = new StereoPannerNode(context, { pan: side });
    place.connect(this.out);
    for (const [times, loud, long] of parts) {
      const wave = new OscillatorNode(context, { frequency: pitch * times });
      const level = new GainNode(context, { gain: 0 });
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(gain * loud, at + rise);
      level.gain.setTargetAtTime(0, at + rise, long / 5);
      wave.connect(level).connect(place);
      wave.start(at);
      wave.stop(at + rise + long * 1.5);
    }
  }

  /** Something small and hard: a moment of rustling around one pitch. */
  private hit(pitch: number, gain: number, long: number, late = 0) {
    const { context, rustling } = this;
    const at = context.currentTime + late;
    const source = new AudioBufferSourceNode(context, { buffer: rustling });
    const band = new BiquadFilterNode(context, { type: 'bandpass', frequency: pitch, Q: 1.2 });
    const level = new GainNode(context, { gain: 0 });
    level.gain.setValueAtTime(gain, at);
    level.gain.setTargetAtTime(0, at, long / 4);
    source.connect(band).connect(level).connect(this.out);
    source.start(at, Math.random());
    source.stop(at + long * 3);
  }
}
