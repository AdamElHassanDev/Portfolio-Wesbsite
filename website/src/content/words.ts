// Small things that keep a line of text readable, wherever it stands.

/** A line may end after a hyphen or a space, but not in the middle of these. In Arabic an article may stand before them. */
export const WHOLE = /(Wi-Fi|Liban-Nord|\S*واي فاي|3 فاز)/;
