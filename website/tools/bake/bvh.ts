// A tree of boxes over all triangles, laid out for the graphics card: two texels a node.

export interface Tree {
  nodes: Float32Array<ArrayBuffer>;
  /** Triangles in the order the leaves of the tree use them. */
  order: Uint32Array<ArrayBuffer>;
}

const BINS = 16;

type Box = { low: number[]; high: number[] };
const empty = (): Box => ({ low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] });
const surface = ({ low, high }: Box) => {
  const [x, y, z] = [high[0] - low[0], high[1] - low[1], high[2] - low[2]];
  return x < 0 ? 0 : x * y + y * z + z * x;
};

/** `triangles` holds nine numbers for each triangle. */
export function buildTree(triangles: Float32Array): Tree {
  const n = triangles.length / 9;
  const low = new Float32Array(n * 3);
  const high = new Float32Array(n * 3);
  const middle = new Float32Array(n * 3);
  const order = Uint32Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < n * 3; i++) {
    const [t, k] = [Math.floor(i / 3) * 9, i % 3];
    const corners = [triangles[t + k], triangles[t + 3 + k], triangles[t + 6 + k]];
    low[i] = Math.min(...corners);
    high[i] = Math.max(...corners);
    middle[i] = (low[i] + high[i]) / 2;
  }
  const grow = (box: Box, t: number) => {
    for (let k = 0; k < 3; k++) {
      box.low[k] = Math.min(box.low[k], low[t * 3 + k]);
      box.high[k] = Math.max(box.high[k], high[t * 3 + k]);
    }
  };

  const nodes = new Float32Array(n * 2 * 8);
  let used = 0;

  function split(from: number, to: number): number {
    const me = used++;
    const o = me * 8;
    const count = to - from;
    const box = empty();
    const centres = empty();
    for (let i = from; i < to; i++) {
      grow(box, order[i]);
      for (let k = 0; k < 3; k++) {
        centres.low[k] = Math.min(centres.low[k], middle[order[i] * 3 + k]);
        centres.high[k] = Math.max(centres.high[k], middle[order[i] * 3 + k]);
      }
    }
    for (let k = 0; k < 3; k++) {
      nodes[o + k] = box.low[k] - 1e-4;
      nodes[o + 4 + k] = box.high[k] + 1e-4;
    }
    const best = count > 2 ? cheapest(from, to, box, centres) : null;
    if (!best && count <= 6) {
      nodes[o + 3] = from;
      nodes[o + 7] = count;
      return me;
    }
    let half = best ? partition(from, to, best.axis, best.at) : from;
    if (half === from || half === to) {
      const axis = [0, 1, 2].sort((p, q) => centres.high[q] - centres.low[q] - (centres.high[p] - centres.low[p]))[0];
      order.set(
        [...order.subarray(from, to)].sort((p, q) => middle[p * 3 + axis] - middle[q * 3 + axis]),
        from,
      );
      half = (from + to) >> 1;
    }
    split(from, half);
    nodes[o + 3] = split(half, to);
    return me;
  }

  /** Tries sixteen places on each axis and keeps the one that rays have to test least. */
  function cheapest(from: number, to: number, box: Box, centres: Box) {
    const count = to - from;
    let best: { axis: number; at: number } | null = null;
    let cost = count * surface(box);
    for (let axis = 0; axis < 3; axis++) {
      const wide = centres.high[axis] - centres.low[axis];
      if (wide < 1e-6) continue;
      const bins = Array.from({ length: BINS }, () => ({ count: 0, box: empty() }));
      for (let i = from; i < to; i++) {
        const bin =
          bins[Math.min(BINS - 1, Math.floor(((middle[order[i] * 3 + axis] - centres.low[axis]) / wide) * BINS))];
        bin.count++;
        grow(bin.box, order[i]);
      }
      const sweep = (list: typeof bins) => {
        const sum = empty();
        let c = 0;
        return list.map((bin) => {
          for (let k = 0; k < 3; k++) {
            sum.low[k] = Math.min(sum.low[k], bin.box.low[k]);
            sum.high[k] = Math.max(sum.high[k], bin.box.high[k]);
          }
          c += bin.count;
          return { c, cost: c * surface(sum) };
        });
      };
      const left = sweep(bins);
      const right = sweep([...bins].reverse()).reverse();
      for (let j = 0; j < BINS - 1; j++) {
        const total = 0.6 * surface(box) + left[j].cost + right[j + 1].cost;
        if (left[j].c && left[j].c < count && total < cost) {
          cost = total;
          best = { axis, at: centres.low[axis] + (wide * (j + 1)) / BINS };
        }
      }
    }
    return best;
  }

  function partition(from: number, to: number, axis: number, at: number) {
    let [i, j] = [from, to - 1];
    while (i <= j) {
      if (middle[order[i] * 3 + axis] < at) i++;
      else {
        [order[i], order[j]] = [order[j], order[i]];
        j--;
      }
    }
    return i;
  }

  split(0, n);
  return { nodes: nodes.slice(0, used * 8), order };
}
