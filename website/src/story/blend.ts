import { clamp, lerp, mix } from '../world/math.ts';
import type { Frame } from '../world/render/frame.ts';

/** Soft start and end for a movement from 0 to 1. */
export const ease = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

/** Progress of something that happens between two moments. */
export const during = (from: number, to: number, t: number) => clamp((t - from) / (to - from));

/** A picture between two others. Things that only one of them shows come from that one. */
export function blend(a: Frame, b: Frame, k: number): Frame {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const [near, other] = k < 0.5 ? [a, b] : [b, a];
  return { ...other, ...near, ...between(a, b, k) };
}

/** Camera and light between those of two pictures. */
export function between(a: Frame, b: Frame, k: number) {
  return {
    eye: lerp(a.eye, b.eye, k),
    target: lerp(a.target, b.target, k),
    fov: mix(a.fov, b.fov, k),
    shift: lerp(a.shift ?? [0, 0], b.shift ?? [0, 0], k),
    sun: { height: mix(a.sun.height, b.sun.height, k), azimuth: mix(a.sun.azimuth, b.sun.azimuth, k) },
    exposure: mix(a.exposure ?? 1, b.exposure ?? 1, k),
    lamps: lerp(a.lamps, b.lamps, k),
    village: lerp(a.village, b.village, k),
    stars: mix(a.stars, b.stars, k),
    clouds: lerp(a.clouds, b.clouds, k),
    disc: lerp(a.disc, b.disc, k),
    board: mix(a.board, b.board, k),
    shadow: {
      middle: lerp(a.shadow.middle, b.shadow.middle, k),
      reach: mix(a.shadow.reach, b.shadow.reach, k),
      blur: mix(a.shadow.blur, b.shadow.blur, k),
    },
  };
}
