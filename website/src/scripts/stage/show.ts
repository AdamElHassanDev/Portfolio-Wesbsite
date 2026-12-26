// The life of the scene: opened as soon as somebody can see it, closed when nobody has looked for a while, and opened
// once more after an accident with the graphics card.
import { Answer } from './answer.ts';
import type { Chapters } from './chapters.ts';
import { Movement } from './clock.ts';
import type { Control } from './control.ts';
import { invite } from './invite.ts';
import { Loop } from './loop.ts';
import { Picture } from './picture.ts';
import { Player } from './player.ts';
import { Room } from './room.ts';
import { sharpen } from './sharpen.ts';
import { fetchInstrument, listen } from './sound.ts';
import { Touch } from './touch.ts';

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

/** `fail` is called at most once, when the scene cannot be shown on this device. */
export function show(chapters: Chapters, control: Control, fail: (reason: unknown) => void, signal: AbortSignal) {
  const room = new Room(chapters, control.element);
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
  const answer = new Answer(document.querySelector<HTMLElement>('[data-answer]')!, chapters, room);
  const touch = new Touch(chapters, room, wake, signal);
  const player = new Player({ chapters, control, movement, room, answer, touch, wake }, signal);
  void listen({ chapters, movement, player, touch }, signal).then((isOn) => isOn || invite(signal));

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
      picture.touch = touch;
      const loop = new Loop({ canvas, chapters, room, movement, picture, player, touch });
      scene = { loop, picture };
      if (isFirst) player.begin();
      isFirst = false;
      arrange();
      root.dataset.ready = '';
      void covered(mine);
      wake();
      touch.equip(picture.renderer, mine.signal).catch(() => {});
      // Who comes to life takes a little time too, so the scene becomes sharper afterwards.
      const lives = picture.enliven(movement, mine.signal).then(wake, (reason: unknown) => {
        if (!mine.signal.aborted) console.info('Nobody lives in the scene:', reason);
      });
      void lives.then(() => fetchInstrument().catch(() => {}));
      void lives.then(() => sharpen({ picture, room, wake, arrange, signal: mine.signal }));
    } catch (reason) {
      broken(reason);
    }
  }

  /** When the scene has faded in, nobody sees the still pictures behind it: see components/Still.astro. */
  async function covered({ signal }: AbortController) {
    await Promise.allSettled(chapters.stage.getAnimations().map(({ finished }) => finished));
    if (!signal.aborted) root.dataset.covered = '';
  }

  function close() {
    life?.abort();
    scene?.loop.sleep();
    scene?.picture.close();
    life = scene = null;
    delete root.dataset.ready;
    delete root.dataset.covered;
  }

  /** Measures the page and draws at once, because a changed canvas is empty. */
  function arrange() {
    if (!scene || !chapters.live) return;
    room.measure();
    scene.picture.fit();
    scene.loop.draw();
    wake();
  }

  function look() {
    const isNow = !document.hidden && chapters.live && !chapters.isOver;
    if (isNow === isSeen) return;
    isSeen = isNow;
    clearTimeout(timer);
    if (!isSeen) player.sleep();
    if (isSeen && scene) wake();
    else if (isSeen) void open();
    else if (scene) {
      scene.loop.sleep();
      timer = window.setTimeout(close, PATIENCE);
    } else close();
  }

  const move = () => {
    look();
    movement.stir();
    wake();
  };
  const layout = () => {
    look();
    arrange();
  };
  control.onpress = () => {
    movement.hold(control.isPaused);
    player.change();
    wake();
  };
  chapters.onmove.add(move);
  chapters.onlayout.add(layout);
  document.addEventListener('visibilitychange', look, { signal });
  signal.addEventListener('abort', () => {
    clearTimeout(timer);
    control.onpress = null;
    chapters.onmove.delete(move);
    chapters.onlayout.delete(layout);
    close();
  });
  movement.hold(control.isPaused);
  look();
}
