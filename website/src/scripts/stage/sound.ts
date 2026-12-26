// The button for the sounds of the day. They are off until somebody wants them. There is one state, and the button always
// shows it: where a browser holds the sounds back, or a call takes them away, it goes back to off by itself.
import type { Chapters } from './chapters.ts';
import type { Movement } from './clock.ts';
import type { Instrument } from './instrument.ts';
import { airAt, between, DAY, FILM, type Noise } from './moments.ts';
import type { Player } from './player.ts';
import type { Touch } from './touch.ts';

/** Between two pictures nothing passes that is longer: in seconds of the film, and in chapters. */
const [LEAP, CUT] = [0.5, 0.05];
/** Milliseconds until the air has died away. A browser that has not let the sounds begin after so many will not do so. */
const FADING = 1500;

/** The scene asks for it as soon as it lives, so nobody who presses the button waits for the line. */
export const fetchInstrument = () => import('./instrument.ts');

/** Whether the sounds were on in this visit when the page before was left. */
export function wasWanted() {
  try {
    return sessionStorage.getItem('sound') === 'on';
  } catch {
    return false;
  }
}

/** Only until the visit ends: the next one is silent again. */
export function remember(isOn: boolean) {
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

/** Resolves when it is clear whether the sounds go on from the page before, and tells it. */
export async function listen({ chapters, movement, player, touch }: Parts, signal: AbortSignal) {
  const button = document.querySelector<HTMLElement>('[data-sound]');
  if (!button || !('AudioContext' in globalThis)) return false;
  let isOn = false;
  let context: AudioContext | null = null;
  let instrument: Instrument | null = null;
  let [frame, timer] = [0, 0];
  let [moment, second] = [0, 0];

  const show = () => {
    button.setAttribute('aria-pressed', String(isOn));
    // On a slow line the sounds may still be on their way.
    button.toggleAttribute('data-waits', isOn && !instrument);
  };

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

  function turn(value: boolean) {
    isOn = value;
    if (isOn) start().catch(() => turn(false));
    else stop();
    show();
  }

  /** Asks the browser at once, as long as it knows of the press. The instrument may come later. */
  async function start() {
    beHeard('playback');
    // What a call has taken away may never come back. A new one can always begin with a press.
    if (context?.state !== 'running') {
      close();
      context = new AudioContext();
      context.resume().catch(() => {});
    }
    context.addEventListener('statechange', watch);
    watch();
    const { Instrument } = await fetchInstrument();
    if (!isOn || !context || signal.aborted) return;
    instrument ??= new Instrument(context);
    instrument.hush(false);
    show();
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
    clearTimeout(timer);
    timer = window.setTimeout(close, FADING);
  }

  function close() {
    context?.close().catch(() => {});
    context = instrument = null;
  }

  /** The sounds have not come, or do not come back. After a while the button says so. */
  function watch() {
    if (!isOn) return;
    clearTimeout(timer);
    if (context?.state !== 'running' && !document.hidden) timer = window.setTimeout(() => turn(false), FADING);
  }

  /** After a refresh, or on the way from another page. Some browsers let the sounds go on, the others want a new press. */
  async function goOn() {
    const trial = new AudioContext();
    await Promise.race([trial.resume(), new Promise((done) => setTimeout(done, FADING))]);
    // Meanwhile somebody may have pressed the button.
    if (trial.state !== 'running' || isOn || !wasWanted() || signal.aborted) return trial.close();
    context = trial;
    turn(true);
  }

  const press = () => {
    turn(!isOn);
    remember(isOn);
  };
  /** Nobody listens to a page behind another one. */
  const look = () => {
    if (isOn) (document.hidden ? context?.suspend() : context?.resume())?.catch(() => {});
    watch();
  };
  button.addEventListener('click', press, { signal });
  document.addEventListener('visibilitychange', look, { signal });
  window.addEventListener('pageshow', look, { signal });
  touch.onnoise = play;
  signal.addEventListener('abort', () => {
    isOn = false;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    button.hidden = true;
    close();
  });
  button.hidden = false;
  if (wasWanted()) await goOn().catch(() => {});
  return isOn;
}
