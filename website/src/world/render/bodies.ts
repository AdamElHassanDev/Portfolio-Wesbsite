// Shapes that move. The rest of the scene is one large mesh that stands still; a body has a matrix of its own, or one for
// every joint. It is lit like everything else: sun or moon with the shadow map, sky, the lamps of the garden, haze.
//
//   const GATE: Model = { make: () => gate().finish(), reach: 3 };           what it looks like
//   await prepare(renderer, [GATE]);                                         once, when the first picture is there
//   frame.bodies = [{ model: GATE, joints: [placed(hinge, angle, 1)] }];     in every picture that shows it
//
// The shape is made with Shapes, and paint() says for each piece what it is made of and which joint moves it: joint 0 is
// the first matrix in the list. Until a model is prepared, the pictures leave its bodies out. What is outside of the
// picture costs nothing, and all bodies of a model are drawn in one go.
//
// This file is a script of its own together with its shaders. Load it with import() when the scene stands, so that the
// first picture does not wait for it.
import type { Matrix, Vec } from '../math.ts';
import { breathe, compile, mesh, ready, set, texture, type Mesh, type Program, type Value } from './gl.ts';
import type { Renderer } from './renderer.ts';
import { BODY, BODY_DEPTH, JOINTS, PLAIN_BODY } from './shaders/bodies.ts';
import { lighter } from './shaders/common.ts';
import type { Paint, Shape } from './shapes.ts';
import { UNIT } from './units.ts';

/**
 * How much something matters: 1 comes always, 2 is small and only comes where the full programs run, not with the simple
 * ones for weak graphics cards, 3 is far away and stays out as well while a device draws fewer leaves.
 */
export type Rank = 1 | 2 | 3;

/** Who is heard when the sounds are on. */
export type Voice = 'hen' | 'pigeon' | 'dog' | 'car' | 'cloth';

export interface Model {
  /** Makes the shape, once. */
  make: () => Shape;
  /** No part of it is ever further away from the origin of its first joint than this, in metres. */
  reach: number;
  /** 1 if nothing is said. The renderer shows everything up to its own rank. */
  rank?: Rank;
  voice?: Voice;
}

export interface Body {
  model: Model;
  /** One matrix for every joint, each from the shape to the scene. */
  joints: Matrix[];
  /**
   * Whether it throws a shadow. All shadows are drawn again whenever such a body moves, so this is only for what stands
   * in the sun and close to the camera.
   */
  casts?: boolean;
  /** Share of the sky that it sees, 1 if nothing is said. Under a roof it is less. */
  sky?: number;
  /** How brightly its own lamps shine, 0 if nothing is said. */
  shine?: number;
  /** The lamps around it if they are not those of the garden: x, y, z and power of one after the other. */
  lamps?: number[];
  /** Below 1 it dissolves, for whatever comes or goes in front of everybody. */
  seen?: number;
}

/** What a piece is made of, as the shader knows it. */
const SURFACE = { matt: 0, gloss: 1, glass: 2, lamp: 3 } as const;

/**
 * The paint of a piece: its colour as in CSS, its surface and the number of its joint. `extra` goes from 0 to 1: how much
 * light a matt piece lets through, how clearly gloss mirrors the sky, how bright a lamp is beside the others.
 */
export const paint = (
  colour: string,
  surface: keyof typeof SURFACE = 'matt',
  joint = 0,
  extra = surface === 'matt' ? 0 : 1,
): Paint => ({ kind: SURFACE[surface] + 8 * joint, colour, extra });

type Ranked = Pick<Renderer, 'gl' | 'rank' | 'corners'>;

/** Whether a renderer shows bodies of this model at present. */
export const isWanted = (renderer: Pick<Ranked, 'rank'>, { rank = 1 }: Model) => rank <= renderer.rank;

/** Makes models ready, one after the other, so that no picture comes late because of them. */
export async function prepare(renderer: Renderer, models: Model[]) {
  renderer.bodies ??= new Bodies(renderer);
  await renderer.bodies.prepare(models);
}

/** Whether a view shows any part of a ball. */
export function shows(view: Matrix, [x, y, z]: Vec, radius: number) {
  const row = (i: number) => [view[i], view[4 + i], view[8 + i], view[12 + i]];
  const w = row(3);
  /** Two sides of the view lie opposite each other. Each is a plane, and the inner side of it counts. */
  const inside = (i: number, side: number) => {
    const [a, b, c, d] = row(i).map((value, k) => w[k] + side * value);
    return a * x + b * y + c * z + d > -radius * Math.hypot(a, b, c);
  };
  return inside(0, 1) && inside(0, -1) && inside(1, 1) && inside(1, -1) && inside(2, 1);
}

/** The light of lamps at a point: the direction where most of it comes from, as long as it is strong, and all of it. */
export function lampsAt([x, y, z]: Vec, lamps: ArrayLike<number>) {
  const sum = [0, 0, 0, 0];
  // Every lamp for every body in every picture: written out, because lists for each of them would take most of the time.
  for (let i = 0; i < lamps.length; i += 4) {
    const power = lamps[i + 3];
    if (!power) continue;
    const dx = lamps[i] - x;
    const dy = lamps[i + 1] - y;
    const dz = lamps[i + 2] - z;
    const far = Math.max(0.1, Math.sqrt(dx * dx + dy * dy + dz * dz));
    const light = power / (Math.PI * far * far);
    sum[0] += (dx * light) / far;
    sum[1] += (dy * light) / far;
    sum[2] += (dz * light) / far;
    sum[3] += light;
  }
  return sum;
}

/** One triangle without any size. */
const SPECK: Model = {
  make: () => ({
    position: new Float32Array(9),
    normal: new Int8Array(12),
    colour: new Uint8Array(12),
    index: Uint32Array.of(0, 1, 2),
  }),
  reach: 1,
};

const placeOf = ({ joints: [m] }: Body): Vec => [m[12], m[13], m[14]];
const sizeOf = ({ joints: [m] }: Body) => Math.hypot(m[0], m[1], m[2]);

/** Three texels for every joint and two more; a row for every body, and so the most that one picture can show. */
const TABLE = { width: JOINTS * 3 + 2, height: 64 };

export class Bodies {
  private readonly renderer: Ranked;
  private readonly gl: WebGL2RenderingContext;
  private readonly body: Program;
  private readonly depth: Program;
  private readonly isReady: Promise<void>;
  private readonly meshes = new Map<Model, Mesh>();
  private readonly table = new Float32Array(TABLE.width * TABLE.height * 4);

  constructor(renderer: Ranked) {
    const { gl, rank } = renderer;
    this.renderer = renderer;
    this.gl = gl;
    this.body = compile(gl, rank > 1 ? BODY : lighter(PLAIN_BODY));
    this.depth = compile(gl, BODY_DEPTH);
    this.isReady = ready(gl, [this.body, this.depth]);
    texture(gl, UNIT.uJoints, {
      ...TABLE,
      inside: gl.RGBA32F,
      format: gl.RGBA,
      type: gl.FLOAT,
      data: null,
      smooth: false,
    });
  }

  async prepare(models: Model[]) {
    const { gl, meshes, renderer } = this;
    await this.isReady;
    for (const model of models) {
      await breathe();
      // A weak graphics card stays one. On all others the rank changes with the number of leaves, so everything is made.
      if (meshes.has(model) || (renderer.rank === 1 && !isWanted(renderer, model))) continue;
      const { position, normal, colour, index } = model.make();
      const attributes = [
        { data: position, size: 3 },
        { data: normal, size: 4, type: gl.BYTE },
        { data: colour, size: 4, type: gl.UNSIGNED_BYTE, normalized: true },
      ];
      meshes.set(model, mesh(gl, attributes, index));
    }
  }

  /**
   * A body for the rehearsal that nobody sees. Some drivers finish a program only when it draws, which would be felt when
   * the first real body comes.
   */
  async speck() {
    await this.prepare([SPECK]);
    return ([x, y, z]: Vec): Body => ({
      model: SPECK,
      joints: [[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]],
      casts: true,
    });
  }

  private seen(bodies: Body[], view: Matrix) {
    const isSeen = (body: Body) =>
      isWanted(this.renderer, body.model) &&
      this.meshes.has(body.model) &&
      shows(view, placeOf(body), sizeOf(body) * body.model.reach);
    return bodies.filter(isSeen).slice(0, TABLE.height);
  }

  /** Those whose shadow falls into the view of the sun. */
  casting(bodies: Body[], view: Matrix) {
    const casting = bodies.filter(({ casts }) => casts);
    return this.seen(casting, view);
  }

  /** Draws them into the shadow map. */
  cast(bodies: Body[], uView: Matrix) {
    this.draw(this.depth, bodies, { uView });
  }

  /** Draws those that are in the picture. `values` are its uniforms, `garden` the lamps there, as `Body.lamps`. */
  show(bodies: Body[], values: Record<string, Value>, garden: ArrayLike<number>) {
    this.draw(this.body, this.seen(bodies, values.uView as Matrix), values, garden);
  }

  private draw(program: Program, bodies: Body[], values: Record<string, Value>, garden?: ArrayLike<number>) {
    if (!bodies.length) return;
    const { gl, table } = this;
    const models = new Map<Model, Body[]>();
    for (const body of bodies) models.set(body.model, [...(models.get(body.model) ?? []), body]);
    const list = [...models.values()].flat();
    list.forEach((body, row) => this.write(row * TABLE.width * 4, body, garden));
    gl.activeTexture(gl.TEXTURE0 + UNIT.uJoints);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TABLE.width, list.length, gl.RGBA, gl.FLOAT, table);
    gl.useProgram(program.program);
    set(gl, program, { ...values, uJoints: UNIT.uJoints });
    let uFirst = 0;
    for (const [model, { length }] of models) {
      const { vao, count } = this.meshes.get(model)!;
      set(gl, program, { uFirst });
      this.renderer.corners += count * length;
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0, length);
      uFirst += length;
    }
  }

  /** One row of the table. */
  private write(start: number, body: Body, garden?: ArrayLike<number>) {
    const { table } = this;
    body.joints.forEach((m, joint) => {
      for (let row = 0; row < 3; row++)
        for (let column = 0; column < 4; column++) table[start + joint * 12 + row * 4 + column] = m[column * 4 + row];
    });
    if (!garden) return;
    const { sky = 1, shine = 0, seen = 1 } = body;
    table.set([...lampsAt(placeOf(body), body.lamps ?? garden), sky, shine, seen], start + JOINTS * 12);
  }
}
