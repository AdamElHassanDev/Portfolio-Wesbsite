import { solid } from './surfaces.ts';

/** The layers of the picture, in the order in which they are loaded: what fills most of the screen comes first. */
export const LAYERS = ['meadow', 'plaster', 'stone', 'earth', 'wood'] as const;

const numbers = LAYERS.map((name, i) => `${name.toUpperCase()} = ${i}`).join(', ');

/**
 * What a lens sees that is well focused: blades, sand, pores and cracks from photo scans. They only say where a surface
 * is lighter or darker than its paint and how it rises, and both are nothing on average, so the scene keeps its colours.
 * Large surfaces read their layer at two sizes and in two directions, which hides that it repeats.
 */
const GRAIN = `
uniform mediump sampler2DArray uGrain; uniform float uFine[${LAYERS.length}];
const int ${numbers};
const mat2 STRAIGHT = mat2(1.), A = mat2(.8, .6, -.6, .8), B = mat2(.28, -.96, .96, .28);
vec2 across, along; // from one pixel to the next: the pieces of a wall begin anywhere, so the card cannot find it out itself

/** One layer, turned and cut to so many metres. x: how much lighter than the paint, yz: how steep it is along q. */
vec3 grain(int layer, vec2 q, mat2 turn, float metres, vec2 piece) {
  mat2 m = turn / metres;
  vec3 t = textureGrad(uGrain, vec3(m * q + piece, layer), m * across, m * along).rgb * (255. / 127.) - 128. / 127.;
  return vec3(t.x, t.yz * turn) * uFine[layer];
}

void refine(vec2 q, bool upright, vec3 a, inout vec3 base, inout vec3 relief) {
  across = dFdx(q); along = dFdy(q);
  float pale = 1.; vec2 lean = vec2(0.);
  #define ADD(layer, turn, metres, piece, bright, steep) { vec3 g = grain(layer, q, turn, metres, piece); pale += g.x * bright; lean += g.yz * steep; }
  if (vM == 7) {
    float bare = smoothstep(.2, .3, (vC.r - vC.g) / vC.r); // brown is earth, green is grass
    if (bare < 1.) { ADD(MEADOW, A, 2.3, vec2(0.), .55 * (1. - bare), .55 * (1. - bare)) ADD(MEADOW, B, 8.3, vec2(.3), .34 * (1. - bare), .3 * (1. - bare)) }
    if (bare > 0.) { ADD(EARTH, A, 1.7, vec2(0.), .45 * bare, .6 * bare) ADD(EARTH, B, 6.1, vec2(.3), .2 * bare, .3 * bare) }
  } else if (vM == 1) {
    ADD(PLASTER, STRAIGHT, .8, vec2(0.), .08, .2) ADD(PLASTER, B, 3.1, vec2(.3), .055, .16)
  } else if (vM == 2) {
    float built = smoothstep(.24, .3, (vC.r - vC.b) / vC.r); // field stones are warmer than concrete
    if (built < 1.) { ADD(PLASTER, A, 1.6, vec2(0.), .15 * (1. - built), .22 * (1. - built)) ADD(STONE, B, 2.9, vec2(0.), .10 * (1. - built), .10 * (1. - built)) }
    if (built > 0.) { ADD(STONE, STRAIGHT, 1.3, vec2(0.), .2 * built, .3 * built) }
  } else if (vM == 5) {
    vec2 block = vec2(0.);
    if (upright) { float row = floor(q.y / .23); block = vec2(floor(q.x / .44 + hash(vec2(row, 3.)) * 9.), row); block = vec2(hash(block), hash(block + 7.)); }
    ADD(STONE, STRAIGHT, 1.3, block, .2, .3)
  } else if (vM == 3) {
    vec2 cell = floor(q / .4);
    ADD(PLASTER, STRAIGHT, .9, vec2(hash(cell + 3.), hash(cell + 11.)), .06, .05)
  } else if (vM == 4) {
    ADD(PLASTER, A, 1.1, vec2(0.), .07, .1)
  } else if (vM == 13) {
    ADD(PLASTER, A, 2.2, vec2(0.), .14, .2) ADD(STONE, B, 5.3, vec2(0.), .06, 0.)
  } else if (vM == 8) {
    ADD(WOOD, STRAIGHT, .55, vec2(0.), .22, .25)
  }
  base *= pale;
  relief = !upright ? vec3(-lean.x, 0., -lean.y) : a.x > a.z ? vec3(0., -lean.y, -lean.x) : vec3(-lean, 0.);
}
`;

export const FINE_SOLID = solid({
  functions: GRAIN,
  before: 'soft = 1. - .5 * uFine[MEADOW];',
  after: 'refine(q, upright, a, base, relief);',
});
