// When the day leaves something out: the old picture dissolves into the new one, which moves already, and the new text
// comes up. Nothing ever jumps.
import type { Box } from './place.ts';

/** Milliseconds. */
export const DISSOLVE = 480;
const RISE = 420;
const SOFTLY = { duration: DISSOLVE, easing: 'ease-in-out' };

/**
 * Lays a copy of what a canvas shows over it, and lets the copy fade. The canvas must have been drawn just now. Beside
 * what could be `seen` of it there was the ground of a text, so there the copy has that colour.
 */
export function dissolve(canvas: HTMLCanvasElement, { left, top, right, bottom }: Box, ground: string) {
  const old = document.createElement('canvas');
  [old.width, old.height] = [canvas.width, canvas.height];
  const paint = old.getContext('2d');
  if (paint) {
    paint.fillStyle = ground;
    paint.fillRect(0, 0, old.width, old.height);
    const fine = canvas.width / canvas.clientWidth;
    const [x, y, width, height] = [left, top, right - left, bottom - top].map((length) => Math.round(length * fine));
    paint.drawImage(canvas, x, y, width, height, x, y, width, height);
  }
  canvas.after(old);
  old.animate({ opacity: [1, 0] }, { ...SOFTLY, fill: 'forwards' }).onfinish = () => {
    old.remove();
    // Safari would keep its memory for a while, and has little for all canvases together.
    old.width = 0;
  };
}

/** The words of a chapter. Their ground is there at once, or comes up as well when there was none before. */
export function rise(panel: HTMLElement, isBare: boolean) {
  if (isBare) panel.animate({ opacity: [0, 1] }, SOFTLY);
  for (const words of panel.children)
    words.animate({ opacity: [0, 1], transform: ['translateY(1rem)', 'none'] }, { duration: RISE, easing: 'ease-out' });
}
