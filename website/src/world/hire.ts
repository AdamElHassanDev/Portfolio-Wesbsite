// Calls the workers that build the scene. Their script comes from the server, as the script of the scene does, and asked
// for one after the other each of them would cost a way there and back. So the page calls the first one with the scene.

/** Called, and not at work yet. */
let waiting: Worker | null = null;

const hire = () => new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module' });

/** Calls the worker before the scene needs it. */
export function hireAhead(signal: AbortSignal) {
  waiting = hire();
  // It can fail before anybody listens. Then the scene calls another one, and hears of it.
  waiting.addEventListener('error', () => (waiting = null), { once: true });
  signal.addEventListener('abort', () => waiting?.terminate());
}

/** The worker that has been called already, or a new one: the scene can be opened more than once. */
export function getBuilder() {
  const builder = waiting ?? hire();
  waiting = null;
  return builder;
}

/** A second worker, called when the work begins: the script is here by then. Two cores have no time for it. */
export const getHelper = () =>
  navigator.hardwareConcurrency > 2
    ? new Worker(new URL('./parts.worker.ts', import.meta.url), { type: 'module', name: 'helper' })
    : null;
