import { add, mul, type Vec } from '../math.ts';

/** Points along a soft curve from the first to the last point; the two between them pull it to their side. */
export const curve = ([p, q, s, t]: Vec[], steps: number): Vec[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const [k, m] = [i / steps, 1 - i / steps];
    const [near, far] = [add(mul(p, m ** 3), mul(q, 3 * m * m * k)), add(mul(s, 3 * m * k * k), mul(t, k ** 3))];
    return add(near, far);
  });
