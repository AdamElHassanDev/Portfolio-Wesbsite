// Arithmetic with boxes: which part of the stage the text leaves free, and which part it hides.
import type { Area } from '../../story/place.ts';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const area = ({ left, top, right, bottom }: Box) => Math.max(0, right - left) * Math.max(0, bottom - top);

const common = (a: Box, b: Box): Box => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom),
});

/** The largest part of `room` that is left when a box takes away one side of it. */
export function freeOf(room: Box, box: Box) {
  if (!area(common(room, box))) return room;
  const sides: Box[] = [
    { ...room, left: box.right },
    { ...room, right: box.left },
    { ...room, top: box.bottom },
    { ...room, bottom: box.top },
  ];
  return sides.reduce((best, side) => (area(side) > area(best) ? side : best));
}

/** With very large letters the text needs nearly everything. The picture keeps a quarter and goes on below the text. */
export function atLeast(free: Box, room: Box, share = 0.25): Box {
  const [width, height] = [(room.right - room.left) * share, (room.bottom - room.top) * share];
  return {
    left: free.left > room.left ? Math.min(free.left, room.right - width) : free.left,
    top: free.top > room.top ? Math.min(free.top, room.bottom - height) : free.top,
    right: free.right < room.right ? Math.max(free.right, room.left + width) : free.right,
    bottom: free.bottom < room.bottom ? Math.max(free.bottom, room.top + height) : free.bottom,
  };
}

/** What can be seen of the stage beside a column or above a sheet. Null when the box leaves more than one side open. */
export function beside(stage: Box, box: Box) {
  const free = freeOf(stage, box);
  const rest = area(stage) - area(free) - area(common(stage, box));
  return free !== stage && rest < area(stage) * 0.003 ? free : null;
}

/** Pixels to the measure of the story: from -1 to 1, upwards. */
export function toArea(box: Box, stage: Box): Area {
  const x = (px: number) => ((px - stage.left) / (stage.right - stage.left)) * 2 - 1;
  const y = (px: number) => 1 - ((px - stage.top) / (stage.bottom - stage.top)) * 2;
  return [x(box.left), y(box.bottom), x(box.right), y(box.top)];
}

export const covers = (a: Box, b: Box, slack = 2) =>
  a.left <= b.left + slack && a.top <= b.top + slack && a.right >= b.right - slack && a.bottom >= b.bottom - slack;
