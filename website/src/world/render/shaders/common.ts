import type { Shader } from '../gl.ts';
import { SIGNAL } from './signal.ts';

/** The colour of the sky in a direction, from the picture that sky.ts has calculated. */
const SKY = `
uniform highp sampler3D uSky; uniform float uSkyPower, uSqueeze, uMute; uniform vec3 uNight;
vec3 muted(vec3 c) {
  c.g += max(0., min(c.r, c.b) - c.g) * .85;
  c.r = mix(c.r, min(c.r, c.g * .74), smoothstep(1.05, 1.6, c.b / max(c.g, 1e-4)));
  c.g = max(c.g, c.r * .36); c.b = max(c.b, c.r * .13);
  return mix(vec3(dot(c, LUMA)), c, uMute) * vec3(1.02, 1., .93);
}
vec3 skyLight(vec3 d) {
  float v = sqrt(asin(clamp(d.y, 0., 1.)) / (PI * .5)), u = acos(clamp(dot(normalize(d.xz + 1e-5), uSunSide), -1., 1.)) / PI;
  vec3 c = muted(texture(uSky, vec3(u * (47. / 48.) + .5 / 48., v * (31. / 32.) + .5 / 32., uSlice)).rgb);
  c *= pow(max(dot(c, LUMA), .05), -uSqueeze);
  return c * uSkyPower + uNight * mix(vec3(1.7, 1.55, 1.4), vec3(.8, .92, 1.05), smoothstep(0., .5, d.y));
}`;
/** The same for weak cards. They get a picture that is finished for the light of the moment, see dome.ts. */
const DOME = `
uniform highp sampler2D uSky;
vec3 skyLight(vec3 d) { return texture(uSky, sqrt(clamp(vec2(.5 - .5 * dot(normalize(d.xz + 1e-5), uSunSide), d.y), 0., 1.)) * vec2(47. / 48., 31. / 32.) + vec2(.5 / 48., .5 / 32.)).rgb; }`;
export const lighter = ({ attributes, vertex, fragment }: Shader): Shader => ({
  attributes,
  vertex: vertex.replace(SKY, DOME),
  fragment: fragment.replace(SKY, DOME),
});

/** What every shader shares: the calculated sky, the film-like tone curve and the haze of distance. */
export const COMMON = `
uniform vec2 uSunSide; uniform float uSlice, uExposure, uTime; uniform vec3 uSunDir, uSunColour, uHaze, uHazeColour, uEye;
const float PI = 3.14159265;
const vec3 LUMA = vec3(.2126, .7152, .0722);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }${SKY}
// 0 at dawn, dusk and night, 1 by day. The slice of the sky picture follows the height of the sun: this begins at 3 degrees and ends at 12.
float daylight() { return smoothstep(.685, .8, uSlice); }
// Like film: deep in the shadows, soft in the lights. By day white walls keep their texture and colours are fuller.
vec3 film(vec3 c) {
  float day = daylight();
  c = max(c, 0.) * uExposure;
  c = mat3(.88, .05, .07, .07, .87, .07, .05, .08, .86) * c;
  c = pow(c, vec3(mix(1.42, 1.62, day))); c = c / (c + mix(.27, .25, day)) * mix(1., 1.13, day); c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, mix(.92, 1.1, day));
  return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
}
vec4 finish(vec3 c, float a) { return vec4(film(c) + (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 255., a); }
vec3 haze(vec3 c, vec3 p) {
  vec3 v = p - uEye; float d = length(v); vec3 dir = v / d; dir.y = abs(dir.y) * .3 + .05;
  vec3 sky = skyLight(normalize(dir)), air = mix(mix(sky * .5, uHazeColour, .72), sky * vec3(.50, .555, .645), daylight()); // by day the distance turns pale blue
  return mix(c, air, (1. - exp(-max(d - 45., 0.) * uHaze.x)) * uHaze.y);
}
float fresnel(float facing) { return pow(1. - max(facing, 0.), 5.); }
`;

/** What the corners need of it: everything but the last step, which belongs to a pixel. */
export const CORNERS = COMMON.replace(/^vec4 finish.*$/m, '');

/** Light on a surface: the baked layers, one real sun or moon with its shadow, and the rings of the signal. */
export const LIGHTING = `
uniform sampler2D uLight0, uLight1, uLight2, uNoise; uniform sampler2DShadow uShadow;
uniform mat4 uShadowView; uniform vec2 uLightSize; uniform float uShadowSoft;
uniform vec3 uAmbient, uGlow, uLampColour; uniform vec4 uLamps, uSides;
vec3 open3(vec3 s) { return (exp(s * 6.21660610) - 1.) * (20. / 500.); }
vec3 gWarm = vec3(1.); // how much a surface makes of the light of the lamps
vec3 gathered(vec2 at) {
  vec2 uv = at / uLightSize; vec3 a = open3(texture(uLight0, uv).rgb), b = open3(texture(uLight1, uv).rgb), c = open3(texture(uLight2, uv).rgb);
  return a.x * uAmbient + (a.y * uSides.x + a.z * uSides.y) * uGlow + (dot(b, uLamps.xyz) + c.x * uLamps.w) * uLampColour * gWarm + (c.y * uSides.z + c.z * uSides.w) * uSunColour * vec3(1., .93, .82);
}
float look(vec3 s, vec2 slope, vec2 step) { return texture(uShadow, vec3(s.xy + step, s.z + dot(step, slope))); }
// 1 in the sun or moon, 0 in the shadow. Five looks tell whether a point lies near the edge of a shadow; only there twelve more make it soft.
// Leaves have no surface of their own (n = 0) and are too small for more than five.
// Every look is compared along the slope of the surface, so a surface never throws a shadow on itself and shadows start right at their object.
float lit(vec3 p, vec3 n) {
  vec3 s = (uShadowView * vec4(p + n * .012, 1.)).xyz * .5 + .5; vec2 edge = abs(s.xy - .5); float rim = smoothstep(.44, .497, max(edge.x, edge.y)); if (rim >= 1. || s.z > .999) return 1.;
  mat3 m = mat3(uShadowView); vec3 a = m * n, wide = vec3(m[0].x, m[1].x, m[2].x), deep = vec3(m[0].z, m[1].z, m[2].z);
  vec2 slope = a.xy * dot(deep, deep) / (dot(wide, wide) * max(-a.z, .12 * length(deep))); s.z -= .00012;
  float turn = 6.2832 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))); vec2 d = vec2(cos(turn), sin(turn)) * uShadowSoft, e = vec2(-d.y, d.x);
  float sum = look(s, slope, vec2(0.)) + look(s, slope, d) + look(s, slope, -d) + look(s, slope, e) + look(s, slope, -e);
  if (sum < .001 || sum > 4.999 || n == vec3(0.)) return mix(sum * .2, 1., rim);
  for (float i = .5; i < 12.; i++) { d = mat2(-.7374, .6755, -.6755, -.7374) * d; sum += look(s, slope, d * sqrt(i / 12.)); }
  return mix(smoothstep(.1, .9, sum / 17.), 1., rim);
}
bool sunny() { return dot(uSunColour, uSunColour) > 1e-6; }
${SIGNAL}`;
