// At the beginning of a visit the button for the sounds is large and says what it is good for. Then it goes to its place, so
// everybody has seen where it is.
import { remember, wasWanted } from './sound.ts';

/** Milliseconds for reading it, and for the way to its place. */
const [READING, LEAVING] = [7000, 500];
/** Whatever a visitor does ends it. Scrolling alone says nothing: the page also moves with the day. */
const DEEDS = ['pointerdown', 'wheel', 'keydown'];

const root = document.documentElement;

/**
 * Once in a visit. Once more when the sounds were on, but this browser wants a new press for them, as a phone does after a
 * refresh. Whoever does not press then has heard enough. Without storage it would come on every page, so it does not come.
 */
function isWelcome() {
  const wasOn = wasWanted();
  remember(false);
  try {
    const isKnown = !!sessionStorage.getItem('sound-invited');
    sessionStorage.setItem('sound-invited', 'yes');
    return wasOn || !isKnown;
  } catch {
    return false;
  }
}

/** Begins when the scene can be seen. The sounds are off, and the button is there if this browser has any. */
export function invite(signal: AbortSignal) {
  const button = document.querySelector<HTMLElement>('[data-sound]');
  const [icon, word] = [button?.querySelector('svg'), button?.querySelector('span')];
  if (!button || !icon || !word || button.hidden) return;
  const [usual, words] = [word.textContent, button.dataset.invite ?? ''];
  const over = new AbortController();
  let timer = 0;

  const say = (text: string) => {
    word.textContent = text;
    button.setAttribute('aria-label', text);
  };

  /** Shrinks to its place. On the picture it is a tab that becomes shorter, and below it only the sign moves. */
  function end() {
    watcher.disconnect();
    clearTimeout(timer);
    over.abort();
    if (!button || !icon || !word || !('inviting' in root.dataset)) return;
    const [from, wide] = [icon.getBoundingClientRect(), button.offsetWidth];
    delete root.dataset.inviting;
    say(usual);
    if (button.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const how = { duration: LEAVING, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' };
    const to = icon.getBoundingClientRect();
    if (getComputedStyle(button).flexDirection === 'row')
      button.animate({ inlineSize: [`${wide}px`, `${button.offsetWidth}px`] }, how);
    else icon.animate({ transform: [`translate(${from.x - to.x}px, ${from.y - to.y}px)`, 'none'] }, how);
    word.animate({ opacity: [0, 0, 1] }, how);
  }

  /** A finger on the button itself comes before its click, which has to find the button where it was. */
  const act = ({ target }: Event) => {
    if (!(target instanceof Node && button.contains(target))) end();
  };

  function begin() {
    if (!button || !('ready' in root.dataset)) return;
    watcher.disconnect();
    // Somebody has been quicker.
    if (button.hidden || button.getAttribute('aria-pressed') === 'true') return;
    // Whoever goes through the page with the keyboard needs the names that it would cover.
    if (document.querySelector(':focus-visible') || !isWelcome()) return;
    root.dataset.inviting = '';
    say(words);
    button.animate({ opacity: [0, 1] }, LEAVING);
    timer = window.setTimeout(end, READING);
    for (const deed of DEEDS) window.addEventListener(deed, act, { capture: true, passive: true, signal: over.signal });
    button.addEventListener('click', end, { signal: over.signal });
  }

  const watcher = new MutationObserver(begin);
  watcher.observe(root, { attributeFilter: ['data-ready'] });
  signal.addEventListener('abort', end);
  begin();
}
