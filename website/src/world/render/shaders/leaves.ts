import type { Shader } from '../gl.ts';
import { COMMON, LIGHTING } from './common.ts';

const CARD = 'vec2((aCorner.x * .5 + .5 + floor(aColour.a * 255. + .5)) / 4., aCorner.y * .5 + .5)';

/** Leaf and grass cards, moving a little in the wind. */
export const LEAVES: Shader = {
  attributes: ['aCorner', 'aCentre', 'aRight', 'aUp', 'aNormal', 'aColour', 'aLight'],
  vertex: `
in vec2 aCorner, aLight; in vec4 aCentre, aNormal, aColour; in vec3 aRight, aUp; uniform mat4 uView; uniform float uTime, uWind; out vec3 vP, vN, vC; out vec2 vU, vL;
void main() {
  vec3 c = aCentre.xyz, p = c + aRight * aCorner.x + aUp * aCorner.y;
  p += vec3(sin(uTime * 1.1 + c.x * .35 + c.z * .2) * .06 + sin(uTime * 2.9 + c.y * 2.1 + c.x) * .022, sin(uTime * 2.3 + c.x * 1.7) * .014, cos(uTime * .9 + c.z * .4) * .05) * aCentre.w * uWind;
  vP = p; vN = aNormal.xyz / 127.; vC = pow(aColour.rgb, vec3(2.2)); vL = aLight; vU = ${CARD}; gl_Position = uView * vec4(p, 1.);
}`,
  fragment: `${COMMON}${LIGHTING}
in vec3 vP, vN, vC; in vec2 vU, vL; uniform sampler2D uLeaves; out vec4 o;
void main() {
  vec2 step_ = fwidth(vU * vec2(1024., 256.)); vec4 t = texture(uLeaves, vU); float a = t.a * (1. + log2(max(max(step_.x, step_.y), 1.)) * .12); a = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.); if (a < .05) discard;
  vec3 n = normalize(vN), base = vC * (t.rgb * 2.1 + .2), light = gathered(vL) * (.88 + .3 * n.y), v = normalize(uEye - vP);
  if (sunny()) light += uSunColour * lit(vP, vec3(0.)) * (max(dot(n, uSunDir) * .8 + .2, 0.) * .85 + .35 * pow(max(dot(-v, uSunDir), 0.), 3.));
  o = finish(haze(base * light + signal(vP, .8), vP), a);
}`,
};

export const LEAVES_DEPTH: Shader = {
  attributes: ['aCorner', 'aCentre', 'aRight', 'aUp', 'aNormal', 'aColour'],
  vertex: `in vec2 aCorner; in vec4 aCentre, aColour; in vec3 aRight, aUp; uniform mat4 uView; out vec2 vU; void main() { vU = ${CARD}; gl_Position = uView * vec4(aCentre.xyz + aRight * aCorner.x + aUp * aCorner.y, 1.); }`,
  fragment: `in vec2 vU; uniform sampler2D uLeaves; void main() { if (texture(uLeaves, vU).a < .4) discard; }`,
};

export const DEPTH: Shader = {
  attributes: ['aPosition'],
  vertex: `in vec3 aPosition; uniform mat4 uView, uPlace; void main() { gl_Position = uView * uPlace * vec4(aPosition, 1.); }`,
  fragment: `void main() {}`,
};
