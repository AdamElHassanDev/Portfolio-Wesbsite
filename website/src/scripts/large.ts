// The large view of the photos of our work: one in the whole window, the others beside it, for fingers, keys and the mouse.
// Without this script a photo is a link to its file.
import { change } from './change.ts';

const section = document.querySelector<HTMLElement>('[data-jobs]')!;
const dialog = section.querySelector('dialog')!;
const track = dialog.querySelector<HTMLElement>('[data-track]')!;
const caption = dialog.querySelector('p')!;
const arrows = [...dialog.querySelectorAll<HTMLButtonElement>('[data-step]')];
const links = [...section.querySelectorAll<HTMLAnchorElement>('a[data-photo]')];
const captions = links.map((link) => link.nextElementSibling!.textContent);
const keys: Record<string, number> =
  document.dir === 'rtl' ? { ArrowRight: -1, ArrowLeft: 1 } : { ArrowRight: 1, ArrowLeft: -1 };
let photos: HTMLElement[] = [];
let current = 0;

/** Gives a photo its own shape, and asks for a file of the right size. */
function fit(photo: HTMLElement) {
  const image = photo.querySelector<HTMLImageElement>('picture img')!;
  const ratio = Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
  photo.toggleAttribute('data-tall', ratio < 1);
  photo.style.setProperty('--ratio', String(ratio));
  for (const file of photo.querySelectorAll<HTMLSourceElement | HTMLImageElement>('picture > *'))
    file.sizes = `${Math.ceil(Math.min(innerWidth, innerHeight * ratio))}px`;
}

/** The whole photo again, for the whole window. Until its larger file is there it shows what the page has of it. */
function enlarge(link: HTMLAnchorElement) {
  const [small, shown] = link.querySelectorAll('img');
  const isPart = link.querySelector<HTMLSourceElement>('[data-upright]');
  const hasLoaded = shown.complete && shown.naturalWidth > 0 && !(isPart && matchMedia(isPart.media).matches);
  const first = new Image();
  first.alt = '';
  first.decoding = 'sync';
  first.src = hasLoaded ? shown.currentSrc : small.src;
  first.toggleAttribute('data-blurred', !hasLoaded);

  const picture = shown.parentElement!.cloneNode(true) as HTMLElement;
  // In the row its class gives it the height of the row.
  picture.removeAttribute('class');
  for (const part of picture.querySelectorAll('[data-upright]')) part.remove();
  const photo = document.createElement('div');
  photo.dataset.large = '';
  photo.append(first, picture);
  fit(photo);
  return photo;
}

function fill() {
  photos = links.map(enlarge);
  arrivals.disconnect();
  track.replaceChildren(
    ...photos.map((photo, at) => {
      const place = document.createElement('div');
      place.dataset.at = String(at);
      place.append(photo);
      arrivals.observe(place);
      return place;
    }),
  );
}

/** Says which photo is shown. An arrow that leads nowhere goes away. */
function announce(at: number) {
  current = at;
  caption.textContent = captions[at];
  const pressed = arrows.find((arrow) => arrow === document.activeElement);
  for (const arrow of arrows) arrow.disabled = !links[at + Number(arrow.dataset.step)];
  // Whoever has pressed it with the keyboard goes on with the other one, and does not fall out of the view.
  if (pressed?.disabled) arrows.find((arrow) => !arrow.disabled)?.focus();
}

const arrivals = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries)
      if (isIntersecting) announce(Number((target as HTMLElement).dataset.at));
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
  const hide = () => {
    dialog.close();
    link.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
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
  if (!(event.target as Element).closest('[data-large]')) close();
});
document.addEventListener('keydown', (event) => {
  if (!dialog.open || !keys[event.key] || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  step(keys[event.key]);
});
// A phone that is turned over has room for a larger photo.
addEventListener('resize', () => {
  if (!dialog.open) return;
  photos.forEach(fit);
  turnTo(current);
});
