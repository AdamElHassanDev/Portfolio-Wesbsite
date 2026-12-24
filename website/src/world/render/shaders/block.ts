import type { Shader } from '../gl.ts';
import { COMMON } from './common.ts';

/** The block: plain walls, and rows of windows with rooms behind them. Their light comes from a small picture, one dot for each window. */
export const BLOCK: Shader = {
  attributes: ['aPosition', 'aNormal', 'aCell'],
  vertex: `in vec3 aPosition, aNormal, aCell; uniform mat4 uView; uniform vec3 uBlock; out vec3 vP, vN, vS; void main() { vP = aPosition + uBlock; vN = aNormal; vS = aCell; gl_Position = uView * vec4(vP, 1.); }`,
  fragment: `${COMMON}
in vec3 vP, vN, vS; out vec4 o; uniform sampler2D uNoise, uGrid; uniform vec3 uAmbient, uGlow, uLampColour;
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP), wall = vec3(.42, .39, .35) * (.7 + .5 * texture(uNoise, vP.xy * .021).r) * (1. - .35 * smoothstep(.5, .8, texture(uNoise, vec2(vP.x * .19, vP.y * .013)).g));
  vec3 light = uAmbient * (.55 + .35 * n.y) + uGlow * .25 * max(dot(n, normalize(vec3(uSunSide.x, .1, uSunSide.y))), 0.), c = wall * light;
  if (vS.z < .5) {
    vec2 id = floor(vS.xy), f = fract(vS.xy), w = fwidth(vS.xy) * .75, lo = vec2(.10, .17), hi = vec2(.90, .87), e = smoothstep(lo - w, lo + w, f) * smoothstep(hi + w, hi - w, f), q = (f - lo) / (hi - lo); vec4 r = vec4(hash(id), hash(id + 17.), hash(id + 41.), hash(id + 77.));
    float on = texelFetch(uGrid, ivec2(id), 0).r; vec2 back = q * vec2(2., 2.1) - v.xy / max(v.z, .05) * 3.4; // where the look through the window meets the far wall
    vec3 lamp = mix(vec3(1., .70, .40), vec3(1., .80, .56), r.x) * (r.w > .93 ? vec3(.75, 1., 1.35) : vec3(1.)); float shade = (.55 + .45 * smoothstep(.1, 2., back.y)) * mix(.78, 1., smoothstep(.0, .05, back.x) * smoothstep(2., 1.95, back.x));
    float things = step(back.y, .55 + .5 * step(.6, r.y)) * step(.15 + r.z, back.x) * step(back.x, .75 + r.z) * .45, cloth = r.y > .35 ? smoothstep(.02, -.02, abs(q.x - step(.5, r.z)) - .17 - .14 * r.x) : 0.;
    vec3 room = mix(lamp * shade * (1. - things), lamp * .62 * (.85 + .15 * sin(q.x * 60.)), cloth * .8); room *= 1. - .75 * smoothstep(.018 + w.x, .018 - w.x, abs(q.x - .5));
    vec3 mirror = reflect(-v, n); mirror.y = abs(mirror.y) + .03; vec3 glass = skyLight(normalize(mirror)) * (.05 + .95 * fresnel(dot(n, v))) + light * .02; c = mix(c, glass + room * on * 1.15, e.x * e.y);
    float rail = smoothstep(.40 + w.y, .40 - w.y, f.y) * step(.13, f.y), bars = mix(smoothstep(.30, .18, abs(fract(f.x * 16.) - .5)), .42, smoothstep(.1, .35, w.x * 16.)), top = smoothstep(.018 + w.y, w.y * .3, abs(f.y - .40)); c *= 1. - rail * bars * .55 - top * .5;
    float spill = texture(uGrid, (vS.xy + vec2(0., .4)) / vec2(textureSize(uGrid, 0))).r * .5 + on * .3; c += (1. - e.x * e.y) * wall * uLampColour * spill * .34;
  } else if (vS.z > 1.5) c = wall * 1.25 * light;
  o = finish(haze(c, vP), 1.);
}`,
};

/** Glow in the air in front of the lit windows. */
export const BLOCK_GLOW: Shader = {
  attributes: ['aCorner'],
  vertex: `in vec2 aCorner; uniform mat4 uView; uniform vec3 uBlock; uniform vec2 uBlockSize; out vec2 vU; void main() { vU = aCorner * 1.12; gl_Position = uView * vec4(uBlock + vec3(vU.x * uBlockSize.x * .5, (vU.y * .5 + .5) * uBlockSize.y, .6), 1.); }`,
  fragment: `${COMMON}
in vec2 vU; out vec4 o; uniform sampler2D uGrid;
void main() {
  vec2 u = vU * .5 + .5, px = 1. / vec2(textureSize(uGrid, 0)); float s = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 k = vec2(x, y), q = u + k * px * 1.15; s += texture(uGrid, q).r * exp(-dot(k, k) * .32) * step(0., min(min(q.x, q.y), min(1. - q.x, 1. - q.y))); }
  o = vec4(vec3(1., .72, .44) * s * .022, 0.);
}`,
};
