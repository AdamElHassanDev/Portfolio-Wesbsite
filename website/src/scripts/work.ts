// Starts the show of our work, when somebody comes near it. Without it everything is a list of pictures: for visitors
// who want less movement or less data, on a poor line (boot.js finds out), in a very small window, and without scripts.

/** So far away, in heights of the window, it begins to load. */
const NEAR = '100% 0px';
/** A line on which nothing comes for so many milliseconds hangs. */
const PATIENCE = 8000;

const { dataset } = document.documentElement;
const isCalm = matchMedia('(prefers-reduced-motion: reduce)');
/** styles/work.css says the same. A phone held sideways is often lower than that. */
const isLarge = matchMedia('(min-width: 20rem) and (min-height: 20rem)');
const isWide = matchMedia('(orientation: landscape)');

// An iPhone that saves its battery, or is too warm, starts a film only when a finger asks for it. One press anywhere on the
// page is enough for all of them, when each hears of it at once.
const ask = () => {
  for (const video of document.querySelectorAll<HTMLVideoElement>('[data-film] video')) if (!video.src) video.load();
};
addEventListener('click', ask, { capture: true });

for (const section of document.querySelectorAll<HTMLElement>('[data-work]')) {
  if (dataset.films !== 'play') break;
  /** Ends with the show. */
  let life = new AbortController();
  /** It fills the middle of the window. A busy browser says several things at once, and the last one is true. */
  let isHere = false;
  const here = new IntersectionObserver((entries) => (isHere = entries.at(-1)!.isIntersecting), {
    rootMargin: '-50% 0px',
  });
  here.observe(section);

  /** The list, for good. */
  const toList = () => {
    dataset.films = 'still';
    life.abort();
  };
  const start = () => {
    life.abort();
    if (!isLarge.matches || dataset.films !== 'play') return;
    life = new AbortController();
    const { signal } = life;
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.at(-1)!.isIntersecting) return;
        near.disconnect();
        // When the line fails or hangs, the list needs no script.
        const hanging = setTimeout(toList, PATIENCE);
        import('./work/show.ts')
          .then(({ Show }) => signal.aborted || new Show(section, signal))
          .catch(toList)
          .finally(() => clearTimeout(hanging));
      },
      { rootMargin: NEAR },
    );
    near.observe(section);
    signal.addEventListener('abort', () => near.disconnect());
  };
  /** Somebody turns the phone, and the page has another height now. The same work stays in sight. */
  const stay = () => {
    const lit = isLarge.matches ? null : section.querySelector('[data-lit]');
    if (isHere) (lit ?? section).scrollIntoView({ behavior: 'instant', block: lit ? 'center' : 'start' });
  };
  isLarge.addEventListener('change', start);
  isLarge.addEventListener('change', stay);
  isWide.addEventListener('change', stay);
  isCalm.addEventListener('change', () => isCalm.matches && toList());
  start();
}
