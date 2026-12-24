import { accessPoint } from './accessPoint.ts';
import { carport } from './carport.ts';
import { garden } from './garden.ts';
import { house } from './house.ts';
import { kitchenGarden } from './kitchenGarden.ts';
import { land } from './land.ts';
import { neighbours } from './neighbours.ts';
import { outerWalls } from './outerWalls.ts';
import { plants } from './plants.ts';
import { roofGear } from './roofGear.ts';
import { Scene } from './scene.ts';
import { solar } from './solar.ts';
import { street } from './street.ts';
import { strings } from './strings.ts';
import { switchboard } from './switchboard.ts';
import { terrace } from './terrace.ts';

/** The house in the hills of North Lebanon and everything around it, in the order in which it is built. */
export const PARTS = {
  house,
  solar,
  roofGear,
  accessPoint,
  outerWalls,
  switchboard,
  terrace,
  strings,
  garden,
  kitchenGarden,
  carport,
  land,
  neighbours,
  plants,
  street,
};

export function createScene() {
  const scene = new Scene();
  for (const build of Object.values(PARTS)) build(scene);
  return scene;
}
