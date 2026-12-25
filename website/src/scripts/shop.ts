// Opens the small shop to try, when somebody comes near it. Until then, and wherever its script gets lost, it is a picture
// of an order that has been through, with a sentence at every place.

/** So far away, in heights of the window, it begins to load. */
const NEAR = '100% 0px';
/** A line on which nothing comes for so many milliseconds hangs. */
const PATIENCE = 8000;

const section = document.querySelector<HTMLElement>('[data-shop]')!;
/** The sentences instead of the buttons. */
const toPicture = () => (section.dataset.still = '');

const near = new IntersectionObserver(
  (entries) => {
    if (!entries.at(-1)!.isIntersecting) return;
    near.disconnect();
    const hanging = setTimeout(toPicture, PATIENCE);
    import('./shop/open.ts')
      .then(({ open }) => {
        delete section.dataset.still;
        open(section);
      })
      .catch(toPicture)
      .finally(() => clearTimeout(hanging));
  },
  { rootMargin: NEAR },
);
near.observe(section);

// A module, so its names are its own.
export {};
