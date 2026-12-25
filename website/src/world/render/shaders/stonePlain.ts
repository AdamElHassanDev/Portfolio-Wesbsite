import { COURSES, SHORT, SIDES } from '../../scene/plan.ts';

/**
 * The limestone of the house for weak graphics cards, with one look into the plan of scene/masonry.ts. The courses, the
 * frames, the large stones at the corners and the colour of every stone are those of stone.ts, and so is the average.
 */
export const ASHLAR_PLAIN = `
uniform highp sampler2D uBond;
// Multiplies the colour of a wall. where: metres on it, pixel: how much of it a pixel covers, side: the extra number of its corners.
vec3 ashlarPlain(vec2 where, vec2 pixel, float side, vec4 noise) {
  float upper = step(3.2, where.y), k = (where.y + mix(.125, -3.2, upper)) * 4.44444, course = floor(k), low = (k - course) * .225, x = where.x * 6.25 + 50., column = floor(x); x = (x - column) * .16;
  ivec4 b = ivec4(texelFetch(uBond, ivec2(int(column), int(floor(side + .5) * ${COURSES}. + course + upper * 15.) + ${3 * SIDES * COURSES}), 0) * 255. + .5);
  float left = x + float(b.r & 63) * .01, right = float(b.g & 63) * .01 - x; ivec2 stone = right > 0. ? b.rb : b.ga;
  float size = max(pixel.x, pixel.y), thick = .0055 + .15 * min(size, .04); vec2 to = vec2(min(left, abs(right)), min(low + float(stone.x & 64), .225 - low + float(stone.x & 128))), joint = clamp((min(to + pixel * .5, thick) - max(to - pixel * .5, -thick)) / pixel, 0., 1.);
  float blue = ${SHORT.warm} + ${SHORT.blue} * float(stone.y >> 4), near = clamp(1.5 - 9. * size, 0., 1.);
  vec3 tone = mix(vec3(1.), (${SHORT.dark} + ${SHORT.light} * float(stone.y & 15)) * vec3(1. + ${SHORT.red} * blue, 1., 1. + blue), near);
  return tone * (1. - (.32 + .24 * daylight()) * near * max(joint.x, joint.y)) * (1. - vec3(.24, .29, .38) * max(1. - 1.25 * where.y, 0.) * noise.b); // earth splashes against the foot of the wall
}`;
