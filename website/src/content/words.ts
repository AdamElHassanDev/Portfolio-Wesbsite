// Small things that keep a line of text readable, wherever it stands.

/**
 * A line may end after a hyphen or a space, but not in the middle of these. In Arabic an article may stand before them,
 * and a French verb keeps its pronoun: faut-il, passe-t-il. The last one is a range such as 5–10.
 */
const NAME =
  /Wi-Fi|three-phase|Liban-Nord|El[ -]Mina|Minieh-\p{L}+|Sir ed-\p{L}+|IEC \d+(?:[-:]\d+)*|\S*واي فاي|3 فاز|[\p{L}’]+-(?:t-)?(?:ils?|elles?|on|ce|je|mêmes?)(?![\p{L}-])|\d[\d.,]*–[\d.,]*\d/u
    .source;

/** A number, with its unit or the word that it counts if an unbreakable space holds them together. */
const COUNT = /\d(?:[\d.,\u202F]*\d)?(?:\u00A0[\p{L}\p{M}²³°/%]+)*%?/u.source;
/** "10 to 12 panels", and what stands after "between". */
const RANGE = `(?:من )?${COUNT} (?:to|à|إلى) ${COUNT}|(?<=(?:between|entre|بين) )${COUNT} (?:and |et |و)${COUNT}`;
/** 36 ÷ 5.1 = 7 kW */
const SUM = `${COUNT}(?: [×÷+−][ \\u00A0]${COUNT})+(?: =[ \\u00A0]${COUNT})?`;
const TOGETHER = new RegExp(`(${NAME})|(${RANGE}|${SUM})`, 'u');

/** The letters of a sum that fit beside each other on the smallest phone. */
const LONGEST = 24;

interface Piece {
  text: string;
  /** A name always stays in one line. An amount does where there is room for it: see styles/base.css. */
  kind?: 'whole' | 'amount';
}

/** Cuts a text into what belongs together and what stands between. */
export const pieces = (text: string): Piece[] =>
  text.split(TOGETHER).flatMap((part: string | undefined, i): Piece[] => {
    if (!part) return [];
    if (i % 3 === 0) return [{ text: part }];
    if (i % 3 === 1) return [{ text: part, kind: 'whole' }];
    // The result of a long sum may stand on the next line.
    const end = part.length > LONGEST ? part.indexOf(' =') : -1;
    if (end < 0) return [{ text: part, kind: 'amount' }];
    return [{ text: part.slice(0, end), kind: 'amount' }, { text: part.slice(end) }];
  });
