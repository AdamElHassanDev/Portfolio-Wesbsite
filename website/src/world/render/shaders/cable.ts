import type { Shader } from '../gl.ts';
import { COMMON, LIGHTING } from './common.ts';

/** Reads the shape of the three cables from a small table and moves them from the tangle to the word. uPull: progress, radius, distance. */
const PATH = `
in vec3 aAlong; uniform highp sampler2D uPath; uniform vec4 uPull; uniform mat4 uView;
vec4 row(int r, float s) { float x = clamp(s, 0., 1.) * 1023.; int i = int(x); return mix(texelFetch(uPath, ivec2(i, r), 0), texelFetch(uPath, ivec2(min(i + 1, 1023), r), 0), fract(x)); }
vec3 centre(float s, float lane) {
  float k = clamp((uPull.x * 1.16 - s) / .16, 0., 1.); k = k * k * (3. - 2. * k); vec3 word = row(0, s).xyz + row(1, s).xyz * lane * uPull.z, p = mix(row(3 + int(lane), s).xyz, word, k); p.x -= sin(k * 3.14159) * .55; return p;
}
void tube(out vec3 p, out vec3 n) {
  float s = aAlong.x, e = .0007; vec3 ahead = normalize(centre(s + e, aAlong.z) - centre(s - e, aAlong.z) + 1e-6), side = normalize(cross(ahead, abs(ahead.x) > .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.)));
  n = side * cos(aAlong.y) + cross(side, ahead) * sin(aAlong.y); p = centre(s, aAlong.z) + n * uPull.y;
}`;

export const CABLE: Shader = {
  attributes: ['aAlong'],
  vertex: `${PATH} out vec3 vP, vN; out vec2 vS; void main() { tube(vP, vN); vS = aAlong.xz; gl_Position = uView * vec4(vP, 1.); }`,
  fragment: `${COMMON}${LIGHTING}
in vec3 vP, vN; in vec2 vS; out vec4 o; uniform vec4 uCurrent;
void main() {
  if (vP.x > -7.99) discard; vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n); bool live = abs(vS.y) < .5; vec3 base = live ? vec3(.215, .036, .017) : vec3(.030, .028, .026);
  vec3 light = uAmbient * (.46 + .3 * n.y - .18 * n.x) + uGlow * .16 * max(0., -n.x); float d = max(dot(n, uSunDir), 0.), s = d > 0. && sunny() ? lit(vP, n) : 0.; light += uSunColour * d * s; r.y = abs(r.y);
  vec3 c = mix(base * light, skyLight(normalize(r + vec3(0., .2, 0.))) * .6, (.04 + .96 * fresnel(dot(n, v))) * .35) + uSunColour * pow(max(dot(n, normalize(uSunDir + v)), 0.), 50.) * .035 * s;
  if (live) { float near = (uCurrent.x - vS.x) / .05; c += vec3(1.9, .42, .13) * uCurrent.y * (near > 0. ? exp(-near * 2.2) + uCurrent.z : exp(near * 18.)); }
  o = finish(haze(c, vP), 1.);
}`,
};

export const CABLE_DEPTH: Shader = {
  attributes: ['aAlong'],
  vertex: `${PATH} void main() { vec3 p, n; tube(p, n); gl_Position = uView * vec4(p, 1.); }`,
  fragment: `void main() {}`,
};
