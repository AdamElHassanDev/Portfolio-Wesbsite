// Finds the lines of a solid shape: where it bends, where it ends, and where it turns away from the camera.
import { RAD, add, cross, dot, len, norm, sub, type Vec } from '../../src/world/math.ts';

interface Edge {
  ends: [number, number];
  normals: Vec[];
  facing: boolean[];
}

/** Pieces that meet at less than this angle are one line. */
const SAME_LINE = Math.cos(50 * RAD);

/** Right for any flat outline, also one with inward corners. */
export function normalOf(face: Vec[]): Vec {
  let sum: Vec = [0, 0, 0];
  for (let i = 1; i < face.length - 1; i++) sum = add(sum, cross(sub(face[i], face[0]), sub(face[i + 1], face[0])));
  return len(sum) < 1e-9 ? [0, 0, 0] : norm(sum);
}

/** `crease` is the angle in degrees from which a bend is a line. */
export function edges(faces: Vec[][], eye: Vec, crease: number): Vec[][] {
  const corners = new Map<string, number>();
  const places: Vec[] = [];
  const corner = (p: Vec) => {
    const key = p.map((x) => Math.round(x * 2000)).join();
    const known = corners.get(key);
    if (known !== undefined) return known;
    corners.set(key, places.length);
    return places.push(p) - 1;
  };

  const found = new Map<string, Edge>();
  for (const face of faces) {
    const normal = normalOf(face);
    if (!len(normal)) continue;
    const facing = dot(normal, sub(eye, face[0])) > 0;
    const ring = face.map(corner);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      if (p === q) return;
      const key = p < q ? `${p},${q}` : `${q},${p}`;
      const edge = found.get(key) ?? { ends: [p, q], normals: [], facing: [] };
      edge.normals.push(normal);
      edge.facing.push(facing);
      found.set(key, edge);
    });
  }

  const sharp = Math.cos(crease * RAD);
  const shown = [...found.values()].filter(({ normals: [a, b], facing: [p, q] }) => {
    if (!b) return true;
    const bend = dot(a, b);
    return bend < sharp || (p !== q && bend < 0.9999);
  });
  return chains(
    shown.map((edge) => edge.ends),
    places,
  );
}

/** Joins short pieces into lines as long as possible. */
function chains(pieces: [number, number][], places: Vec[]): Vec[][] {
  const at = new Map<number, number[]>();
  pieces.forEach((ends, i) => ends.forEach((p) => at.set(p, [...(at.get(p) ?? []), i])));
  const used = new Set<number>();

  const follow = (line: number[]) => {
    for (;;) {
      const [before, here] = line.slice(-2);
      const ahead = norm(sub(places[here], places[before]));
      let best = { next: -1, piece: -1, straight: SAME_LINE };
      for (const piece of at.get(here) ?? []) {
        if (used.has(piece)) continue;
        const next = pieces[piece][0] === here ? pieces[piece][1] : pieces[piece][0];
        const straight = dot(ahead, norm(sub(places[next], places[here])));
        if (straight > best.straight) best = { next, piece, straight };
      }
      if (best.piece < 0) return line;
      used.add(best.piece);
      line.push(best.next);
    }
  };

  const lines: Vec[][] = [];
  pieces.forEach((ends, i) => {
    if (used.has(i)) return;
    used.add(i);
    lines.push(follow(follow([...ends]).reverse()).map((p) => places[p]));
  });
  return lines;
}
