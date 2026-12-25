// When the day leaves something out: the ground of the old text goes and the new text comes up while the camera flies, or
// the old picture dissolves into the new one, which moves already. Whoever comes from the photos sees them fade. Nothing
// ever jumps.
import type { Box } from './place.ts';

/** Milliseconds. */
export const DISSOLVE = 480;
const RISE = 420;
const SOFTLY = { duration: DISSOLVE, easing: 'ease-in-out' };

type Paint = (paint: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) => void;

/**
 * Lays something over a canvas and lets it fade. Beside what could be `seen` of the canvas there was the ground of a
 * text, so there it has that colour. What it shows at the place of the picture is up to `inside`. Returns what takes it
 * away at once.
 */
function fade(canvas: HTMLCanvasElement, { left, top, right, bottom }: Box, ground: string, inside: Paint) {
  const old = document.createElement('canvas');
  [old.width, old.height] = [canvas.width, canvas.height];
  const paint = old.getContext('2d');
  if (paint) {
    paint.fillStyle = ground;
    paint.fillRect(0, 0, old.width, old.height);
    const fine = canvas.width / canvas.clientWidth;
    const [x, y, width, height] = [left, top, right - left, bottom - top].map((length) => Math.round(length * fine));
    inside(paint, x, y, width, height);
  }
  canvas.after(old);
  const end = () => {
    old.remove();
    // Safari would keep its memory for a while, and has little for all canvases together.
    old.width = 0;
  };
  old.animate({ opacity: [1, 0] }, { ...SOFTLY, fill: 'forwards' }).onfinish = end;
  return end;
}

/** The ground of a text goes away softly. The picture is as it was. */
export const cover = (canvas: HTMLCanvasElement, seen: Box, ground: string) =>
  fade(canvas, seen, ground, (paint, ...place) => paint.clearRect(...place));

/** Lets a copy of the whole picture fade. The canvas must have been drawn just now. */
export const dissolve = (canvas: HTMLCanvasElement, seen: Box, ground: string) =>
  fade(canvas, seen, ground, (paint, ...place) => paint.drawImage(canvas, ...place, ...place));

/** The words of a chapter. Their ground is there at once, or comes up as well when there was none before. */
export function rise(panel: HTMLElement, isBare: boolean) {
  if (isBare) panel.animate({ opacity: [0, 1] }, SOFTLY);
  for (const words of panel.children)
    words.animate({ opacity: [0, 1], transform: ['translateY(1rem)', 'none'] }, { duration: RISE, easing: 'ease-out' });
}

/**
 * The photos and whatever else follows the day go softly too. The page has left them behind by so many pixels, so they
 * are held where they were.
 */
export function vanish(way: number) {
  const place = `translateY(${way}px)`;
  for (const part of document.querySelectorAll('[data-chapter] ~ :not([data-chapter]), body > footer'))
    part.animate({ opacity: [1, 0], transform: [place, place], pointerEvents: ['none', 'none'] }, SOFTLY);
}
