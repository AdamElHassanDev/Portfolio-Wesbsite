import type { Shader } from '../gl.ts';
import { COMMON, LIGHTING } from './common.ts';
import { SHADE } from './surfaces.ts';

/** Most joints a body can have. */
export const JOINTS = 15;

/**
 * Every body has a row in the table: three texels for each joint, which are the rows of its matrix, then the light of
 * the lamps around it, then its share of the sky and the strength of its own lamps.
 */
const JOINT = `
in vec3 aPosition; in vec4 aNormal; uniform mat4 uView; uniform highp sampler2D uJoints; uniform int uFirst;
vec4 cell(int x) { return texelFetch(uJoints, ivec2(x, uFirst + gl_InstanceID), 0); }
mat3x4 joint() { int x = (int(aNormal.w + .5) >> 3) * 3; return mat3x4(cell(x), cell(x + 1), cell(x + 2)); }`;

/** A shape that moves. No light was baked for it, so it takes that of an open place, and that of the lamps nearby. */
export const BODY: Shader = {
  attributes: ['aPosition', 'aNormal', 'aColour'],
  vertex: `${JOINT}
in vec4 aColour; out vec3 vP, vN, vC; out vec4 vLamps, vOwn; flat out int vS;
void main() {
  mat3x4 m = joint(); vP = vec4(aPosition, 1.) * m; vN = vec4(aNormal.xyz, 0.) * m; vC = pow(aColour.rgb, vec3(2.2)); vS = int(aNormal.w + .5) & 7;
  vLamps = cell(${JOINTS * 3}); vOwn = vec4(cell(${JOINTS * 3 + 1}).xyz, aColour.a); gl_Position = uView * vec4(vP, 1.);
}`,
  fragment: `${COMMON}${LIGHTING}${SHADE}
in vec3 vP, vN, vC; in vec4 vLamps, vOwn; flat in int vS; out vec4 o;
void main() {
  if (vOwn.z < fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) || vS == 3 && !gl_FrontFacing) discard; // a lamp is only seen from its front
  vec3 v = normalize(uEye - vP), n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), r = reflect(-v, n);
  float up = n.y * .5 + .5, sky = vOwn.x, extra = vOwn.w, near = length(vLamps.xyz);
  // From above comes the sky, from below what the ground returns of sky and sun, and from the side the glow of the horizon.
  vec3 light = uAmbient * mix(.2, 1., up) + uGlow * (.16 + .34 * max(dot(n.xz, uSunSide), 0.)) + uSunColour * vec3(1., .93, .82) * max(uSunDir.y, 0.) * .13 * (1. - up);
  light = light * shade() * sky + uLampColour * (max(dot(n, vLamps.xyz), 0.) + .12 * near + .3 * (vLamps.w - near));
  float d = dot(n, uSunDir), sun = d > 0. ? d : vS == 0 ? -d * extra * .6 : 0.; // thin things let the light of their other side through
  if (sun > 0. && sunny()) sun *= lit(vP, d < 0. ? -n : n); else sun = 0.;
  vec3 c = vC * (light + uSunColour * sun);
  if (vS == 1 || vS == 2) { // paint and metal, or glass with the dark behind it
    float f = vS == 1 ? extra * (.05 + .95 * fresnel(dot(n, v))) : .1 + .9 * fresnel(dot(n, v)); r.y = abs(r.y) + .06;
    c = mix(c, skyLight(normalize(r)) * sky, min(f, .85)) + uSunColour * pow(max(dot(n, normalize(uSunDir + v)), 0.), 60.) * extra * .5 * sun;
  } else if (vS == 3) c += vC * vOwn.y * extra * 4.; // a lamp of its own
  o = finish(haze(c, vP), 1.);
}`,
};

export const BODY_DEPTH: Shader = {
  attributes: ['aPosition', 'aNormal'],
  vertex: `${JOINT}
void main() { gl_Position = uView * vec4(vec4(aPosition, 1.) * joint(), 1.); }`,
  fragment: `void main() {}`,
};
