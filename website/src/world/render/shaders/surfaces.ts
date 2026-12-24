import type { Shader } from '../gl.ts';
import { COMMON, LIGHTING } from './common.ts';

/** Everything solid. The number in vM is a material from scene/materials.ts; vE is its extra number. */
export const SOLID: Shader = {
  attributes: ['aPosition', 'aNormal', 'aColour', 'aLight'],
  vertex: `
in vec3 aPosition; in vec4 aNormal, aColour; in vec2 aLight; uniform mat4 uView; out vec3 vP, vN, vC; out vec2 vL; flat out int vM; out float vE;
void main() { vP = aPosition; vN = aNormal.xyz / 127.; vM = int(aNormal.w + .5); vC = pow(aColour.rgb, vec3(2.2)); vE = aColour.a * 255.; vL = aLight; gl_Position = uView * vec4(aPosition, 1.); }`,
  fragment: `${COMMON}${LIGHTING}
in vec3 vP, vN, vC; in vec2 vL; flat in int vM; in float vE; out vec4 o; uniform float uBoard; uniform vec4 uTown;
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP), a = abs(n), base = vC, c;
  vec2 q = a.y > .7 ? vP.xz : a.x > a.z ? vP.zy : vP.xy; vec4 fine = texture(uNoise, q * .55), wide = texture(uNoise, q * .061 + .3); float shine = 0., rough = .4;
  if (vM == 1) { // plaster: soft patches, and rain marks under every edge
    float streak = texture(uNoise, vec2(q.x * .43, q.y * .028)).g; base *= .88 + .14 * wide.r + .08 * fine.g; if (a.y < .5) base *= mix(vec3(1.), vec3(.82, .79, .74), smoothstep(.56, .82, streak) * .6);
    n = normalize(n + (fine.rgb - .5) * .08);
  } else if (vM == 2) { // raw concrete
    float streak = texture(uNoise, vec2(q.x * .7, q.y * .05)).r; base *= .72 + .34 * wide.g + .2 * fine.r; if (a.y < .5) base *= 1. - .28 * smoothstep(.5, .8, streak); n = normalize(n + (fine.rgb - .5) * .16);
  } else if (vM == 3) { // floor tiles
    vec2 t = q / .4, cell = floor(t), f = abs(fract(t) - .5), w = fwidth(t) * .8; float line = max(smoothstep(.485 - w.x, .485 + w.x, f.x), smoothstep(.485 - w.y, .485 + w.y, f.y)) / (1. + 9. * max(w.x, w.y));
    base *= (.88 + .16 * hash(cell)) * (.9 + .18 * wide.r); base = mix(base, base * .5, line); shine = .55 * (1. - line); rough = .12 + .2 * wide.g; n = normalize(n + (fine.rgb - .5) * .025);
  } else if (vM == 4) { // clay tiles: two ribs on each, some paler than others
    float x = vP.x / .217, row = floor((vP.z + 1.72) / .3155), id = floor(x + mod(row, 2.) * .5), f = fract(x * 2. + mod(row, 2.)), w = clamp(fwidth(x) * 2.2, 0., 1.); vec2 tone = vec2(hash(vec2(id, row)), hash(vec2(row, id + 4.)));
    base *= .74 + .28 * wide.b + .18 * fine.r; shine = .1;
    if (vE > .5) { base *= mix(1., .86 + .26 * tone.x, 1. - w); base = mix(base, base * vec3(1.10, .96, .84), tone.y * .5); base *= 1. - .34 * (1. - w) * smoothstep(.80, .98, f); n = normalize(n + vec3(-cos(f * 6.2832) * .75 * (1. - w), 0., 0.) + (fine.rgb - .5) * .08); }
  } else if (vM == 5) { vec4 grain = texture(uNoise, q * 2.3); base *= .7 + .36 * fine.r + .24 * grain.b; n = normalize(n + (fine.rgb - .5) * .35 + (grain.rgb - .5) * .3); }
  else if (vM == 6) { shine = .45; rough = .25; }
  else if (vM == 7) { // earth and dry grass, seen from far: many small tufts
    vec3 g = texture(uNoise, vP.xz * .9).rgb; float tuft = texture(uNoise, vP.xz * 3.1).g; base *= .56 + .46 * g.r + .30 * wide.g + .22 * tuft; base = mix(base, base * vec3(1.16, 1.04, .8), wide.b * .5); n = normalize(n + (g - .5) * .8);
  } else if (vM == 8) base *= .72 + .5 * texture(uNoise, vec2(q.x * 3., q.y * .25)).r;
  else if (vM == 13) base *= .8 + .3 * fine.r + .1 * wide.g;
  if (vM == 10 || vM == 14) { int g = int(vE + .5); float on = g == 0 ? uLamps.x : g == 1 ? uLamps.y : g == 2 ? uLamps.z : uLamps.w; o = finish(base * (uAmbient * .5 + uLampColour * on * (vM == 14 ? 3.2 : 1.9)), 1.); return; }
  if (vM == 15) { o = finish(base * uAmbient * .4 + base * uBoard * vec3(2.6, 2.2, 2.2), 1.); return; }
  vec3 light = gathered(vL); float d = max(dot(n, uSunDir), 0.);
  if (d > 0. && sunny()) light += uSunColour * d * lit(vP, normalize(vN));
  c = base * light;
  if (vM == 11) { // a neighbour's window: dark glass, or somebody is home
    c = base * light * .3 + skyLight(reflect(-v, n)) * (.12 + .96 * fresnel(dot(n, v))); float k = vE / 255.;
    if (k < uTown.x) c += uLampColour * mix(vec3(1., .95, .8), vec3(.62, .98, 1.75), step(.72, hash(vec2(k, 7.)))) * uTown.y * (.12 + .5 * pow(hash(vec2(k, 1.)), 2.));
  }
  if (shine > 0.) {
    float f = shine * (.05 + .95 * fresnel(dot(n, v))) + (vM == 6 ? .16 : 0.); vec3 r = reflect(-v, n); r.y = abs(r.y); vec3 mirror = skyLight(normalize(r + vec3(0., rough * .5, 0.))); if (vM == 6) mirror = mix(mirror, vec3(dot(mirror, LUMA)), .75);
    c = mix(c, mirror * clamp(dot(light, vec3(.33)) * 1.4 / max(dot(uAmbient, vec3(.33)), 1e-4), .1, 1.), clamp(f, 0., .8)); c += uSunColour * pow(max(dot(n, normalize(uSunDir + v)), 0.), 90. / (rough * 8.)) * shine * .5 * step(1e-5, d);
  }
  o = finish(haze(c + signal(vP, .55 + .45 * max(n.y, 0.)), vP), 1.);
}`,
};

/** A solar panel, 1.134 by 2.278 m with half-cut cells: six columns, two halves of twelve rows. */
export const PANEL: Shader = {
  attributes: ['aPosition', 'aNormal', 'aPlace', 'aLight'],
  vertex: `
in vec3 aPosition, aNormal; in vec2 aPlace, aLight; uniform mat4 uView; out vec3 vP, vN; out vec2 vU, vL;
void main() { vP = aPosition; vN = aNormal; vU = aPlace; vL = aLight; gl_Position = uView * vec4(aPosition, 1.); }`,
  fragment: `${COMMON}${LIGHTING}
in vec3 vP, vN; in vec2 vU, vL; out vec4 o;
float line(float x, float reach, float w) { return smoothstep(reach + w, reach - w, abs(x)); }
void main() {
  vec2 m = vU * vec2(1.134, 2.278), size = vec2(1.09, 2.23), inner = m - vec2(.022, .024), w = fwidth(m) * .7 + 1e-5; vec3 v = normalize(uEye - vP), n = normalize(vN), silver = vec3(.42, .43, .43), cell = vec3(.0085, .0125, .030);
  float frame = max(max(line(m.x, .013, w.x), line(1.134 - m.x, .013, w.x)), max(line(m.y, .013, w.y), line(2.278 - m.y, .013, w.y)));
  float middle = inner.y - size.y * .5, y = abs(middle) - .011; vec2 pitch = vec2(size.x / 6., (size.y * .5 - .011) / 12.), c = vec2(inner.x, y) / pitch, f = (fract(c) - .5) * pitch;
  float gap = max(line(abs(f.x) - pitch.x * .5, .0012, w.x), line(abs(f.y) - pitch.y * .5, .0008, w.y)); gap = max(gap, smoothstep(.0005 + w.y, .0005 - w.y, y)); gap = max(gap, max(step(inner.x, 0.), step(size.x, inner.x)));
  float bars = line((fract(inner.x / pitch.x * 10.) - .5) * pitch.x * .1, .0003, w.x) * .5 / (1. + w.x * 220.);
  vec3 base = mix(cell * (.85 + .3 * hash(floor(c) + sign(middle) * 7.)), silver * .55, clamp(gap / (1. + max(w.x, w.y) * 60.) + bars * .5, 0., 1.)); base = mix(base, vec3(.5, .51, .51), frame);
  vec3 light = gathered(vL); float d = max(dot(n, uSunDir), 0.); if (sunny()) light += uSunColour * d * lit(vP, n);
  vec3 r = reflect(-v, n); r.y = max(r.y, .02); float dusty = texture(uNoise, vP.xz * .21).r, glass = .03 + .97 * fresnel(dot(n, v));
  vec3 col = base * light + (1. - frame) * vec3(.10, .095, .085) * light * .10 * dusty; col = mix(col, skyLight(normalize(r)), glass * (1. - frame * .7) * .92);
  float spark = max(dot(n, normalize(uSunDir + v)), 0.); col += uSunColour * (pow(spark, 900.) * 14. + pow(spark, 60.) * .10);
  o = finish(haze(col + signal(vP, 1.), vP), 1.);
}`,
};

export const GLASS: Shader = {
  attributes: ['aPosition', 'aNormal'],
  vertex: `in vec3 aPosition, aNormal; uniform mat4 uView; out vec3 vP, vN; void main() { vP = aPosition; vN = aNormal; gl_Position = uView * vec4(aPosition, 1.); }`,
  fragment: `${COMMON}
in vec3 vP, vN; out vec4 o;
void main() { vec3 v = normalize(uEye - vP), n = normalize(vN), r = reflect(-v, n); float f = .05 + .95 * fresnel(abs(dot(n, v))); r.y = abs(r.y) + .02; o = vec4(film(skyLight(normalize(r)) * .75) * f, f); }`,
};
