// Every crown is made of small flat twigs. This file sets them, one by one or as a clump.
import { TAU, add, clamp, cross, lerp, mix, mul, norm, sub, type Random, type Vec } from '../../math.ts';
import type { Scene } from '../scene.ts';

/** One kind of twig: its drawing, half of its width and height in metres, how much it trembles in the wind, and how far it bends. */
export interface Twig {
  sprite: number;
  wide: number;
  tall: number;
  sway: number;
  bend?: number;
}

/** The colour of the leaves deep inside the crown, and out in the light. */
export interface Tones {
  dark: Vec;
  light: Vec;
}

export const tones = (dark: string, light: string): Tones => ({ dark: rgb(dark), light: rgb(light) });

const rgb = (colour: string): Vec => [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));

/** Every tree has a slightly different green: `warm` moves it towards yellow, `k` makes it lighter. */
export const tint = ({ dark, light }: Tones, warm: number, k: number): Tones => {
  const move = (c: Vec): Vec => [c[0] * k * (1 + warm), c[1] * k, c[2] * k * (1 - warm)];
  return { dark: move(dark), light: move(light) };
};

export const between = ({ dark, light }: Tones, t: number, k = 1): Vec =>
  lerp(dark, light, clamp(t)).map((c) => clamp(c * k, 0, 255));

/** A direction at a right angle to `axis`, turned around it. */
export function across(axis: Vec, turn: number): Vec {
  const side = norm(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return add(mul(side, Math.cos(turn)), mul(cross(axis, side), Math.sin(turn)));
}

export interface Leaf {
  at: Vec;
  /** The direction it grows in, and the one its width runs in. */
  grow: Vec;
  side: Vec;
  /** Where the light comes from that it takes. */
  normal: Vec;
  colour: Vec;
  chart: number;
  size?: number;
}

export function leaf(scene: Scene, twig: Twig, { at, grow, side, normal, colour, chart, size = 1 }: Leaf) {
  scene.cards.push({
    at,
    right: mul(side, twig.wide * size),
    up: mul(grow, twig.tall * size),
    normal,
    colour,
    sprite: twig.sprite,
    chart,
    sway: twig.sway,
    bend: twig.bend,
  });
}

export interface Clump {
  centre: Vec;
  /** Half of its width, and half of its height. */
  radius: number;
  high: number;
  count: number;
  twig: Twig;
  tones: Tones;
  /** The middle of the whole crown. Light wraps around it, not around the single clump. */
  crown: Vec;
  /** Where the twigs grow besides outwards: up (1) or hanging down (-1). */
  rise: number;
  /** The lowest twigs: -1 all around, 0 only the upper half. */
  from?: number;
  /** Twigs that lie flat on top, so the clump is closed when it is seen from above. */
  lid?: { twig: Twig; share: number };
  /** Lighter or darker than its neighbours. */
  shade?: number;
  /** 1 grows straight, like a tree; more grows every which way, like a shrub. */
  wild?: number;
}

/** A clump of twigs, dark inside and below, light on top. */
export function clump(scene: Scene, r: Random, c: Clump) {
  const { centre, radius, high, count, twig, crown, rise, from = -1, lid, shade = 0, wild = 1 } = c;
  const measure = (k: number) => scene.solid.single(add(centre, [0, high * k, 0]));
  const [above, below] = [measure(1), measure(-0.7)];
  const flat = lid ? Math.round(count * lid.share) : 0;
  for (let i = 0; i < count; i++) {
    const lies = i < flat;
    const a = r() * TAU;
    const sine = mix(lies ? 0.35 : from, 1, r());
    const level = Math.sqrt(1 - sine * sine);
    const out: Vec = [Math.cos(a) * level, sine, Math.sin(a) * level];
    const deep = 1 - 0.55 * r() ** 2.2;
    const at: Vec = [
      centre[0] + out[0] * radius * deep,
      centre[1] + sine * high * deep,
      centre[2] + out[2] * radius * deep,
    ];
    const loose = mul([r() - 0.5, r() - 0.5, r() - 0.5], wild);
    const wrap = norm(sub(at, crown));
    const lit = 0.5 + 0.42 * sine - (1 - deep) * 0.9 + shade;
    const normal = norm([out[0] + wrap[0] * 0.8, out[1] * 0.8 + wrap[1] * 0.5 + 0.35, out[2] + wrap[2] * 0.8]);
    const common = { at, normal, chart: sine > 0 ? above : below, size: r.between(0.78, 1.2) };
    const colour = between(c.tones, lit, r.between(0.92, 1.08));
    if (lies && lid) {
      const face = norm(add([out[0] * 0.5, 1, out[2] * 0.5], loose));
      const grow = across(face, r() * TAU);
      leaf(scene, lid.twig, { ...common, colour, grow, side: cross(grow, face) });
    } else {
      const grow = norm(add([out[0], out[1] * 0.6 + rise, out[2]], loose));
      leaf(scene, twig, { ...common, colour, grow, side: across(grow, r() * Math.PI) });
    }
  }
}
