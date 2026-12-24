import type { Writable } from 'node:stream';
import { setTimeout as wait } from 'node:timers/promises';

export interface Line {
  /** Thousands of bytes a second, for everything together. */
  rate?: number;
  /** Milliseconds before every answer begins. */
  delay?: number;
}

/** About one packet, so that several answers arrive side by side as on a real line. */
const PIECE = 1400;

/** A connection that all answers share, as slow as asked. */
export function createLine({ rate = Infinity, delay = 0 }: Line) {
  const size = rate === Infinity ? Infinity : PIECE;
  let free = 0;
  return async (body: Buffer, to: Writable) => {
    if (delay) await wait(delay);
    for (let at = 0; at < body.length && !to.destroyed; at += size) {
      const piece = body.subarray(at, at + size);
      free = Math.max(free, performance.now()) + piece.length / rate;
      const early = free - performance.now();
      if (early > 1) await wait(early);
      to.write(piece);
    }
    to.end();
  };
}
