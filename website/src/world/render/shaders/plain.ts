import { WEST } from '../../scene/plan.ts';
import type { Shader } from '../gl.ts';
import { SHEET } from '../leafSheet.ts';
import { STREET, TRAFFIC } from './block.ts';
import { CURRENT, TUBE } from './cable.ts';
import { COMMON, CORNERS } from './common.ts';
import { LEVER, MOVED } from './moved.ts';
import { SIGNAL } from './signal.ts';
import { FULL, LEAST } from '../thicket.ts';
import { ASHLAR_PLAIN } from './stonePlain.ts';
import { SLANT } from './surfaces.ts';

// The same scene for weak graphics cards, most of them in phones. The light, the colours and the shapes are those of the
// other programs, for a small part of the work: what changes slowly is calculated for the corners only, a surface reads
// two places of the noise whatever it is made of, and one look into the shadow map has to do.

/** The haze of distance for a corner: what it adds, and how much of the surface is left. */
const AIR = `
vec4 air(vec3 p) {
  vec3 v = p - uEye; float d = length(v); vec3 dir = v / d; dir.y = abs(dir.y) * .3 + .05;
  float k = (1. - exp(-max(d - 45., 0.) * uHaze.x)) * uHaze.y; if (k <= 0.) return vec4(0., 0., 0., 1.);
  vec3 sky = skyLight(normalize(dir));
  return vec4(mix(mix(sky * .5, uHazeColour, .72), sky * vec3(.50, .555, .645), daylight()) * k, 1. - k);
}`;

/** The place of a corner in the shadow map, a little off its surface, so that nothing throws a shadow on itself. */
const SHADED = `
uniform mat4 uShadowView; uniform float uShadowSoft;
vec3 shaded(vec3 p, vec3 n) { return (uShadowView * vec4(p + n * (.02 + 60. * uShadowSoft / float(textureSize(uShadow, 0).x)), 1.)).xyz * .5 + .5; }`;

/** The baked light, and one look into the shadow map. The lamps are only asked when one of them is on. */
const LIGHT = `
uniform sampler2D uLight0, uLight1, uLight2, uNoise; uniform sampler2DShadow uShadow;
uniform vec3 uAmbient, uGlow, uLampColour; uniform vec4 uLamps, uSides; vec3 gWarm = vec3(1.);
vec3 open3(vec3 s) { return (exp(s * 6.21660610) - 1.) * (20. / 500.); }
vec3 gathered(vec2 at) {
  vec3 a = open3(texture(uLight0, at).rgb), c = open3(texture(uLight2, at).rgb);
  vec3 light = a.x * uAmbient + (a.y * uSides.x + a.z * uSides.y) * uGlow + (c.y * uSides.z + c.z * uSides.w) * uSunColour * vec3(1., .93, .82) + c.x * uLamps.w * uLampColour * gWarm;
  if (uLamps.x + uLamps.y + uLamps.z > 0.) light += dot(open3(texture(uLight1, at).rgb), uLamps.xyz) * uLampColour * gWarm;
  return light;
}
float sunlit(vec3 s) { vec2 edge = abs(s.xy - .5); return max(texture(uShadow, s), smoothstep(.44, .497, max(edge.x, edge.y))); }
vec3 shade() { return mix(vec3(1.), vec3(.80, .86, 1.), daylight()); }
bool sunny() { return dot(uSunColour, uSunColour) > 1e-6; }`;

/**
 * The solid things are drawn in three groups with a small program for each, because a weak card has to carry everything
 * that stands in a program, also what a pixel does not need: things laid in rows with joints between them, rough
 * surfaces, and small parts of one colour.
 */
export const GROUPS = ['laid', 'rough', 'bare'] as const;
const LAID = [3, 4, 5, 16];
const ROUGH = [1, 2, 7, 8, 13];
/** The group of a material from scene/materials.ts, as a place in the list above. */
export const groupOf = (material: number) => (LAID.includes(material) ? 0 : ROUGH.includes(material) ? 1 : 2);

/** By day with one sun and its shadows, without them, or with the rings of the signal. */
export const TIMES = ['night', 'day', 'wave'] as const;

/** For each material how dark it is without the noise, how much a fine and a wide look at the noise add, and how large the wide one is. The fine one is nine times as fine. */
const PAINT = `
const vec4 PAINT[14] = vec4[14](vec4(1., 0., 0., .061), vec4(.82, .16, .20, .061), vec4(.74, .24, .34, .061), vec4(.87, .10, .16, .061), vec4(.80, .16, .20, .061), vec4(.60, .50, .30, .122), vec4(1., 0., 0., .061), vec4(.40, .85, .50, .053), vec4(.72, .50, 0., .33), vec4(1., 0., 0., .061), vec4(1., 0., 0., .061), vec4(.3, 0., 0., .061), vec4(1., 0., 0., .061), vec4(.80, .30, .10, .061));`;

/** Soft edges of the shadows: four looks around the place, each of them already even between its four pixels. */
const SOFT = `
uniform float uShadowSoft;
float softly(vec3 s) {
  vec2 a = vec2(.92, .38) * uShadowSoft * .8, b = vec2(-a.y, a.x), edge = abs(s.xy - .5);
  float sum = texture(uShadow, vec3(s.xy + a, s.z)) + texture(uShadow, vec3(s.xy - a, s.z)) + texture(uShadow, vec3(s.xy + b, s.z)) + texture(uShadow, vec3(s.xy - b, s.z));
  return max(sum * .25, smoothstep(.44, .497, max(edge.x, edge.y)));
}`;

const solid = (group: (typeof GROUPS)[number], time: (typeof TIMES)[number]): Shader => ({
  attributes: ['aPosition', 'aNormal', 'aColour', 'aLight'],
  vertex: `#define IS_${group}\n#define IS_${time}
${CORNERS}${AIR}${PAINT}
uniform sampler2DShadow uShadow; ${SHADED}
in vec3 aPosition; in vec4 aNormal, aColour; in vec2 aLight; uniform mat4 uView; uniform vec2 uLightSize; uniform vec4 uLamps, uTown; uniform vec3 uLampColour; uniform float uBoard;
out vec3 vBase, vAdd; out vec2 vL;
#ifdef IS_bare
${LEVER}
#endif
#ifndef IS_laid
${MOVED}
#endif
#ifndef IS_bare
out vec4 vQ; flat out vec4 vTone;
#endif
#ifdef IS_laid
flat out int vM;
#endif
#ifdef IS_day
out vec3 vS; flat out vec3 vSun;
#endif
#ifdef IS_wave
out vec4 vP;
#endif
void main() {
  int m = int(aNormal.w + .5); vec3 p = aPosition, n = aNormal.xyz / 127., a = abs(n); float extra = aColour.a * 255.;
#ifdef IS_bare
  if (m == 17) turn(int(extra + .5), p, n);
#endif
#ifndef IS_laid
  move(p, n);
#endif
  gl_Position = uView * vec4(p, 1.); vL = aLight / uLightSize;
  vec3 v = normalize(uEye - p), c = pow(aColour.rgb, vec3(2.2)), shine = vec3(0.); float sun = daylight(); vec4 far = air(p), paint = m == 16 ? vec4(.86, .13, .16, .061) : PAINT[m < 14 ? m : 0];
  if (m == 5 || m == 16 || m == 18) c *= mix(vec3(1.13, 1.08, 1.01), vec3(1.), sun); // in the evening stone keeps a little of the day's warmth
  vec2 q = a.y >= .7 ? aPosition.xz : a.x > a.z ? aPosition.zy : aPosition.xy;
#ifdef IS_bare
  c *= paint.x;
  if (m == 10 || m == 14) { int g = int(extra + .5) & 7; float on = g == 0 ? uLamps.x : g == 1 ? uLamps.y : g == 2 ? uLamps.z : uLamps.w; shine = c * uLampColour * on * (m == 14 ? 3.2 : 1.9); }
  else if (m == 15) { shine = c * uBoard * vec3(2.6, 2.2, 2.2); c *= min(uBoard * 8., 1.); } // black without current
  else if (m == 6) { vec3 r = reflect(-v, n); r.y = abs(r.y) + .12; vec3 sky = skyLight(normalize(r)); float f = .18 + .43 * fresnel(dot(n, v)); shine = mix(sky, vec3(dot(sky, LUMA)), .75) * f * .7; c *= 1. - f; }
  else if (m == 11) {
    shine = skyLight(reflect(-v, n)) * (.12 + .96 * fresnel(dot(n, v))); float k = extra / 255.;
    if (k < uTown.x) shine += uLampColour * mix(vec3(1., .95, .8), vec3(.62, .98, 1.75), step(.72, hash(vec2(k, 7.)))) * uTown.y * (.12 + .5 * pow(hash(vec2(k, 1.)), 2.));
  }
#else
  vQ = vec4(q * (m == 8 ? vec2(.33, .028) : vec2(paint.w)) + .3, q); vTone = vec4(paint.xyz, 0.);
#endif
#ifdef IS_rough
  if (m == 2 && n.y > .7) vTone.w = .49; // worn and patched
  if (m == 7) c *= mix(vec3(1.), vec3(.89, .96, .84), sun);
#endif
#ifdef IS_laid
  vM = m == 5 && n.y >= .7 || m == 4 && extra < .5 ? 0 : m; vTone.w = extra;
  if (m == 3) { c = mix(c, vec3(.50, .455, .385), .62 * sun); vec3 r = reflect(-v, n); float f = .5 * (.05 + .95 * fresnel(dot(n, v))); shine = skyLight(normalize(vec3(r.x, abs(r.y) + .15, r.z))) * f; c *= 1. - f; }
  if (m == 4) { c *= mix(vec3(1.), vec3(1.2, 1.4, 1.62), sun) * (extra < .5 ? .93 : 1.); vQ.zw = vec2(aPosition.x / .1085, (aPosition.z + 1.72) / .3155); }
#endif
  c *= far.a; vAdd = shine * far.a + far.rgb;
#ifdef IS_day
  vS = shaded(p, n); vSun = uSunColour * max(dot(n, uSunDir), 0.); // there the light of the sky is bluer than that of the walls around
  vec3 shade = mix(vec3(1.), vec3(.80, .86, 1.), sun); c *= shade; vSun /= shade;
#endif
#ifdef IS_wave
  vP = vec4(p, .55 + .45 * max(n.y, 0.));
#endif
  vBase = c;
}`,
  fragment: `#define IS_${group}\n#define IS_${time}
${COMMON}${LIGHT}
in vec3 vBase, vAdd; in vec2 vL; out vec4 o;
#ifndef IS_bare
in vec4 vQ; flat in vec4 vTone;
#endif
#ifdef IS_laid
flat in int vM; ${ASHLAR_PLAIN}
#endif
#ifdef IS_day
in vec3 vS; flat in vec3 vSun; ${SOFT}
#endif
#ifdef IS_wave
in vec4 vP; ${SIGNAL}
#endif
void main() {
  vec3 base = vBase;
#ifndef IS_bare
  vec4 wide = texture(uNoise, vQ.xy), fine = texture(uNoise, vQ.xy * 9. + (wide.rb - .5) * .3); base *= vTone.x + vTone.y * fine.g + vTone.z * wide.g;
#endif
#ifdef IS_rough
  base *= 1. - vTone.w * smoothstep(.49, .55, wide.b * .74 + fine.b * .26);
#endif
#ifdef IS_laid
  vec2 q = vQ.zw, size = fwidth(q); float pixel = size.x + size.y;
  if (vM == 5 || vM == 16) gWarm = vec3(1.5, 1.34, 1.14); // rough stone catches the light of a lamp beside it
  if (vM == 3) {
    vec2 t = q / .4, d = .5 - abs(fract(t) - .5);
    base *= (1. + .16 * (hash(floor(t)) - .5) * (1. - smoothstep(.4, 1.2, pixel))) * (1. - .52 * clamp((.010 + pixel * .5 - min(d.x, d.y)) / pixel, 0., 1.) * min(1., .020 / pixel));
  } else if (vM == 4) {
    float row = floor(q.y), x = q.x + mod(row, 2.), rib = abs(fract(x) * 2. - 1.), even = smoothstep(1.1, .35, pixel);
    base *= (1. + .2 * (hash(vec2(floor(x * .5), row)) - .5) * even) * (1. - .5 * mix(.15, smoothstep(.72, .95, rib), even)) * (1. - .36 * smoothstep(.12, .0, abs(fract(q.y + .5) - .53)));
  } else if (vM == 5) {
    float row = floor(q.y / .23), x = q.x / .44 + hash(vec2(row, 3.)) * 9., near = 1. - smoothstep(.05, .22, pixel); vec2 d = (.5 - abs(fract(vec2(x, q.y / .23)) - .5)) * vec2(.44, .23);
    base *= mix(.96, .84 + .32 * hash(vec2(floor(x), row)), near) * (1. - .5 * near * smoothstep(.012 + pixel, .0, min(d.x, d.y)));
  } else if (vM == 16) base *= ashlarPlain(q, size, vTone.w, fine);
#endif
  vec3 light = gathered(vL);
#ifdef IS_day
  light += vSun * softly(vS);
#endif
  vec3 c = base * light + vAdd;
#ifdef IS_wave
  c += signal(vP.xyz, vP.w, base);
#endif
  o = finish(c, 1.);
}`,
});

/** A program for every group at every time. */
export const PLAIN_SOLIDS = Object.fromEntries(
  TIMES.flatMap((time) => GROUPS.map((group) => [`${time}-${group}` as const, solid(group, time)])),
) as Record<`${(typeof TIMES)[number]}-${(typeof GROUPS)[number]}`, Shader>;

const { columns, rows, cell } = SHEET;

/** A card has one light for all of its leaves: that of its middle. */
export const PLAIN_LEAVES: Shader = {
  attributes: ['aCorner', 'aCentre', 'aRight', 'aUp', 'aNormal', 'aColour', 'aLight'],
  vertex: `${CORNERS}${AIR}${LIGHT}${SHADED}${MOVED}
in vec2 aCorner, aLight; in vec4 aCentre, aNormal, aColour; in vec3 aRight, aUp; uniform mat4 uView; uniform vec2 uLightSize; uniform float uWind; out vec2 vU; out float vShown; out vec3 vP; flat out vec3 vC; flat out vec4 vAir;
void main() {
  // Far away there are fewer of them, see thicket.ts. They are larger for it.
  float share = clamp(${FULL}. / distance(uEye, aCentre.xyz), ${LEAST}, 1.);
  vec3 c = aCentre.xyz, right = aRight / sqrt(share), up = aUp / sqrt(share), p = c + right * aCorner.x + up * aCorner.y, v = normalize(uEye - c), n = normalize(aNormal.xyz);
  p += vec3(sin(uTime * 1.1 + c.x * .35 + c.z * .2) * .06 + sin(uTime * 2.9 + c.y * 2.1 + c.x) * .022, sin(uTime * 2.3 + c.x * 1.7) * .014, cos(uTime * .9 + c.z * .4) * .05) * aCentre.w * uWind; move(p, n);
  float i = float(int(aColour.a * 255. + .5) & 7); vU = (aCorner * .5 + .5 + vec2(mod(i, ${columns}.), floor(i / ${columns}.))) / vec2(${columns}., ${rows}.);
  vShown = smoothstep(.05, .3, abs(dot(normalize(cross(aRight, aUp)), v))); vP = p; gl_Position = uView * vec4(p, 1.);
  vec3 light = gathered(aLight / uLightSize) * (.88 + .3 * n.y);
  if (sunny()) light += uSunColour * sunlit(shaded(c, vec3(0.))) * (max(dot(n, uSunDir) * .8 + .2, 0.) * .85 + vec3(.5, .46, .2) * pow(max(dot(-v, uSunDir), 0.), 3.));
  vC = pow(aColour.rgb, vec3(2.2)) * light; vAir = air(c);
}`,
  fragment: `${COMMON}${SIGNAL}
in vec2 vU; in float vShown; in vec3 vP; flat in vec3 vC; flat in vec4 vAir; uniform sampler2D uLeaves; out vec4 o;
void main() {
  vec2 size = fwidth(vU * vec2(${columns * cell}., ${rows * cell}.)); vec4 t = texture(uLeaves, vU); float a = t.a * vShown * (1. + log2(max(max(size.x, size.y), 1.)) * .10);
  a = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.); if (a < .05) discard;
  vec3 c = vC * (t.rgb * 2.1 + .2) * vAir.a + vAir.rgb; if (uWave.x > 0.) c += signal(vP, .8, vec3(.1));
  o = finish(c, a);
}`,
};

/** A solar panel: frame, cells and the thin lines between them, and the sky in its glass. */
export const PLAIN_PANEL: Shader = {
  attributes: ['aPosition', 'aNormal', 'aPlace', 'aLight'],
  vertex: `${CORNERS}${AIR}
uniform sampler2DShadow uShadow; ${SHADED}
in vec3 aPosition, aNormal; in vec2 aPlace, aLight; uniform mat4 uView; uniform vec2 uLightSize; out vec3 vP, vN, vS; out vec2 vU, vL; out vec4 vAir; flat out int vI;
void main() { vP = aPosition; vN = aNormal; vU = aPlace; vI = gl_VertexID / 4; vL = aLight / uLightSize; vS = shaded(aPosition, aNormal); vAir = air(aPosition); gl_Position = uView * vec4(aPosition, 1.); }`,
  fragment: `${COMMON}${LIGHT}${SIGNAL}
in vec3 vP, vN, vS; in vec2 vU, vL; in vec4 vAir; flat in int vI; out vec4 o; uniform vec2 uWiped; uniform vec3 uGleam;
float line(float x, float r, float w) { return clamp((min(x + w * .5, r) - max(x - w * .5, -r)) / w, 0., 1.); }
void main() {
  const vec2 OUTSIDE = vec2(1.134, 2.278), CELL = vec2(.1817, .092);
  vec3 n = normalize(vN), v = normalize(uEye - vP);
  vec2 m = vU * OUTSIDE, w = fwidth(m) + 1e-5, side = min(m, OUTSIDE - m), at = vec2(m.x - .022, abs(m.y - 1.139) - .011);
  float frame = max(line(side.x, .013, w.x), line(side.y, .013, w.y)); vec2 cell = at / CELL, d = abs(cell - floor(cell + .5)) * CELL;
  vec2 e = vec2(d.x, abs(cell.y * .5 - floor(cell.y * .5 + .5)) * 2. * CELL.y); float s = (w.x + w.y) * .5, corner = clamp((.0105 + s - e.x - e.y) / (2. * s), 0., 1.) * min(1., .0105 / s);
  float silver = max(max(line(d.x, .0013, w.x), line(d.y, .0008, w.y) * .7), max(corner, line(m.y - 1.139, .011, w.y)));
  vec3 base = mix(mix(vec3(.0068, .0094, .0420), vec3(.39, .43, .52), silver), vec3(.56, .59, .64), frame);
  vec3 light = gathered(vL) * shade(); float sun = max(dot(n, uSunDir), 0.); if (sunny()) light += uSunColour * sun * sunlit(vS);
  vec3 r = reflect(-v, n); r.y = max(r.y, .02); float glass = .03 + .97 * fresnel(dot(n, v));
  vec3 c = base * light + (1. - frame) * vec3(.0028, .0026, .0023) * light; c = mix(c, skyLight(normalize(r)), glass * (1. - frame * .7) * .92);
  c += uSunColour * pow(max(dot(n, normalize(uSunDir + v)), 0.), 60.) * .12;
  if (float(vI) >= uWiped.x && float(vI) < uWiped.y) { float far = abs(vP.x + ${SLANT.toFixed(2)} * vP.z - uGleam.x) - uGleam.y; c += (uSunColour * .16 + uAmbient * .5) * uGleam.z * exp(far * far * -12.) * (1. - frame); } // wiped by a finger
  c = c * vAir.a + vAir.rgb; if (uWave.x > 0.) c += signal(vP, 1.);
  o = finish(c, 1.);
}`,
};

/**
 * Sky, clouds, stars, the sea and the hills in between, on a net of small fields. The colours of the air change so slowly
 * that they are only calculated for its corners, and how high the hills are is read from a finished line, see ridges.ts.
 * Above all hills there is nothing but clouds and stars, so the upper fields get a program that knows nothing else.
 */
const sky = (part: 'high' | 'low'): Shader => ({
  attributes: ['aCorner'],
  vertex: `#define IS_${part}
${CORNERS}
in vec2 aCorner; uniform mat4 uBack; uniform float uVivid; uniform vec4 uSunDisc; out vec3 vD, vSky; flat out vec3 vWarm;
#ifdef IS_low
out vec3 vMist, vLow, vHigh, vShore; out float vWay;
#endif
const float SEA = -.012;
vec3 air(vec3 d) { vec3 c = skyLight(normalize(d)); return max(mix(vec3(dot(c, LUMA)), c, uVivid), 0.); }
void main() {
  vD = (uBack * vec4(aCorner, 1., 1.)).xyz; vec3 d = normalize(vD); gl_Position = vec4(aCorner, 1., 1.); float day = daylight();
  vSky = air(vec3(d.x, max(d.y - SEA, 0.), d.z)); vWarm = air(vec3(uSunSide.x, .03, uSunSide.y));
#ifdef IS_low
  vMist = mix(air(vec3(d.x, .11, d.z)) * .46, uHazeColour, .35) * vec3(.94, 1., 1.); if (day > 0.) vMist = mix(vMist, air(vec3(d.x, .05, d.z)) * vec3(.50, .555, .645), day);
  float down = max(-d.y, 0.), deep = mix(.58, .24, smoothstep(0., .22, down)); vLow = air(vec3(d.x, down + .02, d.z)) * deep * vec3(.84, .96, .98); vHigh = air(vec3(d.x, down + .22, d.z)) * deep * vec3(.84, .96, .98); vShore = air(vec3(d.x, .02, d.z)) * .8;
  vec2 ahead = normalize(uBack[2].xz + 1e-5); vWay = (atan(ahead.y, ahead.x) + atan(ahead.x * d.z - ahead.y * d.x, dot(ahead, d.xz))) / (2. * PI);
#endif
}`,
  fragment: `#define IS_${part}
${COMMON}
in vec3 vD, vSky; flat in vec3 vWarm; out vec4 o; uniform sampler2D uNoise, uRidges; uniform vec3 uAmbient; uniform vec4 uCloud, uStars, uSunDisc, uTown;
const float SEA = -.012;

vec3 clouds(vec3 d, vec3 c) {
  vec2 p = mat2(.86, .5, -.5, .86) * (d.xz / (d.y + .075)); p.x *= .32; p += uTime * .0016; float warp = texture(uNoise, p * .035 + .1).r, day = daylight(); vec2 w = p + vec2(warp * 5., warp * 2.2);
  vec4 wide = texture(uNoise, w * .047), fine = texture(uNoise, w * vec2(.15, .22) + .3); float a = wide.r * .52 + fine.r * .34 + fine.g * .14, from = uCloud.x + .04 * day;
  float m = smoothstep(from, from + mix(.15, .30, day), a) * uCloud.y * smoothstep(.004, .07, d.y) * smoothstep(1.3, .35, d.y); if (m <= 0.) return c;
  float near = max(dot(d, uSunDir), 0.), thick = smoothstep(uCloud.x + .05, uCloud.x + .34, a), close = near * near;
  vec3 dusk = mix(uAmbient * .42, c, .3) + vWarm * (close * close * .5 + .06) * (1. - thick * .85) + uSunColour * .055, white = max(c * 1.1, dot(uSunColour, LUMA) * vec3(.96, 1.02, 1.03) * (.95 + .5 * close * near - .15 * thick));
  return mix(c, mix(dusk, white, day), m * mix(.9, .45 + .6 * fine.b, day));
}
vec3 stars(vec3 d, float pixel) {
  float s = sin(uStars.y), k = cos(uStars.y); vec3 r = vec3(d.x, d.y * .82 - d.z * .57, d.y * .57 + d.z * .82); r = vec3(r.x * k - r.y * s, r.x * s + r.y * k, r.z);
  vec2 g = vec2(atan(r.y, r.x) * 60., r.z * 62.), id = floor(g); float h = hash(id); if (h < .8) return vec3(0.); vec2 off = (vec2(hash(id + 3.), hash(id + 9.)) - .5) * .7;
  return vec3(1., .96, .9) * smoothstep(pixel * 70. * uStars.z, 0., length(fract(g) - .5 - off)) * pow(h, 26.) * 3.2 * (.75 + .25 * sin(uTime * (2. + 5. * h) + h * 90.)) * uStars.x * smoothstep(.01, .22, d.y);
}
#ifdef IS_low
in vec3 vMist, vLow, vHigh, vShore; in float vWay;
vec3 water(vec3 d, float e) {
  vec2 p = uEye.xz + d.xz * (260. / -e); float slow = texture(uNoise, p * .0011 + uTime * .002).r + texture(uNoise, p * vec2(.004, .0052) - uTime * .004).r * .6;
  vec3 c = mix(vLow, vHigh, clamp(slow - .30, 0., 1.)) + uAmbient * vec3(.030, .046, .052);
  if (uSunDisc.a > 0.) {
    float across = acos(clamp(dot(normalize(d.xz), uSunSide), -1., 1.)) / (.011 + .42 * (SEA - e) + .012 * (slow - .8));
    if (abs(across) < 3.) c += uSunDisc.rgb * exp(-across * across) * (.10 + smoothstep(.55, .95, texture(uNoise, vec2(across * .06, e * 62.) + uTime * vec2(.01, .02)).r * .55 + texture(uNoise, vec2(across * .21 + 3., e * 170. + uTime * .05)).r * .45 + .3 * exp(-across * across * 1.5))) * uSunDisc.a;
  }
  return mix(vShore, c, smoothstep(SEA, SEA - .004, e));
}
vec3 town(vec2 side, float e, float k, float pixel) {
  float size = mix(430., 150., min(k * .4, 1.)), from = acos(clamp(dot(side, uSunSide), -1., 1.)); if (from < uTown.z) return vec3(0.);
  vec2 g = vec2(atan(side.y, side.x) * size, e * size * 1.7 + k * 7.), id = floor(g); float home = hash(id + k); if (home > .5 || hash(id + 5.3) > uTown.x) return vec3(0.);
  float place = texture(uNoise, vec2(side.x - side.y, side.x + side.y) * (.9 + k) + k * .37).r; if (home > .5 * smoothstep(.40, .74, place) * (1. - .16 * k) * smoothstep(.035, -.02, e)) return vec3(0.);
  vec2 off = (fract(g) - .5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .6) / vec2(size, size * 1.7); float reach = max(.00062 + .00018 * k, pixel * .85), kind = hash(id + 1.9);
  return (kind < .16 ? vec3(1., .86, .62) : kind < .7 ? vec3(1.25, .64, .12) : vec3(1.3, .46, .03)) * smoothstep(reach * 1.4, reach * .4, length(off)) * (.3 + 1.5 * pow(hash(id + 11.), 3.)) * uTown.y;
}
#endif

void main() {
  vec3 d = normalize(vD), c; float e = d.y, soft = fwidth(e) * .7;
#ifdef IS_low
  float open = 1.; vec4 part = vec4(0.), tops = vec4(-1.);
  if (e < .19) { // four rows of hills, the nearest in w
    tops = texture(uRidges, vec2(vWay, .5)); vec4 m = smoothstep(tops + soft + .0004, tops - soft, vec4(e));
    part.w = m.w; open = 1. - m.w; part.z = m.z * open; open *= 1. - m.z; part.y = m.y * open; open *= 1. - m.y; part.x = m.x * open; open *= 1. - m.x;
  }
  if (open <= .01) c = vec3(0.);
  else if (e <= SEA) c = water(d, e);
  else
#endif
  { c = e > .004 && uCloud.y > 0. ? clouds(d, vSky) : vSky; if (uStars.x > 0. && e > .01) c += stars(d, soft * 1.4); float near = max(dot(d, uSunDir), 0.); if (near > .9) c += uSunDisc.rgb * (pow(near, 700.) * .22 + pow(near, 60.) * .045) * smoothstep(SEA, SEA + .02, e); }
#ifdef IS_low
  if (open < 1.) {
    float day = daylight(); vec2 side = normalize(d.xz); vec4 fine = texture(uNoise, vec2((side.x - side.y) * 9., e * 41.)), row = vec4(0., 1., 2., 3.);
    vec3 land = uAmbient * vec3(.060, .063, .052) * (.7 + .7 * fine.r) + uSunColour * vec3(.05, .046, .032) * mix(1., .3 + 1.8 * fine.g, day);
    vec4 far = clamp(exp(-(row + mix(.35, .15, day)) * mix(.72, .5, day)) + .22 * smoothstep(0., .05, tops - e), 0., 1.) * uHaze.z;
    c = c * open + land * dot(part, 1. - far) + vMist * dot(part, far);
    if (uTown.x > 0.) { float k = part.w > .5 ? 3. : part.z > .5 ? 2. : part.y > .5 ? 1. : 0.; c += town(side, e, k, soft * 1.4 * uStars.z) * (1. - open); }
  }
#endif
  o = finish(c, 1.);
}`,
});
export const PLAIN_SKY = sky('low');
export const PLAIN_HEIGHTS = sky('high');

/** The cables with one look into the shadow map, and the sky they mirror calculated for the corners. */
export const PLAIN_CABLE: Shader = {
  attributes: ['aRing'],
  vertex: `${CORNERS}
uniform sampler2DShadow uShadow; ${SHADED}${TUBE} out vec3 vP, vN, vS, vLit, vMirror;
void main() {
  vec4 p = row(0), a = row(1), b = row(2); vN = a.xyz * cos(aRing.y) + b.xyz * sin(aRing.y); vP = p.xyz + vN * uRadius; vS = vec3(a.w, aRing.yz - vec2(0., 1.)); gl_Position = uView * vec4(vP, 1.);
  vLit = shaded(vP, vN); vec3 v = normalize(uEye - vP), r = reflect(-v, vN); float off = clamp((${WEST.toFixed(1)} - vP.x) / uRadius, 0., 6.), clear = smoothstep(.25, -.25, r.x - off * .1); r.y = abs(r.y) + .15;
  vMirror = skyLight(normalize(r)) * (.035 + .5 * fresnel(dot(vN, v))) * mix(.3, 1., smoothstep(0., 1.8, off)) * clear;
}`,
  fragment: `${COMMON}${LIGHT}${CURRENT}
in vec3 vP, vN, vS, vLit, vMirror; out vec4 o; uniform float uRadius;
void main() {
  bool live = abs(vS.z) < .5; vec3 v = normalize(uEye - vP); float uneven = texture(uNoise, vec2(vS.x * .23 + vS.z * .4, vS.y / (2. * PI))).b - .5;
  vec3 n = normalize(vN + uneven * .16), base = (live ? vec3(.205, .038, .010) : vec3(.036, .033, .030)) * (1. + uneven * .5);
  float off = clamp((${WEST.toFixed(1)} - vP.x) / uRadius, 0., 6.), open = mix(.3, 1., smoothstep(0., 1.8, off)), d = max(dot(n, uSunDir), 0.), s = d > 0. && sunny() ? sunlit(vLit) : 0., h = max(dot(n, normalize(uSunDir + v)), 0.);
  vec3 light = (uAmbient * (.5 + .3 * n.y - .2 * n.x) + uGlow * .16 * max(0., -n.x)) * open + uSunColour * (d * s + .1 * max(-uSunDir.x, 0.) * max(n.x + .3, 0.) / (1. + off));
  vec3 c = base * light + vMirror + uSunColour * pow(h, 40.) * .09 * s; float now = current(vS.x), facing = max(dot(n, v), 0.);
  c += live ? now * (.6 + .5 * facing * facing) * mix(vec3(1.5, .20, .035), vec3(2., .62, .17), facing * clamp(now, 0., 1.)) : now * vec3(.17, .026, .005) * pow(max(-vS.z * sin(vS.y), 0.), 1.5);
  o = finish(c, 1.);
}`,
};

/** The apartment block. A room behind a window is one warm light that grows towards its ceiling, between two curtains. */
export const PLAIN_BLOCK: Shader = {
  attributes: ['aPosition', 'aNormal', 'aColour'],
  vertex: `${CORNERS}${AIR}
in vec3 aPosition; in vec4 aNormal, aColour; uniform mat4 uView; uniform vec3 uBlock; uniform vec2 uCells; uniform float uStorey; out vec3 vP, vQ, vN, vC; out float vX; out vec4 vAir; flat out int vKind;
${TRAFFIC}
void main() {
  int kind = int(aNormal.w); float floor_ = float(gl_InstanceID);
  vQ = aPosition + vec3(0., floor_ * uStorey, 0.); if ((kind & 7) == 7) vQ.x += travel(kind > 7 ? 1. : -1.); vP = vQ + uBlock; vN = aNormal.xyz / 127.; vC = pow(aColour.rgb, vec3(2.2)); vX = aColour.a; vKind = kind & 7; gl_Position = uView * vec4(vP, 1.); vAir = air(vP);
  if (vKind == 5) { vKind = 0; if (hash(vec2(floor_ + float(kind >> 3) * 31., floor(aPosition.x / 19.2 + 64.))) > aColour.a) gl_Position = vec4(2., 2., 2., 1.); }
  if (vKind == 7) { vKind = 0; if (abs(vQ.x) > uCells.x * 1.2 + 19.) gl_Position = vec4(2., 2., 2., 1.); }
}`,
  fragment: `${COMMON}${STREET}${TRAFFIC}
in vec3 vP, vQ, vN, vC; in float vX; in vec4 vAir; flat in int vKind; out vec4 o; uniform sampler2D uNoise, uGrid; uniform vec3 uAmbient, uGlow; uniform vec4 uLamp; uniform float uSeen;
const vec2 CELL = vec2(2.4, 3.);
float line(float x, float half_, float px) { return clamp((half_ - abs(x)) / px + .5, 0., 1.) * min(1., 2. * half_ / px); }
float area(vec2 p, vec2 lo, vec2 hi, vec2 px) { vec2 a = clamp((p - lo) / px + .5, 0., 1.) * clamp((hi - p) / px + .5, 0., 1.); return a.x * a.y; }
vec3 beam(vec3 n, float way) {
  float x = travel(way); vec3 d = vQ - vec3(x + way * 1.8, -3.5, way > 0. ? 9.6 : 7.3); float r = length(d);
  return vec3(1., .80, .54) * 9. * driving(x) * smoothstep(.72, .99, way * d.x / r) * (.3 + .7 * max(-dot(n, d) / r, 0.)) / (r * r + 14.);
}
void main() {
  vec3 n = normalize(vN), v = uEye - vP; vec2 s = vec2(vQ.x / CELL.x + uCells.x * .5, vQ.y / CELL.y), id = floor(s), px = vec2(fwidth(vQ.x + vQ.z), fwidth(vQ.y)) + 1e-4;
  vec4 dirt = texture(uNoise, vec2(vQ.x + vQ.z, vQ.y * .3) * .05); vec3 wall = vC * (.72 + .5 * dirt.r) * (vKind == 0 && vX < .9 ? .95 : 1. - .3 * smoothstep(.45, .8, dirt.g));
  bool front = vKind == 1; if (front) wall *= mix(vec3(.84, .86, .90), vec3(1.10, 1.04, .94), hash(vec2(floor(s.x / 4.), id.y) + 31.)); float recess = front && vQ.z < .5 ? 1. : 0., up = fract(s.y);
  vec3 light = uAmbient * (.95 + .5 * n.y) * (1. - recess * (.42 + .4 * up)) + uGlow * .35 * max(dot(n, normalize(vec3(uSunSide.x, .15, uSunSide.y))), 0.); if (vQ.y < 18.) light += street(vQ, n) * smoothstep(18., 10., vQ.y);
  if (vQ.y > 0.) { float near = texture(uGrid, (s + n.xy * vec2(.55, .34)) / uCells).r, air_ = texture(uGrid, s / uCells).g; light += WARM * (near * near * (1. - abs(n.z)) * .62 / (1. + max(vQ.z, 0.) * .55) + air_ * (front ? mix(.05, .10, recess * up) : .035)); }
  else {
    if (vQ.z > 0.) light += beam(n, -1.) + beam(n, 1.);
    if (vQ.y < -.3 && vQ.z > .5 && abs(vQ.x) < uCells.x * 1.2) { float b = s.x * .5, f = fract(b); light += vec3(1., .80, .56) * mix(opened(floor(b)), opened(floor(b) + sign(f - .5)), .5 * smoothstep(.2, .5, abs(f - .5))) * .34 / (1. + .12 * vQ.z * vQ.z) * (.35 + .65 * abs(n.y)); }
  }
  vec3 dot_ = uLamp.xyz - vP; float far_ = dot(dot_, dot_); if (far_ < 400.) light += vec3(1., .10, .035) * uLamp.w * uLamp.w * .28 * (.25 + .75 * max(dot(n, dot_), 0.) * inversesqrt(far_)) / (far_ + 2.) * smoothstep(400., 0., far_);
  vec3 c = wall * light;
  if (front) {
    float on = texelFetch(uGrid, ivec2(clamp(id, vec2(0.), uCells - 1.)), 0).r; on *= on; vec4 r = vec4(hash(id), hash(id + 17.), hash(id + 41.), hash(id + 77.)); vec2 p = vec2((fract(s.x) - .5) * CELL.x, up * CELL.y);
    float down = (r.z < .34 ? 1. : r.z < .66 ? (r.z - .34) * 2.4 : 0.) * (1. - smoothstep(.15, .4, on)), shut = clamp((p.y - 2.5 + 2.44 * down) / px.y + .5, 0., 1.);
    vec3 see = mix(uAmbient * mix(.10, .42, smoothstep(.12, -.22, v.y / length(v))) * (.55 + .9 * r.x), light * mix(vec3(.30, .25, .19), vec3(.42, .40, .36), step(.5, r.w)) * .9, shut);
    if (on > .003) { float cloth = smoothstep(-.06, .06, abs(p.x) - .92 + .55 * r.w * r.w + .1 * r.y), room = mix(.62 + .36 * p.y - .3 * step(p.y, .8) * step(abs(p.x - r.x + .5), .6), .62, cloth * .85); see += (on < .1 && r.x > .5 ? vec3(.45, .72, 1.) * .5 * room : mix(vec3(1., .55, .20), vec3(1., .65, .30), r.x) * room) * on * .58 * (1. - .85 * shut); }
    see *= 1. - .8 * max(line(p.x, .035, px.x), max(line(abs(p.x) - .93, .04, px.x), line(p.y - 2.47, .04, px.y))); c = mix(c, see, area(p, vec2(-.95, .06), vec2(.95, 2.5), px));
    // The rail of the balcony, where the look passes through it, and plants behind some of them.
    vec2 rail = vQ.xy + v.xy * (((vQ.z < .5 ? 1.3 : 1.24) - vQ.z) / v.z); float y = rail.y - id.y * CELL.y, over = clamp((y - .2) / px.y + .5, 0., 1.), flat_ = floor(id.x / 8.) * 3. + (mod(id.x, 8.) < 3. ? 0. : mod(id.x, 8.) < 5. ? 1. : 2.);
    float hedge = step(.80, hash(vec2(flat_, id.y + .3))) * over * clamp((.62 + .2 * sin(rail.x * 5.3) * sin(rail.x * 2.1 + id.y) - y) / px.y + .5, 0., 1.);
    c = mix(mix(c, vec3(.10, .085, .07) * light, max(.30 * over * clamp((1. - y) / px.y + .5, 0., 1.), line(y - 1.02, .035, px.y))), vec3(.045, .062, .03) * light, hedge * .92);
  } else if (vKind == 2) c = vC * vX * 1.6;
  else if (vKind == 3) {
    vec2 b = vec2(s.x * .5, (vQ.y + 4.2) / 4.2); float shop = floor(b.x), h = hash(vec2(shop, 3.)), x = (fract(b.x) - .5) * 4.8, y = vQ.y + 4.2; vec3 shutter = mix(vec3(.34, .33, .31), vec3(.20, .27, .30), hash(vec2(shop, 9.))) * light * .9;
    vec2 shelf = vec2(floor(x * 3.7 + shop * 3.), floor(y * 2.1)); float goods = hash(shelf + 5.), tall = fract(y * 2.1); vec3 in_ = y > 2.5 ? vec3(1.3) : (tall < .4 + .45 * goods ? vec3(.36, .33, .29) * (.6 + .9 * goods) : vec3(.50)) * (.75 + .25 * y);
    c = y > 2.85 ? mix(vC, vec3(.5, .09, .05), step(.4, h)) * (light + opened(shop) * .7) : mix(shutter, vec3(1., .80, .56) * in_ * .42, opened(shop) * area(vec2(x, y), vec2(-2., .3), vec2(2., 2.75), px));
  } else if (vKind == 4) {
    float y = vQ.y / 3. + .5, lit = step(.52, hash(vec2(floor(y), sign(vQ.x) + 5.))) * step(vQ.y, uCells.y * 3.), x = abs(vQ.x) - uCells.x * 1.2 - 2.1; c = mix(c, vec3(1., .72, .40) * mix(.004, .045, lit), area(vec2(x, fract(y) * 3.), vec2(-.5, .7), vec2(.5, 2.3), px));
  } else if (vKind == 6) {
    vec2 k = vec2((vQ.x + vQ.z) / 2.9, vQ.y / 3.), w = floor(k); c = mix(c, mix(uAmbient * .2, WARM * .30 * (.5 + .5 * hash(w)), step(.80, hash(w + 11.))), area((fract(k) - .5) * vec2(2.9, 3.), vec2(-.55, -.75), vec2(.55, .65), px));
  }
  o = finish(c * vAir.a + vAir.rgb, uSeen);
}`,
};

/**
 * The sign on its hill, without its needles and leaves, see PLAIN_NEEDLES. Everything that is one colour gets its light
 * and its mirror image at the corners.
 */
export const PLAIN_LETTERS: Shader = {
  attributes: ['aPosition', 'aNormal', 'aSpill'],
  vertex: `${CORNERS}${AIR}
in vec4 aSpill; uniform vec4 uGroups; uniform float uLit[16]; // the light of the letters, see spill.ts
in vec3 aPosition; in vec4 aNormal; uniform mat4 uView, uPlace; uniform vec3 uAmbient, uGlow, uFront, uBallColour; uniform vec4 uHaloBox, uBall, uTown;
out vec3 vC, vShine, vWall; out vec4 vQ; out vec2 vU, vH; flat out vec2 vTone; flat out float vLit; flat out int vK;
const vec3 WARM = vec3(1., .78, .52);
void main() {
  vK = int(aNormal.w + .5); int k = vK & 31; vec3 q = aPosition, p = (uPlace * vec4(q, 1.)).xyz, n = normalize(mat3(uPlace) * aNormal.xyz), v = normalize(uEye - p), west = normalize(vec3(uSunSide.x, .1, uSunSide.y));
  gl_Position = uView * vec4(p, 1.); vLit = vK < 64 && k < 16 ? uLit[k] : 0.; vTone = vec2(1., 0.); vWall = vec3(0.); vH = vec2(q.y * .62, 0.); vU = (q.xy - uHaloBox.xy) / (uHaloBox.zw - uHaloBox.xy);
  float fall = vK > 64 ? 2.8 * exp(-max(q.z, 0.) * .085) : vK == 64 ? 2.6 : 1., lamps = vK < 16 ? 0. : dot(aSpill, uGroups) * fall, front = dot(n, uFront);
  vec3 to = uBall.xyz - p, ball = uBallColour * vec3(9., 12., 9.) * (vK < 64 ? 1. : .3) / (1. + dot(to, to) / (uBall.w * uBall.w * .16));
  vec3 mirror = skyLight(normalize(reflect(-v, n) + vec3(0., .1, 0.))), glow = uGlow * max(dot(n, west), 0.) * .5; float sun = max(dot(n, uSunDir), 0.); vec4 far = air(mix(uEye, p, .5));
  vQ = vec4(q.xy * .031 + .4, q.xy * .11 + .7);
  if (vK == 65) { // the hill has two kinds of ground, each with its own light: grass, and the walls of its terraces
    vec3 m = normalize(mix(n, vec3(0., 1., 0.), .6)), w = normalize(vec3(n.x, .1, n.z)), warm = WARM * lamps; vH.y = smoothstep(.02, .06, 1. - n.y); vQ = vec4(p.xz * .021, mat2(.8, .6, -.6, .8) * p.xz * .23);
    vC = (uAmbient * (.5 + .4 * m.y) + uGlow * max(dot(m, west), 0.) * .4 + uSunColour * max(dot(m, uSunDir), 0.) + warm * 1.25 + ball) * far.a;
    vWall = (uAmbient * (.5 + .4 * w.y) + uGlow * max(dot(w, west), 0.) * .4 + uSunColour * max(dot(w, uSunDir), 0.) + warm * .3 + ball) * far.a * vec3(.27, .25, .215); vShine = far.rgb; return;
  }
  if (vK > 67) {
    vec3 light = uAmbient * (.55 + .3 * n.y) + glow + uSunColour * sun * .8 + WARM * lamps + ball; vShine = vec3(0.);
    if (vK < 71) { vC = (vK == 68 ? vec3(.075, .058, .044) : vK == 70 ? vec3(.15, .062, .042) : vec3(.36, .335, .30) * mix(1., .35, step(.5, n.y))) * light; vTone = vec2(.95, 0.); }
    else { float home = float(vK - 71) / 57., kind = fract(home * 7.3); vC = vec3(.03) * light; vShine = mirror * (.035 + .5 * fresnel(dot(n, v))); if (home < uTown.x) vShine += mix(vec3(1., .50, .17), vec3(.95, .78, .52), step(.75, kind)) * (.16 + .5 * kind) * uTown.y; }
  } else {
    bool face = vK < 16; vec3 base = face ? vec3(.62, .605, .57) : front > .5 && vK < 64 ? vec3(.24, .235, .225) : vK == 64 ? vec3(.105, .100, .092) : vec3(.050, .049, .047); vTone = face ? vec2(.9, .1) : front > .5 && vK < 64 ? vec2(1., 0.) : vec2(.7, .6);
    float m = (.04 + .96 * fresnel(dot(n, v))) * (face ? .3 : .5); vC = base * (uAmbient * (.42 + .36 * n.y + .1 * front) + uGlow * max(dot(n, west), 0.) * .5 + uSunColour * sun * .6 + ball) * (1. - m); vShine = mirror * m;
    if (face) { vec3 behind = -v; behind.y = max(behind.y, .01); float clear = .7 * (1. - vLit); vC *= 1. - clear; vShine = vShine * (1. - clear) + skyLight(normalize(behind)) * vec3(.80, .79, .76) * clear; }
    else { vShine += base * WARM * lamps * 1.6 + vLit * WARM * (front > .5 ? .36 : .03); if (front > .5) vShine += skyLight(normalize(vec3(-v.x, max(-v.y, .01) + .1, -v.z))) * .42 * (1. - vLit); vLit = 0.; }
  }
  vC *= far.a; vShine = vShine * far.a + far.rgb;
}`,
  fragment: `${COMMON}
in vec3 vC, vShine, vWall; in vec4 vQ; in vec2 vU, vH; flat in vec2 vTone; flat in float vLit; flat in int vK; out vec4 o; uniform sampler2D uNoise, uHalo; uniform float uSeen;
void main() {
  vec4 wide = texture(uNoise, vQ.xy), fine = texture(uNoise, vQ.zw); float edge = texture(uHalo, vU).r; vec3 c;
  if (vK == 65) {
    float level = vH.x + (wide.g - .5) * 1.1 + (fine.r - .5) * .25, w = fwidth(level), k = fract(level), wall = vH.y * smoothstep(.30, .42, wide.b) * smoothstep(0., w, k) * smoothstep(.40 + w, .40, k) * smoothstep(.7, .3, w);
    c = mix(mix(vec3(.125, .135, .075), vec3(.205, .168, .102), smoothstep(.3, .7, wide.g)) * (.45 + .45 * fine.r + .65 * fine.b) * vC, (.45 + .9 * fine.g) * vWall, wall) + vShine;
  } else c = vC * (vTone.x + vTone.y * wide.g) + vShine + vLit * mix(vec3(.92, .46, .17), vec3(2.25, 1.40, .66), smoothstep(.42, .94, edge)) * (.94 + .5 * (fine.r - .5) + .2 * (wide.g - .5));
  o = finish(c, uSeen);
}`,
};

/** The needles and leaves around the sign: dark against the sky, bright on the side of the letters. */
export const PLAIN_NEEDLES: Shader = {
  attributes: ['aPosition', 'aNormal', 'aSpill'],
  vertex: `${CORNERS}${AIR}
in vec4 aSpill; uniform vec4 uGroups;
in vec3 aPosition; in vec4 aNormal; uniform mat4 uView, uPlace; uniform vec3 uAmbient, uBallColour; uniform vec4 uBall; out vec3 vC; out vec2 vU; flat out vec4 vAir;
void main() {
  int k = int(aNormal.w + .5); vec3 n = aNormal.xyz / 127., p = (uPlace * vec4(aPosition, 1.)).xyz, to = uBall.xyz - p; gl_Position = uView * vec4(p, 1.); vU = (n.xy * .5 + .5 + vec2(float(k - 66), 0.)) * vec2(.25, 1.); vAir = air(mix(uEye, p, .5));
  float lamps = dot(aSpill, uGroups) * 2.8 * exp(-max(aPosition.z, 0.) * .085);
  vC = (k == 66 ? vec3(.066, .084, .036) : vec3(.080, .082, .042)) * (uAmbient * (.25 + .75 * n.z) + uSunColour * (.05 + .30 * n.z * n.z) + vec3(1., .78, .52) * lamps * (.2 + .6 * n.z) + uBallColour * vec3(2.7, 3.6, 2.7) / (1. + dot(to, to) / (uBall.w * uBall.w * .16)));
}`,
  fragment: `${COMMON}
in vec3 vC; in vec2 vU; flat in vec4 vAir; out vec4 o; uniform sampler2D uLeaves; uniform float uSeen;
void main() {
  vec2 size = fwidth(vU * vec2(1024., 256.)); vec4 t = texture(uLeaves, vU); float a = t.a * (1. + log2(max(max(size.x, size.y), 1.)) * .12); a = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.); if (a < .05) discard;
  o = finish(vC * (t.rgb * 2.1 + .2) * vAir.a + vAir.rgb, a * uSeen);
}`,
};
