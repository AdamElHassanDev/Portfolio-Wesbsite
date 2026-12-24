// The two buttons and the count of our work. Without this script the row is scrolled by hand, and nothing is missing.

const still = matchMedia('(prefers-reduced-motion: reduce)');
/** Milliseconds without movement after which the row has come to rest. */
const REST = 120;

function connect(section: HTMLElement) {
  const row = section.querySelector<HTMLElement>('[data-row]')!;
  const items = [...row.children] as HTMLElement[];
  const last = items.length - 1;
  const count = section.querySelector('[data-count]')!;
  const buttons = [...section.querySelectorAll<HTMLButtonElement>('button[data-step]')];
  /** Arabic runs from right to left, and there browsers count to the left with negative numbers. */
  const side = document.dir === 'rtl' ? -1 : 1;

  /** How far the row is scrolled when each item stands in the middle, or as close to it as the ends of the row allow. */
  let places: number[] = [];
  let end = 0;
  /** The page comes with the first one. */
  let current = 0;
  /** The item on its way to the middle, until the row has arrived. */
  let target: number | undefined;
  let timer = 0;
  let isSeen = false;

  /** The browser waits with everything that the row hides. Asked for here, the next pictures are there in time. */
  function load() {
    if (!isSeen) return;
    items.forEach((item, at) => {
      const isNext = at >= current - 1 && at <= current + 2;
      for (const image of item.querySelectorAll('img')) {
        // All previews together are only a few hundred bytes, and with them no place is ever empty.
        const isPreview = !image.alt;
        // Of a film in two shapes one is hidden, and has no width.
        if (image.offsetWidth && (isNext || isPreview)) image.loading = 'eager';
      }
    });
  }

  function show(at: number) {
    if (at === current) return;
    current = at;
    count.textContent = String(at + 1);
    for (const button of buttons)
      button.setAttribute('aria-disabled', String(at === (button.dataset.step === '1' ? last : 0)));
    load();
  }

  /** At the ends of the row several items share one place. The first and the last one stand for it. */
  const ends = (at: number) => (places[at] <= 1 ? 0 : places[at] >= end - 1 ? last : at);

  function find() {
    const now = side * row.scrollLeft;
    const far = places.map((place) => Math.abs(place - now));
    return ends(far.indexOf(Math.min(...far)));
  }

  function measure() {
    end = row.scrollWidth - row.clientWidth;
    places = items.map(({ offsetLeft, offsetWidth }) => {
      const middle = side * (offsetLeft + offsetWidth / 2 - row.clientWidth / 2);
      return Math.min(Math.max(middle, 0), end);
    });
    // Where everything fits into the window there is nothing to press.
    section.toggleAttribute('data-moves', end > 1);
    show(find());
    load();
  }

  /** Waits until the row has come to rest. */
  function arrive() {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      target = undefined;
      show(find());
    }, REST);
  }

  function go(at: number, behavior: ScrollBehavior = still.matches ? 'instant' : 'smooth') {
    if (!items[at]) return;
    target = ends(at);
    show(target);
    row.scrollTo({ left: side * places[target], behavior });
    arrive();
  }

  function step(by: number) {
    const from = target ?? current;
    let next = from + by;
    while (items[next + by] && Math.abs(places[next] - places[from]) <= 1) next += by;
    go(next);
  }

  // By itself a browser brings an item only to the edge of the row, and from there the row may snap back.
  /** For links such as #work-solar. */
  const follow = () =>
    go(
      items.findIndex(({ id }) => id && location.hash === `#${id}`),
      'instant',
    );
  const itemOf = (inner: EventTarget | null) => items.findIndex((item) => item.contains(inner as Node));

  measure();
  follow();
  new ResizeObserver(measure).observe(row);
  // The second one also hears when the same link is pressed again.
  for (const name of ['hashchange', 'popstate']) addEventListener(name, follow);
  row.addEventListener('focusin', ({ target: inner }) => {
    if ((inner as Element).matches(':focus-visible')) go(itemOf(inner), 'instant');
  });
  row.addEventListener('click', ({ target: inner }) => go(itemOf(inner)));

  for (const button of buttons) button.addEventListener('click', () => step(Number(button.dataset.step)));
  const isPassive = { passive: true };
  row.addEventListener(
    'scroll',
    () => {
      if (target === undefined) show(find());
      arrive();
    },
    isPassive,
  );
  // A hand on the row is stronger than the button before it.
  for (const name of ['pointerdown', 'wheel', 'keydown'])
    row.addEventListener(name, () => (target = undefined), isPassive);

  new IntersectionObserver((entries, observer) => {
    if (!entries.at(-1)!.isIntersecting) return;
    observer.disconnect();
    isSeen = true;
    load();
  }).observe(row);
}

for (const section of document.querySelectorAll<HTMLElement>('[data-jobs]')) connect(section);
