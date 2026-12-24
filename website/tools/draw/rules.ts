// How each shape of the scene is drawn. A pen has two weights and little room: small things become a line or nothing.
import { add, dot, len, sub, type Vec } from '../../src/world/math.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { simple } from './curve.ts';
import { edges } from './edges.ts';
import type { Model } from './model.ts';
import type { Shape } from './record.ts';
import type { View } from './view.ts';

/** Ribs and rims of a round thing that stand out less than this, in pixels, are too fine for the pen. */
const FINE = 2.5;
/** A long thing up to this thickness, in pixels, is one line, and so is the edge of a board. */
const LINE = 4;
const BOARD = 6;
/** Whatever is thinner than this, in metres, is a wire: one line, even right in front of the camera. */
const WIRE = 0.03;
/** Pipes have a few sharp bends, and hanging wires are given by many points. */
const BENDS = 6;
/** What surrounds the house gives way to it. */
const RANK: Record<string, number> = { garden: -1, kitchenGarden: -1, carport: -2 };

/** `set` names the shapes that belong together. */
export function addShape(model: Model, shape: Shape, faces: Vec[][], view: View, set?: string) {
  const { part, kind, style, crease, path, thick = 0, wall, turned, box } = shape;
  const { inside, bulb, roof, concrete, ground: soil } = MATERIAL;
  const material = style.material;
  // Curtains, the dark middle of a cypress, the frames of the single panels, the fence: the pen is too thick for them.
  if (material === inside || material === bulb || (part === 'house' && kind === 'surface')) return;
  if (part === 'plants' && material === soil) return;
  if ((part === 'solar' && kind === 'face') || (part === 'garden' && kind === 'bar')) return;
  if (material === soil || (set && kind === 'face' && part !== 'neighbours'))
    return model.solid(faces, { silent: true });
  if (wall) {
    model.solid(faces, { silent: true });
    return wall.forEach((p, i) => model.line([p, wall[(i + 1) % 4]], { edge: true }));
  }

  /** How long a metre is here, in pixels. */
  const metre = Math.max(...faces.flat().map((p) => view.scale(p))) / view.sheet.pixel;
  if (part === 'neighbours') return neighbour(model, shape, faces, metre, set);
  if (material === concrete && (kind === 'loose' || shape.thing !== undefined))
    return stone(model, shape, faces, metre, view, set);
  if (part === 'land') return model.solid(faces, { silent: true });
  if (part === 'terrace' && metre < CLOSE.chair) return;

  const rank = RANK[part] ?? 0;
  const round = (path?.length ?? 0) > BENDS || kind === 'turned' || kind === 'surface' || kind === 'disc';
  if (path && (thick * metre < LINE || (kind === 'tube' && thick < WIRE))) {
    // A branch inside a crown.
    if (part === 'plants') return;
    if (part === 'house' && thick < 0.017) return;
    return model.line(path, { round, rank: thick < 0.02 && !round ? rank - 1 : rank, set });
  }
  if (material === roof) return model.solid(faces, { crease, hint: 0.4 });
  const look = { crease, round, rank, set };
  if (box && isBoard(box) && len(box.edges[0]) * metre < BOARD) return model.solid([front(box, view.eye)], look);
  // A round thing of which one sees only a part is easily taken for something else.
  const alone = { ...look, set: set ?? (round && !path ? `round ${model.solids.length}` : undefined) };
  if (!turned) return model.solid(faces, alone);
  const profile = simple(turned.profile, (FINE * view.sheet.pixel) / view.scale(turned.centre));
  model.turned(turned.centre, profile, alone, turned.sides);
}

type Box = NonNullable<Shape['box']>;

const isBoard = ({ edges: [thin, thick] }: Box) => len(thick) > len(thin) * 3;

/** The large side of a board that one sees. */
function front({ corner, edges: [thin, thick, long] }: Box, eye: Vec) {
  const beyond = dot(sub(eye, corner), thin) > dot(thin, thin) / 2;
  const from = beyond ? add(corner, thin) : corner;
  return [from, add(from, thick), add(add(from, thick), long), add(from, long)];
}

/** A metre is at least this long, in pixels, where the windows of the neighbours, stones, chairs and pots are drawn. */
const CLOSE = { window: 14, stone: 32, chair: 40 };

/** A house of the neighbours is a plain volume: its walls, its roof and the room on top of it. */
function neighbour(model: Model, { style, kind, box, crease }: Shape, faces: Vec[][], metre: number, set?: string) {
  if (style.material === MATERIAL.farWindow && metre > CLOSE.window) return model.solid(faces, { rank: -3 });
  const [thin, thick] = box?.edges ?? [];
  // Balconies, the edges of floors and the columns on a roof are too small.
  const isFloor = thin && len(thin) < 0.5 && Math.abs(thin[1]) > len(thin) * 0.9;
  if (thin ? isFloor || len(thin) < 0.15 || len(thick) < 0.5 : kind !== 'loose') return;
  model.solid(faces, { crease, rank: -1, set });
}

/** Walls of field stones: always their upper and lower edge, and from nearby some of the stones. */
function stone(model: Model, { kind }: Shape, faces: Vec[][], metre: number, view: View, set?: string) {
  const points = faces.flat();
  const long = Math.max(...points.map((p) => len(p.map((x, k) => x - points[0][k]))));
  if (kind === 'loose' && long > 1.6) return model.solid(faces, { crease: 60, rank: -1, round: true, loose: 2.5 });
  if (metre < CLOSE.stone) return;
  if (kind === 'box') return model.solid(faces, { set });
  for (const line of edges(faces, view.eye, 60)) model.line(line, { hint: 0.3, rank: -1 });
}
