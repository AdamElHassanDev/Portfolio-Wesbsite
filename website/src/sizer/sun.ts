// The sun in the towns of Lebanon: kWh that 1 kW of panels gives in each month of a typical year, January first. The
// panels face south, tilted by 30°, and stand in the open. 14 % are taken off for dirt, cables and small losses, and 4 %
// for the inverter. Snow on the panels, and the shade of trees, houses and mountains, are not in it.
// Source: PVWatts V8 of the US National Laboratory of the Rockies with the satellite data of the NSRDB, on 25 December
// 2026: https://pvwatts.nlr.gov/. It answers ten questions a day: Tripoli, El Mina, Minieh, Danniyeh, Halba, Qobayat,
// Zgharta, Ehden and Amioun are its own answers. For the others its steps were repeated with the same data from the public
// archive of the NSRDB. On those nine towns both ways differ by 0.9 % in a month at most, and by 0.3 % in the year.
// NASA POWER, the mean of 25 years, has 1 % more sun in the year for Tripoli, and 8 to 11 % more from December to February.
// A satellite hardly sees a cloud above snow, and the sky is then taken for clear: Ehden got half as much again as Tripoli
// in December. On the mountain itself, at Laqlouq, instruments found about the sun of the coast
// (https://doi.org/10.5281/zenodo.583733). So from November to April no place above SNOW has more here than the nearest
// one on the coast, or than Tripoli.

/** Metres above the sea. Higher places have snow in winter. */
export const SNOW = 850;

interface Place {
  height: number;
  months: readonly number[];
}

const TOWNS = {
  north: {
    tripoli: { height: 22, months: [82, 87, 125, 151, 162, 165, 168, 169, 156, 121, 97, 75] },
    mina: { height: 8, months: [82, 87, 125, 151, 162, 165, 168, 169, 156, 121, 97, 75] },
    minieh: { height: 19, months: [77, 88, 128, 144, 161, 164, 166, 168, 156, 133, 94, 78] },
    danniyeh: { height: 890, months: [77, 87, 122, 132, 151, 168, 175, 178, 164, 118, 94, 75] },
    zgharta: { height: 126, months: [72, 85, 120, 137, 154, 159, 168, 165, 148, 119, 91, 78] },
    ehden: { height: 1448, months: [82, 87, 125, 151, 163, 176, 183, 185, 176, 117, 97, 75] },
    amioun: { height: 300, months: [85, 80, 121, 139, 156, 159, 167, 167, 158, 122, 88, 76] },
    batroun: { height: 11, months: [84, 87, 124, 145, 162, 163, 169, 167, 155, 130, 98, 78] },
    tannourine: { height: 1407, months: [82, 87, 124, 145, 168, 175, 184, 185, 160, 132, 97, 75] },
    bsharri: { height: 1433, months: [74, 87, 125, 144, 164, 176, 182, 182, 176, 131, 94, 75] },
  },
  akkar: {
    halba: { height: 116, months: [75, 78, 118, 135, 146, 160, 163, 171, 140, 116, 89, 79] },
    qoubaiyat: { height: 546, months: [72, 80, 111, 134, 155, 167, 177, 177, 164, 119, 98, 82] },
  },
  mount: {
    jbeil: { height: 41, months: [84, 91, 123, 140, 156, 162, 166, 166, 155, 129, 96, 79] },
    jounieh: { height: 77, months: [89, 94, 123, 140, 160, 160, 165, 164, 154, 127, 99, 79] },
    beirut: { height: 78, months: [84, 91, 131, 146, 157, 158, 166, 164, 153, 129, 101, 79] },
  },
  bekaa: {
    zahle: { height: 986, months: [72, 86, 123, 140, 163, 170, 175, 176, 168, 139, 97, 75] },
    baalbek: { height: 1174, months: [82, 87, 123, 140, 168, 172, 179, 177, 161, 143, 96, 75] },
    hermel: { height: 728, months: [89, 99, 141, 149, 165, 170, 177, 179, 166, 140, 100, 86] },
  },
  south: {
    saida: { height: 15, months: [87, 92, 136, 149, 164, 161, 168, 167, 156, 135, 109, 77] },
    nabatiyeh: { height: 427, months: [88, 88, 125, 135, 161, 165, 173, 172, 161, 132, 101, 78] },
    tyre: { height: 9, months: [85, 97, 138, 151, 162, 162, 168, 168, 161, 142, 116, 87] },
  },
} satisfies Record<string, Record<string, Place>>;

export type Region = keyof typeof TOWNS;
export type Town = { [region in Region]: keyof (typeof TOWNS)[region] }[Region];

export const REGIONS = Object.entries(TOWNS).map(([region, towns]) => ({
  region: region as Region,
  towns: Object.keys(towns) as Town[],
}));

export const PLACES = Object.assign({}, ...Object.values(TOWNS)) as Record<Town, Place>;
