import { COURSES, SIDES } from '../../scene/plan.ts';

/**
 * Cut limestone. The house reads its stones from the plan in scene/masonry.ts: every corner, frame and joint is where a
 * mason would put it. Garden walls and neighbours have stones of any length, which nobody looks at so closely.
 * Whatever is smaller than a pixel is not dropped but spread over it, so the courses melt into an even tone from far.
 */
export const STONE = `
uniform highp sampler2D uBond;
// How far it reaches to the left, to the right, down and up, in metres. Its colour, and how roughly it is dressed.
struct Stone { vec4 edge, paint; };

Stone planned(vec2 q) {
  float upper = step(3.2, q.y), k = (q.y + mix(.125, -3.2, upper)) * 4.44444, course = floor(k), low = (k - course) * .225, x = q.x + 8., column = floor(x * 6.25); x -= column * .16;
  ivec2 place = ivec2(int(column), int(floor(vE + .5) * ${COURSES}. + course + upper * 15.)); vec4 b = texelFetch(uBond, place, 0) * 2.55;
  bool next = x >= b.y; int joined = int(b.a * 100. + .5) >> (next ? 2 : 0); vec2 side = next ? vec2(x - b.y, b.z - x) : vec2(x + b.x, b.y - x);
  return Stone(vec4(side, (joined & 1) > 0 ? 1. : low, (joined & 2) > 0 ? 1. : .225 - low), texelFetch(uBond, place + ivec2(0, next ? ${2 * SIDES * COURSES} : ${SIDES * COURSES}), 0));
}

Stone laid(vec2 q) {
  float k = q.y * 4.34783, row = floor(k), low = (k - row) * .23, x = q.x * 2.38095 + hash(vec2(row, 3.)) * 9., i = floor(x), r = hash(vec2(i, row)), a = i + .6 * r;
  bool before = x < a; float j = before ? i - 1. : i + 1., other = hash(vec2(j, row)), b = j + .6 * other; vec2 tone = fract((before ? other : r) * vec2(57., 113.)) - .5;
  return Stone(vec4(vec2(x - min(a, b), max(a, b) - x) * .42, low, .23 - low), vec4(vC * (1. + .22 * tone.x + tone.y * vec3(.04, 0., -.1)), .8 + .2 * step(.4, tone.y)));
}

/** lean: how the surface tilts. joint: how much of a pixel is mortar. seed: a number of its own for every stone. */
void stone(Stone s, vec2 q, vec4 fine, vec4 wide, inout vec3 base, out vec2 lean, out float joint, out vec2 seed) {
  bool house = vM > 5; vec2 w = fwidth(q) + 1e-4; float size = max(w.x, w.y), near = clamp(1.5 - size * 9., 0., 1.), soft = min(s.paint.a * 1.25, 1.);
  // The pieces of noise begin anywhere, so the card has to be told how fine it may read them.
  float tone = .95 + .16 * wide.g + soft * (.12 * fine.r - .13), level = log2(size) + 8., raw = 1. - uFine[2]; seed = fract(s.paint.rg * 37.);
  vec4 rough = textureLod(uNoise, q * 2.3 + seed, level + 1.2); tone += soft * .14 * rough.b;
  // Few stones have veins of rust. Rain runs down in dark marks, and splashes earth against the foot of the wall.
  vec3 stain = vec3(.07, .15, .24) * (max(s.paint.a * 5. - 4., 0.) * clamp(rough.r * 3.75 + fine.g * 2.5 - 3.1, 0., 1.));
  if (house) stain += vec3(.11, .127, .154) * clamp(texture(uNoise, vec2(q.x * .43, q.y * .028)).g * 4.2 - 2.35, 0., 1.) + vec3(.24, .29, .38) * (clamp(1. - q.y * 1.25, 0., 1.) * fine.b);
  base = mix(vC, s.paint.rgb, near); base -= base * stain;

  // Pale mortar lies a little deeper than the stones, along edges cut by hand.
  vec2 to = min(s.edge.xz, s.edge.yw) + .007 * rough.rg - .0035; float thick = house ? .0025 + .003 * soft : .009;
  vec2 lines = mix(thick * vec2(5.4, 8.9), vec2(line(to.x, thick, w.x), line(to.y, thick, w.y)), clamp(2. - w * vec2(11.7, 19.3), 0., 1.));
  joint = lines.x + lines.y - lines.x * lines.y;

  // Behind a narrow smooth edge the face rises, and the chisel has left planes that lean in any direction.
  vec2 rise = clamp(.32 - abs(to - .036) * 12., 0., .2);
  lean = (vec2(s.edge.x < s.edge.y ? -rise.x : rise.x, s.edge.z < s.edge.w ? -rise.y : rise.y) + clamp(min(to.x, to.y) * 6. - .07, 0., .24) * clamp(rough.ra * 5. - 2.5, -.5, .5) + .07 * seed - .035) * clamp(1.4 - size * 18., 0., 1.);
  if (raw > 0.) { // the noise stands for the pores until the photo scan is there
    vec4 marks = textureLod(uNoise, mat2(5.84, -4.38, 4.38, 5.84) * q + seed.yx + rough.rg * .55, level + 2.9);
    lean += raw * (.4 * marks.rg - .2); tone += raw * soft * (.20 * marks.b - .1 - .9 * max(marks.a - .66, 0.));
  }
  lean *= soft - soft * joint; base *= tone - tone * joint * (house ? vec3(.23, .20, .15) : vec3(.5));
  base *= mix(vec3(1.13, 1.08, 1.01), vec3(1.), daylight()); // in the evening the stone keeps a little of the day's warmth
}`;
