// Which part of the stage the text leaves free. Measured from the real boxes of the page, but never while it scrolls.
import type { Area } from '../../story/place.ts';

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const area = ({ left, top, right, bottom }: Box) => Math.max(0, right - left) * Math.max(0, bottom - top);
const touch = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** The largest part of `room` that is left when every box takes away one side of it. */
export function freeOf(room: Box, boxes: Box[]) {
  return boxes.reduce((free, box) => {
    if (!touch(free, box)) return free;
    const beside: Box[] = [
      { ...free, left: box.right },
      { ...free, right: box.left },
      { ...free, top: box.bottom },
      { ...free, bottom: box.top },
    ];
    return beside.reduce((best, part) => (area(part) > area(best) ? part : best));
  }, room);
}

/** Pixels to the measure of the story: from -1 to 1, upwards. */
export function toArea(box: Box, stage: Box): Area {
  const x = (px: number) => ((px - stage.left) / (stage.right - stage.left)) * 2 - 1;
  const y = (px: number) => 1 - ((px - stage.top) / (stage.bottom - stage.top)) * 2;
  return [x(box.left), y(box.bottom), x(box.right), y(box.top)];
}

export const covers = (a: Box, b: Box, slack = 2) =>
  a.left <= b.left + slack && a.top <= b.top + slack && a.right >= b.right - slack && a.bottom >= b.bottom - slack;
