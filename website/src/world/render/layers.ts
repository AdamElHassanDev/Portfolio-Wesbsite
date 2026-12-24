// The fine surfaces on the graphics card: one picture with a layer for every material, made there from grey pictures.
import { breathe, compile, ready, set, type Program, type Shader } from './gl.ts';

/** The renderer uses the units before these. */
const [LAYERS, GREY] = [11, 12];

/**
 * Turns a grey picture into what a surface needs: how much lighter it is than its paint in red, and how steep it rises
 * to the right and downwards in green and blue. The average of each is 128, which changes nothing. Every smaller copy is
 * made from the grey one, because the slope of a wide piece is not the slope of the pixels in it.
 */
const RELIEF: Shader = {
  attributes: [],
  vertex: `void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`,
  fragment: `uniform sampler2D uGrey; uniform float uPixel; out vec4 o;
float grey(vec2 p) { return textureLod(uGrey, p, log2(float(textureSize(uGrey, 0).x) * uPixel)).r; }
void main() {
  vec2 p = gl_FragCoord.xy * uPixel, s = vec2(uPixel, 0.);
  vec3 found = vec3(grey(p) - textureLod(uGrey, p, 99.).r, vec2(grey(p + s) - grey(p - s), grey(p + s.yx) - grey(p - s.yx)) * .0016 / uPixel);
  o = vec4(found + 128. / 255., 1.);
}`,
};

export class Layers {
  private readonly gl: WebGL2RenderingContext;
  private readonly size: number;
  private readonly program: Program;
  private readonly picture: WebGLTexture;
  private readonly frame: WebGLFramebuffer;

  /** `size` is the width of every layer in pixels, `count` how many there are. */
  static async create(gl: WebGL2RenderingContext, size: number, count: number) {
    const program = compile(gl, RELIEF);
    await ready(gl, [program]);
    return new Layers(gl, size, count, program);
  }

  private constructor(gl: WebGL2RenderingContext, size: number, count: number, program: Program) {
    this.gl = gl;
    this.size = size;
    this.program = program;
    this.picture = gl.createTexture();
    this.frame = gl.createFramebuffer();
    const target = gl.TEXTURE_2D_ARRAY;
    gl.activeTexture(gl.TEXTURE0 + LAYERS);
    gl.bindTexture(target, this.picture);
    gl.texStorage3D(target, Math.log2(size) + 1, gl.RGBA8, size, size, count);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // Ground is seen from the side, where one pixel covers a long and narrow piece of it.
    const long = gl.getExtension('EXT_texture_filter_anisotropic');
    if (long) gl.texParameteri(target, long.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }

  /** Makes one layer, whatever size its picture has. */
  async put(layer: number, image: ImageBitmap) {
    const { gl, size, program } = this;
    const { width, height } = image;
    const grey = gl.createTexture();
    const use = () => {
      gl.activeTexture(gl.TEXTURE0 + GREY);
      gl.bindTexture(gl.TEXTURE_2D, grey);
    };
    use();
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(width) + 1, gl.R8, width, height);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, image);
    await breathe();
    use();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    gl.useProgram(program.program);
    for (let level = 0, wide = size; wide >= 1; level++, wide /= 2) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.picture, level, layer);
      gl.viewport(0, 0, wide, wide);
      set(gl, program, { uGrey: GREY, uPixel: 1 / wide });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteTexture(grey);
  }

  /** The layers stay, what was needed to make them goes. */
  finish() {
    this.gl.deleteFramebuffer(this.frame);
    this.gl.deleteProgram(this.program.program);
  }
}
