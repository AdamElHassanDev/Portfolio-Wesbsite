// Search engines and assistants can lead to a sentence: #:~:text=before-,first words,last words,-after
// The browser goes there and hides these words from the page. Only the entry about this visit still has them.

const plain = (text: string) => text.replace(/\s+/g, ' ').toLowerCase();

/** The first words of the sentence that an address quotes. */
export function quoteIn(address: string) {
  const [, words] = /:~:text=(?:[^&,]*-,)?([^&,]+)/.exec(address) ?? [];
  try {
    return words && plain(decodeURIComponent(words));
  } catch {
    // Somebody has cut the address in the middle of a letter.
    return undefined;
  }
}

/** What somebody came to read, if they came to a sentence. */
export const QUOTE = quoteIn(performance.getEntriesByType('navigation')[0]?.name ?? '');

/** Finds the text that has these words, or -1. */
export const indexOfQuote = (quote: string, texts: string[]) => texts.findIndex((text) => plain(text).includes(quote));
