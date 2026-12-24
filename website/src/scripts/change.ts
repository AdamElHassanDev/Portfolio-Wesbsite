const still = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Changes the window in one soft step, where the browser can do that and the reader has nothing against movement.
 * `from` and `to` are the same thing before and after the change: it moves from one place to the other.
 */
export function change(update: () => void, from?: HTMLElement, to?: HTMLElement) {
  if (still.matches || !('startViewTransition' in document)) return update();
  from?.style.setProperty('view-transition-name', 'moving');
  const transition = document.startViewTransition(() => {
    from?.style.removeProperty('view-transition-name');
    update();
    to?.style.setProperty('view-transition-name', 'moving');
  });
  // A reader who is faster than the movement skips it, and that is no mistake.
  transition.ready.catch(() => {});
  void transition.finished.finally(() => to?.style.removeProperty('view-transition-name'));
}
