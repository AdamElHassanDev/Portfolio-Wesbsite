import { WEST } from '../../scene/plan.ts';
import type { Shader } from '../gl.ts';
import { COMMON, LIGHTING } from './common.ts';

/**
 * Reads the rings of the three cables from a small table: the place of each with its bend, the direction away from the
 * wall with the metres along the live cable beside it, and the direction across with a 1 where it is laid.
 */
export const TUBE = `
in vec3 aRing; uniform highp sampler2D uPath; uniform float uRadius; uniform mat4 uView;
vec4 row(int r) { return texelFetch(uPath, ivec2(int(aRing.x + .5), int(aRing.z + .5) * 3 + r), 0); }`;

/** Light of the live cable: a bright head with a tail, the glow that stays behind it, and quiet waves for as long as it runs. */
export const CURRENT = `
uniform vec4 uCurrent;
float current(float metres) {
  float behind = uCurrent.x - metres, wave = fract(metres * .05 - uTime * .22);
  float head = behind > 0. ? exp(-behind * .8) : exp(behind * 14.);
  return uCurrent.y * (head + smoothstep(-.1, .4, behind) * (uCurrent.z + uCurrent.w * (exp(wave * 7. - 7.) + exp(wave * -40.))));
}`;

export const CABLE: Shader = {
  attributes: ['aRing'],
  vertex: `${TUBE} out vec3 vP, vN, vS;
void main() { vec4 p = row(0), a = row(1), b = row(2); vN = a.xyz * cos(aRing.y) + b.xyz * sin(aRing.y); vP = p.xyz + vN * uRadius; vS = vec3(a.w, aRing.yz - vec2(0., 1.)); gl_Position = uView * vec4(vP, 1.); }`,
  fragment: `${COMMON}${LIGHTING}${CURRENT}
in vec3 vP, vN, vS; out vec4 o; uniform float uRadius;
void main() {
  bool live = abs(vS.z) < .5; vec3 v = normalize(uEye - vP), uneven = texture(uNoise, vec2(vS.x * .23 + vS.z * .4, vS.y / (2. * PI))).rgb - .5;
  vec3 n = normalize(vN + uneven * .16), base = (live ? vec3(.205, .038, .010) : vec3(.036, .033, .030)) * (1. + uneven.z * .5);
  // The wall takes light from the side that lies on it, and in the sun it gives some back.
  float off = clamp((${WEST.toFixed(1)} - vP.x) / uRadius, 0., 6.), open = mix(.3, 1., smoothstep(0., 1.8, off));
  float d = max(dot(n, uSunDir), 0.), s = d > 0. && sunny() ? lit(vP, n) : 0.;
  vec3 light = (uAmbient * (.5 + .3 * n.y - .2 * n.x) + uGlow * .16 * max(0., -n.x)) * open + uSunColour * (d * s + .1 * max(-uSunDir.x, 0.) * max(n.x + .3, 0.) / (1. + off));
  vec3 r = reflect(-v, n); float h = max(dot(n, normalize(uSunDir + v)), 0.), clear = smoothstep(.25, -.25, r.x - off * .1); r.y = abs(r.y) + .15;
  vec3 c = base * light + skyLight(normalize(r)) * (.035 + .5 * fresnel(dot(n, v))) * open * clear + uSunColour * (pow(h, 26.) * .06 + pow(h, 180.) * .05) * (1. + uneven.x) * s;
  float now = current(vS.x), facing = max(dot(n, v), 0.);
  c += live ? now * (.6 + .5 * facing * facing) * mix(vec3(1.5, .20, .035), vec3(2., .62, .17), facing * clamp(now, 0., 1.)) : now * vec3(.17, .026, .005) * pow(max(-vS.z * sin(vS.y), 0.), 1.5);
  o = finish(haze(c, vP), 1.);
}`,
};

export const CABLE_DEPTH: Shader = {
  attributes: ['aRing'],
  vertex: `${TUBE} void main() { gl_Position = uView * vec4(row(0).xyz + (row(1).xyz * cos(aRing.y) + row(2).xyz * sin(aRing.y)) * uRadius, 1.); }`,
  fragment: `void main() {}`,
};

/**
 * What a cable does to the wall behind it: it takes away light where it lies close to the plaster, and the live one
 * throws its glow on it. The tube is rolled out flat on the wall for this. Inside a bend the band ends in the middle of
 * the circle, so it never folds over itself, and where a stroke ends it goes around the end. The result is a factor for
 * the light that is already there, so the glow is faint in the sun and strong in the evening.
 */
export const CABLE_SHADE: Shader = {
  attributes: ['aRing'],
  vertex: `${TUBE} out vec4 vS; centroid out vec2 vShow;
void main() {
  vec4 p = row(0), a = row(1), b = row(2); vec3 d = cross(a.xyz, b.xyz); vec2 way = normalize(d.yz + 1e-4); bool live = abs(aRing.z - 1.) < .5;
  float corner = floor(aRing.y / 8.), side = (aRing.y - corner * 8.) / 3.14159265 - 1., ahead = corner > 2.5 ? -8. : corner > 1.5 ? 8. : 0.;
  float off = (${WEST.toFixed(1)} - p.x) / uRadius, wide = min(live ? 8. : 3.4, 1. / max(p.w * side * uRadius, .001));
  vS = vec4(side * wide, ahead, max(off, 1.), live ? a.w : 1e6);
  vShow = vec2(smoothstep(.3, .95, off) * smoothstep(8., 4., off) * smoothstep(.1, .5, length(d.yz)) * (corner > .5 ? min(b.w, 1.) : 1.), step(1.5, b.w));
  gl_Position = uView * vec4(${WEST.toFixed(1)} - .004, p.yz + (vec2(-way.y, way.x) * vS.x + way * ahead) * uRadius, 1.);
}`,
  fragment: `${COMMON}${CURRENT}
in vec4 vS; centroid in vec2 vShow; out vec4 o; uniform vec3 uAmbient;
void main() {
  if (vShow.y > 0.) discard;
  vec3 sun = uSunColour * max(-uSunDir.x, 0.), wall = uAmbient + sun;
  float x = length(vS.xy), near = vS.z / (x * x + vS.z * vS.z), dark = near * smoothstep(3.4, 2., x) * mix(.8, .45, dot(sun, LUMA) / dot(wall, LUMA));
  vec3 glow = current(vS.w) * near * smoothstep(8., 3., x) * vec3(2.6, .5, .1) / wall;
  vec3 factor = mix(vec3(1.), pow(1. + glow, vec3(.65)) * (1. - dark), vShow.x); // the exponent of the film
  float low = min(min(factor.r, factor.g), min(factor.b, 1.));
  o = vec4(factor - low, 1. - low);
}`,
};
