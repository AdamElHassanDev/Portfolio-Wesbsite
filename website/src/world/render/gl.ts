// The few WebGL2 helpers this page needs.
type GL = WebGL2RenderingContext;

export interface Uniform {
  at: WebGLUniformLocation | null;
  type: number;
  size: number;
  /** What the program knows already. */
  last?: number | number[];
}

export interface Program {
  program: WebGLProgram;
  uniforms: Record<string, Uniform>;
}

export interface Shader {
  attributes: string[];
  vertex: string;
  fragment: string;
}

export type Value = number | number[] | Float32Array;

const HEAD =
  '#version 300 es\nprecision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;\n';

export function compile(gl: GL, { attributes, vertex, fragment }: Shader): Program {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, HEAD + source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  return { program, uniforms: {} };
}

function cardOf(gl: GL) {
  const name = gl.getParameter(gl.RENDERER) as string;
  // Most browsers hide the real name behind this one.
  const info = name.startsWith('WebKit') && gl.getExtension('WEBGL_debug_renderer_info');
  return info ? (gl.getParameter(info.UNMASKED_RENDERER_WEBGL) as string) : name;
}

/** Without a graphics card some browsers draw with the processor, which can take a second for one picture. */
export const isSoftware = (gl: GL) => /swiftshader|llvmpipe|basic render|software/i.test(cardOf(gl));

/** The cards of most cheap phones. Any other one has to show how strong it is, which takes a third of a second. */
export const isSmall = (gl: GL) =>
  /Adreno \(TM\) (50|51|61[0-3])|Mali-(4|T|G31|G5[12])|PowerVR Rogue G/.test(cardOf(gl));

const pause = (ms = 0) => new Promise<void>((done) => setTimeout(done, ms));

let started = 0;
/** Between two pieces of long work: once it has taken longer than half a frame, the page may answer a finger first. */
export async function breathe() {
  if (performance.now() - started < 8) return;
  await pause();
  started = performance.now();
}

/** Resolves when the graphics card has done everything it was told so far. Asking it directly would block the page. */
export async function settled(gl: GL) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (fence && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) {
    if (gl.isContextLost()) break;
    await pause(1);
  }
  gl.deleteSync(fence);
  if (gl.isContextLost()) throw new Error('context lost');
}

/** Waits until every program is ready, without blocking the page while the graphics driver works. */
export async function ready(gl: GL, programs: Program[]) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (parallel)
    while (programs.some((p) => !gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      if (gl.isContextLost()) throw new Error('context lost');
      await pause(30);
    }
  else await settled(gl);
  for (const p of programs) {
    // Asking for the state of a program blocks for a moment, so every question gets its own task.
    await breathe();
    if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) {
      const logs = (gl.getAttachedShaders(p.program) ?? []).map((s) => gl.getShaderInfoLog(s));
      throw new Error([gl.getProgramInfoLog(p.program), ...logs].join('\n'));
    }
    const count = gl.getProgramParameter(p.program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const u = gl.getActiveUniform(p.program, i)!;
      p.uniforms[u.name.replace('[0]', '')] = {
        at: gl.getUniformLocation(p.program, u.name),
        type: u.type,
        size: u.size,
      };
    }
  }
}

/** Whether a program has this value already. If not, it is noted. */
function isKnown(uniform: Uniform, value: Value) {
  const { last } = uniform;
  if (typeof value === 'number') {
    uniform.last = value;
    return last === value;
  }
  if (typeof last !== 'object' || last.length !== value.length) {
    uniform.last = Array.from(value);
    return false;
  }
  let isSame = true;
  for (let i = 0; i < value.length; i++)
    if (last[i] !== value[i]) {
      last[i] = value[i];
      isSame = false;
    }
  return isSame;
}

/** Sets the uniforms a program has; the others are ignored, so one list can serve many programs. */
export function set(gl: GL, { uniforms }: Program, values: Record<string, Value>) {
  for (const name in uniforms) {
    const v = values[name];
    if (v === undefined) continue;
    const uniform = uniforms[name];
    if (isKnown(uniform, v)) continue;
    const { at, type, size } = uniform;
    const list = v as number[];
    if (type === gl.FLOAT && size > 1) gl.uniform1fv(at, list);
    else if (type === gl.FLOAT) gl.uniform1f(at, v as number);
    else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, list);
    else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, list);
    else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, list);
    else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, list);
    else gl.uniform1i(at, v as number);
  }
}

export interface Attribute {
  data: ArrayBufferView<ArrayBuffer>;
  size: number;
  type?: number;
  normalized?: boolean;
  /** One value per instance instead of one per vertex. */
  instanced?: boolean;
}

export interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
  buffers: WebGLBuffer[];
}

/** More bytes than this in one go are felt on a phone. */
const SLICE = 1 << 18;

/** Sends everything at once. With a list for `later`, big data goes there instead: one task for every slice of it. */
export function mesh(gl: GL, attributes: Attribute[], index?: Uint32Array<ArrayBuffer>, later?: (() => void)[]): Mesh {
  const vao = gl.createVertexArray();
  const made: Mesh = { vao, count: index?.length ?? 0, buffers: [] };
  const fill = (target: number, data: ArrayBufferView<ArrayBuffer>) => {
    const buffer = gl.createBuffer();
    made.buffers.push(buffer);
    gl.bindBuffer(target, buffer);
    if (!later || data.byteLength <= SLICE) return gl.bufferData(target, data, gl.STATIC_DRAW);
    gl.bufferData(target, data.byteLength, gl.STATIC_DRAW);
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    for (let at = 0; at < bytes.length; at += SLICE)
      later.push(() => {
        gl.bindBuffer(target, buffer);
        gl.bufferSubData(target, at, bytes, at, Math.min(SLICE, bytes.length - at));
      });
  };
  gl.bindVertexArray(vao);
  attributes.forEach(({ data, size, type = gl.FLOAT, normalized = false, instanced = false }, location) => {
    fill(gl.ARRAY_BUFFER, data);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, type, normalized, 0, 0);
    if (instanced) gl.vertexAttribDivisor(location, 1);
  });
  if (index) fill(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bindVertexArray(null);
  return made;
}

/** The corners of a mesh once more, for another index. */
export function sibling(gl: GL, { buffers }: Mesh, attributes: Omit<Attribute, 'data'>[]) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  attributes.forEach(({ size, type = gl.FLOAT, normalized = false }, location) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[location]);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, type, normalized, 0, 0);
  });
  gl.bindVertexArray(null);
  return vao;
}

/** Gives everything back at once. Waiting for the garbage collector would keep the memory for minutes. */
export const release = (gl: GL) => gl.getExtension('WEBGL_lose_context')?.loseContext();

export function drop(gl: GL, { vao, buffers }: Mesh) {
  gl.deleteVertexArray(vao);
  for (const buffer of buffers) gl.deleteBuffer(buffer);
}

export interface TextureOptions {
  width: number;
  height: number;
  depth?: number;
  inside: number;
  format: number;
  type?: number;
  data: ArrayBufferView<ArrayBuffer> | null;
  smooth?: boolean;
  mip?: boolean;
  repeat?: boolean;
  compare?: boolean;
}

export function texture(gl: GL, unit: number, o: TextureOptions) {
  const {
    width,
    height,
    depth,
    inside,
    format,
    type = gl.UNSIGNED_BYTE,
    data,
    smooth = true,
    mip = false,
    repeat = false,
    compare = false,
  } = o;
  const target = depth ? gl.TEXTURE_3D : gl.TEXTURE_2D;
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(target, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (depth) gl.texImage3D(target, 0, inside, width, height, depth, 0, format, type, data);
  else gl.texImage2D(target, 0, inside, width, height, 0, format, type, data);
  const filter = smooth ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, filter);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap);
  if (depth) gl.texParameteri(target, gl.TEXTURE_WRAP_R, wrap);
  if (compare) {
    gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  }
  if (mip) gl.generateMipmap(target);
  return t;
}
