import type { Shader } from '../gl.ts';
import { COMMON, LIGHTING } from './common.ts';

/** Reads the rings of the three cables from a small table: the place of each, and the two directions around it. */
const TUBE = `
in vec3 aRing; uniform highp sampler2D uPath; uniform float uRadius; uniform mat4 uView;
vec4 row(int r) { return texelFetch(uPath, ivec2(int(aRing.x + .5), int(aRing.z + .5) * 3 + r), 0); }`;

export const CABLE: Shader = {
  attributes: ['aRing'],
  vertex: `${TUBE} out vec3 vP, vN; out vec2 vS;
void main() { vec4 p = row(0), a = row(1), b = row(2); vN = a.xyz * cos(aRing.y) + b.xyz * sin(aRing.y); vP = p.xyz + vN * uRadius; vS = vec2(a.w, aRing.z - 1.); gl_Position = uView * vec4(vP, 1.); }`,
  fragment: `${COMMON}${LIGHTING}
in vec3 vP, vN; in vec2 vS; out vec4 o; uniform vec4 uCurrent;
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP), r = reflect(-v, n); bool live = abs(vS.y) < .5; vec3 base = live ? vec3(.215, .036, .017) : vec3(.030, .028, .026);
  vec3 light = uAmbient * (.46 + .3 * n.y - .18 * n.x) + uGlow * .16 * max(0., -n.x); float d = max(dot(n, uSunDir), 0.), s = d > 0. && sunny() ? lit(vP, n) : 0.; light += uSunColour * d * s; r.y = abs(r.y);
  vec3 c = mix(base * light, skyLight(normalize(r + vec3(0., .2, 0.))) * .6, (.04 + .96 * fresnel(dot(n, v))) * .35) + uSunColour * pow(max(dot(n, normalize(uSunDir + v)), 0.), 50.) * .035 * s;
  if (live) { float near = (uCurrent.x - vS.x) / .05; c += vec3(1.9, .42, .13) * uCurrent.y * (near > 0. ? exp(-near * 2.2) + uCurrent.z : exp(near * 18.)); }
  o = finish(haze(c, vP), 1.);
}`,
};

export const CABLE_DEPTH: Shader = {
  attributes: ['aRing'],
  vertex: `${TUBE} void main() { gl_Position = uView * vec4(row(0).xyz + (row(1).xyz * cos(aRing.y) + row(2).xyz * sin(aRing.y)) * uRadius, 1.); }`,
  fragment: `void main() {}`,
};
