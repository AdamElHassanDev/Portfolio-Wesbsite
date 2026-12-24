// The few WebGL2 helpers this page needs.
type GL = WebGL2RenderingContext;

export interface Uniform {
  at: WebGLUniformLocation | null;
  type: number;
  size: number;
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

/** Waits until every program is ready, without blocking the page while the graphics driver works. */
export async function ready(gl: GL, programs: Program[]) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (parallel)
    while (programs.some((p) => !gl.getProgramParameter(p.program, parallel.COMPLETION_STATUS_KHR))) {
      if (gl.isContextLost()) throw new Error('context lost');
      await new Promise((r) => setTimeout(r, 30));
    }
  for (const p of programs) {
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

/** Sets the uniforms a program has; the others are ignored, so one list can serve many programs. */
export function set(gl: GL, program: Program, values: Record<string, Value>) {
  for (const [name, { at, type, size }] of Object.entries(program.uniforms)) {
    const v = values[name];
    if (v === undefined) continue;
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
}

export function mesh(gl: GL, attributes: Attribute[], index?: Uint32Array<ArrayBuffer>): Mesh {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  attributes.forEach(({ data, size, type = gl.FLOAT, normalized = false, instanced = false }, location) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, type, normalized, 0, 0);
    if (instanced) gl.vertexAttribDivisor(location, 1);
  });
  if (index) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return { vao, count: index?.length ?? 0 };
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
