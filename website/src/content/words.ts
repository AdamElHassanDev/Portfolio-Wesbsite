// Small things that keep a line of text readable, wherever it stands.

/**
 * A line may end after a hyphen or a space, but not in the middle of these. In Arabic an article may stand before them,
 * and a French verb keeps its pronoun: faut-il, passe-t-il.
 */
export const WHOLE =
  /(Wi-Fi|three-phase|Liban-Nord|El[ -]Mina|Minieh-\p{L}+|IEC \d+|\S*واي فاي|3 فاز|[\p{L}’]+-(?:t-)?(?:ils?|elles?|on|ce|je|mêmes?)(?![\p{L}-]))/u;
