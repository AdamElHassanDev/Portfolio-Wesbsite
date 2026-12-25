// Plays an HLS list in a video: with the browser's own player if it has one, otherwise with a library.

/** Safari and new versions of Chrome play HLS themselves. The others load a library of 120 kB. */
let native = document.createElement('video').canPlayType('application/vnd.apple.mpegurl') !== '';

/** Old browsers on Android say they can, but nothing happens. After so many milliseconds the library takes over. */
const LIMIT = 6000;

const library = () => import('hls.js/light');

/** Loads what this browser needs to play a film, and no more. */
export function preparePlayer() {
  if (!native) library().catch(() => {});
}

/** Starts the video. Resolves when its first picture is on the screen. */
const start = (video: HTMLVideoElement, limit = 0) =>
  new Promise<void>((resolve, reject) => {
    video.addEventListener('error', () => reject(video.error ?? new Error('The player gave up.')), { once: true });
    // Browsers from before 2024 may not tell about single pictures.
    if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) video.requestVideoFrameCallback(() => resolve());
    else video.addEventListener('timeupdate', () => resolve(), { once: true });
    video.play().catch(reject);
    if (limit) setTimeout(() => reject(new Error('The player did not start.')), limit);
  });

/**
 * Plays the list and resolves with the first picture. After that, the video sends "error" if the film breaks off.
 * Whoever aborts the signal also empties the video.
 */
export async function open(video: HTMLVideoElement, list: string, signal: AbortSignal) {
  if (native) {
    try {
      video.src = list;
      return await start(video, LIMIT);
    } catch (error) {
      if (signal.aborted || isRefusal(error)) throw error;
    }
  }
  const { default: Hls } = await library();
  signal.throwIfAborted();
  // An older iPhone has only its own player. On a slow line that one was too late this time, but the next film may be in
  // time.
  if (!Hls.isSupported()) throw new Error('This browser has no way to play the film.');
  native = false;
  const hls = new Hls({
    // The security policy of the site allows no worker made from text.
    enableWorker: false,
    startLevel: 0,
    // Seconds ahead: a short film once, a long one never as a whole.
    maxBufferLength: 10,
    maxMaxBufferLength: 10,
  });
  signal.addEventListener('abort', () => hls.destroy());
  hls.on(Hls.Events.ERROR, (_, { fatal }) => {
    if (fatal) video.dispatchEvent(new Event('error'));
  });
  hls.loadSource(list);
  hls.attachMedia(video);
  await start(video);
}

/** iPhones with little battery only start a film when a finger asks for it. */
export const isRefusal = (error: unknown) => error instanceof DOMException && error.name === 'NotAllowedError';
