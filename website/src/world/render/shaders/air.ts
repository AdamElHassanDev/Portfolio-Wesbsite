import type { Shader } from '../gl.ts';
import { COMMON } from './common.ts';
import { WIND } from './wind.ts';

/** Sky, clouds, stars, the sea and the hills in between. */
export const SKYDOME: Shader = {
  attributes: ['aCorner'],
  vertex: `
in vec2 aCorner; uniform mat4 uBack; out vec3 vD;
void main() { vec4 a = uBack * vec4(aCorner, 1., 1.); vD = a.xyz / a.w; gl_Position = vec4(aCorner, 1., 1.); }`,
  fragment: `${COMMON}
in vec3 vD; out vec4 o; uniform sampler2D uNoise; uniform vec3 uAmbient; uniform vec4 uCloud, uStars, uSunDisc, uTown; uniform float uVivid;
const float SEA = -.012;
float n2(vec2 p) { return texture(uNoise, p).r; }
// The tone curve takes colour away; at dusk the sky gets it back.
vec3 air(vec3 d) { vec3 c = skyLight(d); return max(mix(vec3(dot(c, LUMA)), c, uVivid), 0.); }

vec3 clouds(vec3 d, vec3 c) {
  if (d.y < .004) return c;
  vec2 p = mat2(.86, .5, -.5, .86) * (d.xz / (d.y + .075)); p.x *= .32; p += uTime * .0016;
  float warp = n2(p * .035 + .1), day = daylight(); vec2 w = p + vec2(warp * 5., warp * 2.2);
  float fine = n2(w * vec2(.5, .8)), a = n2(w * .047) * .5 + n2(w * .11 + .3) * .27 + n2(w * vec2(.21, .33)) * .15 + fine * .08, from = uCloud.x + .04 * day;
  float m = smoothstep(from, from + mix(.15, .30, day), a) * uCloud.y * smoothstep(.004, .07, d.y) * smoothstep(1.3, .35, d.y);
  if (m <= 0.) return c;
  float near = max(dot(d, uSunDir), 0.), thick = smoothstep(uCloud.x + .05, uCloud.x + .34, a);
  vec3 warm = air(normalize(vec3(uSunSide.x, .03, uSunSide.y))) * (pow(near, 4.) * .5 + .06), dusk = mix(uAmbient * .42, c, .3) + warm * (1. - thick * .85) + uSunColour * .055;
  // By day they are thin and white: the sky shines through, and nowhere are they darker than it. The side of the sun is the brightest.
  vec3 white = max(c * 1.1, dot(uSunColour, LUMA) * vec3(.96, 1.02, 1.03) * (.95 + .5 * pow(near, 3.) - .15 * thick));
  return mix(c, mix(dusk, white, day), m * mix(.9, .45 + .6 * fine, day));
}

// uStars.z tells how many pixels of the canvas lie in one of the screen, along one side. So stars and towns keep their size when the canvas gets finer.
vec3 stars(vec3 d) {
  if (uStars.x <= 0. || d.y < .01) return vec3(0.);
  float s = sin(uStars.y), k = cos(uStars.y); vec3 r = vec3(d.x, d.y * .82 - d.z * .57, d.y * .57 + d.z * .82); r = vec3(r.x * k - r.y * s, r.x * s + r.y * k, r.z);
  vec2 g = vec2(atan(r.y, r.x) * 60., r.z * 62.), id = floor(g), f = fract(g) - .5, off = (vec2(hash(id + 3.), hash(id + 9.)) - .5) * .7;
  vec2 wide = fwidth(g); wide.x = min(wide.x, fwidth(abs(g.x))); wide *= uStars.z; // the angle jumps from one end of its range to the other
  float h = hash(id), px = length(wide) * .55, q = smoothstep(px * 1.5, 0., length(f - off));
  return vec3(1., .96, .9) * q * pow(h, 26.) * 3.2 * (.75 + .25 * sin(uTime * (2. + 5. * h) + h * 90.)) * uStars.x * smoothstep(.01, .22, d.y);
}

// Far away one sees many small waves at once, which mirror the sky a little above the horizon. Under the sun they glitter.
vec3 water(vec3 d, float e) {
  float t = 260. / -e; vec2 p = uEye.xz + d.xz * t;
  float slow = n2(p * .0011 + uTime * .002) + n2(p * vec2(.004, .0052) - uTime * .004) * .6, fine = n2(p * .019 + uTime * .012), w = slow + fine * .5 * smoothstep(9000., 1500., t);
  vec3 c = air(normalize(vec3(d.x, -e + .12 + (w - 1.05) * .2, d.z))) * mix(.58, .24, smoothstep(0., .22, -e)) * vec3(.84, .96, .98) + uAmbient * vec3(.030, .046, .052);
  if (uSunDisc.a > 0.) {
    float across = acos(clamp(dot(normalize(d.xz), uSunSide), -1., 1.)) / (.011 + .42 * (SEA - e) + .012 * (slow - .8));
    float glint = smoothstep(.55, .95, n2(vec2(across * .06, e * 62.) + uTime * vec2(.01, .02)) * .55 + n2(vec2(across * .21 + 3., e * 170. + uTime * .05)) * .45 + .3 * exp(-across * across * 1.5));
    c += uSunDisc.rgb * exp(-across * across) * (.10 + glint) * uSunDisc.a;
  }
  return mix(air(vec3(d.x, .02, d.z)) * .8, c, smoothstep(SEA, SEA - .004, e));
}

// Four rows of hills between here and the coast. In the east stand the mountains.
float ridge(vec2 side, float k) {
  vec2 p = side * (.62 + .34 * k) + vec2(.31 + 1.7 * k, .13 * k);
  return n2(p) * .6 + n2(p * 2.7 + .2) * .27 + n2(p * 7.3 + .6) * .13 + (n2(p * 31.) - .5) * .05;
}
float crest(vec2 side, float k, float north, float east) {
  float h = ridge(side, k);
  if (k < .5) return mix(-.055 + (h - .5) * .018 + (.043 + (h - .48) * .03) * north, .11 + (h - .5) * .12, east); // a plain along the coast, and mountains in the far north
  return mix(-.050 - .032 * k + .025 * north * (2. - min(k, 2.)), .085 - .040 * k, east) + (h - .5) * (.050 + .03 * east);
}
// The lights of towns and villages: many small ones on the plain, fewer and larger ones on the hills. uTown.z is how far a power cut has come, from the sunset towards us.
vec3 town(vec2 side, float e, float k, float pixel) {
  float size = mix(430., 150., min(k * .4, 1.)), from = acos(clamp(dot(side, uSunSide), -1., 1.)); if (uTown.x <= 0. || from < uTown.z) return vec3(0.);
  vec2 g = vec2(atan(side.y, side.x) * size, e * size * 1.7 + k * 7.), id = floor(g); float home = hash(id + k), place = n2(vec2(side.x - side.y, side.x + side.y) * (.9 + k) + k * .37);
  if (home > .5 * smoothstep(.40, .74, place) * (1. - .16 * k) * smoothstep(.035, -.02, e) || hash(id + 5.3) > uTown.x) return vec3(0.);
  vec2 off = (fract(g) - .5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .6) / vec2(size, size * 1.7); float reach = max(.00062 + .00018 * k, pixel * .85), kind = hash(id + 1.9);
  return (kind < .16 ? vec3(1., .86, .62) : kind < .7 ? vec3(1.25, .64, .12) : vec3(1.3, .46, .03)) * smoothstep(reach * 1.4, reach * .4, length(off)) * (.3 + 1.5 * pow(hash(id + 11.), 3.)) * uTown.y;
}

void main() {
  vec3 d = normalize(vD), c = vec3(0.); float e = d.y, soft = fwidth(e) * .7, open = 1.;
  if (e < .19) {
    vec2 side = normalize(d.xz); float north = smoothstep(.80, .97, dot(side, vec2(.4976, -.8674))), east = smoothstep(-.15, .85, side.x);
    float day = daylight(); vec3 mist = mix(air(normalize(vec3(d.x, .11, d.z))) * .46, uHazeColour, .35) * vec3(.94, 1., 1.);
    if (day > 0.) mist = mix(mist, air(normalize(vec3(d.x, .05, d.z))) * vec3(.50, .555, .645), day);
    // From the nearest row to the farthest, so that hidden ones cost nothing. Each row is dark at its top and fades into the mist below.
    for (float k = 3.; k > -.5 && open > .01; k--) {
      float top = crest(side, k, north, east), m = smoothstep(top + soft + .0004, top - soft, e); if (m <= 0.) continue;
      vec3 land = uAmbient * vec3(.060, .063, .052) * (.7 + .7 * n2(vec2(side.x - side.y, 0.) * 6. + vec2(k * .3, e * 40.))) + uSunColour * vec3(.05, .046, .032) * mix(1., .5 + 2.6 * n2(vec2(side.x - side.y, e * 4.6) * 5.) * n2(vec2((side.x - side.y) * 17. + e * 9., e * 41.)), day);
      c += open * m * (mix(land, mist, clamp(exp(-(k + mix(.35, .15, day)) * mix(.72, .5, day)) + .22 * smoothstep(0., .05, top - e), 0., 1.) * uHaze.z) + town(side, e, k, soft * 1.4 * uStars.z)); open *= 1. - m;
    }
  }
  if (open > .01) {
    vec3 far = e > SEA ? clouds(d, air(vec3(d.x, max(e - SEA, 0.), d.z))) + stars(d) : water(d, e); float near = max(dot(d, uSunDir), 0.);
    if (e > SEA) far += uSunDisc.rgb * (pow(near, 700.) * .22 + pow(near, 60.) * .045) * smoothstep(SEA, SEA + .02, e);
    c += open * far;
  }
  o = finish(c, 1.);
}`,
};

/** The glow around lamps, which goes with them in the wind, and the far lights of the villages (group 5), which stay at least one pixel large. */
export const GLOW: Shader = {
  attributes: ['aCorner', 'aAt', 'aStyle'],
  vertex: `
in vec2 aCorner; in vec4 aAt; in vec2 aStyle; uniform mat4 uView; uniform vec3 uRight, uUp, uEye; uniform vec4 uLamps, uTown; uniform vec2 uSunSide; uniform float uTime, uPixel; out vec2 vU; out float vI;
${WIND}
void main() {
  int g = int(aStyle.x + .5); float on = g == 0 ? uLamps.x : g == 1 ? uLamps.y : g == 2 ? uLamps.z : g == 3 ? uLamps.w : 0., size = aAt.w; vec3 far = aAt.xyz; vU = aCorner; vI = on * .16;
  if (g == 5) { size *= uPixel * (uView * vec4(aAt.xyz, 1.)).w; far.y -= length(far.xz) * .045; vI = step(aStyle.y, uTown.x) * step(uTown.z, acos(clamp(dot(normalize(far.xz), uSunSide), -1., 1.))) * uTown.y * (.75 + .25 * sin(uTime * (1. + 3. * aStyle.y) + aStyle.y * 80.)) * (.35 + .9 * fract(aStyle.y * 17.)); }
  vec3 at = g == 5 ? far : aAt.xyz + blown(aAt.xz, gust(aAt.xz), aStyle.y, 3.) + normalize(uEye - aAt.xyz) * .2; // a little in front of its lamp, never through a roof
  gl_Position = uView * vec4(at + (uRight * aCorner.x + uUp * aCorner.y) * size, 1.);
}`,
  fragment: `${COMMON}
in vec2 vU; in float vI; out vec4 o; uniform vec3 uLampColour;
void main() { float r = dot(vU, vU); if (r > 1. || vI <= .001) discard; o = vec4(film(uLampColour * vI * (pow(1. - r, 3.) * .55 + pow(max(1. - r * 7., 0.), 2.) * .9)), 0.); }`,
};

/** A soft round glow that always faces the camera: around the sun, the dot, and the pulse on the wire. */
export const FLARE: Shader = {
  attributes: ['aCorner'],
  vertex: `
in vec2 aCorner; uniform mat4 uView; uniform vec3 uAt, uRight, uUp; uniform float uReach; out vec2 vU; out vec3 vP;
void main() { vU = aCorner; vP = uAt + (uRight * aCorner.x + uUp * aCorner.y) * uReach; gl_Position = uView * vec4(vP, 1.); }`,
  fragment: `${COMMON}
in vec2 vU; in vec3 vP; out vec4 o; uniform vec3 uFlare; uniform float uHorizon;
void main() {
  float r = length(vU); if (r > 1.) discard;
  float cut = smoothstep(uHorizon - .004, uHorizon + .010, normalize(vP - uEye).y), g = pow(1. - r, 2.4);
  g = (g * .5 + g * g * g * .5) * mix(.25, 1., cut); // it covers a little of what lies behind it, or orange on blue would turn pink
  o = vec4(uFlare * g, max(uFlare.r - uFlare.b, 0.) * g);
}`,
};
