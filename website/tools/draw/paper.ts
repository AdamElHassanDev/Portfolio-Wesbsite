// Draws a model from one point of view: finds its lines, keeps the visible ones and joins them into strokes.
import { DepthPicture } from './depth.ts';
import { edges } from './edges.ts';
import { join, type Stroke } from './join.ts';
import type { Look, Model, Point } from './model.ts';
import { COMPLETE, choose, visible, visibleArcs, visibleFlat, type Arc, type Hand, type Piece } from './pen.ts';
import type { View } from './view.ts';

/** Something drawn directly on the sheet: its outline hides what is behind it. */
export interface Flat extends Look {
  shape: Point[];
  near: number;
  strokes?: Point[][];
  arcs?: Arc[];
}

export interface Picture {
  /** One list of strokes for each hand that drew. */
  levels: Stroke[][];
  /** Trees and bushes: rows of arcs. */
  crowns: { size: number; rows: Arc[][] }[];
}

/** The side of a square as large as the shape. */
export function sizeOf(shape: Point[]) {
  const [x, y] = [shape.map((p) => p[0]), shape.map((p) => p[1])];
  return Math.sqrt((Math.max(...x) - Math.min(...x)) * (Math.max(...y) - Math.min(...y)));
}

/** The first of the `hands` draws the picture; every other one adds what the one before had no room for. */
export function draw(model: Pick<Model, 'solids' | 'lines'>, view: View, hands: Hand[], flats: Flat[] = []): Picture {
  // What is too small for all hands must not hide anything either.
  const smallest = Math.min(...hands.map((h) => h.smallest ?? 0)) * view.sheet.pixel;
  const solids = model.solids
    .map((solid) => ({ solid, size: view.extent(solid.faces.flat()) }))
    .filter(({ solid: { silent, rank = 0 }, size }) => size && (silent || size >= smallest || rank >= COMPLETE));
  const depth = new DepthPicture(view.sheet);
  solids.forEach(({ solid }, i) => solid.faces.forEach((face) => depth.add(view, face, i)));
  for (const { shape, near } of flats) depth.addFlat(shape, near);

  const pieces: Piece[] = [];
  for (const { solid, size } of solids) {
    const { faces, crease = 25, silent, ...look } = solid;
    if (silent) continue;
    for (const points of edges(faces, view.eye, crease))
      pieces.push(...visible({ points, edge: true, size, solid, ...look }, view, depth));
  }
  for (const line of model.lines)
    pieces.push(...visible({ edge: false, size: view.extent(line.points), ...line }, view, depth));
  for (const { strokes = [], near, weight, round, rank } of flats)
    for (const points of strokes) pieces.push(...visibleFlat(points, near, { weight, round, rank }, depth));

  return {
    levels: choose(pieces, view.sheet, hands).map((level) => join(level, 2 * view.sheet.pixel)),
    crowns: flats.flatMap(({ arcs, near, shape }) => {
      return arcs ? [{ size: sizeOf(shape), rows: visibleArcs(arcs, near, depth) }] : [];
    }),
  };
}
