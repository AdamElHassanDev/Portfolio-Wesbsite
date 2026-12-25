// The button for the sounds of the day. They are off until somebody wants them, and nothing is loaded before that.
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import type { Instrument } from './instrument.ts';
import { airAt, between, DAY, FILM, type Noise } from './moments.ts';
import type { Player } from './player.ts';
import type { Touch } from './touch.ts';

/** Between two pictures nothing passes that is longer: in seconds of the film, and in chapters. */
const [LEAP, CUT] = [0.5, 0.05];
/** Milliseconds until the air has died away. */
const FADING = 1500;
/** A browser lets sounds begin only when somebody touches the page or presses a key. */
const TOUCHES = ['click', 'touchend', 'keydown'];

function wasWanted() {
  try {
    return sessionStorage.getItem('sound') === 'on';
  } catch {
    return false;
  }
}

/** Only until the visit ends: the next one is silent again. */
function remember(isOn: boolean) {
  try {
    if (isOn) sessionStorage.setItem('sound', 'on');
    else sessionStorage.removeItem('sound');
  } catch {
    // Without storage the choice lasts until the next page.
  }
}

/** An iPhone that is set to silent would stay so, although somebody has just asked for sound. */
function beHeard(type: 'playback' | 'auto') {
  const { audioSession } = navigator as { audioSession?: { type: string } };
  if (audioSession) audioSession.type = type;
}

interface Parts {
  chapters: Chapters;
  movement: Movement;
  player: Player;
  touch: Touch;
}

export function listen({ chapters, movement, player, touch }: Parts, signal: AbortSignal) {
  const button = document.querySelector<HTMLElement>('[data-sound]');
  if (!button || !('AudioContext' in globalThis)) return;
  let isOn = wasWanted();
  let context: AudioContext | null = null;
  let instrument: Instrument | null = null;
  let frame = 0;
  let [moment, second] = [0, 0];

  /** While the browser holds the sounds back, nothing waits, or all of it would come at once. */
  const play = (noise: Noise, step = 0, loud = 1) => {
    if (isOn && context?.state === 'running') instrument?.play(noise, step, loud);
  };

  /** With every picture, and only while somebody listens. */
  function follow() {
    frame = requestAnimationFrame(follow);
    const [from, since] = [moment, second];
    [moment, second] = [chapters.moment, movement.intro];
    // Where nothing moves any more, or nobody sees it, nothing is heard either.
    const isStill = movement.isStopped || !movement.runs || !chapters.live || chapters.isOver;
    instrument?.air(isStill ? null : airAt(moment), touch.seen);
    if (isStill || player.isRunning) return;
    const heard = between(FILM, since, second, LEAP);
    if (player.isMoving) heard.push(...between(DAY, from, moment, CUT));
    for (const [, noise, step] of heard) play(noise, step);
  }

  /** Asks the browser at once, as long as it knows of the touch. The instrument may come later. */
  async function start() {
    beHeard('playback');
    context ??= new AudioContext();
    void context.resume();
    const { Instrument } = await import('./instrument.ts');
    if (!isOn || signal.aborted) return;
    instrument ??= new Instrument(context);
    instrument.hush(false);
    cancelAnimationFrame(frame);
    [moment, second] = [chapters.moment, movement.intro];
    follow();
  }

  function stop() {
    cancelAnimationFrame(frame);
    instrument?.air(null, null);
    instrument?.hush(true);
    beHeard('auto');
    // What is still to come goes with it: next time everything begins anew.
    setTimeout(() => {
      if (isOn) return;
      void context?.close();
      context = instrument = null;
    }, FADING);
  }

  const show = () => button.setAttribute('aria-pressed', String(isOn));
  const press = () => {
    isOn = !isOn;
    remember(isOn);
    show();
    if (isOn) void start().catch(() => {});
    else stop();
  };
  button.addEventListener('click', press, { signal });
  // Also when a telephone call has taken the sound away.
  const begin = () => isOn && context?.state !== 'running' && void start().catch(() => {});
  for (const kind of TOUCHES) window.addEventListener(kind, begin, { passive: true, signal });
  const look = () => context && isOn && void (document.hidden ? context.suspend() : context.resume());
  document.addEventListener('visibilitychange', look, { signal });
  touch.onnoise = play;
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    button.hidden = true;
    void context?.close();
  });
  show();
  button.hidden = false;
}
