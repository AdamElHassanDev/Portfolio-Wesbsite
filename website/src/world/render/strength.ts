// One small question to the graphics card before anything else, because it decides which programs are worth their time.
import { compile, drop, mesh, ready, settled, texture } from './gl.ts';

/** Reads a picture again and again, every time at a place that depends on the time before, as the scene does. */
const WORK = {
  attributes: ['aCorner'],
  vertex: 'in vec2 aCorner; void main() { gl_Position = vec4(aCorner, 0., 1.); }',
  fragment: `uniform sampler2D uPicture; out vec4 o;
void main() { vec2 p = gl_FragCoord.xy * .003; vec4 c = vec4(0.); for (float i = 1.; i < 17.; i++) c = texture(uPicture, p * i + c.xy * .01) + .5 * c.yzwx; o = c * .01; }`,
};
const SIZE = 256;
/** It is painted four times as often until that takes long enough to wake the card, in milliseconds. */
const LONG = 12;
const MOST = 512;

/** Milliseconds this graphics card works on a million pixels of a typical surface. */
export async function strength(gl: WebGL2RenderingContext) {
  const data = Uint8Array.from({ length: SIZE * SIZE * 4 }, (_, i) => (i * 2654435761) >>> 24);
  const picture = texture(gl, 0, { width: SIZE, height: SIZE, inside: gl.RGBA8, format: gl.RGBA, data, repeat: true });
  const all = mesh(gl, [{ data: new Float32Array([-1, -1, 3, -1, -1, 3]), size: 2 }]);
  const work = compile(gl, WORK);
  await ready(gl, [work]);
  gl.useProgram(work.program);
  gl.bindVertexArray(all.vao);
  // Otherwise some cards see that only the last one counts, and leave out the others.
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  // Whatever else the device is doing makes it slower, never quicker.
  const paint = async (count: number) => {
    let quickest = Infinity;
    for (let turn = 0; turn < 3; turn++) {
      const start = performance.now();
      for (let i = 0; i < count; i++) gl.drawArrays(gl.TRIANGLES, 0, 3);
      await settled(gl);
      quickest = Math.min(quickest, performance.now() - start);
    }
    return quickest;
  };
  // Even a single one takes a while until the answer is here. That says nothing about the card.
  const least = await paint(1);
  let [count, taken] = [2, 0];
  while (taken < LONG && count < MOST) taken = (await paint((count *= 4))) - least;
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
  gl.deleteTexture(picture);
  gl.deleteProgram(work.program);
  drop(gl, all);
  return ((Math.max(0, taken) / (count - 1)) * 1e6) / (gl.drawingBufferWidth * gl.drawingBufferHeight);
}
