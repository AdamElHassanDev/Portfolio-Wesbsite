// The few tools with which all sounds of the day are made: no recordings, only waves and rustling.

/** What a thing is made of: how many times its note, how loud, and how many seconds it rings. */
export type Part = [times: number, loud: number, long: number];

interface Manner {
  /** From -1, left, to 1, right. */
  side?: number;
  /** Begins so many seconds later. */
  late?: number;
  /** Seconds until it is loudest. */
  rise?: number;
  type?: OscillatorType;
  /** The mouth, the box or the room that it comes through: one pitch, and how narrow it is. */
  through?: [pitch: number, narrow: number];
  /** So far away that the hills answer. */
  isFar?: boolean;
}

/** Rustling that goes on, louder and softer. */
export interface Stream {
  level: AudioParam;
  pitch: AudioParam;
  side: AudioParam;
}

export class Waves {
  readonly context: AudioContext;
  private readonly out: AudioNode;
  private readonly end: GainNode;
  private readonly loud: number;
  private readonly hills: AudioNode;
  private readonly rustling: AudioBuffer;

  constructor(context: AudioContext, loud: number) {
    this.context = context;
    this.loud = loud;
    // Nothing is ever loud, whatever comes together.
    this.out = new DynamicsCompressorNode(context, { threshold: -26, ratio: 8, attack: 0.002, release: 0.2 });
    this.end = new GainNode(context, { gain: loud });
    this.out.connect(this.end).connect(context.destination);
    this.hills = new DelayNode(context, { delayTime: 0.31 });
    const answer = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1300 });
    const less = new GainNode(context, { gain: 0.32 });
    this.hills.connect(answer).connect(less).connect(this.out);
    less.connect(this.hills);
    const { sampleRate } = context;
    const length = 5 * sampleRate;
    this.rustling = new AudioBuffer({ length, sampleRate });
    this.rustling.copyToChannel(
      Float32Array.from({ length }, () => Math.random() * 2 - 1),
      0,
    );
  }

  /** Also for notes that have already begun. */
  hush(isSilent: boolean) {
    this.end.gain.setTargetAtTime(isSilent ? 0 : this.loud, this.now, 0.15);
  }

  get now() {
    return this.context.currentTime;
  }

  /** A note that dies away. With two pitches it slides from the first to the second. */
  tone(pitch: number | [number, number], gain: number, parts: Part[], manner: Manner = {}) {
    const { side = 0, late = 0, rise = 0.004, type = 'sine', through, isFar } = manner;
    const { context } = this;
    const at = this.now + late;
    const [from, to] = typeof pitch === 'number' ? [pitch, pitch] : pitch;
    const place = this.place(side, isFar);
    const box = through && new BiquadFilterNode(context, { type: 'bandpass', frequency: through[0], Q: through[1] });
    box?.connect(place);
    for (const [times, loud, long] of parts) {
      const wave = new OscillatorNode(context, { type, frequency: from * times });
      if (to !== from) wave.frequency.setValueAtTime(from * times, at);
      if (to !== from) wave.frequency.exponentialRampToValueAtTime(to * times, at + rise + long);
      const level = new GainNode(context, { gain: 0 });
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(gain * loud, at + rise);
      level.gain.setTargetAtTime(0, at + rise, long / 5);
      wave.connect(level).connect(box ?? place);
      wave.start(at);
      wave.stop(at + rise + long * 1.5);
    }
  }

  /** Something small and hard: a moment of rustling around one pitch. With `rise` it is a breath and not a blow. */
  hit(pitch: number, gain: number, long: number, { side = 0, late = 0, rise = 0, isFar }: Manner = {}) {
    const { context, rustling } = this;
    const at = this.now + late;
    const source = new AudioBufferSourceNode(context, { buffer: rustling });
    const band = new BiquadFilterNode(context, { type: 'bandpass', frequency: pitch, Q: 1.2 });
    const level = new GainNode(context, { gain: 0 });
    level.gain.setValueAtTime(rise ? 0 : gain, at);
    if (rise) level.gain.linearRampToValueAtTime(gain, at + rise);
    level.gain.setTargetAtTime(0, at + rise, long / 4);
    source.connect(band).connect(level).connect(this.place(side, isFar));
    source.start(at, Math.random() * 4);
    source.stop(at + rise + long * 3);
  }

  /** Rustling without an end, silent at first. */
  stream(type: BiquadFilterType, pitch: number, narrow: number): Stream {
    const { context } = this;
    const source = new AudioBufferSourceNode(context, { buffer: this.rustling, loop: true });
    const band = new BiquadFilterNode(context, { type, frequency: pitch, Q: narrow });
    const level = new GainNode(context, { gain: 0 });
    const place = new StereoPannerNode(context);
    source.connect(band).connect(level).connect(place).connect(this.out);
    source.start(0, Math.random() * 4);
    return { level: level.gain, pitch: band.frequency, side: place.pan };
  }

  private place(side: number, isFar = false) {
    const place = new StereoPannerNode(this.context, { pan: Math.max(-1, Math.min(1, side)) });
    place.connect(this.out);
    if (isFar) place.connect(this.hills);
    return place;
  }
}
