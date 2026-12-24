import type { Shader } from '../gl.ts';
import { COMMON } from './common.ts';

/** Sky, clouds, stars, the sea and the hills in between. */
export const SKYDOME: Shader = {
  attributes: ['aCorner'],
  vertex: `in vec2 aCorner; uniform mat4 uBack; out vec3 vD; void main() { vec4 a = uBack * vec4(aCorner, 1., 1.); vD = a.xyz / a.w; gl_Position = vec4(aCorner, 1., 1.); }`,
  fragment: `${COMMON}
in vec3 vD; out vec4 o; uniform sampler2D uNoise; uniform vec3 uAmbient, uGlow; uniform vec4 uCloud, uStars, uSunDisc;
const float SEA = -.012;
float n2(vec2 p) { return texture(uNoise, p).r; }
float ridge(float a, float k, float s) { vec2 p = vec2(a * k + s, s * .37); return n2(p) * .6 + n2(p * 2.7 + .2) * .27 + n2(p * 7.3 + .6) * .13; }
vec3 clouds(vec3 d, vec3 c) {
  if (d.y < .004) return c; vec2 p = mat2(.86, .5, -.5, .86) * (d.xz / (d.y + .075)); p.x *= .32; p += uTime * .0016; float warp = n2(p * .035 + .1); vec2 w = p + vec2(warp * 5., warp * 2.2);
  float a = n2(w * .047) * .5 + n2(w * .11 + .3) * .27 + n2(w * vec2(.21, .33)) * .15 + n2(w * vec2(.5, .8)) * .08, m = smoothstep(uCloud.x, uCloud.x + .15, a) * uCloud.y * smoothstep(.004, .07, d.y) * smoothstep(1.3, .35, d.y);
  float near = max(dot(d, uSunDir), 0.), thick = smoothstep(uCloud.x + .05, uCloud.x + .34, a); vec3 warm = skyLight(normalize(vec3(uSunSide.x, .05, uSunSide.y))) * (pow(near, 5.) * .30 + .05), body = mix(uAmbient * .42, c, .16) + warm * (1. - thick * .85) + uSunColour * .055;
  return mix(c, body, m * .9);
}
vec3 stars(vec3 d) {
  if (uStars.x <= 0. || d.y < .01) return vec3(0.); float s = sin(uStars.y), k = cos(uStars.y); vec3 r = vec3(d.x, d.y * .82 - d.z * .57, d.y * .57 + d.z * .82); r = vec3(r.x * k - r.y * s, r.x * s + r.y * k, r.z);
  vec2 g = vec2(atan(r.y, r.x) * 60., r.z * 62.), id = floor(g), f = fract(g) - .5, off = (vec2(hash(id + 3.), hash(id + 9.)) - .5) * .7; float h = hash(id), px = length(fwidth(g)) * .55, q = smoothstep(px * 1.5, 0., length(f - off));
  return vec3(1., .96, .9) * q * pow(h, 26.) * 3.2 * (.75 + .25 * sin(uTime * (2. + 5. * h) + h * 90.)) * uStars.x * smoothstep(.01, .22, d.y);
}
vec3 water(vec3 d, float e) { // far away one sees many small waves at once, which mirror the sky a little above the horizon
  float t = 260. / -e; vec2 p = uEye.xz + d.xz * t; float w = n2(p * .0011 + uTime * .002) + n2(p * vec2(.004, .0052) - uTime * .004) * .6 + n2(p * .019 + uTime * .012) * .5 * smoothstep(9000., 1500., t);
  vec3 r = normalize(vec3(d.x, -e + .12 + (w - 1.05) * .10, d.z)), c = skyLight(r) * mix(.46, .20, smoothstep(0., .22, -e)) * vec3(.86, .97, 1.) + uAmbient * vec3(.030, .046, .052);
  float across = acos(clamp(dot(normalize(d.xz), uSunSide), -1., 1.)), wide = .016 + .30 * (-e - .012), spark = smoothstep(.95, 1.32, w + .16 * n2(p * vec2(.03, .05) + uTime * .03));
  c += (uSunColour * 2.2 + uSunDisc.rgb * .5) * exp(-across * across / (wide * wide)) * (.3 + 1.1 * spark) * uSunDisc.a * exp(e * 3.5);
  return mix(skyLight(vec3(d.x, .02, d.z)) * .8, c, smoothstep(SEA, SEA - .009, e));
}
void main() {
  vec3 d = normalize(vD); float a = atan(d.z, d.x), e = d.y; vec3 c = e > SEA ? clouds(d, skyLight(vec3(d.x, max(e - SEA, 0.), d.z))) + stars(d) : water(d, e);
  // The coast and the hills between here and there, each paler than the one before it.
  float north = smoothstep(-.2, 1.1, cos(a + 1.05)), east = smoothstep(-.15, .85, cos(a)); vec3 air = mix(skyLight(normalize(vec3(d.x, .05, d.z))) * .5, uHazeColour, .66);
  for (int i = 0; i < 4; i++) {
    float k = float(i), h = ridge(a, .42 + .23 * k, 1.7 * k + .31), top = mix(mix(-.030, -.045 - .035 * k, step(.5, k)), .085 - .040 * k, east) + (h - .5) * (.050 + .03 * east); if (i == 0) top = mix(-.013 + (h - .52) * .055 * north, .11 + (h - .5) * .12, east);
    float m = smoothstep(top + fwidth(e) * .7 + .0004, top - fwidth(e) * .7, e); vec3 land = uAmbient * vec3(.060, .063, .052) * (.8 + .5 * n2(vec2(a * 9., e * 60.))) + uSunColour * vec3(.05, .046, .032); c = mix(c, mix(land, air, exp(-(k + .35) * .72) * uHaze.z), m);
  }
  float near = max(dot(d, uSunDir), 0.); if (e > SEA) c += uSunDisc.rgb * (pow(near, 700.) * .22 + pow(near, 60.) * .045) * smoothstep(SEA, SEA + .02, e);
  o = finish(c, 1.);
}`,
};

/** The glow around lamps, and the far lights of the villages (group 5), which stay at least one pixel large. */
export const GLOW: Shader = {
  attributes: ['aCorner', 'aAt', 'aStyle'],
  vertex: `
in vec2 aCorner; in vec4 aAt; in vec2 aStyle; uniform mat4 uView; uniform vec3 uRight, uUp, uEye; uniform vec4 uLamps, uTown; uniform float uTime, uPixel; out vec2 vU; out float vI;
void main() {
  int g = int(aStyle.x + .5); float on = g == 0 ? uLamps.x : g == 1 ? uLamps.y : g == 2 ? uLamps.z : g == 3 ? uLamps.w : 0., size = aAt.w; vU = aCorner; vI = on * .16;
  if (g == 5) { size *= uPixel * (uView * vec4(aAt.xyz, 1.)).w; vI = step(aStyle.y, uTown.x) * uTown.y * (.75 + .25 * sin(uTime * (1. + 3. * aStyle.y) + aStyle.y * 80.)) * (.35 + .9 * fract(aStyle.y * 17.)); }
  vec3 at = aAt.xyz + (g == 5 ? vec3(0.) : normalize(uEye - aAt.xyz) * .2); // a little in front of its lamp, never through a roof
  gl_Position = uView * vec4(at + (uRight * aCorner.x + uUp * aCorner.y) * size, 1.);
}`,
  fragment: `${COMMON} in vec2 vU; in float vI; out vec4 o; uniform vec3 uLampColour; void main() { float r = dot(vU, vU); if (r > 1. || vI <= .001) discard; o = vec4(film(uLampColour * vI * (pow(1. - r, 3.) * .55 + pow(max(1. - r * 7., 0.), 2.) * .9)), 0.); }`,
};

/** A soft round glow that always faces the camera: around the sun, the dot, and the pulse on the wire. */
export const FLARE: Shader = {
  attributes: ['aCorner'],
  vertex: `in vec2 aCorner; uniform mat4 uView; uniform vec3 uAt, uRight, uUp; uniform float uReach; out vec2 vU; out vec3 vP; void main() { vU = aCorner; vP = uAt + (uRight * aCorner.x + uUp * aCorner.y) * uReach; gl_Position = uView * vec4(vP, 1.); }`,
  fragment: `${COMMON} in vec2 vU; in vec3 vP; out vec4 o; uniform vec3 uFlare; uniform float uHorizon; void main() { float r = length(vU); if (r > 1.) discard; float cut = smoothstep(uHorizon - .004, uHorizon + .010, normalize(vP - uEye).y), g = pow(1. - r, 2.4); o = vec4(uFlare * (g * .5 + g * g * g * .5) * mix(.25, 1., cut), 0.); }`,
};
