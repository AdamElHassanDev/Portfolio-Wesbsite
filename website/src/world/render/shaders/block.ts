import type { Shader } from '../gl.ts';
import { COMMON } from './common.ts';

/** Where the car is that goes west (-1) or east (1), and how much of its light is left near the end of the street. */
export const TRAFFIC = `
float travel(float way) { return way * (mod(uTime * (8.6 + way * .7) + 262. + way * 41., 520.) - 260.); }
float driving(float x) { return smoothstep(18., 6., abs(x) - uCells.x * 1.2); }
`;

/** Lamps in the street: one for every two flats. Measures as in ../street.ts. */
export const STREET = `
uniform vec2 uCells;
const vec3 WARM = vec3(1., .60, .25);
float opened(float shop) { return step(.80, hash(vec2(shop, 3.))); }
vec3 street(vec3 q, vec3 n) { // q: place, seen from the foot of the first flat in the middle
  float half_ = uCells.x * 1.2, x = clamp(q.x + half_, 0., 2. * half_ - .1), first = (floor(x / 19.2) + .5) * 19.2 - half_, side = q.x > first ? 19.2 : -19.2;
  vec3 a = vec3(first, 1.7, 11.5) - q, b = a + vec3(side, 0., 0.); float da = dot(a, a) + 1., db = dot(b, b) + 1.;
  return WARM * vec3(1., 1.12, 1.35) * 4.6 * ((max(dot(n, a), 0.) * .85 + .15 * sqrt(da)) / (da * sqrt(da)) + (max(dot(n, b), 0.) * .85 + .15 * sqrt(db)) / (db * sqrt(db)));
}
`;

/**
 * The block and what stands around it. Which rooms have light comes from a small picture, one dot for each window:
 * red is the lamp of the room, green the light that all lamps nearby spread in the air.
 */
export const BLOCK: Shader = {
  attributes: ['aPosition', 'aNormal', 'aColour'],
  vertex: `
in vec3 aPosition; in vec4 aNormal, aColour; uniform mat4 uView; uniform vec3 uBlock; uniform vec2 uCells; uniform float uStorey, uTime; out vec3 vP, vQ, vN, vC; out float vX; flat out int vKind;
${TRAFFIC}
float chance(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  int kind = int(aNormal.w); float floor_ = float(gl_InstanceID);
  vQ = aPosition + vec3(0., floor_ * uStorey, 0.); if ((kind & 7) == 7) vQ.x += travel(kind > 7 ? 1. : -1.); vP = vQ + uBlock; vN = aNormal.xyz / 127.; vC = pow(aColour.rgb, vec3(2.2)); vX = aColour.a; vKind = kind & 7; gl_Position = uView * vec4(vP, 1.);
  if (vKind == 5) { vKind = 0; if (chance(vec2(floor_ + float(kind >> 3) * 31., floor(aPosition.x / 19.2 + 64.))) > aColour.a) gl_Position = vec4(2., 2., 2., 1.); }
  if (vKind == 7) { vKind = 0; if (abs(vQ.x) > uCells.x * 1.2 + 19.) gl_Position = vec4(2., 2., 2., 1.); }
}`,
  fragment: `${COMMON}${STREET}${TRAFFIC}
in vec3 vP, vQ, vN, vC; in float vX; flat in int vKind; out vec4 o; uniform sampler2D uNoise, uGrid; uniform vec3 uAmbient, uGlow; uniform vec4 uLamp; uniform float uSeen;
const vec2 CELL = vec2(2.4, 3.);
float line(float x, float half_, float px) { return clamp((half_ - abs(x)) / px + .5, 0., 1.) * min(1., 2. * half_ / px); }
float area(vec2 p, vec2 lo, vec2 hi, vec2 px) { vec2 a = clamp((p - lo) / px + .5, 0., 1.) * clamp((hi - p) / px + .5, 0., 1.); return a.x * a.y; }

/** What the headlights of a car throw in front of it. */
vec3 beam(vec3 n, float way) {
  float x = travel(way); vec3 d = vQ - vec3(x + way * 1.8, -3.5, way > 0. ? 9.6 : 7.3); float r = length(d);
  return vec3(1., .80, .54) * 9. * driving(x) * smoothstep(.72, .99, way * d.x / r) * (.3 + .7 * max(-dot(n, d) / r, 0.)) / (r * r + 14.);
}

/** A room behind a window. p: place in the opening, x from its middle, y from the floor. d: the look into the room. */
vec3 room(vec3 p, vec3 d, vec4 r) {
  float left = -1.5 - 1.3 * r.x, deep = 3.4 + 1.6 * r.y; const float WIDE = 4.3;
  vec3 far = vec3(d.x > 0. ? left + WIDE : left, d.y > 0. ? 2.74 : 0., -deep), t = (far - p) / d; float k = min(t.x, min(t.y, t.z)); vec3 q = p + d * k;
  vec3 lamp = vec3(left + WIDE * (.36 + .28 * r.z), 2.3, -deep * .5), l = q - lamp; float light = .50 + 1.25 / (1. + dot(l, l)), u = (q.x - left) / WIDE;
  if (k == t.y) light *= d.y > 0. ? 1.05 : .40; else if (k == t.x) light *= .8;
  else { // the far wall: a sofa, a wardrobe or a picture
    light *= 1. - .55 * step(q.y, .84) * step(r.w * .4, u) * step(u, r.w * .4 + .46);
    light *= 1. - .5 * step(q.y, 2.05) * step(abs(u - (r.w > .5 ? .12 : .86)), .1) - .35 * step(abs(q.y - 1.62), .27) * step(abs(u - .3 - .4 * r.z), .09);
  }
  float half_ = length(cross(lamp - p, normalize(d))); light += 1.1 * smoothstep(.2, .05, half_);
  if (r.y > .92) { // somebody walks through the room
    vec2 b = p.xy - d.xy * 1.3 / d.z; b.x += .5 * sin(uTime * .23 + r.x * 40.);
    light *= 1. - .8 * max(smoothstep(.02, -.02, length(b - vec2(0., 1.6)) - .12), smoothstep(.03, -.03, max(abs(b.x) - .23 + .07 * smoothstep(1.1, 1.45, b.y), b.y - 1.46)));
  }
  // Curtains stand at the sides of the opening and glow a little.
  float cloth = smoothstep(-.06, .06, abs(p.x) - .92 + .55 * r.w * r.w + .1 * r.y); light = mix(light, .62 + .12 * sin(p.x * 46.), cloth * .85);
  return mix(vec3(1., .55, .20), vec3(1., .65, .30), r.x) * light;
}

void main() {
  vec3 n = normalize(vN), v = uEye - vP, d = -normalize(v); vec2 s = vec2(vQ.x / CELL.x + uCells.x * .5, vQ.y / CELL.y), id = floor(s), size = uCells;
  vec2 px = vec2(length(vec2(dFdx(vQ.x + vQ.z), dFdy(vQ.x + vQ.z))), length(vec2(dFdx(vQ.y), dFdy(vQ.y)))) + 1e-4;
  vec4 dirt = texture(uNoise, vec2(vQ.x + vQ.z, vQ.y) * .021); float rain = texture(uNoise, vec2((vQ.x + vQ.z) * .16, vQ.y * .011)).g;
  vec3 wall = vC * (.72 + .5 * dirt.r) * (vKind == 0 && vX < .9 ? .55 + .8 * texture(uNoise, vec2(vQ.x + vQ.z, vQ.y * 2.2) * .13).b : 1. - .38 * smoothstep(.48, .8, rain));
  bool front = vKind == 1; if (front) { float own = hash(vec2(floor(s.x / 4.), id.y) + 31.); wall *= mix(vec3(.84, .86, .90), vec3(1.10, 1.04, .94), own); } float recess = front && vQ.z < .5 ? 1. : 0., up = fract(s.y);
  vec3 light = uAmbient * (.95 + .5 * n.y) * (1. - recess * (.42 + .4 * up)) + uGlow * .35 * max(dot(n, normalize(vec3(uSunSide.x, .15, uSunSide.y))), 0.) + street(vQ, n);
  // Light from the rooms falls on whatever stands across their windows: the floor, the ceiling and the sides of a balcony.
  vec2 there = (s + n.xy * vec2(.55, .34)) / size; float inside = vQ.y > 0. ? 1. : 0., near = texture(uGrid, there).r, air = texture(uGrid, s / size).g;
  light += WARM * inside * (near * near * (1. - abs(n.z)) * .62 / (1. + max(vQ.z, 0.) * .55) + air * (front ? mix(.05, .10, recess * up) : .035));
  if (vQ.y < 0. && vQ.z > 0.) light += beam(n, -1.) + beam(n, 1.);
  if (vQ.y < -.3 && vQ.z > .5 && abs(vQ.x) < size.x * 1.2) { // open shops light the street in front of them
    float b = s.x * .5, f = fract(b); light += vec3(1., .80, .56) * mix(opened(floor(b)), opened(floor(b) + sign(f - .5)), .5 * smoothstep(.2, .5, abs(f - .5))) * .34 / (1. + .12 * vQ.z * vQ.z) * (.35 + .65 * abs(n.y));
  }
  vec3 dot_ = uLamp.xyz - vP; float far_ = dot(dot_, dot_); light += vec3(1., .10, .035) * uLamp.w * uLamp.w * .28 * (.25 + .75 * max(dot(n, dot_), 0.) * inversesqrt(far_)) / (far_ + 2.) * smoothstep(400., 0., far_);
  vec3 c = wall * light;

  if (front) {
    float on = texelFetch(uGrid, ivec2(clamp(id, vec2(0.), size - 1.)), 0).r; on *= on;
    vec4 r = vec4(hash(id), hash(id + 17.), hash(id + 41.), hash(id + 77.)); vec3 p = vec3((fract(s.x) - .5) * CELL.x, up * CELL.y, 0.);
    float open_ = area(p.xy, vec2(-.95, .06), vec2(.95, 2.5), px);
    // Without light a window mirrors the sky above or the valley below, and many shutters are down.
    vec3 glass = uAmbient * mix(.10, .42, smoothstep(-.12, .22, d.y)) * (.55 + .9 * r.x) + street(vQ, n) * .05;
    float down = (r.z < .34 ? 1. : r.z < .66 ? (r.z - .34) * 2.4 : 0.) * (1. - smoothstep(.15, .4, on)), slats = 2.5 - 2.44 * down;
    float shut = clamp((p.y - slats) / px.y + .5, 0., 1.); vec3 see = mix(glass, light * mix(vec3(.30, .25, .19), vec3(.42, .40, .36), step(.5, r.w)) * (.9 + .1 * sin(p.y * 70.)), shut);
    if (on > .003) {
      vec3 lamp = room(p, d, r) * on * .58; if (on < .1 && r.x > .5) lamp = vec3(.45, .72, 1.) * dot(lamp, LUMA) * (.3 + 1.5 * texture(uNoise, vec2(uTime * .11 + r.y, r.z)).r);
      see += lamp * (1. - .85 * shut);
    }
    see *= 1. - .8 * max(line(p.x, .035, px.x), max(line(abs(p.x) - .93, .04, px.x), line(p.y - 2.47, .04, px.y)));
    c = mix(c, see, open_);
    // The rail of the balcony, where the look passes through it.
    float z = vQ.z < .5 ? 1.3 : 1.24; vec2 rail = vQ.xy + v.xy * ((z - vQ.z) / v.z); float y = rail.y - id.y * CELL.y;
    float bars = .30 * clamp((y - .2) / px.y + .5, 0., 1.) * clamp((1. - y) / px.y + .5, 0., 1.), top = line(y - 1.02, .035, px.y);
    float flat_ = floor(id.x / 8.) * 3. + (mod(id.x, 8.) < 3. ? 0. : mod(id.x, 8.) < 5. ? 1. : 2.), hedge = step(.80, hash(vec2(flat_, id.y + .3)));
    float leaves = .34 + 1.1 * texture(uNoise, vec2(rail.x * .055, id.y * .37 + flat_ * .11)).r * texture(uNoise, vec2(rail.x * .31, y * .22)).g;
    hedge *= clamp((leaves - y) / px.y + .5, 0., 1.) * clamp((y - .2) / px.y + .5, 0., 1.);
    c = mix(mix(c, vec3(.10, .085, .07) * light, max(bars, top)), vec3(.045, .062, .03) * light, hedge * .92);
  } else if (vKind == 2) c = vC * vX * 1.6;
  else if (vKind == 3) {
    vec2 b = vec2(s.x * .5, (vQ.y + 4.2) / 4.2); float shop = floor(b.x), h = hash(vec2(shop, 3.)), x = (fract(b.x) - .5) * 4.8, y = vQ.y + 4.2;
    vec3 shutter = mix(vec3(.34, .33, .31), vec3(.20, .27, .30), hash(vec2(shop, 9.))) * light * (.86 + .14 * sin(y * 42.));
    // Shelves with goods, a lit ceiling and a counter.
    vec2 shelf = vec2(floor(x * 3.7 + shop * 3.), floor(y * 2.1)); float goods = hash(shelf + 5.), tall = fract(y * 2.1), row = floor(x * .55 + shop * 7.);
    vec3 in_ = tall < .1 ? vec3(.26) : tall < .4 + .45 * goods ? mix(vec3(.62), .5 + .5 * cos(6.283 * (hash(vec2(row, shelf.y)) + vec3(0., .12, .36))), .55) * (.30 + .45 * goods) : vec3(.50);
    in_ = y > 2.5 ? vec3(1.3) : y < 1.05 && abs(x - 1.1 + 2.2 * step(.5, h)) < .75 ? vec3(.16) : in_ * (.75 + .25 * y);
    vec3 inside_ = vec3(1., .80, .56) * in_ * .42 * (1. - .7 * line(x - .62, .04, px.x));
    vec3 sign = mix(vC, vec3(.5, .09, .05), step(.4, h)) * (light + opened(shop) * .7);
    c = y > 2.85 ? sign : mix(shutter, inside_, opened(shop) * area(vec2(x, y), vec2(-2., .3), vec2(2., 2.75), px));
  } else if (vKind == 4) {
    float y = vQ.y / 3. + .5, lit = step(.52, hash(vec2(floor(y), sign(vQ.x) + 5.))) * step(vQ.y, uCells.y * 3.), x = abs(vQ.x) - uCells.x * 1.2 - 2.1;
    c = mix(c, vec3(1., .72, .40) * mix(.004, .055, lit) * (.6 + .4 * step(.18, fract(x * 5.)) * step(.18, fract(y * 15.))), area(vec2(x, fract(y) * 3.), vec2(-.5, .7), vec2(.5, 2.3), px));
  } else if (vKind == 6) {
    vec2 k = vec2((vQ.x + vQ.z) / 2.9, vQ.y / 3.), w = floor(k); float lit = step(.80, hash(w + 11.)); c = mix(c, mix(uAmbient * .2, WARM * .30 * (.5 + .5 * hash(w)), lit), area((fract(k) - .5) * vec2(2.9, 3.), vec2(-.55, -.75), vec2(.55, .65), px));
  }
  o = finish(haze(c, vP), uSeen);
}`,
};

/** Trees around the block and the glow of the lamps, as cards that face the camera. */
export const BLOCK_CARDS: Shader = {
  attributes: ['aCorner', 'aAt', 'aStyle'],
  vertex: `
in vec2 aCorner; in vec4 aAt, aStyle; uniform mat4 uView; uniform vec3 uBlock, uRight, uUp; uniform vec2 uCells; uniform float uPixel, uTime; out vec2 vU; out vec3 vP, vQ; flat out vec4 vS;
${TRAFFIC}
void main() {
  float size = aAt.w; vec3 at = aAt.xyz + uBlock; vec2 k = aCorner * vec2(1., aStyle.w);
  vS = aStyle; if (aStyle.x > 2.5) { float x = travel(aStyle.y); at.x += x; vS.z *= driving(x); }
  else if (aStyle.x > 1.5) size = max(size, 1.3 * uPixel * (uView * vec4(at, 1.)).w); else if (aStyle.x < .5) k.x += sin(uTime * .9 + at.x) * .02;
  vP = at + (uRight * k.x + uUp * k.y) * size; vQ = vP - uBlock; vU = aCorner; gl_Position = uView * vec4(vP, 1.);
}`,
  fragment: `${COMMON}${STREET}
in vec2 vU; in vec3 vP, vQ; flat in vec4 vS; out vec4 o; uniform sampler2D uNoise; uniform vec3 uAmbient; uniform float uSeen;
void main() {
  float r = dot(vU, vU); if (r > 1.) discard;
  if (vS.x > 2.5) { o = vec4(film((vS.z > 0. ? vec3(1., .86, .66) : vec3(1., .07, .03)) * abs(vS.z) * (pow(1. - r, 5.) * .25 + pow(max(1. - r * 9., 0.), 2.) * 1.1)) * uSeen, 0.); return; }
  if (vS.x > .5) { o = vec4(film(WARM * vec3(1., 1.12, 1.35) * vS.z * (vS.x > 1.5 ? smoothstep(1., .1, r) * .5 : pow(1. - r, 4.) * .13 + pow(max(1. - r * 14., 0.), 2.) * .8)) * uSeen, 0.); return; }
  vec4 leaf = texture(uNoise, vU * vec2(.17, .17 * vS.w) + vS.y); float a = smoothstep(.50, .62, leaf.g + .34 * leaf.a - .62 * r * r); if (a < .02) discard;
  vec3 c = vec3(.075, .095, .045) * (.35 + 1.1 * leaf.b) * vS.z * (uAmbient * 1.1 + street(vQ, normalize(vec3(vU * .5, .6))) * 1.4);
  o = vec4(finish(haze(c, vP), 1.).rgb, 1.) * a * uSeen;
}`,
};

/** Glow in the air in front of the lit windows. */
export const BLOCK_GLOW: Shader = {
  attributes: ['aCorner'],
  vertex: `in vec2 aCorner; uniform mat4 uView; uniform vec3 uBlock; uniform vec2 uCells; out vec2 vU; void main() { vU = aCorner * .5 + .5; gl_Position = uView * vec4(uBlock + vec3(aCorner.x * uCells.x * 1.2, vU.y * uCells.y * 3., 1.7), 1.); }`,
  fragment: `in vec2 vU; out vec4 o; uniform sampler2D uGrid; uniform float uSeen; void main() { o = vec4(vec3(1., .66, .33) * texture(uGrid, vU).g * .10 * uSeen, 0.); }`,
};
