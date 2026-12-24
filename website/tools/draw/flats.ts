// Flat things of the scene as an architect draws them: a field of panels as one surface, a window as one rectangle.
import { add, cross, dot, len, mul, norm, sub, type Vec } from '../../src/world/math.ts';
import type { Quad } from '../../src/world/scene/scene.ts';
import type { Model } from './model.ts';

const place = ({ origin, u, v }: Quad, s: number, t: number): Vec => origin.map((x, k) => x + u[k] * s + v[k] * t);
const normal = ({ u, v }: Quad) => norm(cross(u, v));
const share = (p: Vec, { origin }: Quad, side: Vec) => dot(sub(p, origin), side) / len(side) ** 2;

/** Panels that lie side by side in one plane. */
export function fields(panels: Quad[]): Quad[][] {
  const groups: Quad[][] = [];
  for (const panel of panels) {
    const beside = groups.find(
      ([first]) =>
        dot(normal(first), normal(panel)) > 0.9999 &&
        Math.abs(dot(sub(first.origin, panel.origin), normal(panel))) < 0.02,
    );
    if (beside) beside.push(panel);
    else groups.push([panel]);
  }
  return groups;
}

/** A field of panels is one surface with a thin line between two panels. */
export function field(model: Model, panels: Quad[]) {
  const [first] = panels;
  const starts = (side: Vec) => {
    const all = panels.map((p) => share(p.origin, first, side)).sort((a, b) => a - b);
    return all.filter((s, i) => !i || s - all[i - 1] > 0.5);
  };
  const at = (s: number, t: number) => place(first, s, t);
  const [columns, rows] = [starts(first.u), starts(first.v)];
  const [left, right] = [columns[0], columns[columns.length - 1] + 1];
  const [low, high] = [rows[0], rows[rows.length - 1] + 1];
  model.solid([[at(left, low), at(right, low), at(right, high), at(left, high)]]);
  const between = { rank: 1.5, set: 'panels' };
  for (const s of columns.slice(1)) model.line([at(s, low), at(s, high)], between);
  for (const t of rows.slice(1)) model.line([at(left, t), at(right, t)], between);
}

/** The glass lies this far behind the face of its wall, in metres. */
const DEEP = 0.12;

/** Nobody looks into the rooms: the glass is an even surface. The edge of the wall around it is one closed line. */
export function opening(model: Model, pane: Quad) {
  const corners = [place(pane, 0, 0), place(pane, 1, 0), place(pane, 1, 1), place(pane, 0, 1)];
  model.solid([corners], { silent: true });
  const rim = corners.map((p) => add(p, mul(normal(pane), DEEP)));
  model.line([...rim, rim[0]], { rank: 1 });
}

/** Whether something is a part of the window: its frame, its bars or its sill. */
export function isIn(pane: Quad, points: Vec[]) {
  const beside = (p: Vec, side: Vec) => Math.abs(share(p, pane, side) - 0.5) * len(side) < len(side) / 2 + 0.1;
  return points.every(
    (p) => Math.abs(dot(sub(p, pane.origin), normal(pane))) < 0.3 && beside(p, pane.u) && beside(p, pane.v),
  );
}
