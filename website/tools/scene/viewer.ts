// Draws single moments of the story, without the page around it. Driven by tools/look.ts.
import type { Language } from '../../src/i18n/languages.ts';
import { CHAPTERS, type Clock, type Place } from '../../src/story/index.ts';
import { PHONE, levels } from '../../src/scripts/stage/quality.ts';
import { refine } from '../../src/world/finer.ts';
import { FINGER, MOUSE } from '../../src/tricks/aim.ts';
import { BALL } from '../../src/tricks/ballShape.ts';
import { Tricks } from '../../src/tricks/index.ts';
import { unfold } from '../../src/world/light.ts';
import { createParts } from '../../src/world/parts.ts';
import { prepare } from '../../src/world/render/bodies.ts';
import type { Frame } from '../../src/world/render/frame.ts';
import { Renderer } from '../../src/world/render/renderer.ts';
import { settle, type Inhabit } from '../../src/story/life/index.ts';

export interface Shot {
  chapter: keyof typeof CHAPTERS;
  t: number;
  clock?: Partial<Clock>;
  /** Replaces parts of the picture, to try something quickly. */
  frame?: Partial<Frame>;
  /** Fingers that touch the picture, one after the other: a place on the screen, and the seconds that pass afterwards. */
  touches?: [x: number, y: number, seconds: number][];
  /** So many seconds after the chapter has given its hint. */
  hint?: number;
  /** What was touched for the last picture stays as it is. */
  goesOn?: boolean;
  /** Shows where the text of the page stands. */
  text?: boolean;
}

const query = new URLSearchParams(location.search);
const language = (query.get('lang') ?? 'en') as Language;
/** Only what the page shows first, without what it loads afterwards. */
const isFirst = query.has('first');
const canvas = document.querySelector('canvas')!;
const text = document.querySelector<HTMLElement>('#text')!;
// As finely as a strong graphics card draws the page.
const [{ ratio, shadow }] = levels(innerWidth, innerHeight, devicePixelRatio, isFirst ? 0 : Infinity);
canvas.width = Math.round(innerWidth * ratio);
canvas.height = Math.round(innerHeight * ratio);

/** About where the page puts its text: beside the picture on wide screens, below it on tall ones. */
function textBox() {
  const [bar, tabs] = innerWidth > 760 ? [88, 0] : [64, 64];
  if (innerWidth / innerHeight > 1) {
    const width = Math.min(innerWidth * 0.36, 30 * 16);
    const left = language === 'ar' ? innerWidth - width : 0;
    return { left, top: bar, width, height: innerHeight - bar, bar };
  }
  const height = innerHeight * 0.42;
  return { left: 0, top: innerHeight - tabs - height, width: innerWidth, height, bar };
}

function place(): Place {
  const { left, top, width, bar } = textBox();
  const x = (px: number) => (px / innerWidth) * 2 - 1;
  const y = (px: number) => 1 - (px / innerHeight) * 2;
  const beside = width < innerWidth;
  const free: Place['free'] = beside ? [left ? -1 : x(width), -1, left ? x(left) : 1, y(bar)] : [-1, y(top), 1, y(bar)];
  return { width: innerWidth, height: innerHeight, free, language };
}

const start = performance.now();
const parts = createParts(language);
const made = performance.now();
const shadowSize = Number(query.get('shadow') ?? shadow);
const renderer = await Renderer.create(canvas, parts, { keep: true, shadowSize });
if (!renderer) throw new Error('WebGL2 is missing');
renderer.samples = Math.max(1, ratio / devicePixelRatio);
const pictures = await Promise.all(
  ['light', 'light-exact'].map((name) => fetch(`/src/assets/world/${name}.webp`).then((r) => (r.ok ? r.blob() : null))),
);
if (pictures[0] && pictures[1]) renderer.setLight(await unfold(pictures[0], pictures[1], parts));
if (!isFirst)
  await refine(renderer, {
    size: innerWidth * innerHeight < PHONE ? 'small' : 'large',
    signal: new AbortController().signal,
    rest: () => Promise.resolve(),
    arrived: (show) => show(1),
  });
await prepare(renderer, [BALL]);
const inhabit: Inhabit = isFirst ? (frame) => frame : await settle(renderer, () => -Infinity);
console.log(`parts ${Math.round(made - start)} ms, graphics ${Math.round(performance.now() - made)} ms`);

let tricks: Tricks;

function draw({ chapter, t, clock, frame, touches = [], hint = 0, goesOn, text: shown }: Shot) {
  const now: Clock = { time: 5, intro: 99, pointer: [0, 0], writing: { text: '', since: 99 }, ...clock };
  if (!goesOn) {
    tricks = new Tricks(language);
    tricks.bring(BALL);
  }
  const dressed = () => {
    const size: [number, number] = [innerWidth, innerHeight];
    const touched = tricks.dress({ ...CHAPTERS[chapter](t, place(), now), ...frame }, size);
    const picture = inhabit(touched, place(), now);
    tricks.show(picture, size);
    return picture;
  };
  const wait = (seconds: number) => {
    for (let s = 0; s < seconds; s += 0.01) tricks.advance(0.01);
  };
  for (const [x, y, seconds] of touches) {
    dressed();
    // A finger on small screens, and the mouse on large ones.
    const found = tricks.find({ x, y, reach: innerWidth < 600 ? FINGER : MOUSE });
    if (!found) console.log(`nothing answers at ${x}, ${y}`);
    found?.tap();
    wait(seconds);
  }
  if (hint) {
    dressed();
    tricks.hint(chapter);
    wait(hint);
  }
  renderer!.draw(dressed());
  renderer!.gl.finish();
  const box = textBox();
  text.hidden = !shown;
  for (const side of ['left', 'top', 'width', 'height'] as const) text.style[side] = `${box[side]}px`;
  return renderer!.gl.getError();
}

Object.assign(window, { draw });
document.title = 'ready';
