import type { Shader } from '../gl.ts';
import { COMMON, LIGHTING } from './common.ts';
import { LEVER, MOVED } from './moved.ts';
import { STONE } from './stone.ts';
import { BENDING, WIND } from './wind.ts';

/** Share of a pixel that a line covers. x: distance to its middle, r: half its width, w: width of a pixel. Far lines turn into an even tone and never flicker. */
const LINE = `
float line(float x, float r, float w) { return clamp((min(x + w * .5, r) - max(x - w * .5, -r)) / w, 0., 1.); }
float even(float w) { return smoothstep(.45, .22, w); } // 0 where lines stand closer than about two pixels: together with the pixels they would draw waves`;

/** By day the places without sun are lit by the blue sky more than by the warm walls around them. */
export const SHADE = `
vec3 shade() { return mix(vec3(1.), vec3(.80, .86, 1.), daylight()); }`;

/** 1 where a pixel is small enough for the finest grain, 0 from far, where one would only see that its pattern repeats. */
const CLOSE = `
float close(vec2 p) { return smoothstep(.014, .004, fwidth(p.x) + fwidth(p.y)); }`;

/** The layers of the picture with photo scans, in the order in which they are loaded: what fills most of the screen first. */
export const LAYERS = ['meadow', 'plaster', 'stone', 'earth', 'wood'] as const;

/**
 * What a lens sees that is well focused: blades, sand, pores and cracks from photo scans. They come after the first
 * picture; uFine tells how much of each is there. They only say where a surface is lighter or darker than its paint and
 * how it rises, and both are nothing on average, so the scene keeps its colours. Every surface reads them at two sizes
 * and in two directions, which hides that they repeat.
 */
const GRAIN = `
uniform mediump sampler2DArray uGrain; uniform float uFine[${LAYERS.length}];
// The layer, how many metres wide it is, how much it changes the brightness, and how rough it is.
// Grass, earth, plaster, concrete, field stones, cement tiles, clay, asphalt, wood, cut limestone.
const vec4 SMALL[10] = vec4[10](vec4(0., 2.3, .55, .55), vec4(3., 1.7, .45, .6), vec4(1., .8, .08, .2), vec4(1., 1.6, .15, .22), vec4(2., 1.3, .2, .3), vec4(1., .9, .08, .08), vec4(1., 1.1, .07, .1), vec4(1., 2.2, .14, .2), vec4(4., .55, .22, .25), vec4(2., 1.3, .2, .3));
const vec4 LARGE[10] = vec4[10](vec4(0., 8.3, .34, .3), vec4(3., 6.1, .2, .3), vec4(1., 3.1, .055, .16), vec4(2., 2.9, .1, .1), vec4(2., 4.7, .08, .1), vec4(2., 1.9, .1, .09), vec4(0.), vec4(2., 3.1, .14, .07), vec4(0.), vec4(0.));

/** x: how much lighter than the paint, yz: how steep it is along q. The pieces of a wall begin anywhere, so the card is told the size of a pixel. */
vec3 grain(vec4 k, vec2 q, vec4 pixel, mat2 turn, vec2 piece) {
  float share = uFine[int(k.x)]; if (share * k.z == 0.) return vec3(0.);
  mat2 m = turn / k.y; vec3 t = textureGrad(uGrain, vec3(m * q + piece, k.x), m * pixel.xy, m * pixel.zw).rgb * (255. / 127.) - 128. / 127.;
  return share * vec3(t.x * k.z, t.yz * turn * k.w);
}

bool isFine() { float sum = 0.; for (int i = 0; i < ${LAYERS.length}; i++) sum += uFine[i]; return sum > 0.; }

bool isStone() { return vM == 5 || vM == 16 || vM == 18; }

/** piece: every stone has its own piece of the picture. */
void refine(vec2 q, vec3 a, bool upright, vec2 piece, float strength, inout vec3 base, inout vec3 relief) {
  vec4 pixel = vec4(dFdx(q), dFdy(q)); int kind;
  if (vM == 7) { float bare = smoothstep(.18, .32, (vC.r - vC.g) / vC.r); kind = bare < .5 ? 0 : 1; strength = abs(1. - 2. * bare); } // brown is earth, green is grass
  else if (vM == 1) kind = 2;
  else if (vM == 2) kind = (vC.r - vC.b) / vC.r < .27 ? 3 : 4; // field stones are warmer than concrete
  else if (isStone()) kind = 9;
  else if (vM == 3) { kind = 5; piece = floor(q / .4); }
  else if (vM == 4) kind = 6;
  else if (vM == 13) kind = 7;
  else if (vM == 8) kind = 8;
  else return;
  if (kind != 9) piece = vec2(hash(piece + 3.), hash(piece + 11.));
  vec3 g = grain(SMALL[kind], q, pixel, mat2(1.), piece) + grain(LARGE[kind], q, pixel, mat2(.28, -.96, .96, .28), piece);
  base *= 1. + strength * g.x; g *= -strength;
  relief += !upright ? vec3(g.y, 0., g.z) : a.x > a.z ? vec3(0., g.z, g.y) : vec3(g.yz, 0.);
}`;

/** One bit for every material that gives way to the wind. */
const BENDS = Object.values(BENDING).reduce((bits, material) => bits | (1 << material), 0);

/**
 * Everything solid. The number in vM is a material from scene/materials.ts; vE is its extra number.
 * Every pattern is measured in metres and has the same brightness on average as the paint it stands on.
 */
export const SOLID: Shader = {
  attributes: ['aPosition', 'aNormal', 'aColour', 'aLight'],
  vertex: `
in vec3 aPosition; in vec4 aNormal, aColour; in vec2 aLight; uniform mat4 uView; uniform float uTime; out vec3 vP, vN, vC; out vec2 vL; flat out int vM; out float vE, vGust;
${LEVER}${MOVED}${WIND}
void main() {
  vP = aPosition; vN = aNormal.xyz / 127.; vM = int(aNormal.w + .5); vC = pow(aColour.rgb, vec3(2.2)); vE = aColour.a * 255.; vL = aLight; vGust = 0.;
  if (vM == 17) turn(int(vE + .5), vP, vN); move(vP, vN);
  int bends = (${BENDS} >> vM & 1) * (int(vE + .5) >> 3); vec3 p = vP; if (vM == 7 || bends > 0) vGust = gust(p.xz);
  if (bends > 0) p += blown(p.xz, vGust, float(bends) / 31., float(int(vE + .5) & 7)); // wood, fruit and strings give way to the wind
  gl_Position = uView * vec4(p, 1.);
}`,
  fragment: `${COMMON}${LIGHTING}${LINE}${SHADE}${CLOSE}
in vec3 vP, vN, vC; in vec2 vL; flat in int vM; in float vE, vGust; out vec4 o; uniform float uBoard; uniform vec4 uTown, uBeamAt[2]; uniform vec3 uBeamAim[2];
${GRAIN}
${STONE}

void plaster(vec2 q, vec4 fine, vec4 wide, bool upright, inout vec3 base, inout vec3 n) {
  // Put on by hand, so it is never quite even. Rain leaves marks below every edge, and splashes earth against the foot of the wall.
  vec4 rough = mix(vec4(.5), texture(uNoise, q * 3.1), close(q));
  base *= .82 + .15 * wide.r + .09 * fine.g + .12 * rough.r;
  if (upright) {
    float streak = texture(uNoise, vec2(q.x * .43, q.y * .028)).g, splash = smoothstep(.7, 0., vP.y) * fine.b;
    base *= mix(vec3(1.), vec3(.82, .79, .74), smoothstep(.56, .82, streak) * .6) * mix(vec3(1.), vec3(.74, .68, .58), splash);
  }
  n = normalize(n + (fine.rgb - .5) * .08 + (rough.rgb - .5) * .15);
}

void concrete(vec2 q, vec4 fine, vec4 wide, bool upright, inout vec3 base, inout vec3 n) {
  base *= .74 + .34 * wide.g + .24 * fine.r;
  if (upright) base *= 1. - .28 * smoothstep(.5, .8, texture(uNoise, vec2(q.x * .7, q.y * .05)).r);
  else base *= mix(vec3(1.), vec3(.52, .50, .50), smoothstep(.49, .55, wide.b * .74 + fine.b * .26)); // where puddles have dried
  n = normalize(n + (fine.rgb - .5) * .2);
}

/** Cement tiles of 40 cm. No two are quite alike, and dust collects along the joints. */
void tiles(vec2 q, vec4 fine, vec4 wide, inout vec3 base, inout vec3 n, inout float shine, inout float rough) {
  vec2 t = q / .4, cell = floor(t), d = .5 - abs(fract(t) - .5), w = fwidth(t);
  float near = 1. - smoothstep(.3, 1., max(w.x, w.y)), joint = max(line(d.x, .008, w.x), line(d.y, .008, w.y));
  vec2 tone = (vec2(hash(cell), hash(cell + 31.)) - .5) * near;
  base = mix(base, vec3(.50, .455, .385), .62 * daylight()); // bright sun bleaches cement
  base *= (1. + .16 * tone.x) * (.87 + .16 * wide.r + .10 * fine.g) * mix(vec3(1.), vec3(1.05, 1., .92), tone.y);
  base *= (1. - .10 * near * smoothstep(.10, .0, min(d.x, d.y))) * (1. - .52 * joint);
  shine = .5 * (1. - joint); rough = .2 + .24 * wide.g;
  n = normalize(n + (fine.rgb - .5) * .035 + vec3(tone.x, 0., tone.y) * .02);
}

/** Clay tiles with two ribs each, laid in courses of 31.55 cm. The number vE is 0 for roofs far away. */
void clay(vec4 fine, vec4 wide, inout vec3 base, inout vec3 n, inout float shine) {
  base *= (.80 + .20 * wide.b + .16 * fine.r) * mix(vec3(1.), vec3(1.2, 1.4, 1.62), daylight()); shine = .08; // clay is paler in full sun than one remembers it
  if (vE < .5) { // only the courses are seen from far
    float d = .5 - abs(fract(vP.y / .19) - .5), w = fwidth(vP.y) / .19;
    base = mix(base, vec3(dot(base, vec3(.4))), .22) * (1. - .42 * mix(.2, line(d, .10, w), even(w))); return;
  }
  float course = (vP.z + 1.72) / .3155, row = floor(course), x = vP.x / .217 + mod(row, 2.) * .5, id = floor(x), rib = fract(x * 2.) * 2. - 1.;
  float w = fwidth(vP.x) / .1085, near = 1. - smoothstep(.35, 1.1, w), groove = mix(.15, line(1. - abs(rib), .15, w * 2.), even(w));
  vec2 tone = (vec2(hash(vec2(id, row)), hash(vec2(row, id + 4.))) - .5) * near;
  base *= (1. + .15 * tone.x) * (1. + vec3(.02, .07, .10) * tone.y) * (1. - .5 * groove);
  base *= 1. - .42 * line(fract(course + .5) - .53, .03, max(fwidth(course), .035)); // the course above throws its shade
  n = normalize(n + vec3(rib * rib * rib * .62 * even(w), 0., 0.) + (fine.rgb - .5) * .1);
}

/** Winter grass with bare earth between the tufts. Turned layers of different size hide that the pattern repeats. */
void meadow(vec4 fine, vec4 wide, inout vec3 base, inout vec3 n) {
  vec2 p = mat2(.8, .6, -.6, .8) * vP.xz;
  float soft = 1. - .5 * uFine[0]; // the noise stands for the blades until they are there
  vec4 g = texture(uNoise, p * .31), tuft = mix(vec4(.5), mix(fine, texture(uNoise, p * 1.7 + g.xy * .12), .5), soft), blade = mix(vec4(.5), texture(uNoise, vP.xz * 5.3), close(p) * soft);
  float grown = smoothstep(.30, .62, g.g * .5 + wide.b * .5);
  base *= (.42 + .27 * g.r + .17 * wide.g + .60 * tuft.g + .29 * blade.r) * mix(vec3(1.08, 1.01, .93), vec3(.96, 1., 1.), grown);
  base *= mix(vec3(1.), vec3(.89, .96, .84), daylight()) * (1. + (.26 * vGust - .08) * grown); // the green is only seen by day; a gust lays the blades down, and they shine
  n = normalize(n + (tuft.rgb - .5) * .75 + (g.rgb - .5) * .25);
}

/** What the lamps of cars throw on the road, and on the walls when they come around the corner. */
vec3 beams(vec3 n) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < 2; i++) if (uBeamAt[i].w > 0.) {
    vec3 d = vP - uBeamAt[i].xyz; float r = length(d);
    sum += vec3(1., .80, .54) * 26. * uBeamAt[i].w * smoothstep(.80, .985, dot(d, uBeamAim[i]) / r) * (.25 + .75 * max(-dot(n, d) / r, 0.)) / (r * r + 16.);
  }
  return sum;
}

void main() {
  vec3 face = normalize(vN), n = face, a = abs(n), base = vC, relief = vec3(0.), c;
  bool upright = a.y < .7; vec2 q = !upright ? vP.xz : a.x > a.z ? vP.zy : vP.xy;
  vec4 fine = texture(uNoise, q * .55), wide = texture(uNoise, q * .061 + .3); float shine = 0., rough = .4, joint = 0., scan = 1.; vec2 cell = vec2(0.);
  if (vM == 1) plaster(q, fine, wide, upright, base, n);
  else if (vM == 2) concrete(q, fine, wide, upright, base, n);
  else if (vM == 3) tiles(q, fine, wide, base, n, shine, rough);
  else if (vM == 4) clay(fine, wide, base, n, shine);
  else if (isStone()) {
    vec2 lean; Stone s = Stone(vec4(1.), vec4(vC, vM == 5 ? .8 : .35));
    if (vM == 16) s = planned(q); else if (upright && vM == 5) s = laid(q);
    stone(s, q, fine, wide, base, lean, joint, cell); scan = (.4 + .75 * s.paint.a) * (1. - .8 * joint);
    relief = !upright ? vec3(lean.x, 0., lean.y) : a.x > a.z ? vec3(0., lean.y, lean.x) : vec3(lean, 0.);
  }
  else if (vM == 6) { shine = .45; rough = .25; }
  else if (vM == 7) meadow(fine, wide, base, n);
  else if (vM == 8) base *= .72 + .5 * texture(uNoise, vec2(q.x * 3., q.y * .25)).r; // wood
  else if (vM == 13) base *= .8 + .3 * mix(.5, fine.r, 1. - .6 * uFine[2]) + .1 * wide.g; // asphalt, whose stones take over from the noise
  if (isFine()) refine(q, a, upright, cell, scan, base, relief);
  if (isStone()) gWarm = vec3(1.5, 1.34, 1.14); // rough stone catches the light of a lamp beside it
  if (vM == 10 || vM == 14) { // lamps
    int g = int(vE + .5) & 7; float on = g == 0 ? uLamps.x : g == 1 ? uLamps.y : g == 2 ? uLamps.z : uLamps.w;
    o = finish(base * (uAmbient * .5 + uSunColour * .2 * daylight() + uLampColour * on * (vM == 14 ? 3.2 : 1.9)), 1.); return;
  }
  if (vM == 15) { o = finish(base * (uAmbient * .4 * min(uBoard * 8., 1.) + uBoard * vec3(2.6, 2.2, 2.2)), 1.); return; } // signal lamps in the board, black without current
  // What leans up sees more of the sky. A flat sun does not reach the far side of the smallest hill, so there relief counts less.
  vec3 light = gathered(vL) * shade() * (1. + .6 * relief.y); float d = max(dot(n, uSunDir), 0.); d = max(d + dot(relief, uSunDir) * d / (d + .25), 0.); d -= d * joint * max(.8 - .8 * d, 0.);
  if (d > 0. && sunny()) light += uSunColour * d * lit(vP, face);
  if (uBeamAt[0].w > 0.) light += beams(face);
  c = base * light;
  vec3 v = normalize(uEye - vP);
  if (vM == 11) { // a neighbour's window: dark glass, or somebody is home
    c = base * light * .3 + skyLight(reflect(-v, n)) * (.12 + .96 * fresnel(dot(n, v))); float k = vE / 255.;
    if (k < uTown.x) c += uLampColour * mix(vec3(1., .95, .8), vec3(.62, .98, 1.75), step(.72, hash(vec2(k, 7.)))) * uTown.y * (.12 + .5 * pow(hash(vec2(k, 1.)), 2.));
  }
  if (shine > 0.) {
    float f = shine * (.05 + .95 * fresnel(dot(n, v))) + (vM == 6 ? .16 : 0.);
    vec3 r = reflect(-v, n); r.y = abs(r.y); vec3 mirror = skyLight(normalize(r + vec3(0., rough * .5, 0.))); if (vM == 6) mirror = mix(mirror, vec3(dot(mirror, LUMA)), .75);
    c = mix(c, mirror * clamp(dot(light, vec3(.33)) * 1.4 / max(dot(uAmbient, vec3(.33)), 1e-4), .1, 1.), clamp(f, 0., .8));
    c += uSunColour * pow(max(dot(n, normalize(uSunDir + v)), 0.), 90. / (rough * 8.)) * shine * .5 * step(1e-5, d);
  }
  o = finish(haze(c + signal(vP, .55 + .45 * max(n.y, 0.), base), vP), 1.);
}`,
};

/** Light that runs over the glass lies across it: so many metres to the side for every metre down. */
export const SLANT = 0.55;

/** A solar panel, 1.134 by 2.278 m with half-cut cells: six columns, two halves of twelve rows. */
export const PANEL: Shader = {
  attributes: ['aPosition', 'aNormal', 'aPlace', 'aLight'],
  vertex: `
in vec3 aPosition, aNormal; in vec2 aPlace, aLight; uniform mat4 uView; out vec3 vP, vN; out vec2 vU, vL; flat out int vI;
void main() { vP = aPosition; vN = aNormal; vU = aPlace; vL = aLight; vI = gl_VertexID / 4; gl_Position = uView * vec4(aPosition, 1.); }`,
  fragment: `${COMMON}${LIGHTING}${LINE}${SHADE}
in vec3 vP, vN; in vec2 vU, vL; flat in int vI; out vec4 o; uniform vec2 uWiped; uniform vec3 uGleam; const float SLANT = ${SLANT.toFixed(2)};
void main() {
  // All lengths in metres. The two halves are mirrored: y runs from the gap in the middle to the outer edge.
  const vec2 OUTSIDE = vec2(1.134, 2.278), CELL = vec2(.1817, .092);
  vec3 n = normalize(vN), v = normalize(uEye - vP);
  vec2 m = vU * OUTSIDE, w = fwidth(m) + 1e-5, side = min(m, OUTSIDE - m), at = vec2(m.x - .022, abs(m.y - 1.139) - .011);
  float frame = max(line(side.x, .013, w.x), line(side.y, .013, w.y));
  vec2 cell = at / CELL, d = abs(cell - floor(cell + .5)) * CELL; // to the nearest gap between cells
  // The corners of the round silicon blocks: a bright diamond at every second crossing, where two halves of a cell do not meet.
  vec2 e = vec2(d.x, abs(cell.y * .5 - floor(cell.y * .5 + .5)) * 2. * CELL.y); float s = (w.x + w.y) * .5, corner = clamp((.0105 + s - e.x - e.y) / (2. * s), 0., 1.) * min(1., .0105 / s);
  float silver = max(max(line(d.x, .0013, w.x), line(d.y, .0008, w.y) * .7), max(corner, line(m.y - 1.139, .011, w.y)));
  silver = max(silver, line((fract(cell.x * 10.) - .5) * CELL.x * .1, .0004, w.x) * .06); // the fine wires on every cell
  vec3 base = mix(vec3(.0068, .0094, .0420) * (.8 + .4 * hash(floor(cell) + sign(m.y - 1.139) * 7.)), vec3(.39, .43, .52), silver);
  base = mix(base, vec3(.56, .59, .64), frame);
  vec3 light = gathered(vL) * shade(); float sun = max(dot(n, uSunDir), 0.); if (sunny()) light += uSunColour * sun * lit(vP, n);
  vec3 r = reflect(-v, n); r.y = max(r.y, .02); float dusty = texture(uNoise, vP.xz * .21).r, glass = .03 + .97 * fresnel(dot(n, v));
  vec3 c = base * light + (1. - frame) * vec3(.0055, .0052, .0046) * light * dusty;
  c = mix(c, skyLight(normalize(r)), glass * (1. - frame * .7) * .92);
  float spark = max(dot(n, normalize(uSunDir + v)), 0.); c += uSunColour * (pow(spark, 900.) * 14. + pow(spark, 60.) * .10);
  if (float(vI) >= uWiped.x && float(vI) < uWiped.y) { float far = abs(vP.x + SLANT * vP.z - uGleam.x) - uGleam.y; c += (uSunColour * .16 + uAmbient * .5) * uGleam.z * (exp(far * far * -12.) + .3 * exp(-pow(far + .45, 2.) * 90.)) * (1. - frame); } // wiped by a finger
  o = finish(haze(c + signal(vP, 1.), vP), 1.);
}`,
};

export const GLASS: Shader = {
  attributes: ['aPosition', 'aNormal'],
  vertex: `in vec3 aPosition, aNormal; uniform mat4 uView; out vec3 vP, vN; void main() { vP = aPosition; vN = aNormal; gl_Position = uView * vec4(aPosition, 1.); }`,
  fragment: `${COMMON}
in vec3 vP, vN; out vec4 o;
void main() { vec3 v = normalize(uEye - vP), n = normalize(vN), r = reflect(-v, n); float f = .05 + .95 * fresnel(abs(dot(n, v))); r.y = abs(r.y) + .02; o = vec4(film(skyLight(normalize(r)) * .75) * f, f); }`,
};
