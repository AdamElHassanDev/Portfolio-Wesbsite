// The logo's letters as a small alphabet, plus the few extra ones the service names need, drawn with the same strokes:
// upright strokes 146 wide, level strokes 120, small letters 530 high, capitals 700.
import { ELHASSAN, SERVICES, SHABAKAT, TAQA } from './outlines.ts';

/** One word as outlines, each with its shift to the right. 100 units are one metre. */
export interface Word {
  outlines: [path: string, shift: number][];
  width: number;
}

interface Letter {
  paths: string[];
  from: number;
  to: number;
}

const letter = (from: number, to: number, ...paths: string[]): Letter => ({ paths, from, to });

/** An “n” turned upside down is the “u” of the same alphabet. */
function turned(path: string, from: number, to: number) {
  let i = 0;
  return path.replace(/-?\d+(\.\d+)?/g, (n) => (i++ % 2 ? -530 - Number(n) : from + to - Number(n)).toFixed(1));
}

// The o is the left half of the c, mirrored.
const O =
  'M3473.8 -542C3236.6 -542 3130.6 -440 3130.6 -265C3130.6 -90 3236.6 12 3473.8 12C3711.0 12 3817.0 -90 3817.0 -265C3817.0 -440 3711.0 -542 3473.8 -542ZM3473.8 -432C3591.4 -432 3655.8 -380 3655.8 -265C3655.8 -150 3591.4 -98 3473.8 -98C3356.2 -98 3291.8 -150 3291.8 -265C3291.8 -380 3356.2 -432 3473.8 -432Z';

const DOT =
  'M2893.9 -592L2977.9 -592C3016.6 -592 3047.9 -623.3 3047.9 -662C3047.9 -700.7 3016.6 -732 2977.9 -732L2893.9 -732C2855.3 -732 2823.9 -700.7 2823.9 -662C2823.9 -623.3 2855.3 -592 2893.9 -592Z';

const ALPHABET: Record<string, Letter> = {
  l: letter(695.4, 957.4, ELHASSAN[1]),
  a: letter(1829.1, 2431.1, ELHASSAN[3]),
  s: letter(2512.9, 3086.9, ELHASSAN[4]),
  u: letter(4500, 5120, turned(ELHASSAN[7], 4500, 5120)),
  S: letter(0, 660, SERVICES[0]),
  e: letter(728.7, 1400.7, SERVICES[1]),
  é: letter(728.7, 1400.7, SERVICES[1], 'M1010 -612L1106 -768L1276 -768L1140 -612Z'),
  r: letter(1491.8, 2003.8, SERVICES[2]),
  i: letter(2862.9, 3008.9, SERVICES[4], DOT),
  o: letter(3130.6, 3817, O),
  N: letter(0, 624, 'M0 0L0 -700L156 -700L478 -226L478 -700L624 -700L624 0L468 0L146 -474L146 0Z'),
  t: letter(
    0,
    424,
    'M112 -676L258 -676L258 -530L424 -530L424 -410L258 -410L258 -180C258 -142 280 -120 318 -120L424 -120L424 0L282 0C172 0 112 -60 112 -168L112 -410L0 -410L0 -530L112 -530Z',
  ),
  w: letter(
    0,
    924,
    'M0 -530L164 -530L272 -170L384 -530L540 -530L652 -170L760 -530L924 -530L742 0L566 0L462 -334L358 0L182 0Z',
  ),
  k: letter(0, 592, 'M0 0L0 -700L146 -700L146 -322L372 -530L566 -530L336 -318L592 0L412 0L232 -226L146 -148L146 0Z'),
  R: letter(
    0,
    644,
    'M0 0L0 -700L402 -700C544 -700 626 -622 626 -486C626 -384 572 -312 476 -286L644 0L472 0L316 -274L152 -274L152 0ZM152 -394L388 -394C444 -394 472 -424 472 -486C472 -548 444 -578 388 -578L152 -578Z',
  ),
  x: letter(0, 632, 'M0 0L228 -272L16 -530L196 -530L318 -374L440 -530L616 -530L404 -272L632 0L452 0L314 -172L176 0Z'),
};

const ARABIC: Record<string, string[]> = { 'طاقة شمسية': TAQA, شبكات: SHABAKAT };

/** The outlines of a word: Arabic ones are stored whole, the others are set letter by letter. */
export function spell(text: string, gap: number): Word {
  if (text in ARABIC) {
    const xs = ARABIC[text].flatMap((d) => (d.match(/-?\d+(\.\d+)?/g) ?? []).filter((_, i) => i % 2 === 0).map(Number));
    const left = Math.min(...xs);
    return { outlines: ARABIC[text].map((d) => [d, -left]), width: Math.max(...xs) - left };
  }
  const outlines: Word['outlines'] = [];
  let x = 0;
  for (const c of text) {
    const { paths, from, to } = ALPHABET[c];
    for (const d of paths) outlines.push([d, x - from]);
    x += to - from + gap;
  }
  return { outlines, width: x - gap };
}
