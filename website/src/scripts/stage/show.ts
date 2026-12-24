// The life of the scene: opened as soon as somebody can see it, closed when nobody has looked for a while, and opened
// once more after an accident with the graphics card.
import type { Chapters } from './chapters.ts';
import { Movement } from './clock.ts';
import { Films } from './films.ts';
import { Loop } from './loop.ts';
import { Picture } from './picture.ts';
import { Room } from './room.ts';

/** After so many milliseconds without anybody looking, the memory goes back to the device. */
const PATIENCE = 60_000;
/** Pause before the scene is opened again after an accident. */
const RECOVERY = 1500;

const root = document.documentElement;

/** A canvas that has lost its graphics context never gets another one. */
function freshCanvas(stage: HTMLElement) {
  const canvas = document.createElement('canvas');
  stage.replaceChildren(canvas);
  return canvas;
}

/** `button` stops and starts all movement. `fail` is called at most once, when the scene cannot be shown on this device. */
export function show(
  chapters: Chapters,
  button: HTMLElement | null,
  fail: (reason: unknown) => void,
  signal: AbortSignal,
) {
  const room = new Room(chapters);
  const films = new Films(chapters.names);
  let scene: { loop: Loop; picture: Picture } | null = null;
  let life: AbortController | null = null;
  let isSeen = false;
  let wasLost = false;
  let isFirst = true;
  let timer = 0;
  const wake = () => {
    if (isSeen) scene?.loop.wake();
  };
  const movement = new Movement(wake, signal);

  async function open() {
    const mine = (life = new AbortController());
    const canvas = freshCanvas(chapters.stage);

    const broken = (reason: unknown) => {
      if (life !== mine) return;
      const isLost = canvas.getContext('webgl2')?.isContextLost();
      close();
      if (!isLost || (isSeen && wasLost)) return fail(reason);
      if (!isSeen) return;
      wasLost = true;
      timer = window.setTimeout(() => void open(), RECOVERY);
    };
    const lost = () => broken(new Error('the graphics context was lost'));
    canvas.addEventListener('webglcontextlost', lost, { signal: mine.signal });

    try {
      room.measure();
      const now = { moment: chapters.moment, clock: movement };
      const picture = await Picture.open(canvas, room, chapters.names, now, mine.signal);
      const loop = new Loop({ canvas, chapters, room, movement, films, picture, signal: mine.signal });
      scene = { loop, picture };
      // Whoever has scrolled already does not want to see the beginning.
      if (isFirst && chapters.moment < 0.02) movement.begin();
      isFirst = false;
      arrange();
      root.dataset.ready = '';
      wake();
    } catch (reason) {
      broken(reason);
    }
  }

  function close() {
    life?.abort();
    scene?.loop.sleep();
    scene?.picture.close();
    life = scene = null;
    delete root.dataset.ready;
  }

  /** Measures the page and draws at once, because a changed canvas is empty. */
  function arrange() {
    if (!scene || !chapters.live) return;
    room.measure();
    films.measure(chapters.stage);
    scene.picture.fit();
    scene.loop.draw();
  }

  function look() {
    const isNow = !document.hidden && chapters.live && chapters.moment < chapters.names.length;
    if (isNow === isSeen) return;
    isSeen = isNow;
    clearTimeout(timer);
    if (isSeen && scene) wake();
    else if (isSeen) void open();
    else if (scene) {
      scene.loop.sleep();
      timer = window.setTimeout(close, PATIENCE);
    } else close();
  }

  const hold = () => {
    movement.hold(button?.dataset.move === 'off');
    wake();
  };
  button?.addEventListener('click', hold, { signal });
  document.addEventListener('visibilitychange', look, { signal });
  chapters.onmove = () => {
    look();
    wake();
  };
  chapters.onlayout = () => {
    look();
    arrange();
  };
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    chapters.onmove = chapters.onlayout = null;
    close();
  });
  hold();
  look();
}
