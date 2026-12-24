// The path tracer: one program that follows light from every texel of the light texture, five bounces deep.
import { compass, type Vec } from '../../src/world/math.ts';

const vector = (v: Vec) => `vec3(${v.map((x) => x.toFixed(6)).join()})`;
const SUNSET = vector(compass(299, 3));
const SUNRISE = vector(compass(72, 3));
/** The two suns whose light is stored stand where the sun of the story does: in the afternoon and over the word on the terrace. */
const AFTERNOON = vector(compass(212, 24));
const NOON = vector(compass(184, 38));

/** What a ray looks for: the nearest surface, whether there is any, or whether it leaves a body that it never entered. */
const [NEAREST, ANY, INSIDE] = [0, 1, 2];
/** Light from a wall right beside a bulb is so strong that single rays would leave spots; it is held back here. */
const STRONGEST = '10.';
/** Most surfaces that one ray remembers in order to tell whether it began inside a body. */
const MANY = 24;

export const VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

const RANDOM = `
uint state;
float rnd() {
  state = state * 747796405u + 2891336453u;
  uint w = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return float((w >> 22u) ^ w) / 4294967296.;
}
/** A direction in the half around n, more often where the light falls straight; without n, any direction. */
vec3 around(vec3 n) {
  float a = rnd() * 6.2831853, z = rnd() * 2. - 1., r = sqrt(max(0., 1. - z * z));
  vec3 s = vec3(cos(a) * r, z, sin(a) * r);
  return dot(n, n) < .5 ? s : normalize(n + s * .9999);
}`;

const TRACE = `
vec4 node(int i) { return texelFetch(uNodes, ivec2(i & 2047, i >> 11), 0); }
vec4 shape(int i) { return texelFetch(uShapes, ivec2(i % 3072, i / 3072), 0); }

/** Where a ray enters a box, or -1. */
float box(int i, vec3 o, vec3 inv, float far) {
  vec3 a = (node(i * 2).xyz - o) * inv, b = (node(i * 2 + 1).xyz - o) * inv, s = min(a, b), l = max(a, b);
  float near = max(max(s.x, s.y), max(s.z, 0.));
  return near <= min(min(l.x, l.y), min(l.z, far)) ? near : -1.;
}

bool trace(vec3 o, vec3 d, float far, int look, out float t, out int tri) {
  int stack[40], way[${MANY}], top = 0, i = 0, hits = 0;
  float found[${MANY}];
  vec3 inv = 1. / d;
  t = far;
  tri = -1;
  for (int guard = 0; guard < 4000; guard++) {
    int first = int(node(i * 2).w), count = int(node(i * 2 + 1).w);
    if (count == 0) {
      int l = i + 1, r = first;
      float dl = box(l, o, inv, t), dr = box(r, o, inv, t);
      if (dl >= 0. && dr >= 0.) stack[top++] = dl <= dr ? r : l;
      if (dl >= 0. || dr >= 0.) {
        i = dr < 0. || (dl >= 0. && dl <= dr) ? l : r;
        continue;
      }
    }
    for (int k = first; k < first + count; k++) {
      vec4 p = shape(k * 3), e1 = shape(k * 3 + 1), e2 = shape(k * 3 + 2);
      vec3 h = cross(d, e2.xyz), s = o - p.xyz, q = cross(s, e1.xyz);
      float det = dot(e1.xyz, h), u = dot(s, h) / det, v = dot(d, q) / det, x = dot(e2.xyz, q) / det;
      if (abs(det) < 1e-12 || u < 0. || v < 0. || u + v > 1. || x < 1e-4 || x > t) continue;
      bool leaf = e1.w > .5;
      if (look == ${INSIDE}) {
        if (leaf || (hits == ${MANY} && x > found[${MANY - 1}])) continue;
        // The surfaces in the order in which the ray meets them: 1 where it leaves a body, -1 where it enters one.
        int j = min(hits, ${MANY - 1});
        hits = j + 1;
        for (; j > 0 && found[j - 1] > x; j--) {
          found[j] = found[j - 1];
          way[j] = way[j - 1];
        }
        found[j] = x;
        way[j] = det < 0. ? 1 : -1;
        continue;
      }
      // A twig is drawn on a flat card, and light finds its way through part of it.
      if (leaf && rnd() > .55) continue;
      t = x;
      tri = k;
      if (look == ${ANY}) return true;
    }
    if (top == 0) break;
    i = stack[--top];
  }
  int left = 0;
  for (int j = 0; j < hits; j++) {
    left += way[j];
    if (left > 0) return true;
  }
  return tri >= 0;
}
bool free(vec3 o, vec3 d, float far) {
  float t;
  int tri;
  return !trace(o, d, far, ${ANY}, t, tri);
}`;

const lights = (lamps: number) => `
/** The glow of a low sun behind the hills. */
float glow(vec3 d, vec3 side) {
  if (d.y < 0.) return 0.;
  float a = acos(clamp(dot(normalize(d.xz + 1e-6), normalize(side.xz)), -1., 1.)) / .87;
  return exp(-a * a - asin(d.y) / .23);
}

/** By day the haze over the horizon and the hills behind the set are bright as well, as a share of full sunlight. */
float hazy(vec3 d, vec3 sun) {
  if (d.y < 0.) return .2;
  return .45 * exp(-asin(d.y) / .15) * (1. + .6 * dot(normalize(d.xz + 1e-6), normalize(sun.xz)));
}

/** Of each group one lamp is asked for a place, more often the stronger ones, and answers for all of them. */
void lampLight(vec3 p, vec3 n, inout float g[4]) {
  float total[4];
  int pick[4];
  for (int k = 0; k < 4; k++) {
    total[k] = 0.;
    pick[k] = -1;
  }
  for (int i = 0; i < ${lamps}; i++) {
    vec4 a = texelFetch(uLamps, ivec2(i * 2, 0), 0), b = texelFetch(uLamps, ivec2(i * 2 + 1, 0), 0);
    vec3 d = a.xyz - p;
    float r2 = max(dot(d, d), b.y * b.y), c = dot(n, n) < .5 ? .25 : max(dot(n, d) / sqrt(r2), 0.), w = a.w * c / r2;
    int k = int(b.x);
    if (w <= 0.) continue;
    total[k] += w;
    if (rnd() * total[k] < w) pick[k] = i;
  }
  for (int k = 0; k < 4; k++) {
    if (pick[k] < 0 || total[k] < 1e-5) continue;
    vec3 lamp = texelFetch(uLamps, ivec2(pick[k] * 2, 0), 0).xyz;
    vec3 d = lamp + around(vec3(0.)) * texelFetch(uLamps, ivec2(pick[k] * 2 + 1, 0), 0).y - p;
    float l = length(d);
    if (free(p, d / l, l - .02)) g[k] += total[k] / 3.14159;
  }
}`;

/** Nine results in three pictures: sky, glow in the west, glow in the east; the four groups of lamps; the day in the afternoon and at noon. */
export const fragment = (lamps: number) => `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uNodes, uShapes, uAt, uFacing, uAcross, uDown, uLamps;
uniform int uFrame;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
${RANDOM}
${TRACE}
${lights(lamps)}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  state = uint(px.x) * 1973u + uint(px.y) * 9277u + uint(uFrame) * 26699u + 1u;
  for (int i = 0; i < 3; i++) rnd();
  vec4 at = texelFetch(uAt, px, 0);
  if (at.w < .5) discard;
  vec3 n = texelFetch(uFacing, px, 0).xyz, across = texelFetch(uAcross, px, 0).xyz, down = texelFetch(uDown, px, 0).xyz;
  vec3 p = at.xyz + n * .004 + across * (rnd() * 2. - 1.) + down * (rnd() * 2. - 1.);
  bool surface = dot(n, n) > .5;

  vec3 sky = vec3(0.);
  vec2 sun = vec2(0.);
  float lamp[4], gather[4];
  // What the surfaces on the way have left of the light, first in the evening and at night, then by day.
  vec2 through = vec2(1.);
  for (int k = 0; k < 4; k++) lamp[k] = 0.;
  lampLight(p, n, lamp);
  vec3 o = p, m = n;
  for (int bounce = 0; bounce < 5; bounce++) {
    vec3 d = around(m);
    float t;
    int tri;
    if (!trace(o, d, 1e6, ${NEAREST}, t, tri)) {
      sky += through.x * vec3(d.y > 0. ? 1. : .12, glow(d, ${SUNSET}), glow(d, ${SUNRISE}));
      sun += through.y * vec2(hazy(d, ${AFTERNOON}), hazy(d, ${NOON}));
      break;
    }
    vec4 a = shape(tri * 3), e1 = shape(tri * 3 + 1), e2 = shape(tri * 3 + 2);
    m = normalize(cross(e1.xyz, e2.xyz));
    bool behind = dot(m, d) > 0.;
    if (behind) m = -m;
    if (bounce == 0 && e1.w < .5) {
      // A place inside something, or right behind it, where nobody can see it, does not count.
      bool covered = behind || (surface && t < .2 && t * dot(d, n) < .03);
      float t2;
      int k2;
      if (covered || (t < 3. && trace(o, d, 3., ${INSIDE}, t2, k2))) discard;
    }
    through *= vec2(a.w, e2.w);
    o += d * t + m * .003;
    for (int k = 0; k < 4; k++) gather[k] = 0.;
    lampLight(o, m, gather);
    for (int k = 0; k < 4; k++) lamp[k] += through.x * min(gather[k], ${STRONGEST});
    float afternoon = dot(m, ${AFTERNOON}), noon = dot(m, ${NOON});
    if (afternoon > 0. && free(o, ${AFTERNOON}, 1e6)) sun.x += through.y * afternoon;
    if (noon > 0. && free(o, ${NOON}, 1e6)) sun.y += through.y * noon;
    if (bounce > 1) {
      float keep = max(max(through.x, through.y), .1);
      if (rnd() > keep) break;
      through /= keep;
    }
  }
  o0 = vec4(sky, 1.);
  o1 = vec4(lamp[0], lamp[1], lamp[2], 1.);
  o2 = vec4(lamp[3], sun, 1.);
}`;
