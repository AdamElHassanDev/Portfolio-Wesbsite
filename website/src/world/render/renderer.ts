// Puts the scene on the graphics card and draws one picture for a given state.
import {
  RAD,
  TAU,
  UNCHANGED,
  add,
  clamp,
  compass,
  lookAt,
  mix,
  mul,
  multiply,
  norm,
  orthographic,
  perspective,
  smooth,
  sub,
  type Matrix,
  type Vec,
} from '../math.ts';
import { TABLE, coarse, pose } from '../lettering/cable.ts';
import type { Parts } from '../parts.ts';
import { SKY, skyAt } from '../sky.ts';
import { createBlock, spread, type BlockShape } from './block.ts';
import type { Bodies, Body, Rank } from './bodies.ts';
import { sidesOf, type Aim, type Part } from './choice.ts';
import { Dome, type Moment } from './dome.ts';
import type { Camera, Frame } from './frame.ts';
import {
  breathe,
  compile,
  drop,
  isSmall,
  isSoftware,
  mesh,
  ready,
  release,
  set,
  sibling,
  texture,
  type Mesh,
  type Program,
  type Shader,
  type Value,
} from './gl.ts';
import { GROUPS, Selection } from './pieces.ts';
import { RIDGES, highest, ridges, summits } from './ridges.ts';
import { FLARE, GLOW, SKYDOME } from './shaders/air.ts';
import { BLOCK, BLOCK_CARDS, BLOCK_GLOW } from './shaders/block.ts';
import { CABLE, CABLE_DEPTH, CABLE_SHADE } from './shaders/cable.ts';
import { lighter } from './shaders/common.ts';
import { DEPTH, LEAVES, LEAVES_DEPTH } from './shaders/leaves.ts';
import {
  PLAIN_BLOCK,
  PLAIN_CABLE,
  PLAIN_FRONTS,
  PLAIN_HEIGHTS,
  PLAIN_LEAVES,
  PLAIN_LETTERS,
  PLAIN_NEEDLES,
  PLAIN_PANEL,
  PLAIN_SKY,
  PLAIN_SOLIDS,
} from './shaders/plain.ts';
import { DOT, HALO, LETTERS } from './shaders/sign.ts';
import { GLASS, LAYERS, PANEL, SOLID } from './shaders/surfaces.ts';
import type { Shape } from './shapes.ts';
import { CELL } from './storey.ts';
import { groupsOf, spilled } from './spill.ts';
import { strength } from './strength.ts';
import { Leafage, type Thicket } from './thicket.ts';
import { moved, touched } from './touched.ts';
import { UNIT } from './units.ts';

const SHADERS = {
  solid: SOLID,
  panel: PANEL,
  glass: GLASS,
  leaves: LEAVES,
  letters: LETTERS,
  dot: DOT,
  sky: SKYDOME,
  glow: GLOW,
  halo: HALO,
  flare: FLARE,
  cable: CABLE,
  block: BLOCK,
  blockCards: BLOCK_CARDS,
  blockGlow: BLOCK_GLOW,
  depth: DEPTH,
  leavesDepth: LEAVES_DEPTH,
  cableDepth: CABLE_DEPTH,
  cableShade: CABLE_SHADE,
};
type Name = keyof typeof SHADERS | keyof typeof PLAIN_SOLIDS | 'needles' | 'heights' | 'fronts';
/** What a weak graphics card draws instead. */
const PLAIN: Partial<Record<Name, Shader>> = {
  ...SHADERS,
  solid: undefined,
  ...PLAIN_SOLIDS,
  panel: PLAIN_PANEL,
  leaves: PLAIN_LEAVES,
  letters: PLAIN_LETTERS,
  needles: PLAIN_NEEDLES,
  sky: PLAIN_SKY,
  heights: PLAIN_HEIGHTS,
  cable: PLAIN_CABLE,
  block: PLAIN_BLOCK,
  fronts: PLAIN_FRONTS,
};

/** Milliseconds for a million pixels, see strength.ts. A card that needs more gets the plain programs. */
const WEAK = 14;

/** The needles and leaves in the mesh of the sign, see lettering/solid.ts. */
const LEAFY = new Set([66, 67]);

/** Straight lines between points, for values chosen by eye. */
const curve = (points: [number, number][]) => (x: number) => {
  let i = 0;
  while (i < points.length - 2 && points[i + 1][0] < x) i++;
  const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
  return mix(y0, y1, clamp((x - x0) / (x1 - x0)));
};
/** Brightness of sky and sun, and the exposure of the picture, for every height of the sun in degrees. */
const SKY_POWER = curve([
  [-18, 0],
  [-14, 0.0012],
  [-11, 0.0035],
  [-9, 0.008],
  [-7.5, 0.014],
  [-6, 0.024],
  [-5, 0.034],
  [-4, 0.05],
  [-3, 0.076],
  [-2, 0.105],
  [-1, 0.14],
  [0, 0.17],
  [1, 0.19],
  [2.5, 0.21],
  [3, 0.226],
  [6, 0.3],
  [10, 0.35],
  [16, 0.4],
  [30, 0.46],
  [60, 0.5],
]);
const SUN_POWER = curve([
  [-0.5, 0],
  [0.3, 0.35],
  [1, 0.8],
  [2.5, 1.5],
  [3, 1.64],
  [6, 3],
  [10, 3.9],
  [16, 4.4],
  [40, 4.7],
  [60, 5],
]);
const EXPOSURE = curve([
  [-18, 1.7],
  [-9, 1.5],
  [-5, 1.3],
  [-2, 1.1],
  [1, 0.92],
  [3, 0.8],
  [6, 0.62],
  [12, 0.46],
  [22, 0.35],
  [34, 0.3],
  [60, 0.27],
]);

/** So far, as a tangent, the triangles that are chosen reach over the edge of the picture. */
const MARGIN = 0.05;
/** In so many shares a weak card draws the shadow map. */
const SHARES = 3;
/** The light, or what throws the shadow, has moved further than anything moves from one picture to the next. */
const LEAP = 0.5;
const NEAR = 0.4;
const FAR = 5200;

function projection({ fov, shift }: Camera, aspect: number) {
  const p = perspective(fov * RAD, aspect, NEAR, FAR);
  if (shift) [p[8], p[9]] = shift;
  return p;
}
/** The matrix that takes a point of the scene to the screen. */
export const viewOf = (camera: Camera, aspect: number): Matrix =>
  multiply(projection(camera, aspect), lookAt(camera.eye, camera.target));

/** The dusk in our hills has no purple, and its embers are orange instead of red. The shaders do the same to the sky. */
function muted(q: Vec, sunHeight: number): Vec {
  const c = [q[0], q[1] + Math.max(0, Math.min(q[0], q[2]) - q[1]) * 0.85, q[2]];
  c[0] = mix(c[0], Math.min(c[0], c[1] * 0.74), smooth(1.05, 1.6, c[2] / Math.max(c[1], 1e-4)));
  c[1] = Math.max(c[1], c[0] * 0.36);
  c[2] = Math.max(c[2], c[0] * 0.13);
  const grey = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  const k = mix(0.84, 0.34, smooth(6, 30, sunHeight));
  return [mix(grey, c[0], k) * 1.02, mix(grey, c[1], k), mix(grey, c[2], k) * 0.93];
}

/** The apartment block on the graphics card, for one number of windows. */
interface Block {
  columns: number;
  rows: number;
  fronts: Mesh;
  storey: Mesh;
  rest: Mesh;
  cards: Mesh & { count: number };
  grid: WebGLTexture;
  picture: Uint8Array<ArrayBuffer>;
}

/** The shadow map, and the matrix from the scene to it. */
interface Shadow {
  picture: WebGLTexture;
  frame: WebGLFramebuffer;
  view: Matrix;
}

export interface RendererOptions {
  /** Width and height of the shadow map in pixels. */
  shadowSize?: number;
  /** For tests: keeps the last picture readable. */
  keep?: boolean;
  /** Asks the graphics card how strong it is. A weak one gets the same scene for a small part of the work. */
  mayAsk?: boolean;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  readonly parts: Parts;
  /** The part of the canvas that can be seen: left, bottom, width and height in pixels. Nothing else is drawn. */
  window: [number, number, number, number] | null = null;
  /** Pixels of the canvas for one of the screen, along one side, and at least one. Stars and far lamps need it to keep their size. */
  samples = 1;
  /** Share of the leaves that is drawn. The grass stands at the end of the list, so it goes first. */
  leaves = 1;
  /** The least softness of the edge of a shadow, as a share of the shadow map. It is never less than two of its pixels. */
  softest = 0;
  /** How much of every fine surface is in the picture, from 0 to 1. They come later, see finer.ts. */
  readonly fine = LAYERS.map(() => 0);
  /** Corners that the last picture has sent to the card. */
  corners = 0;
  /** What moves, as soon as it is prepared. It comes later, see bodies.ts. */
  bodies: Bodies | null = null;
  /** What moves is shown up to this rank. Who is far away goes together with some of the leaves. */
  get rank(): Rank {
    return this.isPlain ? 1 : this.leaves < 1 ? 2 : 3;
  }
  private readonly programs: Partial<Record<Name, Program>>;
  private readonly meshes: Record<string, Mesh>;
  private shadowSize = 0;
  /** The light of the shadows, and what moved then. */
  private shadowLight: number[] = [];
  private shadowBodies: number[] = [];
  /** What the light sees. A weak card works on the next picture of it, in shares, while this one is in use. */
  private shadow: Shadow | null = null;
  private nextShadow: Shadow | null = null;
  /** The share of it that comes next. */
  private share = 0;
  private readonly cable = { pull: -1, table: new Float32Array(TABLE.width * TABLE.height * 4) };
  private block?: Block;
  /** Whether this is the scene for a weak graphics card. */
  readonly isPlain: boolean;
  /** Then: what the camera sees of the solid things, and what the light sees of them. */
  private readonly seen?: Selection;
  /** The same of the leaves. */
  private foliage?: { seen: Leafage; shaded: Leafage };
  /** Then too: how high the hills on the horizon are, all the way round, and the sky at a height of the sun. */
  private summits?: number[];
  private readonly dome?: { sky: Dome; sun: number };
  private readonly shaded?: Selection;

  private constructor(
    gl: WebGL2RenderingContext,
    parts: Parts,
    programs: Partial<Record<Name, Program>>,
    later: (() => void)[],
  ) {
    const { sorted } = parts;
    this.gl = gl;
    this.isPlain = !!sorted;
    this.parts = parts;
    this.programs = programs;
    this.meshes = createMeshes(gl, parts, later, this.isPlain);
    if (sorted) {
      const { pieces } = sorted;
      const room = new Uint32Array(pieces.index.length);
      this.seen = new Selection(gl, pieces, sibling(gl, this.meshes.solid, layoutOf(gl)), room);
      this.shaded = new Selection(gl, pieces, sibling(gl, this.meshes.solid, layoutOf(gl)), room);
      this.dome = { sky: new Dome(parts.sky), sun: NaN };
      later.push(
        () => Object.assign(this.meshes, simpler(gl, parts, this.meshes)),
        () => this.raise(ridges(parts.noise)),
        () => this.plant(sorted.thicket),
      );
    }
    this.setLight(null);
  }

  /**
   * Returns null where WebGL2 or the graphics card is missing. Rejects when the graphics driver refuses a program.
   * Parts that still have to be made are asked for only when there is a graphics card for them.
   */
  /** `parts` can be a function that makes them. It is told whether this is a weak card, which needs them `sorted` too. */
  static async create(
    canvas: HTMLCanvasElement,
    parts: Parts | ((isWeak: boolean) => Promise<Parts>),
    options: RendererOptions = {},
  ) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: options.keep ?? false,
    });
    if (!gl) return null;
    // A page never draws with the processor alone. A tool that keeps its picture has time for that.
    if (!options.keep && isSoftware(gl)) {
      release(gl);
      return null;
    }
    try {
      const isMade = typeof parts !== 'function';
      const isWeak = isMade ? !!parts.sorted : !!options.mayAsk && (isSmall(gl) || (await strength(gl)) > WEAK);
      // The driver can work on the programs while the parts are still being calculated.
      const coming = isMade ? parts : parts(isWeak);
      const programs: Partial<Record<Name, Program>> = {};
      for (const [name, shader] of Object.entries(isWeak ? PLAIN : SHADERS)) {
        if (!shader) continue;
        await breathe();
        programs[name as Name] = compile(gl, isWeak ? lighter(shader) : shader);
        // Otherwise the browser only sends the orders on when the parts are there, and the driver waits for nothing. Sent
        // one by one they leave room for others: the workers cannot open a canvas while the driver is busy.
        gl.flush();
      }
      // What lives around the house comes when the day plays already. A weak card would stand still for its programs then.
      let life: typeof import('./bodies.ts') | undefined;
      if (isWeak) void import('./bodies.ts').then((module) => (life = module)).catch(() => undefined);
      const made = await coming;
      const later: (() => void)[] = [];
      const renderer = new Renderer(gl, made, programs, later);
      later.push(
        () => createTextures(gl, made),
        () => renderer.setShadowSize(options.shadowSize ?? (isWeak ? 1024 : 2048)),
        () => {
          if (life) renderer.bodies = new life.Bodies(renderer);
        },
      );
      for (const send of later) {
        await breathe();
        send();
      }
      await ready(gl, Object.values(programs));
      return renderer;
    } catch (reason) {
      release(gl);
      throw reason;
    }
  }

  private plant(thicket: Thicket) {
    const { gl, meshes } = this;
    const [corner] = meshes.quad.buffers;
    this.foliage = {
      seen: new Leafage(gl, thicket, corner, false),
      shaded: new Leafage(gl, thicket, corner, true),
    };
  }

  /** Puts the hills on the horizon of a weak card, see ridges.ts. */
  private raise(data: Float32Array<ArrayBuffer>) {
    const { gl } = this;
    this.summits = summits(data);
    texture(gl, UNIT.uRidges, { ...RIDGES, inside: gl.RGBA16F, format: gl.RGBA, type: gl.FLOAT, data, repeat: true });
  }

  /** Changes the number of pixels. The canvas is empty afterwards, so a picture must follow before the browser shows it. */
  resize(width: number, height: number) {
    const { canvas } = this.gl;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }

  /** The three pictures with baked light. Until they arrive, everything stands in an even, soft light. */
  setLight(layers: Uint8Array<ArrayBuffer>[] | null) {
    const { gl } = this;
    const plain = [
      [125, 40, 40],
      [0, 0, 0],
      [0, 60, 60],
    ];
    const [width, height] = layers ? this.parts.lightSize : [1, 1];
    for (let i = 0; i < 3; i++)
      texture(gl, 1 + i, {
        width,
        height,
        inside: gl.RGB8,
        format: gl.RGB,
        data: layers?.[i] ?? new Uint8Array(plain[i]),
      });
  }

  /** Width and height of the shadow map in pixels. A smaller one is quicker and a little softer. */
  setShadowSize(size: number) {
    const { gl } = this;
    if (size === this.shadowSize) return;
    this.shadowSize = size;
    this.shadowLight = [];
    this.dropShadows();
    // 16 bits are steps of two millimetres here, and a weak card reads them quicker.
    const depth = this.isPlain ? gl.DEPTH_COMPONENT16 : gl.DEPTH_COMPONENT24;
    // The one that is made last is the one in use.
    this.nextShadow = this.isPlain ? createShadow(gl, size, depth) : null;
    this.shadow = createShadow(gl, size, depth);
  }

  private dropShadows() {
    for (const old of [this.shadow, this.nextShadow]) {
      this.gl.deleteTexture(old?.picture ?? null);
      this.gl.deleteFramebuffer(old?.frame ?? null);
    }
  }

  private use(name: Name, values: Record<string, Value>) {
    const program = this.programs[name]!;
    this.gl.useProgram(program.program);
    set(this.gl, program, values);
  }

  private triangles({ vao, count }: Mesh, from = 0, to = count) {
    this.corners += to - from;
    this.gl.bindVertexArray(vao);
    this.gl.drawElements(this.gl.TRIANGLES, to - from, this.gl.UNSIGNED_INT, from * 4);
  }

  private cards(m: Mesh, count: number) {
    this.corners += count * 4;
    this.gl.bindVertexArray(m.vao);
    this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, count);
  }

  private quad() {
    this.gl.bindVertexArray(this.meshes.quad.vao);
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * The shadow map is drawn again only when the light or something that moves has changed. A weak card does it in shares,
   * one for each picture, so that no picture takes longer than the others. Only after a leap everything is done at once.
   */
  private drawShadow(direction: Vec, f: Frame) {
    const { middle, reach } = f.shadow;
    const leaves = Math.min(this.parts.leaves.casting, Math.ceil(this.parts.leaves.count * this.leaves));
    const light = [...direction, ...middle, reach, leaves, ...(f.word ?? []), f.cable?.pull ?? -1];
    const inShares = this.nextShadow && isAlike(light, this.shadowLight, LEAP);
    if (!inShares) this.share = 0;
    const map = (inShares ? this.nextShadow : this.shadow)!;
    const up = Math.abs(direction[1]) > 0.95 ? [0, 0, -1] : [0.45, 1, 0];
    const view = this.share
      ? map.view
      : multiply(orthographic(reach, 1, 130), lookAt(add(middle, mul(direction, 70)), middle, up));
    const bodies = this.bodies?.casting(f.bodies ?? [], view) ?? [];
    if (!this.share) {
      const moving = [...bodies.flatMap(({ joints }) => joints.flat()), ...(moved(f).uPlaces ?? [])];
      if (isAlike(light, this.shadowLight, 1e-5) && isAlike(moving, this.shadowBodies, 1e-5)) return;
      this.shadowLight = light;
      this.shadowBodies = moving;
      map.view = view;
    }
    this.cast(map, inShares ? this.share : -1, f, direction, leaves, bodies);
    if (!inShares) return;
    this.share = (this.share + 1) % SHARES;
    if (this.share) return;
    [this.shadow, this.nextShadow] = [this.nextShadow, this.shadow];
    this.gl.activeTexture(this.gl.TEXTURE0 + UNIT.uShadow);
    this.gl.bindTexture(this.gl.TEXTURE_2D, map.picture);
  }

  /**
   * Draws one share of what throws a shadow, or everything with -1: one half of the solid things, the other half, or the
   * leaves with what moves. Each of them takes about as long as the others.
   */
  private cast({ frame, view }: Shadow, share: number, f: Frame, direction: Vec, leaves: number, bodies: Body[]) {
    const { gl, meshes, shadowSize: size } = this;
    const things = moved(f);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, size, size);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    // The few wide looks of a weak card would find a surface in its own shadow here and there: fine dots all over the ground.
    gl.polygonOffset(this.isPlain ? 3 : 1.5, 2);
    if (share < 2) {
      if (share < 1) {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        this.shaded?.shine(sidesOf(view), direction, f.shadow.middle, f.shadow.reach);
      }
      const solid = this.shaded?.mesh ?? meshes.solid;
      const half = Math.floor(solid.count / 6) * 3;
      this.use('depth', { uView: view, uPlace: UNCHANGED, ...things });
      this.triangles(solid, share === 1 ? half : 0, share === 0 ? half : solid.count);
      if (share !== 0) this.triangles(meshes.panels);
      this.use('depth', { uMoved: 0 });
    }
    if (share < 0 || share === 2) {
      this.use('leavesDepth', { ...UNIT, uView: view, ...things });
      const shaded = this.foliage?.shaded;
      shaded?.shine(sidesOf(view), direction, f.shadow.middle, f.shadow.reach);
      this.cards(shaded?.mesh ?? meshes.leaves, shaded?.mesh.count ?? leaves);
      if (f.word) {
        this.use('depth', { uView: view, uPlace: f.word });
        this.triangles(meshes.word);
      }
      if (f.cable) {
        this.use('cableDepth', { ...UNIT, uView: view, uRadius: this.parts.cable.radius });
        this.cables(false);
        for (const { matrix } of f.dots) {
          this.use('depth', { uView: view, uPlace: matrix });
          this.triangles(meshes.dot);
        }
      }
      this.bodies?.cast(bodies, view);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** The solid things of a weak card: only what can be seen, and every group with its own small program. */
  private pieces(seen: Selection, f: Frame, common: Record<string, Value>) {
    const { gl } = this;
    const isSunny = (common.uSunColour as Vec).some((c) => c > 1e-3);
    const time = f.wave && f.wave.now[0] > 0 ? 'wave' : isSunny ? 'day' : 'night';
    gl.enable(gl.CULL_FACE);
    GROUPS.forEach((group, i) => {
      const [from, to] = [seen.starts[i], seen.starts[i + 1]];
      if (from === to) return;
      this.use(`${time}-${group}`, common);
      this.triangles(seen.mesh, from, to);
    });
    gl.disable(gl.CULL_FACE);
  }

  /** The triangles that can be seen. What is chosen reaches a little further, so that it lasts for several pictures. */
  private choose(f: Frame, aspect: number) {
    const { drawingBufferWidth: width, drawingBufferHeight: height } = this.gl;
    const [x, y, w, h] = this.window ?? [0, 0, width, height];
    const place = (at: number, size: number) => clamp((at / size) * 2 - 1, -1, 1);
    const part: Part = [place(x, width), place(y, height), place(x + w, width), place(y + h, height)];
    const more = MARGIN / Math.tan((f.fov * RAD) / 2);
    const wide = part.map((at, i) => at + (i < 2 ? -more : more) / (i % 2 ? 1 : aspect)) as Part;
    const now = aimOf(f, aspect, part);
    for (const choice of [this.seen, this.foliage?.seen]) choice?.look(now, () => aimOf(f, aspect, wide));
  }

  /** The round cables, or the flat bands behind them. */
  private cables(isFlat: boolean) {
    const { gl, meshes, parts } = this;
    if (this.seen) return this.triangles(isFlat ? meshes.cableShade : meshes.cable);
    const { round, flat } = parts.cable;
    gl.bindVertexArray(meshes.cable.vao);
    gl.drawElements(gl.TRIANGLES, isFlat ? flat : round, gl.UNSIGNED_INT, isFlat ? round * 4 : 0);
  }

  /** Paints the sky of a weak card, when the sun has moved since the last picture. */
  private setDome(sun: number, moment: Moment) {
    const { gl, dome } = this;
    if (!dome || Math.abs(dome.sun - sun) < 0.01) return;
    dome.sun = sun;
    const { width, height } = SKY;
    gl.activeTexture(gl.TEXTURE0 + UNIT.uSky);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.FLOAT, dome.sky.paint(moment));
  }

  /** Moves the cables, when the work on them has gone on since the last picture. */
  private setCable(pull: number) {
    const { gl, cable } = this;
    if (pull === cable.pull) return;
    cable.pull = pull;
    pose(this.parts.cable, pull, cable.table);
    gl.activeTexture(gl.TEXTURE0 + UNIT.uPath);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TABLE.width, TABLE.height, gl.RGBA, gl.FLOAT, cable.table);
  }

  /** Puts a finished block on the graphics card, in place of an older one. */
  putBlock({ columns, rows }: Pick<NonNullable<Frame['block']>, 'columns' | 'rows'>, shape: BlockShape) {
    const { gl } = this;
    if (this.block) {
      gl.deleteTexture(this.block.grid);
      const { fronts, storey, rest, cards } = this.block;
      for (const old of [fronts, storey, rest, cards]) drop(gl, old);
    }
    return (this.block = createBlockMeshes(gl, columns, rows, shape));
  }

  /** Lights the windows. If the screen has got another shape, the block that suits it is built first. */
  private setBlock({ columns, rows, light, at }: NonNullable<Frame['block']>): Block {
    const { gl } = this;
    const isHere = this.block?.columns === columns && this.block.rows === rows;
    const block = isHere ? this.block! : this.putBlock({ columns, rows }, createBlock(columns, rows, at));
    const { grid, picture } = block;
    spread(light, columns, rows, picture);
    gl.activeTexture(gl.TEXTURE0 + UNIT.uGrid);
    gl.bindTexture(gl.TEXTURE_2D, grid);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, columns, rows, gl.RG, gl.UNSIGNED_BYTE, picture);
    return block;
  }

  /** The rings of the signal. The word fills its box, and the shader gets one matrix from the scene to the picture of it. */
  private signal({ wave }: Frame): Record<string, Value> {
    if (!wave) return { uWave: [0, 0, 1, 0] };
    const { wide, tall } = this.parts.rings;
    const [strength, movement, distance, reach] = wave.now;
    const [x, y, halfWidth, halfHeight] = wave.box;
    const [sx, sy] = [wide / halfWidth, tall / halfHeight];
    return {
      uWave: [strength, movement, 1 / distance, reach],
      uRouter: wave.from,
      uWordView: multiply([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, -x * sx, -y * sy, 0, 1], wave.view),
      uCalm: 0,
    };
  }

  /** Light and camera of a frame, in the names the shaders use. */
  private common(f: Frame, aspect: number): Record<string, Value> {
    const { height } = f.sun;
    const sky = skyAt(this.parts.sky, height);
    const sunDir = compass(f.sun.azimuth, height);
    const side = norm([sunDir[0], 0, sunDir[2]]);
    const power = SKY_POWER(height);
    const night = mul([0.0105, 0.0142, 0.0185], smooth(2, -12, height));
    const mutedSky = muted(sky.ambient, height);
    const ambient = add(mul(mutedSky, power * (1 + 0.9 * smooth(1, -5, height))), mul(night, 1.3));
    const glow = mul(
      sub(muted(sky.glow, height), mutedSky).map((c) => Math.max(0, c)),
      power,
    );
    const moon = f.moon && f.moon.strength > 0 ? f.moon : null;
    const sunPower = SUN_POWER(height);
    const direct = moon
      ? mul([0.62, 0.8, 1], moon.strength)
      : mul(
          muted(sky.sunlight, height).map((c) => Math.max(c, 0.02)),
          sunPower,
        );
    const lightDir = moon ? compass(moon.azimuth, moon.height) : sunDir;
    if (sunPower > 0 || moon) this.drawShadow(lightDir, f);

    const moment: Moment = {
      uSlice: sky.slice,
      uSkyPower: power,
      uSqueeze: 0.44 * smooth(11, -2, height),
      uMute: mix(0.84, 0.7, smooth(4, 16, height)),
      uNight: night,
    };
    this.setDome(height, moment);

    const look = lookAt(f.eye, f.target);
    return {
      ...UNIT,
      ...moment,
      uView: multiply(projection(f, aspect), look),
      uRight: [look[0], look[4], look[8]],
      uUp: [look[1], look[5], look[9]],
      uEye: f.eye,
      uTime: f.time,
      uExposure: EXPOSURE(height) * (f.exposure ?? 1),
      uSunSide: [side[0], side[2]],
      uSunDir: lightDir,
      uSunColour: direct,
      uAmbient: ambient,
      uGlow: glow,
      uHaze: [0.0014, 0.85, 1],
      uHazeColour: add(mul(ambient, 0.72), mul(glow, mix(0.012, 0.05, smooth(-4, 2, height)))),
      uLampColour: [1, 0.66, 0.36],
      uLamps: f.lamps,
      uSides: [
        clamp(-side[0] * 1.2 + 0.1),
        clamp(side[0] * 1.2 + 0.1),
        smooth(0, 8, height) * smooth(38, 26, height),
        smooth(26, 38, height),
      ],
      uShadowView: this.shadow!.view,
      uFine: this.fine,
      uShadowSoft: Math.max(f.shadow.blur / (2 * f.shadow.reach), this.softest, 2 / this.shadowSize),
      uLightSize: this.parts.lightSize,
      uTown: [f.village[0], f.village[1], 0, 0],
      uBoard: f.board,
      ...this.signal(f),
      uBeamAt: [...(f.beams ?? []).flatMap(({ at, power }) => [...at, power]), ...Array<number>(8).fill(0)].slice(0, 8),
      uBeamAim: [...(f.beams ?? []).flatMap(({ aim }) => aim), ...Array<number>(6).fill(0)].slice(0, 6),
      // The simple programs bend nothing. There the glow of a lamp on a string has to stay with its bulb.
      uWind: this.rank > 1 ? 1 : 0,
      ...touched(f),
      uPixel: (2 * Math.tan((f.fov * RAD) / 2) * this.samples) / this.gl.drawingBufferHeight,
    };
  }

  /**
   * Draws a picture that stays for a while, so a weak card has time for finer shadows, too. It puts them on a map of
   * their own, and the next pictures go on with theirs as if nothing had been.
   */
  drawStill(f: Frame) {
    const { gl, shadow, nextShadow, shadowSize, shadowLight, shadowBodies, share, softest } = this;
    if (!this.isPlain) return this.draw(f);
    this.shadow = this.nextShadow = null;
    this.setShadowSize(shadowSize * 2);
    this.softest /= 2;
    this.draw(f);
    this.dropShadows();
    Object.assign(this, { shadow, nextShadow, shadowSize, shadowLight, shadowBodies, share, softest });
    gl.activeTexture(gl.TEXTURE0 + UNIT.uShadow);
    gl.bindTexture(gl.TEXTURE_2D, shadow!.picture);
  }

  draw(f: Frame) {
    const { gl, meshes, parts } = this;
    this.corners = 0;
    const [width, height] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
    const aspect = width / height;
    if (f.cable) this.setCable(f.cable.pull);
    const common = this.common(f, aspect);
    const use = (name: Name, more: Record<string, Value> = {}) => this.use(name, { ...common, ...more });

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    if (this.window) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(...this.window);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);

    if (this.seen) {
      this.choose(f, aspect);
      this.pieces(this.seen, f, common);
    } else {
      use('solid');
      this.triangles(meshes.solid);
    }
    use('panel');
    this.triangles(meshes.panels);
    const isThin = (part?: { seen?: number }) => (part?.seen ?? 1) < 1;
    const drawSign = ({ matrix, front, lit, seen = 1 }: NonNullable<Frame['sign']>) => {
      // The hill with the sign belongs to the evening. When the night is complete it has melted into the dark land.
      const hill = smooth(-14, -12.7, f.sun.height) * seen;
      if (!hill) return;
      const fading = hill < 1;
      gl.enable(gl.CULL_FACE);
      gl.enable(fading ? gl.BLEND : gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const [sun] = f.flares;
      const sign = {
        uPlace: matrix,
        uSeen: hill,
        uLit: lit,
        uFront: front,
        uLetters: parts.sign.lamps,
        uHaloBox: parts.haloBox,
        uBall: sun ? [...sun.at, sun.reach] : [0, 0, 0, 1],
        uBallColour: sun ? sun.colour : [0, 0, 0],
        ...(this.isPlain && { uGroups: groupsOf(lit, parts.sign.lamps) }),
      };
      if (meshes.needles) {
        use('needles', sign);
        this.triangles(meshes.needles);
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      use('letters', sign);
      this.triangles(meshes.sign);
      gl.disable(fading ? gl.BLEND : gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.disable(gl.CULL_FACE);
    };
    if (f.sign && !isThin(f.sign)) drawSign(f.sign);
    const block = f.block && this.setBlock(f.block);
    // The red dot shines on the wall behind it: its place, and its size as strength.
    const dot = f.dots[0]?.matrix;
    const lamp = dot ? [dot[12], dot[13], dot[14], dot[0]] : [0, 0, 0, 0];
    const { at, columns, rows, seen: uSeen = 1 } = f.block ?? { at: [0, 0, 0], columns: 0, rows: 0 };
    const wall = { uBlock: at, uCells: [columns, rows], uLamp: lamp, uSeen };
    const drawStoreys = (name: Name, { vao, count }: Mesh) => {
      use(name, { ...wall, uStorey: CELL[1] });
      this.corners += count * rows;
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0, rows);
    };
    const drawBlock = ({ fronts, storey, rest }: Block) => {
      if (uSeen < 1) gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawStoreys(this.isPlain ? 'fronts' : 'block', fronts);
      drawStoreys('block', storey);
      use('block', { ...wall, uStorey: 0 });
      this.triangles(rest);
      gl.disable(gl.BLEND);
    };
    if (block && !isThin(f.block)) drawBlock(block);
    const [place, ...light] = f.cable?.current ?? [];
    const cable = f.cable && { uRadius: parts.cable.radius, uCurrent: [place * parts.cable.length, ...light] };
    if (cable) {
      use('cable', cable);
      this.cables(false);
    }
    for (const dot of f.dots) {
      use('dot', { uPlace: dot.matrix, uDotColour: dot.colour, uPaint: dot.paint, uHorizon: dot.horizon });
      this.triangles(meshes.dot);
    }
    const garden = parts.lamps.map((x, i) => (i % 4 < 3 ? x : x * f.lamps[3]));
    if (f.bodies) this.bodies?.show(f.bodies, common, garden);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    use('leaves', { uCalm: 3, uWind: 1 });
    const inView = this.foliage?.seen.mesh;
    this.cards(inView ?? meshes.leaves, inView?.count ?? Math.ceil(parts.leaves.count * this.leaves));
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);

    const [right, up] = [common.uRight as Vec, common.uUp as Vec];
    const reach = Math.tan((f.fov * RAD) / 2);
    const [x, y] = [mul(right, reach * aspect), mul(up, reach)];
    const town = [f.village[0], f.village[1], f.village[2] ?? 0, 0];
    const ahead = add(add(norm(sub(f.target, f.eye)), mul(x, f.shift?.[0] ?? 0)), mul(y, f.shift?.[1] ?? 0));
    const sky = {
      uBack: [...x, 0, ...y, 0, ...ahead, 0, 0, 0, 0, 1],
      uCloud: [...f.clouds, 0, 0],
      uStars: [f.stars, f.starTurn, this.samples, 0],
      uSunDisc: f.disc,
      uSunDir: compass(f.sun.azimuth, f.sun.height),
      uVivid: 1 + 0.5 * smooth(9, 1, f.sun.height),
      uTown: town,
    };
    use('sky', sky);
    gl.bindVertexArray(meshes.screen.vao);
    if (this.summits) {
      const row = clearRow(this.summits, x, y, ahead);
      const [low, high] = [row, NET.tall - row].map((rows) => rows * NET.wide * 6);
      gl.drawElements(gl.TRIANGLES, low, gl.UNSIGNED_INT, 0);
      use('heights', sky);
      gl.drawElements(gl.TRIANGLES, high, gl.UNSIGNED_INT, low * 4);
    } else gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Through these one sees the sky, so they come after it.
    if (f.sign && isThin(f.sign)) this.front(() => drawSign(f.sign!));
    if (block && isThin(f.block)) this.front(() => drawBlock(block));

    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (cable) {
      gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA); // factors for the wall that is already in the picture
      use('cableShade', cable);
      this.cables(true);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    use('glass');
    this.triangles(meshes.glass);
    use('glow', { uTown: town });
    this.cards(meshes.glow, parts.glows.count);
    if (block) {
      use('blockCards', wall);
      this.cards(block.cards, block.cards.count);
    }

    gl.blendFunc(gl.ONE, gl.ONE);
    if (f.sign && f.sign.lit.some((v) => v > 0)) {
      use('halo', { uPlace: f.sign.matrix, uHaloBox: parts.haloBox, uLit: f.sign.lit, uLetters: parts.sign.lamps });
      this.cards(meshes.quad, 16 * 6);
    }
    if (block) {
      use('blockGlow', wall);
      this.quad();
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use('flare');
    for (const flare of [...f.flares, ...(f.glints ?? [])]) {
      this.use('flare', { uAt: flare.at, uReach: flare.reach, uFlare: flare.colour, uHorizon: flare.horizon });
      this.quad();
    }
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  }

  /** Draws only what is in front of something, so that one never sees its back through it. */
  private front(draw: () => void) {
    this.gl.colorMask(false, false, false, false);
    draw();
    this.gl.colorMask(true, true, true, true);
    draw();
  }

  /** Gives the graphics memory back at once. */
  dispose() {
    release(this.gl);
  }
}

/** Whether two lists have the same length, and no numbers further apart than this. */
const isAlike = (a: number[], b: number[], most: number) =>
  a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < most);

function createShadow(gl: WebGL2RenderingContext, size: number, inside: number): Shadow {
  const picture = texture(gl, UNIT.uShadow, {
    width: size,
    height: size,
    inside,
    format: gl.DEPTH_COMPONENT,
    type: gl.UNSIGNED_INT,
    data: null,
    compare: true,
  });
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, picture, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { picture, frame, view: UNCHANGED };
}

/** What the corners of the solid things bring with them. */
const layoutOf = (gl: WebGL2RenderingContext) => [
  { size: 3 },
  { size: 4, type: gl.BYTE },
  { size: 4, type: gl.UNSIGNED_BYTE, normalized: true },
  { size: 2 },
];

function indexed(gl: WebGL2RenderingContext, vao: WebGLVertexArrayObject, index: Uint32Array<ArrayBuffer>): Mesh {
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: index.length, buffers: [buffer] };
}

/** Other meshes from the same corners: coarser cables, and the sign without its needles and leaves, which are apart. */
function simpler(gl: WebGL2RenderingContext, parts: Parts, { cable, sign }: Record<string, Mesh>) {
  // In the window of a phone a cable is only a few pixels wide.
  const { round, flat } = coarse(parts.cable, isSmall(gl) ? 6 : 9);
  const rings = [{ size: 3 }];
  const letters = [{ size: 3 }, { size: 4, type: gl.BYTE }, { size: 4, type: gl.UNSIGNED_SHORT, normalized: true }];
  const light = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, light);
  gl.bufferData(gl.ARRAY_BUFFER, spilled(parts.sign), gl.STATIC_DRAW);
  const lit = { ...sign, buffers: [...sign.buffers.slice(0, 2), light] };
  const { normal, index } = parts.sign;
  const half = (isLeaf: boolean) => index.filter((_, i) => isLeaf === LEAFY.has(normal[index[i - (i % 3)] * 4 + 3]));
  return {
    cable: indexed(gl, sibling(gl, cable, rings), round),
    cableShade: indexed(gl, sibling(gl, cable, rings), flat),
    sign: indexed(gl, sibling(gl, lit, letters), half(false)),
    needles: indexed(gl, sibling(gl, lit, letters), half(true)),
    screen: net(gl),
  };
}

/** So many fields has the net over the picture on which a weak card draws the sky. */
const NET = { wide: 12, tall: 40 };

/** That net, row after row from below. */
function net(gl: WebGL2RenderingContext) {
  const { wide, tall } = NET;
  const corners: number[] = [];
  const index: number[] = [];
  for (let y = 0; y <= tall; y++)
    for (let x = 0; x <= wide; x++) {
      corners.push((x / wide) * 2 - 1, (y / tall) * 2 - 1);
      const [a, b] = [y * (wide + 1) + x, (y + 1) * (wide + 1) + x];
      if (x < wide && y < tall) index.push(a, a + 1, b + 1, a, b + 1, b);
    }
  return mesh(gl, [{ data: new Float32Array(corners), size: 2 }], new Uint32Array(index));
}

/** The first row of the net with nothing but air in it, above all the hills in this direction. */
function clearRow(summits: number[], right: Vec, up: Vec, ahead: Vec) {
  const look = (x: number, y: number) => norm(add(add(ahead, mul(right, x)), mul(up, y)));
  const way = ([x, , z]: Vec) => Math.atan2(z, x) / TAU;
  const middle = way(ahead);
  const turns = [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => {
      const turn = way(look(x, y)) - middle;
      return turn - Math.round(turn);
    }),
  );
  // The sea ends just below the height of the eye.
  const top = Math.max(0, highest(summits, middle + Math.min(...turns), middle + Math.max(...turns))) + 0.004;
  let row = NET.tall;
  while (row > 0 && [-1, 0, 1].every((x) => look(x, ((row - 1) / NET.tall) * 2 - 1)[1] > top)) row--;
  return row;
}

/** What a camera sees in one part of its picture. */
function aimOf(f: Camera, aspect: number, part: Part): Aim {
  const tall = Math.tan((f.fov * RAD) / 2);
  const look = lookAt(f.eye, f.target);
  const [sx, sy] = f.shift ?? [0, 0];
  const corners = [part[0], part[2]].flatMap((x) =>
    [part[1], part[3]].map((y) => {
      const [a, b] = [(x + sx) * tall * aspect, (y + sy) * tall];
      return [0, 1, 2].map((k) => look[k * 4] * a + look[k * 4 + 1] * b - look[k * 4 + 2]);
    }),
  );
  return { eye: f.eye, sides: sidesOf(viewOf(f, aspect), part), corners };
}

/** The two big meshes are sent `later`, piece by piece. */
function createMeshes(
  gl: WebGL2RenderingContext,
  parts: Parts,
  later: (() => void)[],
  isPlain: boolean,
): Record<string, Mesh> {
  const { solid, panels, glass, leaves, glows } = parts;
  const corner = { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 };
  const letters = (s: {
    position: Float32Array<ArrayBuffer>;
    normal: Int8Array<ArrayBuffer>;
    index: Uint32Array<ArrayBuffer>;
  }) =>
    mesh(
      gl,
      [
        { data: s.position, size: 3 },
        { data: s.normal, size: 4, type: gl.BYTE },
      ],
      s.index,
    );
  return {
    solid: mesh(
      gl,
      [
        { data: solid.position, size: 3 },
        { data: solid.normal, size: 4, type: gl.BYTE },
        { data: solid.colour, size: 4, type: gl.UNSIGNED_BYTE, normalized: true },
        { data: solid.light, size: 2 },
      ],
      solid.index,
      later,
    ),
    panels: mesh(
      gl,
      [
        { data: panels.position, size: 3 },
        { data: panels.normal, size: 3 },
        { data: panels.place, size: 2 },
        { data: panels.light, size: 2 },
      ],
      panels.index,
    ),
    glass: mesh(
      gl,
      [
        { data: glass.position, size: 3 },
        { data: glass.normal, size: 3 },
      ],
      glass.index,
    ),
    ...(!isPlain && {
      leaves: mesh(
        gl,
        [
          corner,
          { data: leaves.centre, size: 4, instanced: true },
          { data: leaves.right, size: 3, instanced: true },
          { data: leaves.up, size: 3, instanced: true },
          { data: leaves.normal, size: 4, type: gl.BYTE, instanced: true },
          { data: leaves.colour, size: 4, type: gl.UNSIGNED_BYTE, normalized: true, instanced: true },
          { data: leaves.light, size: 2, instanced: true },
        ],
        undefined,
        later,
      ),
    }),
    glow: mesh(gl, [
      corner,
      { data: glows.at, size: 4, instanced: true },
      { data: glows.style, size: 2, instanced: true },
    ]),
    sign: letters(parts.sign),
    word: letters(parts.shadowWord),
    dot: letters(parts.dot),
    cable: mesh(gl, [{ data: parts.cable.vertices, size: 3 }], parts.cable.index),
    quad: mesh(gl, [corner]),
    screen: mesh(gl, [{ data: new Float32Array([-1, -1, 3, -1, -1, 3]), size: 2 }]),
  };
}

function createBlockMeshes(
  gl: WebGL2RenderingContext,
  columns: number,
  rows: number,
  { fronts, storey, rest, cards }: BlockShape,
): Block {
  const shape = (s: Shape) =>
    mesh(
      gl,
      [
        { data: s.position, size: 3 },
        { data: s.normal, size: 4, type: gl.BYTE },
        { data: s.colour, size: 4, type: gl.UNSIGNED_BYTE, normalized: true },
      ],
      s.index,
    );
  const picture = new Uint8Array(columns * rows * 2);
  return {
    columns,
    rows,
    fronts: shape(fronts),
    storey: shape(storey),
    rest: shape(rest),
    cards: {
      ...mesh(gl, [
        { data: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), size: 2 },
        { data: cards.at, size: 4, instanced: true },
        { data: cards.style, size: 4, instanced: true },
      ]),
      count: cards.count,
    },
    grid: texture(gl, UNIT.uGrid, { width: columns, height: rows, inside: gl.RG8, format: gl.RG, data: picture }),
    picture,
  };
}

function createTextures(gl: WebGL2RenderingContext, parts: Parts) {
  // A weak card gets one sky at a time, see dome.ts.
  const sky = parts.sorted ? { ...SKY, depth: 0, data: null } : { ...SKY, data: parts.sky.data };
  texture(gl, UNIT.uSky, { ...sky, inside: gl.RGBA16F, format: gl.RGBA, type: gl.FLOAT });
  texture(gl, UNIT.uNoise, { ...parts.noise, inside: gl.RGBA8, format: gl.RGBA, mip: true, repeat: true });
  texture(gl, UNIT.uLeaves, { ...parts.leafPicture, inside: gl.RGBA8, format: gl.RGBA, mip: true });
  texture(gl, UNIT.uHalo, { ...parts.halo, inside: gl.R8, format: gl.RED });
  texture(gl, UNIT.uPath, {
    ...TABLE,
    inside: gl.RGBA32F,
    format: gl.RGBA,
    type: gl.FLOAT,
    data: null,
    smooth: false,
  });
  texture(gl, UNIT.uWord, { ...parts.rings, inside: gl.R8, format: gl.RED, mip: true });
  texture(gl, UNIT.uBond, { ...parts.bond, inside: gl.RGBA8, format: gl.RGBA, smooth: false });
  // One pixel that nobody looks at holds the place of the fine surfaces until they come.
  gl.activeTexture(gl.TEXTURE0 + UNIT.uGrain);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 1);
}
