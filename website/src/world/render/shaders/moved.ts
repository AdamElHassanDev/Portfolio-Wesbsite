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

/** Of every lever: how high its axis is, and where its middle is across the wall. */
const AXES = BREAKERS.map(({ axis, room: [a, b] }) => `vec2(${axis.toFixed(4)}, ${((a[2] + b[2]) / 2).toFixed(4)})`);

/**
 * Turns the lever of a breaker around its axis. That is the material 17, its extra number says which one: 0 is up, 1 is down.
 * While it lies flat its left and right side change places, which nobody sees. So its front stays a front, also where only
 * such surfaces are drawn.
 */
export const LEVER = `
uniform float uLevers[${AXES.length}]; const vec2 AXES[${AXES.length}] = vec2[${AXES.length}](${AXES.join()});
void turn(int i, inout vec3 p, inout vec3 n) {
  float turned = 1. - 2. * uLevers[i], up = p.y - AXES[i].x;
  p.xy = vec2(p.x - abs(up) * sqrt(max(1. - turned * turned, 0.)), AXES[i].x + up * turned); n.y *= turned;
  if (turned < 0.) { p.z = 2. * AXES[i].y - p.z; n.z = -n.z; }
}`;
