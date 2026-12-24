// The path tracer: one program that follows light from every texel of the light texture, five bounces deep.
import { compass, type Vec } from '../../src/world/math.ts';

const SUNSET = compass(299, 3);
const SUNRISE = compass(72, 3);
const MORNING = compass(112, 24);
const NOON = compass(178, 42);
const vector = (v: Vec) => `vec3(${v.map((x) => x.toFixed(6)).join()})`;

export const VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

/** Nine results in three pictures: sky, glow in the west, glow in the east; the four groups of lamps; sunlight in the morning and at noon. */
export const fragment = (lamps: number) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uNodes, uShapes, uAt, uFacing, uLamps; uniform int uFrame; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
uint state; float rnd() { state = state * 747796405u + 2891336453u; uint w = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.; }
vec4 node(int i) { return texelFetch(uNodes, ivec2(i & 2047, i >> 11), 0); } vec4 shape(int i) { return texelFetch(uShapes, ivec2(i % 3072, i / 3072), 0); }
float box(vec3 lo, vec3 hi, vec3 o, vec3 inv, float far) { vec3 a = (lo - o) * inv, b = (hi - o) * inv, s = min(a, b), l = max(a, b); float n = max(max(s.x, s.y), max(s.z, 0.)), f = min(min(l.x, l.y), min(l.z, far)); return n <= f ? n : -1.; }
bool trace(vec3 o, vec3 d, float far, bool any, out float t, out int tri) {
  int stack[40]; int top = 0, i = 0; vec3 inv = 1. / d; t = far; tri = -1;
  for (int guard = 0; guard < 4000; guard++) {
    vec4 b = node(i * 2 + 1), a = node(i * 2);
    if (b.w > 0.) {
      int first = int(a.w), last = first + int(b.w);
      for (int k = first; k < last; k++) {
        vec4 p = shape(k * 3), e1 = shape(k * 3 + 1), e2 = shape(k * 3 + 2); vec3 h = cross(d, e2.xyz); float det = dot(e1.xyz, h); if (abs(det) < 1e-12) continue; float f = 1. / det; vec3 s = o - p.xyz; float u = f * dot(s, h); if (u < 0. || u > 1.) continue; vec3 q = cross(s, e1.xyz); float v = f * dot(d, q); if (v < 0. || u + v > 1.) continue; float x = f * dot(e2.xyz, q);
        if (x > 1e-4 && x < t) { if (e1.w > .5 && rnd() > .55) continue; t = x; tri = k; if (any) return true; }
      }
      if (top == 0) break; i = stack[--top]; continue;
    }
    int l = i + 1, r = int(a.w); float dl = box(node(l * 2).xyz, node(l * 2 + 1).xyz, o, inv, t), dr = box(node(r * 2).xyz, node(r * 2 + 1).xyz, o, inv, t);
    if (dl >= 0. && dr >= 0.) { bool near = dl <= dr; stack[top++] = near ? r : l; i = near ? l : r; } else if (dl >= 0.) i = l; else if (dr >= 0.) i = r; else { if (top == 0) break; i = stack[--top]; }
  }
  return tri >= 0;
}
vec3 around(vec3 n) { float a = rnd() * 6.2831853, z = rnd() * 2. - 1., r = sqrt(max(0., 1. - z * z)); vec3 s = vec3(cos(a) * r, z, sin(a) * r); return dot(n, n) < .5 ? s : normalize(n + s * .9999); }
float glow(vec3 d, vec3 side) { if (d.y < 0.) return 0.; float c = dot(normalize(d.xz + 1e-6), normalize(side.xz)), a = acos(clamp(c, -1., 1.)) / .87, e = asin(d.y) / .23; return exp(-a * a - e); }
void lampLight(vec3 p, vec3 n, inout float g[4]) {
  float total[4]; int pick[4]; for (int k = 0; k < 4; k++) { total[k] = 0.; pick[k] = -1; }
  for (int i = 0; i < ${lamps}; i++) { vec4 a = texelFetch(uLamps, ivec2(i * 2, 0), 0), b = texelFetch(uLamps, ivec2(i * 2 + 1, 0), 0); vec3 d = a.xyz - p; float r2 = max(dot(d, d), b.y * b.y), c = dot(n, n) < .5 ? .25 : max(dot(n, d) / sqrt(r2), 0.), w = a.w * c / r2; int k = int(b.x); if (w <= 0.) continue; total[k] += w; if (rnd() * total[k] < w) pick[k] = i; }
  for (int k = 0; k < 4; k++) if (pick[k] >= 0 && total[k] > 1e-5) { vec4 a = texelFetch(uLamps, ivec2(pick[k] * 2, 0), 0), b = texelFetch(uLamps, ivec2(pick[k] * 2 + 1, 0), 0); vec3 d = a.xyz + around(vec3(0.)) * b.y - p; float l = length(d), t; int tri; if (!trace(p, d / l, l - .02, true, t, tri)) g[k] += total[k] / 3.14159; }
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy); state = uint(px.x) * 1973u + uint(px.y) * 9277u + uint(uFrame) * 26699u + 1u; for (int i = 0; i < 3; i++) rnd();
  vec4 q = texelFetch(uAt, px, 0); if (q.w < .5) discard; vec3 n = texelFetch(uFacing, px, 0).xyz, p = q.xyz + n * .004; vec3 sky = vec3(0.); float lamp[4]; for (int k = 0; k < 4; k++) lamp[k] = 0.; vec2 sun = vec2(0.); float through = 1., wrong = 0.;
  lampLight(p, n, lamp);
  vec3 o = p, m = n; float gather[4];
  for (int bounce = 0; bounce < 5; bounce++) {
    vec3 d = around(m); float t; int tri;
    if (!trace(o, d, 1e6, false, t, tri)) { sky += through * vec3(d.y > 0. ? 1. : .12, glow(d, ${vector(SUNSET)}), glow(d, ${vector(SUNRISE)})); break; }
    vec4 a = shape(tri * 3), e1 = shape(tri * 3 + 1), e2 = shape(tri * 3 + 2); m = normalize(cross(e1.xyz, e2.xyz)); bool behind = dot(m, d) > 0.; if (bounce == 0 && behind && e1.w < .5) wrong = 1.; if (behind) m = -m;
    through *= a.w; o = o + d * t + m * .003; for (int k = 0; k < 4; k++) gather[k] = 0.; lampLight(o, m, gather); for (int k = 0; k < 4; k++) lamp[k] += through * gather[k];
    float t2; int k2; float c = dot(m, ${vector(MORNING)}); if (c > 0. && !trace(o, ${vector(MORNING)}, 1e6, true, t2, k2)) sun.x += through * c; c = dot(m, ${vector(NOON)}); if (c > 0. && !trace(o, ${vector(NOON)}, 1e6, true, t2, k2)) sun.y += through * c;
    if (bounce > 1) { float keep = max(through, .1); if (rnd() > keep) break; through /= keep; }
  }
  o0 = vec4(sky, wrong); o1 = vec4(lamp[0], lamp[1], lamp[2], 1.); o2 = vec4(lamp[3], sun, 1.);
}`;
