// The letters of the sign on the hill. A tapped one goes out, buzzes and comes back, as tubes do that are getting old.
import type { Language } from '../i18n/languages.ts';
import { PLATES, type Plate } from '../world/lettering/sign.ts';
import { clamp, mix, transform } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';
import type { Aim } from './aim.ts';
import type { Found, Say, Trick } from './trick.ts';

/** From the middle of a letter to its edge, in metres. The Arabic ones hang together and are wider. */
const HALF = { latin: 3.2, arabic: 4.6 };
/** So bright is a letter that burns. Before the sun has reached it there is nothing to touch. */
const BURNS = 0.5;

/** How strong a tube is until which second: it goes out, tries again and again, and at last it burns. */
const TRIES = [
  [0.5, 0],
  [0.54, 0.55],
  [0.62, 0.04],
  [0.65, 0.3],
  [0.86, 0.03],
  [0.91, 0.75],
  [0.95, 0.12],
  [0.99, 0.5],
  [1.12, 0.1],
];
const LAST = TRIES[TRIES.length - 1][0];
/** Then it needs so many seconds until it is as bright as the others. */
const WARM = 0.5;

const tube = (seconds: number) =>
  TRIES.find(([until]) => seconds < until)?.[1] ?? mix(0.75, 1, clamp((seconds - LAST) / WARM));

export class Letters implements Trick {
  private readonly plate: Plate;
  private readonly half: number;
  /** The tube of every letter. In Arabic a word has only one, because parts of the name can be words of their own. */
  private readonly tubes: number[];
  /** Seconds since a tube was touched. */
  private readonly since: number[];
  private readonly say: Say;

  constructor(language: Language, say: Say) {
    this.say = say;
    const script = language === 'ar' ? 'arabic' : 'latin';
    this.plate = PLATES[script];
    this.half = HALF[script];
    const lines = this.plate.letters.map(([, line]) => line);
    this.tubes = lines.map((line, i) => (script === 'arabic' ? lines.indexOf(line) : i));
    this.since = this.tubes.map(() => LAST + WARM);
  }

  find(aim: Aim, { sign }: Frame): Found | null {
    if (!sign) return null;
    const { x, y, reach } = aim.point;
    const found = this.plate.letters.flatMap(([across, up], i) => {
      const own = this.tubes[i];
      const [middle, edge] = [across, across + this.half].map((at) =>
        aim.place(transform(sign.matrix, [at, up, 0]).slice(0, 3)),
      );
      const isDark = sign.lit[i] < BURNS && this.since[own] >= LAST + WARM;
      if (!middle || !edge || isDark) return [];
      const size = Math.hypot(edge.x - middle.x, edge.y - middle.y);
      const away = Math.hypot(middle.x - x, middle.y - y);
      if (away > Math.max(size, reach)) return [];
      return [
        {
          away,
          depth: middle.away,
          thing: own,
          tap: () => {
            this.since[own] = 0;
            this.say('tube', own);
          },
          lean: () => {
            this.since[own] = Math.min(this.since[own], LAST);
            this.say('tube', own, 0.4);
          },
        },
      ];
    });
    return found.sort((a, b) => a.away - b.away)[0] ?? null;
  }

  advance(seconds: number) {
    this.since.forEach((since, i) => (this.since[i] = since + seconds));
  }

  get isMoving() {
    return this.since.some((since) => since < LAST + WARM);
  }

  dress(frame: Frame): Frame {
    const { sign } = frame;
    if (!sign || !this.isMoving) return frame;
    return {
      ...frame,
      sign: { ...sign, lit: sign.lit.map((v, i) => v * tube(this.since[this.tubes[i]] ?? Infinity)) },
    };
  }
}
