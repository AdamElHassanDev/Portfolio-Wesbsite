// The large view of the photos: one in the whole window, the others beside it, for fingers, keys and the mouse.
// Without this script a photo is a link to its largest file.
import { change } from './change.ts';

const page = document.querySelector<HTMLElement>('[data-jobs]')!;
const dialog = page.querySelector('dialog')!;
const track = dialog.querySelector<HTMLElement>('[data-track]')!;
const caption = dialog.querySelector('p')!;
const arrows = [...dialog.querySelectorAll<HTMLButtonElement>('[data-step]')];
const links = [...page.querySelectorAll<HTMLAnchorElement>('figure a')];
const captions = links.map((link) => link.nextElementSibling!.textContent);
const keys: Record<string, number> =
  document.dir === 'rtl' ? { ArrowRight: -1, ArrowLeft: 1 } : { ArrowRight: 1, ArrowLeft: -1 };
let photos: HTMLElement[] = [];
let current = 0;

/** Shows the same part of the picture as the page does, and asks for a file of the right size. */
function fit(photo: HTMLElement, at: number) {
  const link = links[at];
  const ratio = link.clientWidth / link.clientHeight;
  photo.toggleAttribute('data-tall', ratio < 1);
  photo.style.setProperty('--ratio', String(ratio));
  photo.style.setProperty('--from', getComputedStyle(link).getPropertyValue('--from'));
  for (const file of photo.querySelectorAll<HTMLSourceElement | HTMLImageElement>('picture > *'))
    file.sizes = `${Math.ceil(Math.min(innerWidth, innerHeight * ratio))}px`;
}

/** The photo again, for the whole window. Until its larger file is there it shows what the page shows. */
function enlarge(link: HTMLAnchorElement, at: number) {
  const shown = link.querySelector<HTMLImageElement>('picture img')!;
  const loaded = shown.complete && shown.naturalWidth > 0;
  const first = new Image();
  first.alt = '';
  first.decoding = 'sync';
  first.src = loaded ? shown.currentSrc : link.querySelector('img')!.src;
  first.toggleAttribute('data-blurred', !loaded);

  const photo = document.createElement('div');
  photo.dataset.photo = '';
  photo.append(first, shown.parentElement!.cloneNode(true));
  fit(photo, at);
  return photo;
}

function fill() {
  photos = links.map(enlarge);
  arrivals.disconnect();
  track.replaceChildren(
    ...photos.map((photo, at) => {
      const place = document.createElement('div');
      place.dataset.place = String(at);
      place.append(photo);
      arrivals.observe(place);
      return place;
    }),
  );
}

/** Says which photo is shown and where the arrows lead. */
function announce(at: number) {
  current = at;
  caption.textContent = captions[at];
  for (const arrow of arrows) {
    const next = captions[at + Number(arrow.dataset.step)];
    arrow.setAttribute('aria-label', next ?? '');
    arrow.disabled = !next;
  }
}

const arrivals = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries)
      if (isIntersecting) announce(Number((target as HTMLElement).dataset.place));
  },
  { root: track, threshold: 0.6 },
);

const turnTo = (at: number) => track.scrollTo({ left: photos[at].parentElement!.offsetLeft, behavior: 'instant' });

function open(at: number) {
  fill();
  announce(at);
  const show = () => {
    dialog.showModal();
    turnTo(at);
  };
  change(show, links[at], photos[at]);
}

function close() {
  const link = links[current];
  link.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  const hide = () => {
    dialog.close();
    link.focus({ preventScroll: true });
  };
  change(hide, photos[current], link);
}

function step(by: number) {
  const next = current + by;
  if (!links[next]) return;
  announce(next);
  change(() => turnTo(next));
}

/** A press on a photo opens it large. */
function connect(link: HTMLAnchorElement, at: number) {
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', (event) => {
    // With one of these keys the reader wants the file in a new tab or window.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(at);
  });
}

// In browsers without dialogs the photos stay plain links.
if ('showModal' in dialog) links.forEach(connect);
for (const arrow of arrows) arrow.addEventListener('click', () => step(Number(arrow.dataset.step)));
dialog.querySelector('[data-close]')!.addEventListener('click', close);
dialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  close();
});
track.addEventListener('click', (event) => {
  if (!(event.target as Element).closest('[data-photo]')) close();
});
document.addEventListener('keydown', (event) => {
  if (!dialog.open || !keys[event.key] || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  step(keys[event.key]);
});
// A phone that is turned over shows the page differently.
addEventListener('resize', () => {
  if (!dialog.open) return;
  photos.forEach(fit);
  turnTo(current);
});
