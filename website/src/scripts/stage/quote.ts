// Search engines and assistants can lead to a sentence: #:~:text=before-,first words,last words,-after
// The browser goes there and hides these words from the page. Only Chrome still tells them, in its entry about this visit.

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

const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];

/** What somebody came to read, if they came to a sentence. */
export const QUOTE = quoteIn(visit?.name ?? '');

/**
 * Firefox and Safari tell nobody that they go to a sentence. But a page that was just opened, whose address names no
 * place, and which nobody has touched, has not left its beginning by itself. scripts/boot.js hears the first touch.
 */
export const isBrought = () =>
  visit?.type === 'navigate' && !location.hash && !('touched' in document.documentElement.dataset);

/** Finds the text that has these words, or -1. */
export const indexOfQuote = (quote: string, texts: string[]) => texts.findIndex((text) => plain(text).includes(quote));
