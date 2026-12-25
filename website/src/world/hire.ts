// Calls the workers that build the scene. Their script comes from the server, as the script of the scene does, and asked
// for one after the other each of them would cost a way there and back. So the page calls them with the scene, and they
// begin before the scene is ready to take what they make.
import type { Language } from '../i18n/languages.ts';
import type { Built } from './index.ts';
import type { Rest } from './parts.ts';
import type { Frame } from './render/frame.ts';

/** What a worker is asked for. How many windows the block of flats has depends on the screen. */
export type Task =
  | { half: 'base'; block: Frame['block']; isWeak: boolean }
  /** `isLast` begins with the last share. */
  | { half: 'rest'; language: Language; isLast: boolean };

/** The rest comes in shares, each with its number, so two workers can share them out without a word to each other. */
export interface Share {
  number: number;
  of: number;
  made: Partial<Rest>;
}

export interface Crew {
  /** Makes the base. It begins with it as soon as it is here, before it is asked. */
  builder: Worker;
  /** Shares of the rest, from whoever was first. */
  shares: Map<number, Share>;
  /** Resolves when all of them are there, and rejects when the helper has failed. Two cores have no time for one. */
  rest: Promise<Rest> | null;
  /** They have made enough. */
  stop: () => void;
  /**
   * Nobody needs them any more. The page waits for the end of each of them, and that one waits for the driver of the
   * graphics card: while the driver works on the programs this would hold the page up for a second.
   */
  dismiss: () => void;
}

/** Called, and not asked for anything yet. */
let waiting: Crew | null = null;

/** Gives a worker its task and listens to it until `isDone`. */
const ask = <Answer>(worker: Worker, task: Task, isDone: (answer: Answer) => boolean) =>
  new Promise<Answer>((resolve, reject) => {
    // The first word of a worker is empty. Instead of an answer, it can send the reason why there is none.
    worker.onmessage = ({ data }: MessageEvent<Answer | string | null>) => {
      if (typeof data === 'string') reject(new Error(data));
      else if (data && isDone(data)) resolve(data);
    };
    worker.onerror = () => reject(new Error('the builder of the scene did not start'));
    worker.postMessage(task);
  });

export const askForBase = (worker: Worker, block: Frame['block'], isWeak: boolean) =>
  ask<Built>(worker, { half: 'base', block, isWeak }, () => true);

/** What another worker has brought already counts as well. */
export async function askForRest(worker: Worker, shares: Crew['shares'], isLast: boolean): Promise<Rest> {
  const language = document.documentElement.lang as Language;
  await ask<Share>(worker, { half: 'rest', language, isLast }, (share) => {
    shares.set(share.number, share);
    return shares.size === share.of;
  });
  return Object.assign({}, ...[...shares.values()].map(({ made }) => made)) as Rest;
}

function hire(): Crew {
  const builder = new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module' });
  const workers = [builder];
  let isStopped = false;
  const shares: Crew['shares'] = new Map();
  const getHelp = async () => {
    // The first word of the builder tells that the script is here. A helper called earlier would load it once more.
    await new Promise((done) => builder.addEventListener('message', done, { once: true }));
    if (isStopped) throw new Error('nobody needs help any more');
    const helper = new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module', name: 'helper' });
    workers.push(helper);
    return askForRest(helper, shares, false);
  };
  const rest = navigator.hardwareConcurrency > 2 ? getHelp() : null;
  // A helper can fail before anybody listens.
  rest?.catch(() => undefined);
  const stop = () => {
    isStopped = true;
    for (const worker of workers) worker.postMessage(null);
  };
  const dismiss = () => {
    isStopped = true;
    for (const worker of workers) worker.terminate();
  };
  return { builder, shares, rest, stop, dismiss };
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
