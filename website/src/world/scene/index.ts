import { accessPoint } from './accessPoint.ts';
import { carport } from './carport.ts';
import { garden } from './garden.ts';
import { house } from './house.ts';
import { kitchenGarden } from './kitchenGarden.ts';
import { land } from './land.ts';
import { neighbours } from './neighbours.ts';
import { outerWalls } from './outerWalls.ts';
import { plants } from './plants/index.ts';
import { roofGear } from './roofGear.ts';
import { Scene } from './scene.ts';
import { solar } from './solar.ts';
import { street } from './street.ts';
import { strings } from './strings.ts';
import { switchboard } from './switchboard.ts';
import { terrace } from './terrace.ts';

/** The house in the hills of North Lebanon and everything around it. */
export function createScene() {
  const scene = new Scene();
  house(scene);
  solar(scene);
  roofGear(scene);
  accessPoint(scene);
  outerWalls(scene);
  switchboard(scene);
  terrace(scene);
  strings(scene);
  garden(scene);
  kitchenGarden(scene);
  carport(scene);
  land(scene);
  neighbours(scene);
  plants(scene);
  street(scene);
  return scene;
}
