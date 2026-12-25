// Everything the tests know about the pages. When a hook or a name changes, only this file has to follow.
import { BUSINESS, SERVICES } from '../../src/content/business.ts';

export const HOOKS = {
  chapter: '[data-chapter]',
  still: '[data-still]',
  panel: '[data-panel]',
  /** The photos: what comes after the last chapter. */
  work: '[data-chapter] + section:not([data-chapter])',
  canvas: '[data-stage] canvas',
  /** Leads to the next chapter: with still pictures at the end of every chapter, otherwise in the control of the scene. */
  next: '[data-next]',
  /** The control of the day. That of our work has the same parts: see work.spec.ts. */
  player: '[data-player]',
  /** Its line, and the handle on it. */
  line: '[data-player] [data-line]',
  handle: '[data-player] [data-dot]',
  ahead: '[data-player] [data-ahead]',
  back: '[data-player] [data-back]',
  /** Leads from the bar to a chapter: data-to="solar". */
  tab: '[data-to]',
  themes: '[data-themes]',
  /** system, light or dark */
  choice: '[data-choice]',
  /** Pause and Play: "on" while the day goes on, and "off" while it stands still. */
  move: '[data-player] [data-move]',
  /** The sign that answers a tap on the picture: pause, play or run. */
  answer: '[data-answer]:not([data-work] *)',
  naming: '[data-naming] input',
  whatsapp: 'a[href^="https://wa.me/"]',
  /** The calculator for panels and batteries, and the link that takes its result along. */
  sizer: '[data-sizer]',
  sizerAsk: '[data-sizer-ask]',
  /** Waits above the screen until somebody comes to it with the keyboard. */
  skip: 'a[href="#content"]',
} as const;

/** The chapters of the home page, in their order. */
export const CHAPTERS = ['open', ...SERVICES, 'contact'];

/** The app, written in the letters of each language. */
export const WHATSAPP = 'WhatsApp|واتساب';
export const WHATSAPP_ADDRESS = `https://wa.me/${BUSINESS.phone.slice(1)}`;

/** Names and terms that stay in Latin letters, also in Arabic. Anything else there is a forgotten translation. */
export const NAMES = [
  BUSINESS.name,
  BUSINESS.email,
  'English',
  'Français',
  'Cloudflare',
  ...['Longi', 'Deye', 'Dyness', 'Felicity', 'Growatt', 'Cudy', 'Voltronic', 'Axpert', 'SPF', 'IVEM'],
  ...['A4', 'AGM', 'BTU', 'DSL', 'IEC', 'IP', 'LiFePO4', 'Mesh', 'MTV', 'PoE', 'PVWatts', 'RCD', 'SBU'],
  // As it stands on the display of an inverter, in its data sheet and on the label of a battery.
  ...['Solar first', 'Utility first', 'surge', 'peak', 'overload', 'DoD', 'Cycles'],
  // The ends of addresses, the longer one first.
  ...['.com.lb', '.com'],
  // Ways to pay in Lebanon, the longer name first.
  ...['Whish', 'Suyool', 'OMT Pay', 'OMT', 'MontyPay', 'NetCommerce', 'Tap'],
  // What everybody calls the exchange with the state company, and what an inverter calls it.
  ...['net metering', 'Zero Export', 'Solar Sell'],
  // As it stands on the label of a solar panel, and in talk about its maker.
  ...['N-type', 'Bifacial', 'Tier 1', 'Product warranty', 'Power warranty', 'BloombergNEF'],
  ...['JA Solar', 'Jinko', 'Trina', 'Astronergy'],
];

/** The two ways the home page can be. boot.js chooses before the first picture, scripts/stage.ts may change it later. */
export const MODE = 'data-mode';
/** Is there from the moment the 3D scene is drawn. */
export const READY = 'data-ready';
/** What the scene does: playing, paused or ended. */
export const PLAY = 'data-play';

export interface Size {
  width: number;
  height: number;
  /** A phone or a tablet: fingers instead of a mouse. */
  touch?: boolean;
}

/** From an old small phone to a 4K monitor, a phone on its side, and a laptop page enlarged to 400 %. */
export const SIZES: Size[] = [
  { width: 320, height: 568, touch: true },
  { width: 360, height: 740, touch: true },
  { width: 390, height: 844, touch: true },
  { width: 430, height: 932, touch: true },
  { width: 600, height: 960, touch: true },
  { width: 768, height: 1024, touch: true },
  { width: 1024, height: 768, touch: true },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 3840, height: 2160 },
  { width: 844, height: 390, touch: true },
  { width: 320, height: 256 },
];

export const PHONE = SIZES[2];
export const LAPTOP = SIZES[8];
