/**
 * The wind comes from the sea, from the west-south-west. Its gusts run over the land like waves, so grass, olives and
 * pines answer one after the other. What moves here is only shown somewhere else: light and shadow stay where they were
 * calculated, or they would swim over every crown.
 */
export const WIND = `
uniform float uWind; // 1, or 0 where nothing bends: then every tree and string has the shape in which it was built
// 0 in calm air, 1 in the middle of a gust. The next one comes after about twelve seconds.
float gust(vec2 at) {
  float run = dot(at, vec2(.066, -.024)), side = dot(at, vec2(.024, .066));
  return uWind * smoothstep(-.5, 1.45, sin(run - uTime * .5 + .8 * sin(side * .9 + uTime * .13)) + .5 * sin(run * 2.2 - side * .9 - uTime * 1.05));
}
// Where a gust pushes something that gives way. In between it swings around its place, in a pace of its own; strings (3) are the quickest.
// How far that can be comes as scene/wind.ts packs it, from 0 to 1.
vec3 blown(vec2 at, float g, float packed, float rhythm) {
  float t = uTime * (rhythm == 3. ? 3.1 : 1.15 + .09 * rhythm) + rhythm * 2.4 + (at.x + at.y) * .1;
  float along = .62 * g + (.14 + .24 * g) * sin(t), aside = (.10 + .18 * g) * sin(t * .83 + 1.3);
  return vec3(.94 * along + .34 * aside, 0., .94 * aside - .34 * along) * packed * packed * uWind;
}`;

/**
 * The materials of what gives way to the wind: fruit and sockets, strings, the core of a cypress, bark, bulbs. For them
 * the extra number of a corner is its rhythm and its way, as scene/wind.ts packs them. For all others it means something
 * else, and they stand still.
 */
export const BENDING = { plain: 0, metal: 6, ground: 7, wood: 8, bulb: 14 };
