// Calculates, for every texel of the light texture, how sky, lamps and sunlight reach it, bounces included.
import { sub } from '../../src/world/math.ts';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { buildTree } from './bvh.ts';
import { shapes } from './shapes.ts';
import { borrow, calm, code, repair, texels } from './texels.ts';
import { VERTEX, fragment } from './tracer.ts';

const SAMPLES = Number(new URLSearchParams(location.search).get('samples') ?? 256);
const TILE = 128;
/** A texel with less than this share of free sight lies behind something. */
const FREE = 0.04;

const scene = createScene();
const solid = scene.solid.pack(LIGHT_WIDTH);
const places = texels(solid);
const [W, H] = [places.width, places.height];

try {
  const [free, ...layers] = await trace();
  const good = Uint8Array.from(places.owner, (owner, i) => (owner >= 0 && free[i] > FREE ? 1 : 0));
  console.log(`${good.filter((g, i) => !g && places.owner[i] >= 0).length} texels lie behind something`);
  borrow(places, solid, layers, good);
  repair(places, layers, good);
  await store(calm(places, layers));
  document.title = `done ${solid.exactRows}`;
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  document.title = 'failed';
}

/** The share of rays that started in the open, and then the light of the nine sources. */
async function trace() {
  const { corners, info } = shapes(scene, solid.arrays());
  const tree = buildTree(corners);
  console.log(`${info.length} triangles, ${W} × ${H} texels, ${SAMPLES} samples`);
  const triangles = new Float32Array(tree.order.length * 12);
  tree.order.forEach((t, i) => {
    const [a, b, c] = [0, 3, 6].map((k) => corners.subarray(t * 9 + k, t * 9 + k + 3));
    const { bright, byDay, leaf } = info[t];
    triangles.set([...a, bright, ...sub([...b], [...a]), leaf ? 1 : 0, ...sub([...c], [...a]), byDay], i * 12);
  });
  const lamps = new Float32Array(scene.lamps.flatMap((l) => [...l.at, l.power, l.group, l.radius, 0, 0]));

  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  if (!gl?.getExtension('EXT_color_buffer_float') || !gl.getExtension('EXT_float_blend'))
    throw new Error('This graphics card cannot add up float pictures.');
  const table = (unit: number, data: Float32Array, width: number) => {
    const height = Math.ceil(data.length / 4 / width);
    const full = new Float32Array(width * height * 4);
    full.set(data);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, full);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, filter, gl.NEAREST);
  };
  const tables: [string, Float32Array, number][] = [
    ['uNodes', tree.nodes, 2048],
    ['uShapes', triangles, 3072],
    ['uAt', places.at, W],
    ['uFacing', places.facing, W],
    ['uAcross', places.across, W],
    ['uDown', places.down, W],
    ['uLamps', lamps, 512],
  ];
  tables.forEach(([, data, width], unit) => table(unit, data, width));

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment(scene.lamps.length)],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  tables.forEach(([name], unit) => gl.uniform1i(gl.getUniformLocation(program, name), unit));
  const frame = gl.getUniformLocation(program, 'uFrame');

  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.activeTexture(gl.TEXTURE9);
  const targets = [0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i);
  for (const target of targets) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, W, H);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, target, gl.TEXTURE_2D, t, 0);
  }
  gl.drawBuffers(targets);
  gl.viewport(0, 0, W, H);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.enable(gl.SCISSOR_TEST);
  gl.bindVertexArray(gl.createVertexArray());

  for (let s = 0; s < SAMPLES; s++) {
    gl.uniform1i(frame, s);
    for (let y = 0; y < H; y += TILE)
      for (let x = 0; x < W; x += TILE) {
        gl.scissor(x, y, TILE, TILE);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    await finished(gl);
    if (s % 256 === 255) console.log(`${s + 1} samples`);
  }

  const [sky, inside, outside] = targets.map((target) => {
    gl.readBuffer(target);
    const pixels = new Float32Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, pixels);
    return pixels;
  });
  // Only the rays that started in the open count, and their number is in the last channel.
  const share = Float32Array.from({ length: W * H }, (_, i) => sky[i * 4 + 3] / SAMPLES);
  const light = [sky, inside, outside].flatMap((pixels) =>
    [0, 1, 2].map((k) => Float32Array.from(share, (_, i) => pixels[i * 4 + k] / Math.max(1, sky[i * 4 + 3]))),
  );
  return [share, ...light];
}

/** The next sample waits for the last one. A long queue would block the computer, and the system would stop it. */
async function finished(gl: WebGL2RenderingContext) {
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (sync && gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED) {
    if (gl.isContextLost()) throw new Error('The system has stopped the calculation. Start it again.');
    await new Promise((r) => setTimeout(r));
  }
  gl.deleteSync(sync);
}

/** Nine grey pictures in a square of three by three. */
async function store(all: Float32Array[]) {
  const pixels = new Uint8Array(W * H * 9);
  all.forEach((layer, k) => {
    const [left, top] = [(k % 3) * W, Math.floor(k / 3) * H];
    layer.forEach((v, i) => (pixels[(top + Math.floor(i / W)) * W * 3 + left + (i % W)] = Math.round(code(v))));
  });
  const header = new TextEncoder().encode(`P5 ${W * 3} ${H * 3} 255\n`);
  await fetch('/save?path=light.pgm', { method: 'POST', body: new Blob([header, pixels]) });
  console.log(`saved ${W * 3} × ${H * 3}, the first ${solid.exactRows} rows of each picture must stay exact`);
}
