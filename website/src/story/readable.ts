/** Where the word of a chapter can be read best, as progress of the chapter. A day that stands still is shown here. */
export const READABLE = { open: 0, solar: 0.44, electrical: 0.5, networks: 0.5, software: 0.5 } as const;

/** While the day plays, somebody comes to a chapter so many seconds earlier: its word is about to be written. */
export const EARLIER = 4;
