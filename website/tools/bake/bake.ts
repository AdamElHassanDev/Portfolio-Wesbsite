// Calculates, for every texel of the light texture, how sky, lamps and sunlight reach it, bounces included.
import type { Builder } from '../../src/world/builder.ts';
import { add, mul, type Vec } from '../../src/world/math.ts';
import { LIGHT_WIDTH } from '../../src/world/parts.ts';
import { createScene } from '../../src/world/scene/index.ts';
import { MATERIAL } from '../../src/world/scene/materials.ts';
import { SPRITE } from '../../src/world/scene/scene.ts';
import { buildTree } from './bvh.ts';
import { VERTEX, fragment } from './tracer.ts';

const SAMPLES = Number(new URLSearchParams(location.search).get('samples') ?? 256);
const TILE = 128;
/** Texels that see the inside of a wall more often than this are repaired from their neighbours. */
const WRONG = 0.33;

const scene = createScene();
const solid = scene.solid.pack(LIGHT_WIDTH);
const [W, H] = [solid.width, solid.height];
const texels = places(solid);
const layers = await trace();
repair(layers);
await store(layers);
document.title = `done ${solid.exactRows}`;

/** All triangles with how much light they return, and whether they are leaves that let part of it through. */
function shapes() {
  const corners: number[] = [];
  const info: [number, number][] = [];
  const bright = (c: ArrayLike<number>) =>
    (c[0] / 255) ** 2.2 * 0.2126 + (c[1] / 255) ** 2.2 * 0.7152 + (c[2] / 255) ** 2.2 * 0.0722;
  const { position, normal, colour, index } = solid.arrays();
  for (let i = 0; i < index.length; i += 3) {
    const material = normal[index[i] * 4 + 3];
    if (material === MATERIAL.lamp || material === MATERIAL.bulb) continue;
    for (let k = 0; k < 3; k++) corners.push(...position.subarray(index[i + k] * 3, index[i + k] * 3 + 3));
    info.push([Math.min(0.82, bright(colour.subarray(index[i] * 4))), 0]);
  }
  const quad = (a: Vec, b: Vec, c: Vec, d: Vec, light: number, leaf: number) => {
    corners.push(...a, ...b, ...c, ...a, ...c, ...d);
    info.push([light, leaf], [light, leaf]);
  };
  for (const { origin: o, u, v } of scene.panels) quad(o, add(o, u), add(add(o, u), v), add(o, v), 0.04, 0);
  for (const card of scene.cards) {
    if (card.sprite === SPRITE.grass) continue;
    const at = (x: number, y: number) => add(add(card.at, mul(card.right, x)), mul(card.up, y));
    quad(at(-0.8, -0.8), at(0.8, -0.8), at(0.8, 0.8), at(-0.8, 0.8), bright(card.colour), 1);
  }
  return { corners: new Float32Array(corners), info };
}

/** The point and direction every texel stands for, and the chart it belongs to. */
function places(b: Builder) {
  const at = new Float32Array(W * H * 4);
  const facing = new Float32Array(W * H * 4);
  const owner = new Int32Array(W * H).fill(-1);
  b.charts.forEach((c, i) => {
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const [p, n] = c.at(c.width > 1 ? x / (c.width - 1) : 0.5, c.height > 1 ? y / (c.height - 1) : 0.5);
        const o = (c.y + y) * W + c.x + x;
        at.set([...p, 1], o * 4);
        facing.set(n, o * 4);
        owner[o] = i;
      }
  });
  return { at, facing, owner };
}

async function trace() {
  const { corners, info } = shapes();
  const tree = buildTree(corners);
  console.log(`${info.length} triangles, ${W} × ${H} texels, ${SAMPLES} samples`);
  const triangles = new Float32Array(tree.order.length * 12);
  tree.order.forEach((t, i) => {
    const [a, b, c] = [0, 3, 6].map((k) => corners.subarray(t * 9 + k, t * 9 + k + 3));
    triangles.set(
      [...a, info[t][0], b[0] - a[0], b[1] - a[1], b[2] - a[2], info[t][1], c[0] - a[0], c[1] - a[1], c[2] - a[2], 0],
      i * 12,
    );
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
  table(0, tree.nodes, 2048);
  table(1, triangles, 3072);
  table(2, texels.at, W);
  table(3, texels.facing, W);
  table(4, lamps, 512);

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
  ['uNodes', 'uShapes', 'uAt', 'uFacing', 'uLamps'].forEach((name, i) =>
    gl.uniform1i(gl.getUniformLocation(program, name), i),
  );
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

  // In small tiles, with pauses, so the computer stays usable.
  for (let s = 0; s < SAMPLES; s++) {
    gl.uniform1i(frame, s);
    for (let y = 0; y < H; y += TILE) {
      for (let x = 0; x < W; x += TILE) {
        gl.scissor(x, y, TILE, TILE);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (s % 2 === 0) {
        gl.finish();
        await new Promise((r) => setTimeout(r));
      }
    }
    if (s % 256 === 255) console.log(`${s + 1} samples`);
  }

  const out: Float32Array[] = [];
  for (const target of targets) {
    gl.readBuffer(target);
    const pixels = new Float32Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, pixels);
    for (let k = 0; k < (target === targets[0] ? 4 : 3); k++)
      out.push(Float32Array.from({ length: W * H }, (_, i) => pixels[i * 4 + k] / SAMPLES));
  }
  return out;
}

/** Texels inside a wall, and the empty space between charts, take the light of their neighbours. The fourth layer counts wrong looks. */
function repair(all: Float32Array[]) {
  const [wrong] = all.splice(3, 1);
  const { owner } = texels;
  const good = new Uint8Array(W * H);
  let repaired = 0;
  for (let i = 0; i < good.length; i++) {
    if (owner[i] < 0) continue;
    const c = solid.charts[owner[i]];
    const bad = wrong[i] > WRONG && c.width * c.height > 16;
    good[i] = bad ? 0 : 1;
    if (bad) repaired++;
  }
  const around = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  for (let round = 0; round < 40; round++) {
    const fresh: [number, number[]][] = [];
    for (let i = 0; i < good.length; i++) {
      if (good[i]) continue;
      const [x, y] = [i % W, Math.floor(i / W)];
      const near = around
        .map(([dx, dy]) => [x + dx, y + dy])
        .filter(([u, v]) => u >= 0 && v >= 0 && u < W && v < H)
        .map(([u, v]) => v * W + u)
        .filter((j) => good[j] && (owner[i] < 0 || owner[j] === owner[i]));
      if (near.length) fresh.push([i, all.map((layer) => near.reduce((sum, j) => sum + layer[j], 0) / near.length)]);
    }
    if (!fresh.length) break;
    for (const [i, values] of fresh) {
      good[i] = 1;
      values.forEach((v, k) => (all[k][i] = v));
    }
  }
  console.log(`${repaired} texels repaired`);
}

/** Nine grey pictures in a square of three by three, brightness on a curve that keeps dark tones fine. */
async function store(all: Float32Array[]) {
  const pixels = new Uint8Array(W * H * 9);
  all.forEach((layer, k) => {
    const [left, top] = [(k % 3) * W, Math.floor(k / 3) * H];
    for (let i = 0; i < layer.length; i++) {
      const v = (Math.log(1 + (500 * Math.min(layer[i], 20)) / 20) / Math.log(501)) * 255;
      pixels[(top + Math.floor(i / W)) * W * 3 + left + (i % W)] = Math.round(v);
    }
  });
  const header = new TextEncoder().encode(`P5 ${W * 3} ${H * 3} 255\n`);
  await fetch('/save?path=light.pgm', { method: 'POST', body: new Blob([header, pixels]) });
  console.log(`saved ${W * 3} × ${H * 3}, the first ${solid.exactRows} rows of each picture must stay exact`);
}
