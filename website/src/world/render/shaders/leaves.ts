import type { Shader } from '../gl.ts';
import { SHEET } from '../leafSheet.ts';
import { COMMON, LIGHTING } from './common.ts';
import { MOVED } from './moved.ts';

const { columns, rows, cell } = SHEET;

/** Place on the leaf sheet; the number of the drawing travels in the fourth part of the colour. */
const PLACE = `
vec2 place(vec2 corner, float drawing) { float i = floor(drawing * 255. + .5); return (corner * .5 + .5 + vec2(mod(i, ${columns}.), floor(i / ${columns}.))) / vec2(${columns}., ${rows}.); }`;

/** Leaf and grass cards, moving a little in the wind. */
export const LEAVES: Shader = {
  attributes: ['aCorner', 'aCentre', 'aRight', 'aUp', 'aNormal', 'aColour', 'aLight'],
  vertex: `${PLACE}${MOVED}
in vec2 aCorner, aLight; in vec4 aCentre, aNormal, aColour; in vec3 aRight, aUp; uniform mat4 uView; uniform vec3 uEye; uniform float uTime, uWind; out vec3 vP, vN, vC; out vec2 vU, vL; out float vShown;
void main() {
  vec3 c = aCentre.xyz, reach = aRight * aCorner.x + aUp * aCorner.y, p = c + reach;
  p += vec3(sin(uTime * 1.1 + c.x * .35 + c.z * .2) * .06 + sin(uTime * 2.9 + c.y * 2.1 + c.x) * .022, sin(uTime * 2.3 + c.x * 1.7) * .014, cos(uTime * .9 + c.z * .4) * .05) * aCentre.w * uWind;
  vShown = smoothstep(.05, .3, abs(dot(normalize(cross(aRight, aUp)), normalize(uEye - c)))); // a card seen from its edge would show that it is flat
  vP = p; vN = aNormal.xyz / 127. + normalize(reach) * .3; move(vP, vN); vC = pow(aColour.rgb, vec3(2.2)); vL = aLight; vU = place(aCorner, aColour.a); gl_Position = uView * vec4(vP, 1.);
}`,
  fragment: `${COMMON}${LIGHTING}
in vec3 vP, vN, vC; in vec2 vU, vL; in float vShown; uniform sampler2D uLeaves; out vec4 o;
void main() {
  vec2 step_ = fwidth(vU * vec2(${columns * cell}., ${rows * cell}.)); vec4 t = texture(uLeaves, vU); float a = t.a * vShown * (1. + log2(max(max(step_.x, step_.y), 1.)) * .10); a = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.); if (a < .05) discard;
  vec3 n = normalize(vN), v = normalize(uEye - vP), base = vC * (t.rgb * 2.1 + .2), light = gathered(vL) * (.88 + .3 * n.y);
  if (sunny()) light += uSunColour * lit(vP, vec3(0.)) * (max(dot(n, uSunDir) * .8 + .2, 0.) * .85 + vec3(.5, .46, .2) * pow(max(dot(-v, uSunDir), 0.), 3.)); // sunlight on the leaves, and through them
  o = finish(haze(base * light + signal(vP, .8, base), vP), a);
}`,
};

export const LEAVES_DEPTH: Shader = {
  attributes: ['aCorner', 'aCentre', 'aRight', 'aUp', 'aNormal', 'aColour'],
  vertex: `${PLACE}${MOVED}
in vec2 aCorner; in vec4 aCentre, aColour; in vec3 aRight, aUp; uniform mat4 uView; out vec2 vU; void main() { vec3 p = aCentre.xyz + aRight * aCorner.x + aUp * aCorner.y, n = vec3(0.); move(p, n); vU = place(aCorner, aColour.a); gl_Position = uView * vec4(p, 1.); }`,
  fragment: `in vec2 vU; uniform sampler2D uLeaves; void main() { if (texture(uLeaves, vU).a < .4) discard; }`,
};

export const DEPTH: Shader = {
  attributes: ['aPosition'],
  vertex: `${MOVED}
in vec3 aPosition; uniform mat4 uView, uPlace; void main() { vec3 p = aPosition, n = vec3(0.); move(p, n); gl_Position = uView * uPlace * vec4(p, 1.); }`,
  fragment: `void main() {}`,
};
