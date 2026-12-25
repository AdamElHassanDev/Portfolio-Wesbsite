/** So many single rings can run at the same time, and so many metres each. */
export const [RINGS, REACH] = [6, 26];

/**
 * The signal as waves of light around the router. Every ring is sharp in front and fades behind, like a wave on water.
 * Outside the word one sees only every sixth ring, as a thin line. Inside its letters all of them swell to broad bands,
 * and the big one lights them up as it passes. Rings finer than a pixel turn into an even glow. uCalm does the same
 * where rings would only make noise, as in leaves. uRings are single ones from other places, that somebody has sent.
 */
export const SIGNAL = `
uniform sampler2D uWord; uniform mat4 uWordView; uniform vec3 uRouter; uniform vec4 uWave; uniform float uCalm;
uniform int uSent; uniform vec4 uRings[${RINGS}]; // where each comes from, and how many metres it has run
const float SEEN = 1. / 6., TRAIN = 80., NEAR = 24.; // the word lies within NEAR metres of the router
float sent(vec3 p) {
  float light = 0.;
  for (int i = 0; i < uSent; i++) { float run = uRings[i].w, back = run - length(p - uRings[i].xyz); if (back > 0.) light += exp(back * -1.5) * min(back * 8., 1.) * max(1. - run / ${REACH}., 0.); }
  return light;
}
vec3 signal(vec3 p, float face, vec3 base) {
  if (uWave.x <= 0.) return vec3(0.);
  float d = length(p - uRouter), f = d * uWave.z - uWave.y, w = max(fwidth(f) * 1.35, uCalm), power = uWave.x * face, first = 0., word = 0.;
  if (uWave.w < TRAIN) { // the first wave runs ahead
    if (d > uWave.w) return vec3(0.); first = .5 * exp((d - uWave.w) * 1.1) * min((uWave.w - d) * 8., 1.);
  } else if (uWave.w > TRAIN) power *= smoothstep(uWave.w - TRAIN - 3., uWave.w - TRAIN, d); // the last one takes the light along
  first += sent(p);
  if (d < NEAR) {
    vec3 q = (uWordView * vec4(p, 1.)).xyw; vec2 at = q.xy / q.z;
    if (max(abs(at.x), abs(at.y)) < 1.) word = smoothstep(.42, .58, textureLod(uWord, at * .5 + .5, 0.).r);
  }
  float s = w * SEEN, r = 1. / s, wake = fract(f * SEEN), u = 1. - wake, front = min(u * r, 1.); wake *= wake * front;
  float line = min(.0075 * r, .25) * max(1. - max(u - s, 0.) * 28., 0.) * front;
  vec3 light = vec3(1., .72, .43) * ((.055 * wake + line + .3 * first) * 1.7 / (1. + d * d * .01));
  if (word > 0.) {
    vec2 g = f + vec2(.5, -.5) * w, v = fract(g); g += v * (v * v - 1.);
    light = mix(light, vec3(1., .69, .38) * ((.16 + .30 * (g.x - g.y) / w) * (.72 + .95 * wake) + first), word);
  }
  return light * (.3 + vec3(1.3, 1.3, 1.6) * base) * power;
}
vec3 signal(vec3 p, float face) { return signal(p, face, vec3(.5, .5, .4)); }`;
