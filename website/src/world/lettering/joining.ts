// Joins Arabic letters: which body a letter has between its neighbours, and which dots stand on it.
import type { Alphabet, Glyph } from './dots.ts';

export type Mark = 'one' | 'two' | 'three' | 'hamza' | 'madda';

/** A letter ready to be placed. Pieces stand in the order of the wall, from left to right. */
export interface Piece {
  glyph: Glyph;
  /** Which character of the text it belongs to. */
  letter: number;
  above?: Mark;
  below?: Mark;
  /** Touches the piece to its right. */
  joined: boolean;
}

type Letter = [body: string, above?: Mark, below?: Mark];

/** Letters that join on both sides. */
const JOINING: Record<string, Letter> = {
  ب: ['beh', undefined, 'one'],
  پ: ['beh', undefined, 'three'],
  ت: ['beh', 'two'],
  ث: ['beh', 'three'],
  ن: ['noon', 'one'],
  ي: ['yeh', undefined, 'two'],
  ی: ['yeh'],
  ى: ['yeh'],
  ئ: ['yeh', 'hamza'],
  ج: ['hah', undefined, 'one'],
  چ: ['hah', undefined, 'three'],
  ح: ['hah'],
  خ: ['hah', 'one'],
  س: ['seen'],
  ش: ['seen', 'three'],
  ص: ['sad'],
  ض: ['sad', 'one'],
  ط: ['tah'],
  ظ: ['tah', 'one'],
  ع: ['ain'],
  غ: ['ain', 'one'],
  ف: ['feh', 'one'],
  ڤ: ['feh', 'three'],
  ق: ['qaf', 'two'],
  ك: ['kaf'],
  ک: ['kaf'],
  گ: ['kaf'],
  ل: ['lam'],
  م: ['meem'],
  ه: ['heh'],
};

/** Letters that only join to the one before them. */
const ENDING: Record<string, Letter> = {
  ا: ['alef'],
  ٱ: ['alef'],
  أ: ['short', 'hamza'],
  إ: ['short', undefined, 'hamza'],
  آ: ['short', 'madda'],
  د: ['dal'],
  ذ: ['dal', 'one'],
  ر: ['reh'],
  ز: ['reh', 'one'],
  ژ: ['reh', 'three'],
  و: ['waw'],
  ؤ: ['waw', 'hamza'],
  ة: ['heh', 'two'],
};

/** At the start and in the middle these letters are drawn like another one. */
const TOOTH: Record<string, string> = { noon: 'beh', yeh: 'beh', qaf: 'feh' };

const HAMZA = 'ء';
const VOWELS = /[\u064b-\u065f\u0670]/;

export const isArabic = (c: string) => c in JOINING || c in ENDING || c === HAMZA || VOWELS.test(c);

/** The letters of one Arabic word. `first` is the number of its first character in the text. */
export function join(characters: string[], first: number, alphabet: Alphabet): Piece[] {
  const letters = characters.map((c, i) => ({ c, letter: first + i })).filter(({ c }) => !VOWELS.test(c));
  const pieces: Piece[] = [];
  let joined = false;
  for (let i = 0; i < letters.length; i++) {
    const { c, letter } = letters[i];
    const next = letters[i + 1]?.c;
    if (c === 'ل' && next && ['alef', 'short'].includes(ENDING[next]?.[0])) {
      const [alef, above, below] = ENDING[next];
      const both = `${alef === 'short' ? 'shortla' : 'la'}-${joined ? 'z' : 'a'}`;
      pieces.unshift({ glyph: alphabet.get(both)!, letter: letter + 1, above, below, joined });
      joined = false;
      i++;
      continue;
    }
    const [body, above, below] = JOINING[c] ?? ENDING[c] ?? ['hamza'];
    const forward = c in JOINING && next !== undefined && next !== HAMZA;
    const shape = joined ? (forward ? 'm' : 'z') : forward ? 'i' : 'a';
    const name = forward ? (TOOTH[body] ?? body) : body;
    pieces.unshift({ glyph: alphabet.get(`${name}-${shape}`)!, letter, above, below, joined });
    joined = forward;
  }
  return pieces;
}
