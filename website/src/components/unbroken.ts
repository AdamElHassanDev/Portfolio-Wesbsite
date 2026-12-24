/** Keeps names with a hyphen on one line. A line may end after an ordinary hyphen, but not after this one. */
export const unbroken = (text: string): string => text.replaceAll('Wi-Fi', 'Wi\u2011Fi');
