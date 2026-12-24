// The stages on which the opening is tried, as the home page measures them: without its bars, and with the words at the lower start.
import type { Language } from '../../src/i18n/languages.ts';
import type { Place } from '../../src/story/place.ts';

/** Size of the stage, and the upper edge of the title in English and in Arabic. */
const UPRIGHT = [
  { width: 390, height: 724, title: [413, 423] },
  { width: 430, height: 812, title: [485, 494] },
  { width: 360, height: 660, title: [360, 371] },
  { width: 360, height: 520, title: [238, 247] },
  { width: 320, height: 448, title: [185, 193] },
  { width: 768, height: 944, title: [564, 531] },
  { width: 820, height: 1100, title: [708, 675] },
  // Phones with the bars of their browser: the stage reaches below them, and the words stand above them.
  { width: 390, height: 658, title: [233, 243] },
  { width: 375, height: 508, title: [144, 153] },
  { width: 360, height: 620, title: [264, 275] },
  { width: 430, height: 746, title: [305, 314] },
  { width: 412, height: 719, title: [342, 351] },
];
/** Size of the stage, and the right end of the title in English and the left one in Arabic. */
const WIDE = [
  { width: 1440, height: 820, title: [679, 984] },
  { width: 1920, height: 977, title: [873, 1333] },
  { width: 2560, height: 977, title: [879, 1967] },
  { width: 1280, height: 652, title: [644, 848] },
  { width: 1280, height: 720, title: [676, 827] },
  { width: 1180, height: 740, title: [674, 729] },
  { width: 1024, height: 688, title: [671, 576] },
];
const LANGUAGES: Language[] = ['en', 'ar'];

export interface Stage extends Place {
  name: string;
  /** Edge of the title in pixels: its upper one on upright screens, on wide ones the one towards the house. */
  title: number;
}

const stage = (width: number, height: number, language: Language, free: Place['free'], title: number): Stage => ({
  name: `${width}x${height} ${language}`,
  width,
  height,
  language,
  free,
  title,
});

export const STAGES: Stage[] = LANGUAGES.flatMap((language, i) => [
  ...UPRIGHT.map(({ width, height, title }) =>
    stage(width, height, language, [-1, 1 - (2 * title[i]) / height, 1, 1], title[i]),
  ),
  ...WIDE.map(({ width, height, title }) => {
    const edge = (2 * title[i]) / width - 1;
    return stage(width, height, language, language === 'ar' ? [-1, -1, edge, 1] : [edge, -1, 1, 1], title[i]);
  }),
]);

/** Width and height of the button that stops all movement. It stands in the upper end corner. */
export const BUTTON = 44;
