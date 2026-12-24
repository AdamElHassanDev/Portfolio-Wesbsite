/** What every shader shares: the calculated sky, the film-like tone curve and the haze of distance. */
export const COMMON = `
uniform highp sampler3D uSky; uniform vec2 uSunSide; uniform float uSlice, uSkyPower, uSqueeze, uMute, uExposure, uTime;
uniform vec3 uNight, uSunDir, uSunColour, uHaze, uHazeColour, uEye;
const float PI = 3.14159265;
const vec3 LUMA = vec3(.2126, .7152, .0722);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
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
}
vec3 film(vec3 c) {
  c = max(c, 0.) * uExposure;
  c = mat3(.88, .05, .07, .07, .87, .07, .05, .08, .86) * c;
  c = pow(c, vec3(1.42)); c = c / (c + .27); c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .92);
  return pow(c, vec3(1. / 2.2));
}
vec4 finish(vec3 c, float a) { return vec4(film(c) + (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 255., a); }
vec3 haze(vec3 c, vec3 p) {
  vec3 v = p - uEye; float d = length(v); vec3 dir = v / d; dir.y = abs(dir.y) * .3 + .05;
  return mix(c, mix(skyLight(normalize(dir)) * .5, uHazeColour, .72), (1. - exp(-max(d - 45., 0.) * uHaze.x)) * uHaze.y);
}
float fresnel(float facing) { return pow(1. - max(facing, 0.), 5.); }
`;

/** Light on a surface: the baked layers, one real sun or moon with its shadow, and the rings of the signal. */
export const LIGHTING = `
uniform sampler2D uLight0, uLight1, uLight2, uNoise, uWord; uniform sampler2DShadow uShadow;
uniform mat4 uShadowView, uWordView; uniform vec2 uLightSize; uniform float uShadowSoft;
uniform vec3 uAmbient, uGlow, uLampColour, uRouter; uniform vec4 uLamps, uSides, uWave, uWordBox;
vec3 open3(vec3 s) { return (exp(s * 6.21660610) - 1.) * (20. / 500.); }
vec3 gathered(vec2 at) {
  vec2 uv = at / uLightSize; vec3 a = open3(texture(uLight0, uv).rgb), b = open3(texture(uLight1, uv).rgb), c = open3(texture(uLight2, uv).rgb);
  return a.x * uAmbient + (a.y * uSides.x + a.z * uSides.y) * uGlow + (dot(b, uLamps.xyz) + c.x * uLamps.w) * uLampColour + (c.y * uSides.z + c.z * uSides.w) * uSunColour * vec3(1., .93, .82);
}
vec3 signal(vec3 p, float face) {
  if (uWave.x <= 0.) return vec3(0.);
  float d = length((p - uRouter) * vec3(1., .9, 1.)), f = d / uWave.z - uWave.y, w = fwidth(f) * 1.1 + 1e-4;
  vec4 q = uWordView * vec4(p, 1.); vec2 at = (q.xy / q.w - uWordBox.xy) / uWordBox.zw * .5 + .5;
  float word = q.w > 0. && all(greaterThan(at, vec2(0.))) && all(lessThan(at, vec2(1.))) ? texture(uWord, at).r : 0.;
  float wide = mix(.085, .62, word), x = abs(fract(f) - .5) * 2.;
  float line = mix(smoothstep(wide + w, wide - w, x), wide, smoothstep(.55, 1.2, w));
  float front = smoothstep(uWave.w, uWave.w - 2.5, d), crest = exp(-abs(d - uWave.w) * .8);
  return (vec3(1., .80, .58) * front * mix(.16 * exp(-d * .012), 1.25, word) * face + vec3(1., .62, .36) * crest * .55) * uWave.x * line;
}
float lit(vec3 p, vec3 n) {
  vec3 s = (uShadowView * vec4(p + n * .035, 1.)).xyz * .5 + .5; if (any(lessThan(s, vec3(.002))) || any(greaterThan(s, vec3(.998)))) return 1.;
  s.z -= .0006; float turn = hash(gl_FragCoord.xy) * 6.283, sum = 0.; mat2 m = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * uShadowSoft;
  sum += texture(uShadow, vec3(s.xy + m * vec2(.0, .35), s.z)); sum += texture(uShadow, vec3(s.xy + m * vec2(.72, -.35), s.z));
  sum += texture(uShadow, vec3(s.xy + m * vec2(-.7, -.5), s.z)); sum += texture(uShadow, vec3(s.xy + m * vec2(-.8, .55), s.z));
  sum += texture(uShadow, vec3(s.xy + m * vec2(.62, .78), s.z)); return sum * .2;
}
bool sunny() { return dot(uSunColour, uSunColour) > 1e-6; }
`;
