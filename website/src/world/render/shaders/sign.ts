import type { Shader } from '../gl.ts';
import { COMMON } from './common.ts';

/** Light from every letter at a point of the sign. Each letter is a small lamp that shines forward, and a little backwards. */
export const SPILL = `
uniform vec3 uLetters[16]; uniform float uLit[16];
float spill(vec3 at, vec3 n, float round) {
  float sum = 0.;
  for (int i = 0; i < 16; i++) {
    vec3 d = vec3(uLetters[i].xy, 1.7) - at; float r = dot(d, d) + 3., l = inversesqrt(r);
    sum += uLit[i] * uLetters[i].z / r * (d.z < 0. ? .06 - d.z * l : .08 + .16 * d.z * l) * max(mix(dot(n, d) * l, 1., round), 0.);
  }
  return sum;
}`;

/** The sign on its hill: opal faces with light behind them, steel, dry grass and shrubs. The numbers of the parts are in lettering/solid.ts. */
export const LETTERS: Shader = {
  attributes: ['aPosition', 'aNormal'],
  vertex: `
in vec3 aPosition; in vec4 aNormal; uniform mat4 uView, uPlace; out vec3 vP, vN, vQ; out vec2 vLight; flat out int vK;
${SPILL}
void main() {
  vK = int(aNormal.w + .5); vec3 n = aNormal.xyz / 127.; bool leaf = vK == 66 || vK == 67; int k = vK & 31;
  vec4 p = uPlace * vec4(aPosition, 1.); vP = p.xyz; vQ = aPosition; vN = leaf ? n : mat3(uPlace) * n; gl_Position = uView * p;
  float fall = vK > 64 ? 2.8 * exp(-max(aPosition.z, 0.) * .085) : vK == 64 ? 2.6 : 1.; // the slope below lies in the shade of its own crest
  vLight = vec2(vK < 64 && k < 16 ? uLit[k] : 0., vK < 16 ? 0. : spill(aPosition, n, leaf ? 1. : vK == 64 || vK > 67 ? .25 : 0.) * fall);
}`,
  fragment: `${COMMON}
in vec3 vP, vN, vQ; in vec2 vLight; flat in int vK; out vec4 o;
uniform sampler2D uNoise, uLeaves, uHalo; uniform vec3 uAmbient, uGlow, uFront, uBallColour; uniform vec4 uHaloBox, uBall, uTown; uniform float uSeen;
const vec3 WARM = vec3(1., .78, .52);
void main() {
  vec3 v = normalize(uEye - vP), n = normalize(vN), west = normalize(vec3(uSunSide.x, .1, uSunSide.y)), c;
  vec3 ball = uBallColour * vec3(9., 12., 9.) * (vK < 64 ? 1. : .3) / (1. + dot(uBall.xyz - vP, uBall.xyz - vP) / (uBall.w * uBall.w * .16)); // the sun as it passes
  float cover = 1.;
  if (vK == 66 || vK == 67) { // needles and leaves: dark against the sky, bright on the side of the letters
    vec2 at = (vN.xy * .5 + .5 + vec2(float(vK - 66), 0.)) * vec2(.25, 1.), size = fwidth(at * vec2(1024., 256.)); vec4 t = texture(uLeaves, at);
    float a = t.a * (1. + log2(max(max(size.x, size.y), 1.)) * .12); cover = clamp((a - .42) / max(fwidth(a), .0001) + .5, 0., 1.); if (cover < .05) discard;
    c = (vK == 66 ? vec3(.066, .084, .036) : vec3(.080, .082, .042)) * (t.rgb * 2.1 + .2) * (uAmbient * (.25 + .75 * vN.z) + uSunColour * (.05 + .30 * vN.z * vN.z) + WARM * vLight.y * (.2 + .6 * vN.z) + ball);
  } else if (vK == 65) { // the hill: grass and earth on terraces, held by walls of loose stones that follow the slope at one height
    vec2 at = mat2(.8, .6, -.6, .8) * vP.xz; float wide = texture(uNoise, vP.xz * .021).g, fine = texture(uNoise, at * .17).r, tuft = texture(uNoise, at * .63).b;
    float level = vQ.y * .62 + (wide - .5) * 1.1 + (fine - .5) * .25, w = fwidth(level), k = fract(level);
    float wall = smoothstep(.02, .06, 1. - n.y) * smoothstep(.30, .42, texture(uNoise, vP.xz * .013 + .37).r) * smoothstep(0., w, k) * smoothstep(.40 + w, .40, k) * smoothstep(.7, .3, w);
    vec3 grass = mix(vec3(.125, .135, .075), vec3(.205, .168, .102), smoothstep(.3, .7, wide)) * (.45 + .45 * fine + .65 * tuft), stone = vec3(.27, .25, .215) * (.45 + .9 * texture(uNoise, vec2(at.x * .8, vQ.y * 1.3)).g);
    n = normalize(mix(mix(n, vec3(0., 1., 0.), .6), vec3(n.x, .1, n.z), wall));
    c = mix(grass, stone, wall) * (uAmbient * (.5 + .4 * n.y) + uGlow * max(dot(n, west), 0.) * .4 + uSunColour * max(dot(n, uSunDir), 0.) + WARM * vLight.y * mix(1.25, .3, wall) + ball);
  } else if (vK > 67) { // trunks, and the neighbours on the slope: plaster, red tiles, and windows that go dark with the rest of the village
    vec3 light = uAmbient * (.55 + .3 * n.y) + uGlow * max(dot(n, west), 0.) * .5 + uSunColour * max(dot(n, uSunDir), 0.) * .8 + WARM * vLight.y + ball;
    if (vK < 71) c = (vK == 68 ? vec3(.075, .058, .044) : vK == 70 ? vec3(.15, .062, .042) : vec3(.36, .335, .30) * mix(1., .35, step(.5, n.y))) * (.8 + .3 * texture(uNoise, vQ.xy * .11 + vQ.z * .07).r) * light;
    else { float home = float(vK - 71) / 57., kind = fract(home * 7.3); c = vec3(.03) * light + skyLight(normalize(reflect(-v, n) + vec3(0., .1, 0.))) * (.035 + .5 * fresnel(dot(n, v))); if (home < uTown.x) c += mix(vec3(1., .50, .17), vec3(.95, .78, .52), step(.75, kind)) * (.16 + .5 * kind) * uTown.y; }
  } else { // opal, or the steel around and behind it
    float front = dot(n, uFront), wide = texture(uNoise, vQ.xy * .031 + .4).g, fine = texture(uNoise, vQ.xy * .11 + .7).r; bool face = vK < 16;
    vec3 base = face ? vec3(.62, .605, .57) * (.9 + .1 * wide) : front > .5 && vK < 64 ? vec3(.24, .235, .225) : (vK == 64 ? vec3(.105, .100, .092) : vec3(.050, .049, .047)) * (.7 + .6 * wide);
    vec3 light = uAmbient * (.42 + .36 * n.y + .1 * front) + uGlow * max(dot(n, west), 0.) * .5 + uSunColour * max(dot(n, uSunDir), 0.) * .6 + ball;
    float mirror = .04 + .96 * fresnel(dot(n, v)); c = mix(base * light, skyLight(normalize(reflect(-v, n) + vec3(0., .1, 0.))), mirror * (face ? .3 : .5));
    if (face) {
      // Dark, the opal lets the sky behind it through. Lit, it is brightest in the middle of a stroke; the blurred picture of the name tells how far the edge is.
      vec3 behind = -v; behind.y = max(behind.y, .01); c = mix(c, skyLight(normalize(behind)) * vec3(.80, .79, .76), .7 * (1. - vLight.x));
      float deep = smoothstep(.42, .94, texture(uHalo, (vQ.xy - uHaloBox.xy) / (uHaloBox.zw - uHaloBox.xy)).r);
      c += vLight.x * mix(vec3(.92, .46, .17), vec3(2.25, 1.40, .66), deep) * (.94 + .5 * (fine - .5) + .2 * (wide - .5) + .12 * (hash(vec2(float(vK), 3.)) - .5));
    } else c += base * WARM * vLight.y * 1.6 + vLight.x * WARM * (front > .5 ? .36 : .03) + (front > .5 ? skyLight(normalize(vec3(-v.x, max(-v.y, .01) + .1, -v.z))) * .42 * (1. - vLight.x) : vec3(0.));
  }
  o = finish(haze(c, mix(uEye, vP, .5)), cover * uSeen);
}`,
};

/** The red dot. While it is the sun it shines and sinks behind the sea; later it is painted steel. Its colours are those on the screen, because no light of the scene may change the red of the logo. */
export const DOT: Shader = {
  attributes: ['aPosition', 'aNormal'],
  vertex: `
in vec3 aPosition; in vec4 aNormal; uniform mat4 uView, uPlace; out vec3 vP, vN; out float vY;
void main() { vec4 p = uPlace * vec4(aPosition, 1.); vP = p.xyz; vN = normalize(mat3(uPlace) * aNormal.xyz); vY = aPosition.y / .7; gl_Position = uView * p; }`,
  fragment: `${COMMON}
in vec3 vP, vN; in float vY; out vec4 o; uniform vec3 uDotColour; uniform float uHorizon, uPaint;
void main() {
  vec3 d = normalize(vP - uEye), n = normalize(vN); if (d.y < uHorizon) discard; float face = max(dot(n, -d), 0.);
  vec3 shining = uDotColour * (1. + vec3(.05, .16, .10) * vY), painted = vec3(.557, .231, .133) * (.80 + .22 * face + .12 * n.y);
  o = vec4(mix(shining, painted, uPaint) + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}`,
};

/** Light that spills into the air around the lit letters, from a blurred picture of the name. Drawn in cells, so that it starts where the first letter lights up. */
export const HALO: Shader = {
  attributes: ['aCorner'],
  vertex: `
in vec2 aCorner; uniform mat4 uView, uPlace; uniform vec4 uHaloBox; uniform vec3 uLetters[16]; uniform float uLit[16]; out vec2 vU; out float vI;
void main() {
  vU = (vec2(gl_InstanceID % 16, gl_InstanceID / 16) + aCorner * .5 + .5) / vec2(16., 6.); vec2 at = mix(uHaloBox.xy, uHaloBox.zw, vU); float sum = 0., all = 1e-4;
  for (int i = 0; i < 16; i++) { vec2 d = uLetters[i].xy - at; float w = step(.1, uLetters[i].z) / (1. + dot(d, d) * dot(d, d) * .003); sum += w * uLit[i]; all += w; }
  vI = sum / all; gl_Position = uView * uPlace * vec4(at, 1.7, 1.);
}`,
  fragment: `${COMMON} in vec2 vU; in float vI; out vec4 o; uniform sampler2D uHalo;
void main() { float glow = texture(uHalo, vU).r; o = vec4(vec3(1., .78, .52) * glow * (1. - .8 * smoothstep(.40, .66, glow)) * vI * .42, 0.); }`,
};
