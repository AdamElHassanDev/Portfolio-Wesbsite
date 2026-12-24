/**
 * A smooth way through values at given moments. It never overshoots: between two moments it stays between their values.
 * It starts and ends level. An end that is `open` keeps the direction of its last two points instead.
 */
export function track(points: [at: number, value: number][], open = { start: false, end: false }) {
  const steps = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  // How steep the way is at every point: level where it turns round, otherwise the harmonic middle of its two sides.
  const slopes = points.map((_, i) => {
    const [a, b] = [steps[i - 1] ?? 0, steps[i] ?? 0];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  if (open.start) slopes[0] = steps[0];
  if (open.end) slopes[steps.length] = steps[steps.length - 1];
  return (x: number) => {
    let i = 0;
    while (i < points.length - 2 && points[i + 1][0] < x) i++;
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const wide = x1 - x0;
    const s = Math.min(1, Math.max(0, (x - x0) / wide));
    const [r, q] = [1 - s, s * s];
    return (
      y0 * (1 + 2 * s) * r * r + slopes[i] * wide * s * r * r + y1 * q * (3 - 2 * s) - slopes[i + 1] * wide * q * r
    );
  };
}
