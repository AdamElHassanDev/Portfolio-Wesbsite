// The sun in the towns of Lebanon: kWh that 1 kW of panels gives in each month of a typical year, January first. The
// panels face south, tilted by 30°, and stand in the open. 14 % are taken off for dirt, cables and small losses, and 4 %
// for the inverter. Snow on the panels, and the shade of trees, houses and mountains, are not in it.
// Source: PVWatts V8 of the US National Laboratory of the Rockies with the satellite data of the NSRDB, on 25 December
// 2026: https://pvwatts.nlr.gov/. It answers ten questions a day: Tripoli, El Mina, Minieh, Danniyeh, Halba, Qoubaiyat,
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
    batroun: { height: 11, months: [85, 88, 125, 147, 162, 165, 168, 167, 155, 131, 99, 78] },
    tannourine: { height: 1407, months: [82, 87, 124, 147, 169, 177, 184, 186, 160, 131, 97, 75] },
    bsharri: { height: 1433, months: [73, 87, 125, 144, 165, 178, 183, 184, 177, 131, 94, 75] },
  },
  akkar: {
    halba: { height: 116, months: [75, 78, 118, 135, 146, 160, 163, 171, 140, 116, 89, 79] },
    qoubaiyat: { height: 546, months: [72, 80, 111, 134, 155, 167, 177, 177, 164, 119, 98, 82] },
  },
  mount: {
    jbeil: { height: 41, months: [86, 92, 124, 140, 157, 162, 166, 166, 155, 129, 98, 80] },
    jounieh: { height: 77, months: [90, 96, 125, 140, 161, 160, 166, 165, 154, 128, 101, 80] },
    beirut: { height: 78, months: [85, 92, 131, 147, 159, 159, 166, 165, 154, 131, 102, 80] },
  },
  bekaa: {
    zahle: { height: 986, months: [72, 87, 124, 140, 164, 173, 176, 178, 169, 141, 97, 75] },
    baalbek: { height: 1174, months: [82, 87, 124, 140, 170, 175, 181, 181, 162, 145, 97, 75] },
    hermel: { height: 728, months: [89, 99, 140, 149, 166, 171, 177, 179, 167, 141, 99, 86] },
  },
  south: {
    saida: { height: 15, months: [87, 93, 136, 150, 164, 162, 167, 167, 157, 136, 109, 77] },
    nabatiyeh: { height: 427, months: [88, 89, 125, 136, 163, 165, 174, 173, 162, 134, 102, 79] },
    tyre: { height: 9, months: [85, 98, 139, 152, 163, 163, 169, 169, 161, 142, 116, 87] },
  },
} satisfies Record<string, Record<string, Place>>;

export type Region = keyof typeof TOWNS;
export type Town = { [region in Region]: keyof (typeof TOWNS)[region] }[Region];

export const REGIONS = Object.entries(TOWNS).map(([region, towns]) => ({
  region: region as Region,
  towns: Object.keys(towns) as Town[],
}));

export const PLACES = Object.assign({}, ...Object.values(TOWNS)) as Record<Town, Place>;
