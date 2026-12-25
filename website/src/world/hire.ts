// Calls the workers that build the scene. Their script comes from the server, as the script of the scene does, and asked
// for one after the other each of them would cost a way there and back. So the page calls them with the scene, and they
// begin before the scene is ready to take what they make.
import type { Language } from '../i18n/languages.ts';
import type { Rest } from './parts.ts';
import type { Frame } from './render/frame.ts';

/** What a worker is asked for. How many windows the block of flats has depends on the screen. */
export type Task = { half: 'base'; block: Frame['block'] } | { half: 'rest'; language: Language };

export interface Crew {
  /** Makes the base. It begins with it as soon as it is here, before it is asked. */
  builder: Worker;
  /** What a helper makes at the same time. Two cores have no time for one. */
  rest: Promise<Rest> | null;
  /** Nobody needs them any more. */
  dismiss: () => void;
}

/** Called, and not asked for anything yet. */
let waiting: Crew | null = null;

export const ask = <Half>(worker: Worker, task: Task) =>
  new Promise<Half>((resolve, reject) => {
    // The first word of a worker is empty. Instead of its half, it can send the reason why there is none.
    worker.onmessage = ({ data }: MessageEvent<Half | string | null>) => {
      if (typeof data === 'string') reject(new Error(data));
      else if (data) resolve(data);
    };
    worker.onerror = () => reject(new Error('the builder of the scene did not start'));
    worker.postMessage(task);
  });

export const askForRest = (worker: Worker) =>
  ask<Rest>(worker, { half: 'rest', language: document.documentElement.lang as Language });

/** The first word of the builder tells that the script is here. A helper called earlier would load it once more. */
async function getHelp(builder: Worker, signal: AbortSignal) {
  await new Promise((done) => builder.addEventListener('message', done, { once: true }));
  signal.throwIfAborted();
  const helper = new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module', name: 'helper' });
  signal.addEventListener('abort', () => helper.terminate());
  return askForRest(helper).finally(() => helper.terminate());
}

function hire(): Crew {
  const work = new AbortController();
  const builder = new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module' });
  const rest = navigator.hardwareConcurrency > 2 ? getHelp(builder, work.signal) : null;
  // A helper can fail before anybody listens.
  rest?.catch(() => undefined);
  const dismiss = () => {
    builder.terminate();
    work.abort();
  };
  return { builder, rest, dismiss };
}

/** Calls the workers before the scene needs them. */
export function hireAhead(signal: AbortSignal) {
  const crew = (waiting = hire());
  const leave = () => {
    if (waiting !== crew) return;
    waiting = null;
    crew.dismiss();
  };
  // The builder can fail before anybody listens. Then the scene calls another one, and hears of it.
  crew.builder.addEventListener('error', leave, { once: true });
  signal.addEventListener('abort', leave);
}

/** The workers that have been called already, or new ones: the scene can be opened more than once. */
export function getCrew() {
  const crew = waiting ?? hire();
  waiting = null;
  return crew;
}
