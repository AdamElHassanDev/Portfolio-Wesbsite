import type { Shader } from '../gl.ts';
import { COMMON } from './common.ts';

/** A real sign: opal faces with light behind them, and dark steel sides. */
export const LETTERS: Shader = {
  attributes: ['aPosition', 'aNormal'],
  vertex: `
in vec3 aPosition; in vec4 aNormal; uniform mat4 uView, uPlace; out vec3 vP, vN, vQ; flat out int vK;
void main() { vec4 p = uPlace * vec4(aPosition, 1.); vP = p.xyz; vN = mat3(uPlace) * aNormal.xyz; vQ = aPosition; vK = int(aNormal.w + .5); gl_Position = uView * p; }`,
  fragment: `${COMMON}
in vec3 vP, vN, vQ; flat in int vK; out vec4 o; uniform sampler2D uNoise; uniform vec3 uAmbient, uGlow, uFront; uniform float uLit[16];
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP); float front = smoothstep(.55, .8, dot(n, uFront)), on = vK < 16 ? uLit[vK] : 0.; vec2 q = vQ.xy * .22 + vQ.z * .1;
  float fine = texture(uNoise, q).r, wide = texture(uNoise, q * .13 + .4).g, streak = texture(uNoise, vec2(vQ.x * .21, vQ.y * .017 + .2)).b;
  vec3 base = mix(vec3(.055, .053, .050) * (.7 + .6 * wide), vec3(.60, .585, .55) * (.86 + .13 * wide + .08 * fine) * (1. - .22 * smoothstep(.55, .85, streak)), front);
  vec3 light = uAmbient * (.42 + .36 * n.y + .1 * front) + uGlow * max(dot(n, normalize(vec3(uSunSide.x, .10, uSunSide.y))), 0.) * .5 + uSunColour * max(dot(n, uSunDir), 0.) * .6;
  vec3 c = mix(base * light, skyLight(normalize(reflect(-v, n) + vec3(0., .1, 0.))), (.04 + .96 * fresnel(dot(n, v))) * mix(.5, .22, front));
  c += front * on * vec3(1., .885, .74) * 1.2 * (.72 + .28 * smoothstep(.8, 1., dot(n, uFront))) * (.93 + .1 * wide);
  o = finish(haze(c, mix(uEye, vP, .5)), 1.);
}`,
};

/** The red dot. While it is the sun it shines and sinks behind the sea; later it is painted steel. */
export const DOT: Shader = {
  attributes: ['aPosition', 'aNormal'],
  vertex: `
in vec3 aPosition; in vec4 aNormal; uniform mat4 uView, uPlace; out vec3 vP, vN;
void main() { vec4 p = uPlace * vec4(aPosition, 1.); vP = p.xyz; vN = normalize(mat3(uPlace) * aNormal.xyz); gl_Position = uView * p; }`,
  fragment: `${COMMON}
in vec3 vP, vN; out vec4 o; uniform vec3 uDotColour, uAmbient; uniform float uHorizon, uPaint;
void main() {
  vec3 d = normalize(vP - uEye); if (d.y < uHorizon) discard; vec3 n = normalize(vN); float face = max(dot(n, -d), 0.);
  o = finish(uDotColour * (.86 + .14 * face) + vec3(.27, .05, .02) * uAmbient * (.55 + .4 * n.y), 1.); o.rgb = mix(o.rgb, vec3(.70, .262, .145) * (.90 + .13 * face + .07 * n.y), uPaint);
}`,
};

/** Light that spills into the air around the lit letters, from a blurred picture of the name. */
export const HALO: Shader = {
  attributes: ['aCorner'],
  vertex: `in vec2 aCorner; uniform mat4 uView, uPlace; uniform vec4 uHaloBox; out vec2 vU; void main() { vU = aCorner * .5 + .5; gl_Position = uView * uPlace * vec4(mix(uHaloBox.xy, uHaloBox.zw, vU), 1.7, 1.); }`,
  fragment: `${COMMON} in vec2 vU; out vec4 o; uniform sampler2D uHalo; uniform float uHaloPower; void main() { o = vec4(vec3(1., .80, .58) * texture(uHalo, vU).r * uHaloPower * .34, 0.); }`,
};
