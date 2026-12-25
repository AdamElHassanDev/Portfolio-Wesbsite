import { BREAKERS } from '../../scene/switchboard.ts';

/** So many things of the still scene can move at the same time. */
export const MOST = 4;

/**
 * Moves a thing of the still scene for a moment: a chair, a pot, a dish. It is part of the one large mesh, but it stands
 * alone in its room. uRooms takes the room to the cube from -1 to 1, and uPlaces takes the cube to where the thing is now.
 */
export const MOVED = `
uniform int uMoved; uniform mat4 uRooms[${MOST}], uPlaces[${MOST}];
void move(inout vec3 p, inout vec3 n) {
  for (int i = 0; i < uMoved; i++) {
    vec3 q = (uRooms[i] * vec4(p, 1.)).xyz; if (any(greaterThan(abs(q), vec3(1.)))) continue;
    p = (uPlaces[i] * vec4(q, 1.)).xyz; n = mat3(uPlaces[i]) * (mat3(uRooms[i]) * n); return;
  }
}`;

/** Turns the lever of a breaker around its axis. That is the material 17, its extra number says which one: 0 is up, 1 is down. */
export const LEVER = `
uniform float uLevers[${BREAKERS.length}]; const float AXIS[${BREAKERS.length}] = float[${BREAKERS.length}](${BREAKERS.map(({ axis }) => axis.toFixed(4)).join()});
void turn(int i, inout vec3 p, inout vec3 n) {
  float turned = 1. - 2. * uLevers[i], up = p.y - AXIS[i];
  p.xy = vec2(p.x - abs(up) * sqrt(max(1. - turned * turned, 0.)), AXIS[i] + up * turned); n.y *= turned;
}`;
