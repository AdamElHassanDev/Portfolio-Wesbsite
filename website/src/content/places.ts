// The districts of North Lebanon, in the order in which they are listed. Each has a page that says what is true there and
// nowhere else. Its texts stand in places/<language>/<name>.md, and the name is also the address: /area/akkar/.
export const PLACES = ['tripoli', 'akkar', 'minieh-danniyeh', 'zgharta', 'koura', 'batroun', 'bsharri'] as const;
export type Place = (typeof PLACES)[number];

/** Where somebody may live who has opened the page of the district beside theirs, the nearest first. */
export const NEAR: Record<Place, readonly Place[]> = {
  tripoli: ['minieh-danniyeh', 'zgharta', 'koura', 'akkar'],
  akkar: ['minieh-danniyeh', 'tripoli'],
  'minieh-danniyeh': ['tripoli', 'akkar', 'zgharta'],
  zgharta: ['tripoli', 'koura', 'bsharri', 'minieh-danniyeh'],
  koura: ['tripoli', 'zgharta', 'batroun'],
  batroun: ['koura', 'bsharri'],
  bsharri: ['zgharta', 'batroun'],
};

/** The address of a district without its language, as in path(). */
export const placePage = (place: Place) => `area/${place}` as const;

/** The district that a page is about, if there is one. */
export const placeOn = (page: string) => PLACES.find((place) => placePage(place) === page);
